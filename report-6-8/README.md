# Task 9 — "The 6 and the 8" (Canada Soccer Pro Diploma)

6-slide PDF, 1600x900 per slide. Analysis: Felipe Ormazabal. Presented by Tommy Wheeldon.

Only the reproducible code is versioned. `data/` (SmrtStats responses), `charts/`, `png/`, `assets/` and the PDF are
git-ignored on purpose: the repo is public and the data is licensed.

## Rebuild (from `report-6-8/`)
1. Put the SmrtStats responses as CSV in `data/` (`raw_<wc|cpl>_pool<6|8>_p<N>.csv`, `raw_team_possession.csv`),
   then merge them into `<wc|cpl>_pool<6|8>.csv` (columns as in `scripts/analyze.py`).
2. `python3 -I scripts/analyze.py`  -> percentiles, composites, elite, gap index
3. `python3 -I scripts/charts.py`   -> percentile wheels (SVG) + schematic 4-3-3 pitch
4. `python3 -I scripts/build.py`    -> `report.html` (+ `data/slide_facts.csv`)
5. `node scripts/render.cjs`        -> PDF + `png/slide_N.png`
6. `python3 -I scripts/qa.py`       -> checks every figure against the CSVs

## Assets
- Logos: `assets/logos/<name>.png` (api-football). Key goes in `API_FOOTBALL_KEY`, never in files.
- Photos (optional, yours): `assets/photos/<name>.png` — `rodri`, `vitinha`, `eryk_kobza`, `michael_baldisimo`,
  `sergio_camargo`, `harry_paton`. Missing photo -> initials in a circle.
- Fonts: Anton + DM Sans (SIL OFL) in `fonts/`.
