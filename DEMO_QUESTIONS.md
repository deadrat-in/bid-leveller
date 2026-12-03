# Demo Questions for Bid Leveller

All questions below run live against the DuckDB analytical store (`bids.duckdb`) built from the extracted, normalised vendor responses in [dataset/synthetic/](dataset/synthetic/). Every number in the answer is grounded in a real SQL tool result shown in the UI.

## Core Procurement Scenarios

1. **"Compare total ex-GST spend and coverage across all 5 vendors, highlighting which vendors failed mandatory compliance."**
   - *Proves:* Partial quotes (V2 at 27/30) and ineligible/expired bids (V3, V4) are surfaced alongside price rather than hidden in a raw total.

2. **"What if we split the award by cheapest compliant exact-match per line among eligible vendors only?"**
   - *Proves:* Multi-vendor split-award optimisation in SQL over normalised INR ex-GST rates, excluding V3 and V4 (failed mandatory QA) and excluding unconfirmed lower-spec substitutions.

3. **"Which lines have spec downgrades (`not_comparable`) or assumed values that need buyer review?"**
   - *Proves:* Trust layer over silent optimism — surfaces V3's lower-spec substitutions (Core i3/8GB/256GB, 21.5" TN monitor, 370W PoE switch) and V1's 1-yr to 3-yr licence scaling assumptions.

4. **"Show me all lines where V1 ApexGrid or V2 ZenithCompute had pack-size, term-length, or footnote-discount adjustments."**
   - *Proves:* Two-pass architecture (Pass 1 verbatim claim + Pass 2 deterministic `Decimal` normalisation) with full auditability of pack-of-10 cables, 1-yr vs 3-yr software, and V2's 6.5% PDF footnote rebate.

5. **"Break down spend by hardware category for the eligible vendors (V1, V2, V5_HOLDOUT)."**
   - *Proves:* Category-level aggregation + automatic chart generation (`build_chart`) + CSV export.

## Off-Script & Edge-Case Questions

6. **"If we accept V3 NexWave's AMD workstation equivalent (`equivalent`), how much would that single line save compared to V1 and V5_HOLDOUT?"**
   - *Proves:* Unrehearsed counterfactual query distinguishing valid `equivalent` substitutions from `not_comparable` downgrades.

7. **"Which vendor offers the lowest total on the 27 lines that V2 ZenithCompute actually quoted (strict like-for-like scope)?"**
   - *Proves:* Like-for-like apples-to-apples comparison restricting the sum to the intersection of lines quoted by V2.

8. **"List every vendor quote that is expired as of 2026-12-03 or failed ISO 27001 / OEM authorisation."**
   - *Proves:* Cross-table join across `vendors` and `questionnaire_answers` (V4's expired 2026-11-15 quote + V3/V4 ISO 27001 / OEM failures).

9. **"For the hold-out vendor (`V5_HOLDOUT` Pinnacle InfraTech), which lines are within 5% of V1 ApexGrid's normalised unit price?"**
   - *Proves:* Unseen hold-out vendor data is live in DuckDB and queryable with arbitrary arithmetic thresholds.
