"""Team-style indicators from SmrtStats team statistics (event data; no tracking data).

Input : data/raw_team_style.csv        season totals typed from get_team_matches (TEAM parameters)
        data/raw_team_style_check.csv  per-match values typed separately from the same results
Output: data/team_style.csv            derived indicators used on the team-style slide
Run: python3 -I scripts/teams.py   (stops if totals / matches != the separately typed per-match value)
"""
import os
import sys

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")

# players whose team is shown on the slide (checked against the elite / comparator files in qa.py)
WC_TEAM_PLAYERS = {
    "Spain": ["Rodri", "Pedri"], "Portugal": ["Vitinha"], "Switzerland": ["Granit Xhaka"], "Argentina": ["Leandro Paredes", "Enzo Fernández"],
    "England": ["Elliot Anderson", "Declan Rice"], "France": ["Adrien Rabiot"], "Brazil": ["Bruno Guimarães"],
}
CPL_TEAM_PLAYERS = {
    "Cavalry FC": ["Eryk Kobza", "Michael Baldisimo", "Sergio Camargo", "Harry Paton"],
    "HFX Wanderers FC": ["Lorenzo Callegari"], "Pacific FC": [], "Atletico Ottawa": ["Diego Gutiérrez", "Manuel Aparicio"],
    "Inter Toronto FC": [], "Forge FC": ["Anthony Aromatario"], "Vancouver FC": ["Emrick Fotsing"], "Supra du Quebec": ["Alessandro Biello"],
}

PAIRS = [("ppda_opp_passes", "ppda_opp_passes_pm"), ("ppda_def_actions", "ppda_def_actions_pm"),
         ("passes", "passes_pm"), ("long_passes", "long_passes_pm"), ("attacks_all", "attacks_all_pm"),
         ("attacks_positional", "attacks_positional_pm"), ("attacks_quick", "attacks_quick_pm"),
         ("attacks_counter", "attacks_counter_pm"), ("attacks_long_ball", "attacks_long_ball_pm"),
         ("ft_recoveries", "ft_recoveries_pm")]


def build():
    raw = pd.read_csv(os.path.join(D, "raw_team_style.csv")).set_index("team")
    chk = pd.read_csv(os.path.join(D, "raw_team_style_check.csv")).set_index("team")
    assert list(raw.index) == list(chk.index)
    bad = 0
    for t in raw.index:
        for tot, pm in PAIRS:
            calc = raw.loc[t, tot] / raw.loc[t, "matches"]
            # the provider rounds per-match values to 2 decimals
            if abs(calc - chk.loc[t, pm]) > 0.0051:
                bad += 1
                print(f"MISMATCH {t} {tot}: total/matches {calc:.3f} vs typed per-match {chk.loc[t, pm]}")
    print(f"consistency total/matches vs typed per-match: {len(raw) * len(PAIRS)} pairs, {bad} mismatches")
    if bad:
        sys.exit(1)
    out = pd.DataFrame(index=raw.index)
    out["competition_id"] = raw["competition_id"]
    out["matches"] = raw["matches"]
    out["possession_pct"] = raw["poss_pct_mean"]
    out["possession_secs"] = raw["poss_dur_min_mean"] * 60
    out["ppda"] = raw["ppda_opp_passes"] / raw["ppda_def_actions"]
    out["long_pass_pct"] = raw["long_passes"] / raw["passes"] * 100
    out["positional_attack_pct"] = raw["attacks_positional"] / raw["attacks_all"] * 100
    out["quick_attack_pct"] = raw["attacks_quick"] / raw["attacks_all"] * 100
    out["ft_recoveries_pm"] = raw["ft_recoveries"] / raw["matches"]
    out.to_csv(os.path.join(D, "team_style.csv"))
    return out


if __name__ == "__main__":
    print(build().round(2).to_string())
