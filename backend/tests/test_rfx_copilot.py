from pathlib import Path

from app.services.rfx_copilot import (
    RfxDraft,
    RfxDraftLine,
    RfxDraftQuestion,
    generate_outbox_emls,
)


def test_generate_outbox_emls(tmp_path: Path) -> None:
    draft = RfxDraft(
        rfx_id="RFX-TEST-01",
        title="Office Laptops & Docks",
        lines=[
            RfxDraftLine(
                line_id="RFX-01",
                category="Laptops",
                item="14-inch Laptop",
                spec="i5, 16GB RAM, 512GB SSD",
                qty=10,
                uom="unit",
                target_inr=68000,
            )
        ],
        mandatory_questionnaire=[
            RfxDraftQuestion(
                q_id="Q1",
                question="ISO 9001 certified?",
                mandatory=True,
                expected="Yes + Certificate",
            )
        ],
    )
    files = generate_outbox_emls(
        draft,
        ["sales@vendor-a.example", "bids@vendor-b.example"],
        tmp_path,
    )
    assert len(files) == 2
    for f in files:
        eml_path = tmp_path / f["filename"]
        assert eml_path.exists()
        text = eml_path.read_text()
        assert "RFX-TEST-01" in text
        assert "14-inch Laptop" in text
        assert "ISO 9001 certified?" in text
