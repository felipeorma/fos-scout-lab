"""CPL 2026 team style from StatsBomb team-season stats -> data/sb_cpl_team_style.csv (+ validation against raw events).

Input : data/sb_cpl_team_stats.json   (scripts/sb_cpl.py)
        data/sb_cpl_def_actions.csv   defensive actions recomputed from the raw events of every match
Output: data/sb_cpl_team_style.csv, data/sb_cpl_validation.csv
Run: python3 -I scripts/sb_teams.py
"""
import json
import os

import numpy as np
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")


def build():
    ts = {r["team_name"]: r for r in json.load(open(os.path.join(D, "sb_cpl_team_stats.json")))}
    out = pd.DataFrame({
        "matches": {t: r["team_season_matches"] for t, r in ts.items()},
        "defensive_distance_m": {t: r["team_season_defensive_distance"] for t, r in ts.items()},
        "fhalf_pressures_pct": {t: r["team_season_fhalf_pressures_ratio"] * 100 for t, r in ts.items()},
        "pressures_pg": {t: r["team_season_pressures_pg"] for t, r in ts.items()},
    })
    out.index.name = "team"
    out.to_csv(os.path.join(D, "sb_cpl_team_style.csv"))
    # independent check: mean distance of the defensive actions in the raw events (metres from own goal)
    d = pd.read_csv(os.path.join(D, "sb_cpl_def_actions.csv"))
    g = d.groupby("team").agg(n=("n_def_actions", "sum"), sx=("sum_x_m", "sum"), m=("match_id", "nunique"))
    g["events_mean_x_m"] = g["sx"] / g["n"]
    chk = out.join(g[["events_mean_x_m", "m"]])
    assert (chk["matches"] == chk["m"]).all(), "match counts differ between team-stats and events"
    r_p = float(np.corrcoef(chk["defensive_distance_m"], chk["events_mean_x_m"])[0, 1])
    r_s = float(chk["defensive_distance_m"].rank().corr(chk["events_mean_x_m"].rank()))
    pd.DataFrame([{"pearson": r_p, "spearman": r_s, "matches_checked": int(d["match_id"].nunique()),
                   "highest_official": chk["defensive_distance_m"].idxmax(), "highest_events": chk["events_mean_x_m"].idxmax(),
                   "lowest_official": chk["defensive_distance_m"].idxmin(), "lowest_events": chk["events_mean_x_m"].idxmin()}]
                 ).to_csv(os.path.join(D, "sb_cpl_validation.csv"), index=False)
    return out, chk, r_p, r_s


if __name__ == "__main__":
    o, c, rp, rs = build()
    print(c.round(2).to_string())
    print(f"pearson {rp:.3f}  spearman {rs:.3f}")
