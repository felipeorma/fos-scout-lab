# Task 9 — "The 6 and the 8" (Canada Soccer Pro Diploma)

6-slide PDF, 1600x900 per slide. Presented by Tommy Wheeldon.

Only the reproducible code is versioned. `data/` (SmrtStats responses), `charts/`, `png/`, `assets/` and the PDF are
git-ignored on purpose: the repo is public and the data is licensed.

## Rebuild (from `report-6-8/`; language = `REPORT_LANG=es|en`)
1. Put the SmrtStats responses as CSV in `data/` (`raw_<wc|cpl>_pool<6|8>_p<N>.csv`, `raw_team_possession.csv`),
   then merge them into `<wc|cpl>_pool<6|8>.csv` (columns as in `scripts/analyze.py`).
2. `python3 -I scripts/analyze.py`  -> percentiles, composites, elite (Rodri/Vitinha + 4), CPL best 3, gap index
2b. Team-style slide: pull the TEAM statistics with `get_team_matches` (possession, PPDA, passes, long passes, attack types, final-third recoveries) into `data/raw_team_style.csv` (season totals) and `data/raw_team_style_check.csv` (per-match values, typed separately), then `python3 -I scripts/teams.py` -> `data/team_style.csv` (stops if the two files disagree)
2c. CPL defence slide (StatsBomb API; credentials come from the environment, never from the repo): `python3 -I scripts/sb_cpl.py` (team-season stats + defensive actions of every CPL 2026 match) then `python3 -I scripts/sb_teams.py` -> `data/sb_cpl_team_style.csv` and `data/sb_cpl_validation.csv`
2d. World Cup tracking (FIFA Training Centre): download the post-match summary reports (PMSR PDFs) of the eight teams from the match-report hubs into `data/fifa/`, then `python3 -I scripts/fifa_parse.py` (team shape, phases, player physical rows, player passing / defending rows -> `data/fifa_player_actions.csv`) and `python3 -I scripts/fifa_agg.py` (`data/fifa_team_style.csv`, `data/fifa_elite_physical.csv`, `data/fifa_checks.csv`). Needs `pdftotext` (poppler); the PDFs are not committed.
2e. Tidier comparison: `python3 -I scripts/robust.py` -> `data/wc_rank.csv` (rank inside the World Cup pool), `data/gap_ranges.csv` (typical level under 8 definitions of the elite), `data/gap_adjusted.csv` (gap after adjusting to a 50 % share of the ball)
2f. Cavalry physical tracking (SkillCorner API; credentials from the environment): `python3 -I scripts/sc_cpl.py` -> `data/sc_cavalry_physical.csv`. The FIFA-vs-StatsBomb team-shape slide is switched off by `SHOW_SHAPE_SLIDE` in `scripts/spec.py`.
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
