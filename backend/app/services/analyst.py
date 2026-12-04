"""Plain tool-calling Analyst Agent over read-only DuckDB."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import re
import time
from pathlib import Path
from typing import Any

import duckdb
from litellm.exceptions import APIError, RateLimitError
from pydantic import BaseModel, Field

from app.services.llm import _build_router, _cache_dir

FORBIDDEN_SQL = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|COPY|EXPORT|IMPORT|CALL|PRAGMA)\b",
    re.IGNORECASE,
)


class QueryResult(BaseModel):
    sql: str
    columns: list[str] = Field(default_factory=list)
    rows: list[list[Any]] = Field(default_factory=list)
    row_count: int = 0
    error: str | None = None


class ChartSeries(BaseModel):
    name: str
    values: list[float]


class ChartSpec(BaseModel):
    title: str
    chart_type: str = "bar"  # bar | horizontal_bar
    labels: list[str] = Field(default_factory=list)
    series: list[ChartSeries] = Field(default_factory=list)
    unit: str = "INR"


class AnalystResponse(BaseModel):
    question: str
    answer: str
    queries: list[QueryResult] = Field(default_factory=list)
    charts: list[ChartSpec] = Field(default_factory=list)


def validate_readonly_sql(sql: str) -> str:
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned:
        raise ValueError("Empty SQL query")
    if ";" in cleaned:
        raise ValueError("Multiple SQL statements are not allowed")
    upper = cleaned.upper()
    if not (upper.startswith("SELECT") or upper.startswith("WITH")):
        raise ValueError("Only SELECT or WITH queries are allowed")
    if FORBIDDEN_SQL.search(cleaned):
        raise ValueError("Mutating or administrative SQL keywords are not allowed")
    return cleaned


def run_readonly_sql(sql: str, db_path: Path) -> QueryResult:
    try:
        cleaned = validate_readonly_sql(sql)
    except ValueError as exc:
        return QueryResult(sql=sql, error=str(exc))

    if not db_path.exists():
        return QueryResult(sql=cleaned, error="DuckDB database not initialised yet")

    con = duckdb.connect(str(db_path), read_only=True)
    try:
        cur = con.execute(cleaned)
        columns = [desc[0] for desc in cur.description] if cur.description else []
        raw_rows = cur.fetchall()
        rows = [
            [
                round(v, 2) if isinstance(v, float) else v
                for v in row
            ]
            for row in raw_rows[:200]
        ]
        return QueryResult(
            sql=cleaned,
            columns=columns,
            rows=rows,
            row_count=len(raw_rows),
        )
    except Exception as exc:  # noqa: BLE001
        return QueryResult(sql=cleaned, error=str(exc))
    finally:
        con.close()


def export_sql_to_csv(sql: str, db_path: Path) -> tuple[str, list[str]]:
    res = run_readonly_sql(sql, db_path)
    if res.error:
        raise ValueError(res.error)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(res.columns)
    writer.writerows(res.rows)
    return buf.getvalue(), res.columns


TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "run_readonly_sql",
            "description": (
                "Execute a read-only DuckDB SELECT/WITH query against the bid comparison database. "
                "Every number in your final answer must come from a query result."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "sql": {
                        "type": "string",
                        "description": "Valid DuckDB SELECT or WITH SQL query.",
                    }
                },
                "required": ["sql"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "build_chart",
            "description": "Attach a bar chart to the answer using numbers from SQL results.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "chart_type": {"type": "string", "enum": ["bar", "horizontal_bar"]},
                    "labels": {"type": "array", "items": {"type": "string"}},
                    "series": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {"type": "string"},
                                "values": {"type": "array", "items": {"type": "number"}},
                            },
                            "required": ["name", "values"],
                        },
                    },
                    "unit": {"type": "string"},
                },
                "required": ["title", "labels", "series"],
            },
        },
    },
]

SCHEMA_PROMPT = """You are Bid Leveller's Procurement Analyst Agent.
You answer buyer questions using ONLY real data from DuckDB via `run_readonly_sql`.
NEVER invent or estimate numbers. Every figure you state MUST come from a SQL tool result.
If a vendor has partial coverage (<30 lines), expired quote, failed mandatory QA, or
`not_comparable` / unconfirmed `equivalent` lines, call that out explicitly.

DuckDB Schema:
1. `rfx_lines(line_id VARCHAR, category VARCHAR, item VARCHAR, spec VARCHAR,
   qty INTEGER, uom VARCHAR, target_inr DOUBLE)`
2. `vendors(vendor_id VARCHAR, vendor_name VARCHAR, currency VARCHAR, quote_date VARCHAR,
   valid_until VARCHAR, expired BOOLEAN, volume_discount_pct DOUBLE, freight_pct DOUBLE,
   freight_flat_inr DOUBLE, overall_eligible BOOLEAN, quoted_count INTEGER,
   total_rfx_lines INTEGER, coverage_pct DOUBLE, total_ex_gst_inr DOUBLE,
   total_incl_gst_inr DOUBLE)`
