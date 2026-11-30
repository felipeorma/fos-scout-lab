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
    # shape proxy from the position of the player who acts (data/sb_cpl_shape.csv, scripts/sb_shape.py)
    sh = pd.read_csv(os.path.join(D, "sb_cpl_shape.csv"))
    sh["date"] = pd.to_datetime(sh["date"])
    lines = lambda df: (lambda g: (g["sx"] / g["n"]).unstack("group"))(df[df["phase"] == "def"].groupby(["team", "group"]).agg(n=("n", "sum"), sx=("sum_x_m", "sum")))  # noqa: E731
    ln = lines(sh)
    out["def_line_defenders_m"] = ln["DEF"]
    out["def_line_midfield_m"] = ln["MID"]
    out["def_line_forwards_m"] = ln["FWD"]
    out["team_length_m"] = ln["FWD"] - ln["DEF"]
    out.to_csv(os.path.join(D, "sb_cpl_team_style.csv"))
    # independent check: mean distance of the defensive actions in the raw events (metres from own goal)
    d = pd.read_csv(os.path.join(D, "sb_cpl_def_actions.csv"))
    g = d.groupby("team").agg(n=("n_def_actions", "sum"), sx=("sum_x_m", "sum"), m=("match_id", "nunique"))
    g["events_mean_x_m"] = g["sx"] / g["n"]
    chk = out.join(g[["events_mean_x_m", "m"]])
    assert (chk["matches"] == chk["m"]).all(), "match counts differ between team-stats and events"
    r_p = float(np.corrcoef(chk["defensive_distance_m"], chk["events_mean_x_m"])[0, 1])
    r_s = float(chk["defensive_distance_m"].rank().corr(chk["events_mean_x_m"].rank()))
    # stability of the length proxy: matches in even vs odd position of the season calendar
    order = sorted(sh["match_id"].unique(), key=lambda m: sh.loc[sh["match_id"] == m, "date"].iloc[0])
    la = lines(sh[sh["match_id"].isin(order[0::2])]); lb = lines(sh[sh["match_id"].isin(order[1::2])])
    r_split = float(np.corrcoef(la["FWD"] - la["DEF"], (lb["FWD"] - lb["DEF"]).loc[la.index])[0, 1])
    r_def = float(np.corrcoef(out["def_line_defenders_m"], out["defensive_distance_m"])[0, 1])
    r_len = float(np.corrcoef(out["team_length_m"], out["defensive_distance_m"])[0, 1])
    out.to_csv(os.path.join(D, "sb_cpl_team_style.csv"))
    pd.DataFrame([{"pearson": r_p, "length_split_half_r": r_split, "defenders_line_vs_official_r": r_def, "length_vs_official_height_r": r_len, "spearman": r_s, "matches_checked": int(d["match_id"].nunique()),
                   "highest_official": chk["defensive_distance_m"].idxmax(), "highest_events": chk["events_mean_x_m"].idxmax(),
                   "lowest_official": chk["defensive_distance_m"].idxmin(), "lowest_events": chk["events_mean_x_m"].idxmin()}]
                 ).to_csv(os.path.join(D, "sb_cpl_validation.csv"), index=False)
    return out, chk, r_p, r_s


if __name__ == "__main__":
    o, c, rp, rs = build()
    print(c.round(2).to_string())
    print(f"pearson {rp:.3f}  spearman {rs:.3f}")
