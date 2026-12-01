"""Aggregate the parsed FIFA reports (scripts/fifa_parse.py) into the figures used on the slides.

Output: data/fifa_team_style.csv      per national team (match-average): share of the match in high / mid / low block, mid-block length / width /
                                       line height, line height of the rearmost line when attacking in the final third
        data/fifa_elite_physical.csv  per elite player: matches, minutes (SmrtStats), distance / high-speed distance / sprints per 90, top speed
        data/fifa_elite_headline.csv  per elite player over all his matches: passes attempted / completed, line breaks, tackles, blocks, interceptions, distance,
                                       next to the SmrtStats pass figures (to show where the two providers differ)
        data/fifa_checks.csv          cross-checks (match counts vs SmrtStats, Rodri distance to the quarter-finals vs the 71.17 km published elsewhere)
Run: python3 -I scripts/fifa_agg.py
"""
import os
import unicodedata

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
TEAMS = ["Spain", "Portugal", "Switzerland", "Argentina", "England", "France", "Brazil"]
# elite player (name in the SmrtStats pool) -> (surname as printed by FIFA, national team)
ELITE = {"Rodri": ("rodri", "Spain"), "Vitinha": ("vitinha", "Portugal"), "Granit Xhaka": ("xhaka", "Switzerland"), "Leandro Paredes": ("paredes", "Argentina"),
         "Elliot Anderson": ("anderson", "England"), "Declan Rice": ("rice", "England"), "Pedri": ("pedri", "Spain"), "Adrien Rabiot": ("rabiot", "France"),
         "Enzo Fernández": ("fernandez", "Argentina"), "Bruno Guimarães": ("guimaraes", "Brazil")}
QF_MATCHES = ["M14", "M38", "M66", "M84", "M93", "M98"]  # Spain: 3 group games, round of 32, round of 16, quarter-final


def norm(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def build():
    sh = pd.read_csv(os.path.join(D, "fifa_team_shape.csv"))
    ph = pd.read_csv(os.path.join(D, "fifa_phases.csv"))
    pp = pd.read_csv(os.path.join(D, "fifa_player_physical.csv"))
    sh, ph, pp = (x[x["team"].isin(TEAMS)] for x in (sh, ph, pp))
    out = pd.DataFrame(index=TEAMS)
    out["matches"] = sh.groupby("team")["match"].nunique()
    for k, lab in (("high_block_pct", "High Block"), ("mid_block_pct", "Mid Block"), ("low_block_pct", "Low Block")):
        out[k] = ph[ph["phase"] == lab].groupby("team")["pct"].mean()
    mid = sh[(sh["kind"] == "def") & (sh["phase"] == "Mid Block")].groupby("team")[["length_m", "width_m", "line_height_m"]].mean()
    out["mid_block_length_m"], out["mid_block_width_m"], out["mid_block_line_m"] = mid["length_m"], mid["width_m"], mid["line_height_m"]
    out["final_third_line_m"] = sh[(sh["kind"] == "in") & (sh["phase"] == "Final Third Phase")].groupby("team")["line_height_m"].mean()
    out.index.name = "team"
    out.to_csv(os.path.join(D, "fifa_team_style.csv"))

    pool = pd.concat([pd.read_csv(os.path.join(D, f"scored_wc_pool{r}.csv")) for r in (6, 8)]).drop_duplicates("id")
    pp = pp.assign(n=pp["player"].map(norm))
    rows, checks = [], []
    for name, (sur, team) in ELITE.items():
        d = pp[(pp["team"] == team) & (pp["n"].str.split().str[-1] == sur)]
        meta = pool[pool["name"] == name].iloc[0]
        mins = float(meta["mins"])
        rows.append({"player": name, "team": team, "matches": len(d), "mins": mins,
                     "dist_km_per90": d["total_m"].sum() / mins * 90 / 1000,
                     "fast_m_per90": (d["z4_m"].sum() + d["z5_m"].sum()) / mins * 90,
                     "sprints_per90": d["sprints"].sum() / mins * 90,
                     "hsr_per90": d["hsr"].sum() / mins * 90,
                     "top_kmh": d["top_kmh"].max()})
        checks.append({"check": f"{name}: matches in FIFA reports vs SmrtStats", "fifa": len(d), "other": int(meta["matches"])})
    pd.DataFrame(rows).to_csv(os.path.join(D, "fifa_elite_physical.csv"), index=False)
    acts = pd.read_csv(os.path.join(D, "fifa_player_actions.csv"))
    acts = acts[acts["team"].isin(TEAMS)].assign(n=lambda x: x["player"].map(norm))
    head = []
    for name, (sur, team) in ELITE.items():
        a = acts[(acts["team"] == team) & (acts["n"].str.split().str[-1] == sur)]
        d = pp[(pp["team"] == team) & (pp["n"].str.split().str[-1] == sur)]
        meta = pool[pool["name"] == name].iloc[0]
        assert not a[["pass_att", "pass_comp", "tackles_made", "tackles_won", "blocks", "interceptions"]].isna().any().any(), name
        head.append({"player": name, "team": team, "matches": len(a), "pass_att": a["pass_att"].sum(), "pass_comp": a["pass_comp"].sum(),
                     "pass_pct": a["pass_comp"].sum() / a["pass_att"].sum() * 100, "line_break_att": a["line_break_att"].sum(), "line_break_comp": a["line_break_comp"].sum(),
                     "tackles_made": a["tackles_made"].sum(), "tackles_won": a["tackles_won"].sum(), "blocks": a["blocks"].sum(), "interceptions": a["interceptions"].sum(),
                     "total_km": d["total_m"].sum() / 1000, "smrt_passes": float(meta["passes"]), "smrt_pass_pct": float(meta["pass_pct"])})
    pd.DataFrame(head).to_csv(os.path.join(D, "fifa_elite_headline.csv"), index=False)
    raw = pd.read_csv(os.path.join(D, "raw_team_style.csv")).set_index("team")["matches"]
    for t in TEAMS:
        checks.append({"check": f"{t}: matches in FIFA reports vs SmrtStats team matches", "fifa": int(out.loc[t, "matches"]), "other": int(raw[t])})
    r = pp[(pp["team"] == "Spain") & (pp["n"] == "rodri") & (pp["match"].isin(QF_MATCHES))]
    checks.append({"check": "Rodri total distance to the quarter-finals (km, 6 matches) vs 71.17 km published by Marathon Handbook",
                   "fifa": round(r["total_m"].sum() / 1000, 3), "other": 71.17})
    pd.DataFrame(checks).to_csv(os.path.join(D, "fifa_checks.csv"), index=False)
    return out, pd.DataFrame(rows), pd.DataFrame(checks)


if __name__ == "__main__":
    a, b, c = build()
    print(a.round(1).to_string()); print(b.round(1).to_string()); print(c.to_string())