3. `vendor_lines(vendor_id VARCHAR, rfx_line_id VARCHAR, quoted BOOLEAN, match_type VARCHAR,
   match_reason VARCHAR, buyer_confirmed_equivalent BOOLEAN, raw_description VARCHAR,
   raw_quoted_rate DOUBLE, raw_currency VARCHAR, raw_billing_basis VARCHAR,
   normalized_unit_inr_ex_gst DOUBLE, normalized_line_total_inr_ex_gst DOUBLE,
   normalized_line_total_inr_incl_gst DOUBLE, confidence VARCHAR, assumptions VARCHAR,
   source_file VARCHAR, source_location VARCHAR, source_excerpt VARCHAR,
   needs_clarification BOOLEAN, clarification_draft VARCHAR)`
   - `match_type` values: 'exact', 'equivalent', 'not_comparable', 'missing'
   - `confidence` values: 'verified', 'assumed', 'needs_review'
4. `questionnaire_answers(vendor_id VARCHAR, question_id VARCHAR, question VARCHAR,
   status VARCHAR, evidence VARCHAR)`
   - `status` values (title case): 'Pass', 'Fail', 'Partial', 'Missing'

Use `build_chart` when a visual comparison (e.g. vendor totals, category spend,
split-award savings) helps the buyer.
Keep your final answer concise, structured in markdown, and cite exact INR amounts.
Do not run more than 2-3 SQL queries before answering.
"""


def _db_state_hash(db_path: Path) -> str:
    """Hash canonical DuckDB table contents so identical data shares cache across rebuilds."""
    if not db_path.exists():
        return "no_db"
    con = duckdb.connect(str(db_path), read_only=True)
    try:
        snapshot: dict[str, list[list[Any]]] = {}
        for tbl, order_col in (
            ("rfx_lines", "line_id"),
            ("vendors", "vendor_id"),
            ("vendor_lines", "vendor_id, rfx_line_id"),
            ("questionnaire_answers", "vendor_id, question_id"),
        ):
            rows = con.execute(f"SELECT * FROM {tbl} ORDER BY {order_col}").fetchall()
            snapshot[tbl] = [list(r) for r in rows]
        raw = json.dumps(snapshot, sort_keys=True, default=str)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()
    except Exception:  # noqa: BLE001
        return "unknown"
    finally:
        con.close()


def _analyst_cache_file(model: str, question: str, db_hash: str) -> Path:
    key = hashlib.sha256(
        json.dumps(
            {"kind": "analyst_v1", "model": model, "question": question.strip(), "db": db_hash},
            sort_keys=True,
        ).encode("utf-8")
    ).hexdigest()
    return _cache_dir() / f"analyst_{key}.json"


def run_analyst(question: str, db_path: Path, use_cache: bool = True) -> AnalystResponse:
    primary = os.getenv("ANALYST_MODEL", "openrouter/openrouter/free")
    db_hash = _db_state_hash(db_path)
    cache_file = _analyst_cache_file(primary, question, db_hash)
    if use_cache and cache_file.exists():
        return AnalystResponse.model_validate_json(cache_file.read_text())

    router, group_name = _build_router(primary, is_vision=False)

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SCHEMA_PROMPT},
        {"role": "user", "content": question},
    ]

    queries: list[QueryResult] = []
    charts: list[ChartSpec] = []

    for step in range(8):
        if step == 7:
            messages.append(
                {
                    "role": "user",
                    "content": (
                        "Stop calling tools and write your final concise markdown answer "
                        "using ONLY the SQL results above."
                    ),
                }
            )
        resp = None
        last_exc: Exception | None = None
        for attempt in range(3):
            try:
                kwargs: dict[str, Any] = {
                    "model": group_name,
                    "messages": messages,
                }
                if step < 7:
                    kwargs["tools"] = TOOLS
                    kwargs["tool_choice"] = "auto"
                resp = router.completion(**kwargs)
                break
            except (RateLimitError, APIError) as exc:
                last_exc = exc
                if attempt < 2:
                    time.sleep(1.5 * (attempt + 1))
        if resp is None:
            assert last_exc is not None
            raise last_exc
        msg = resp.choices[0].message
        tool_calls = getattr(msg, "tool_calls", None) or []

        if not tool_calls:
            content = (msg.content or "").strip()
            result = AnalystResponse(
                question=question,
                answer=content or "No answer returned.",
                queries=queries,
                charts=charts,
            )
            if use_cache and content and queries and all(q.error is None for q in queries):
                cache_file.write_text(result.model_dump_json(indent=2))
            return result

        messages.append(msg.model_dump(exclude_none=True))
        for tc in tool_calls:
            fn_name = tc.function.name
            try:
                args = json.loads(tc.function.arguments or "{}")
            except json.JSONDecodeError:
                args = {}

            if fn_name == "run_readonly_sql":
                qres = run_readonly_sql(args.get("sql", ""), db_path)
                queries.append(qres)
                payload = qres.model_dump(mode="json")
                # Trim rows sent back to LLM to keep context compact
                payload["rows"] = payload["rows"][:40]
                tool_output = json.dumps(payload)
            elif fn_name == "build_chart":
                try:
                    chart = ChartSpec(**args)
                    charts.append(chart)
                    tool_output = json.dumps({"status": "ok", "title": chart.title})
                except Exception as exc:  # noqa: BLE001
                    tool_output = json.dumps({"error": str(exc)})
            else:
                tool_output = json.dumps({"error": f"Unknown tool: {fn_name}"})

            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": tool_output,
                }
            )

    return AnalystResponse(
        question=question,
        answer=(
            "Reached maximum tool steps without a final summary. See executed SQL queries below."
        ),
        queries=queries,
        charts=charts,
    )
