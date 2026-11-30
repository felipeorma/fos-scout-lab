# Task 9 — "The 6 and the 8" (Canada Soccer Pro Diploma)

6-slide PDF, 1600x900 per slide. Analysis: Felipe Ormazabal. Presented by Tommy Wheeldon.

Only the reproducible code is versioned. `data/` (SmrtStats responses), `charts/`, `png/`, `assets/` and the PDF are
git-ignored on purpose: the repo is public and the data is licensed.

## Rebuild (from `report-6-8/`; language = `REPORT_LANG=es|en`)
1. Put the SmrtStats responses as CSV in `data/` (`raw_<wc|cpl>_pool<6|8>_p<N>.csv`, `raw_team_possession.csv`),
   then merge them into `<wc|cpl>_pool<6|8>.csv` (columns as in `scripts/analyze.py`).
2. `python3 -I scripts/analyze.py`  -> percentiles, composites, elite (Rodri/Vitinha + 4), CPL best 3, gap index
3. `python3 -I scripts/charts.py`   -> 20 percentile wheels x 2 languages (SVG) + schematic 4-3-3 pitch
4. `REPORT_LANG=es python3 -I scripts/build.py`  -> `report_es.html` (+ `data/slide_facts_es.csv`)
5. `REPORT_LANG=es node scripts/render.cjs`       -> PDF + `png_es/slide_N.png`
6. `REPORT_LANG=es python3 -I scripts/qa.py`      -> every figure in the text vs the CSVs
7. `REPORT_LANG=es python3 -I scripts/audit.py`   -> checksums, wheels, PDF text, sensitivity, robustness

## Assets
- Logos: `assets/logos/<name>.png` (api-football). Key goes in `API_FOOTBALL_KEY`, never in files.
- Photos (optional, yours): `assets/photos/<name>.png` — `rodri`, `vitinha`, `eryk_kobza`, `michael_baldisimo`,
  `sergio_camargo`, `harry_paton`. Missing photo -> initials in a circle.
- Fonts: Anton + DM Sans (SIL OFL) in `fonts/`.
