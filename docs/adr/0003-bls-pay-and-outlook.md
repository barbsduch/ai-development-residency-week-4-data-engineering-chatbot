# ADR 0003: Add BLS pay and job outlook data

Date: 18 Dec 2026 · Status: accepted (Barbara chose this)

## Context
The Week 7 brief asks the bot to give wage and outlook. The O*NET database download has no pay or outlook. O*NET OnLine shows these from the U.S. Bureau of Labor Statistics (BLS).

## Decision
- Add 2 official BLS files: OEWS national wages (May 2025) and Employment Projections Table 1.2 (2025-35).
- Keep the original spreadsheets in `dataset/bls/`, convert them to CSV with `npm run data:bls`, load them as `bls_wages` and `bls_projections`.
- Join to O*NET by the first 7 characters of the O*NET code (the SOC code).
- The bot names BLS as the source for pay and outlook, and O*NET for everything else.

## Consequences
- 956 of 1,016 O*NET careers get pay, 962 get outlook. For the rest, the bot says it has no data.
- BLS figures are national U.S. figures only.
- The BLS website blocks automated downloads, so the files were downloaded once in a browser and committed.
