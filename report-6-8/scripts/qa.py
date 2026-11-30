"""Figure-by-figure control of the slide text vs the CSVs (independent re-computation).
Run per language:  REPORT_LANG=es python3 -I scripts/qa.py   (from report-6-8/)"""
import csv
import html
import os
import re
import sys

from scipy.stats import percentileofscore

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import i18n  # noqa: E402
from spec import CAVALRY, CPL_TOP_N, ELITE_N_EXTRA, EXCLUDE_ELITE, METRICS, WC  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
LANG = i18n.LANG
bad = 0


def rd(name):
    with open(os.path.join(D, name), newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


num = float


def per90(r, m):
    return num(r[m["key"]]) / num(r["mins"]) * 90 if m["kind"] == "per90" else num(r[m["key"]])


def composite(pool, row, role):
    ps = []
    for m in METRICS[role]:
        vals = [per90(r, m) for r in pool]
        v = per90(row, m)
        ps.append(percentileofscore([-x for x in vals], -v, kind="mean") if m["invert"] else percentileofscore(vals, v, kind="mean"))
    return sum(ps) / len(ps)


print(f"== 1. players present in two pools of the same competition: identical values?")
for comp in ("wc", "cpl"):
    a = {r["id"]: r for r in rd(f"{comp}_pool6.csv")}
    b = {r["id"]: r for r in rd(f"{comp}_pool8.csv")}
    common = sorted(set(a) & set(b))
    diffs = sum(1 for i in common for col in a[i] if col != "poss_involved_pct" and a[i][col] != b[i][col])
    diffs += sum(1 for i in common if abs(num(a[i]["poss_involved_pct"]) - num(b[i]["poss_involved_pct"])) > 0.02)
    print(f"  {comp}: {len(common)} shared players, {diffs} differences")
    bad += diffs

print("\n== 2. independent recomputation (plain python + scipy.percentileofscore)")
gap_rows = rd("gap_index.csv")
cpl = {6: rd("cpl_pool6.csv"), 8: rd("cpl_pool8.csv")}
wc = {6: rd("wc_pool6.csv"), 8: rd("wc_pool8.csv")}
prof = {r["key"]: r for r in rd("cavalry_profile.csv")}
for key, p in CAVALRY.items():
    row = next(r for r in cpl[p["role"]] if r["id"] == str(p["id"]))
    comp = composite(cpl[p["role"]], row, p["role"])
    ok = abs(comp - num(prof[key]["composite"])) < 1e-6
    bad += 0 if ok else 1
    print(f"  {p['name']:<18} composite {comp:6.2f} vs file {num(prof[key]['composite']):6.2f} {'OK' if ok else 'MISMATCH'}")
for role, anchor in ((6, WC["rodri"]), (8, WC["vitinha"])):
    pool = wc[role]
    cands = [r for r in pool if num(r["mins"]) >= 400 and int(r["id"]) not in (WC["rodri"], WC["vitinha"], WC["lisandro"], *EXCLUDE_ELITE)]
    cands.sort(key=lambda r: -composite(pool, r, role))
    el = [next(r for r in pool if int(r["id"]) == anchor)] + cands[: ELITE_N_EXTRA[role]]
    same = [r["name"] for r in el] == [r["name"] for r in rd(f"elite_{role}.csv")]
    bad += 0 if same else 1
    print(f"  elite {role}: {[r['name'] for r in el]} {'matches file' if same else 'MISMATCH'}")
    assigned = [str(p["id"]) for p in CAVALRY.values() if p["role"] == role]
    cp = [r for r in cpl[role] if r["id"] not in assigned]
    cp.sort(key=lambda r: -composite(cpl[role], r, role))
    top = cp[:CPL_TOP_N]
    same = [r["name"] for r in top] == [r["name"] for r in rd(f"cpl_comparators_{role}.csv")]
    bad += 0 if same else 1
    print(f"  CPL best {role}: {[r['name'] for r in top]} {'matches file' if same else 'MISMATCH'}")
    for key, p in CAVALRY.items():
        if p["role"] != role:
            continue
        row = next(r for r in cpl[role] if r["id"] == str(p["id"]))
        for m in METRICS[role]:
            em = sum(per90(r, m) for r in el) / len(el)
            tm = sum(per90(r, m) for r in top) / len(top)
            v = per90(row, m)
            g, tg = (em / v * 100, em / tm * 100) if m["invert"] else (v / em * 100, tm / em * 100)
            ref = next(x for x in gap_rows if x["key"] == key and x["metric"] == m["key"])
            if abs(g - num(ref["gap_index"])) > 1e-6 or abs(tg - num(ref["cpl_top_gap"])) > 1e-6:
                bad += 1
                print("  GAP MISMATCH", key, m["key"], g, ref["gap_index"], tg, ref["cpl_top_gap"])
print("  gap index and CPL-best gap re-computed for all 48 player-metric pairs")

print(f"\n== 3. numbers in report_{LANG}.html vs slide_facts_{LANG}.csv")
facts = {r["formatted_number"] for r in rd(f"slide_facts_{LANG}.csv")}
src = open(os.path.join(ROOT, f"report_{LANG}.html"), encoding="utf-8").read()
src = re.sub(r"<style.*?</style>|<script.*?</script>|<head>.*?</head>", " ", src, flags=re.S)
text = html.unescape(re.sub(r"<[^>]+>", " ", src))
WL = {"1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "12", "29", "30", "50", "100", "200", "270", "400", "800", "900",
      "2026", "1662", "70", "0", "4-3-3", "360"}  # 360 = name of the StatsBomb 360 product, not a figure
found = re.findall(i18n.token_regex(LANG), text)
unknown = sorted({t for t in found if t not in facts and t not in WL})
print(f"  {len(found)} numeric tokens, {len(set(found))} distinct; not recorded as facts: {unknown or 'none'}")
bad += len(unknown)
print("\n== 4. team-style slide: independent recomputation from the typed raw team data")
raw = {r["team"]: r for r in rd("raw_team_style.csv")}
chk = {r["team"]: r for r in rd("raw_team_style_check.csv")}
pairs = [("ppda_opp_passes", "ppda_opp_passes_pm"), ("ppda_def_actions", "ppda_def_actions_pm"), ("passes", "passes_pm"),
         ("long_passes", "long_passes_pm"), ("attacks_all", "attacks_all_pm"), ("attacks_positional", "attacks_positional_pm"),
         ("attacks_quick", "attacks_quick_pm"), ("attacks_counter", "attacks_counter_pm"), ("attacks_long_ball", "attacks_long_ball_pm"),
         ("ft_recoveries", "ft_recoveries_pm")]
nb = sum(abs(num(r[t]) / num(r["matches"]) - num(chk[k][pm])) > 0.0051 for k, r in raw.items() for t, pm in pairs)
print(f"  totals / matches vs separately typed per-match values: {len(raw) * len(pairs)} pairs, {nb} differences")
bad += nb
# possession: raw per-match file vs typed season mean (Spain, Portugal, Cavalry)
pm = {}
for r in rd("raw_team_possession.csv"):
    pm.setdefault(r["team"], []).append(num(r["ball_possession_pct"]))
for t in ("Spain", "Portugal", "Cavalry FC"):
    mean = sum(pm[t]) / len(pm[t])
    ok = abs(mean - num(raw[t]["poss_pct_mean"])) < 0.006 and len(pm[t]) == int(raw[t]["matches"])
    bad += 0 if ok else 1
    print(f"  possession {t}: per-match file mean {mean:.2f} ({len(pm[t])} matches) vs typed {raw[t]['poss_pct_mean']} ({raw[t]['matches']}) {'OK' if ok else 'MISMATCH'}")
ts = {r["team"]: r for r in rd("team_style.csv")}
nbad = 0
for t, r in raw.items():
    exp = {"ppda": num(r["ppda_opp_passes"]) / num(r["ppda_def_actions"]),
           "long_pass_pct": num(r["long_passes"]) / num(r["passes"]) * 100,
           "positional_attack_pct": num(r["attacks_positional"]) / num(r["attacks_all"]) * 100,
           "ft_recoveries_pm": num(r["ft_recoveries"]) / num(r["matches"]),
           "possession_pct": num(r["poss_pct_mean"])}
    for k, v in exp.items():
        if abs(v - num(ts[t][k])) > 1e-6:
            nbad += 1
            print("  TEAM-STYLE MISMATCH", t, k, v, ts[t][k])
        shown = i18n.fmt(v, 0 if k in ("possession_pct", "positional_attack_pct") else 1, LANG)
        if shown not in facts:
            nbad += 1
            print("  NOT ON THE SLIDE", t, k, shown)
print(f"  derived indicators (5 x {len(raw)} teams) recomputed and found on the slide: {nbad} problems")
bad += nbad
# players shown under each team must be in the elite / comparator files
import pandas as pd  # noqa: E402
from teams import CPL_TEAM_PLAYERS, WC_TEAM_PLAYERS  # noqa: E402
el = set(pd.read_csv(os.path.join(D, "elite_6.csv"))["name"]) | set(pd.read_csv(os.path.join(D, "elite_8.csv"))["name"])
cp = {c["name"] for c in CAVALRY.values()} | set(pd.read_csv(os.path.join(D, "cpl_comparators_6.csv"))["name"]) | set(pd.read_csv(os.path.join(D, "cpl_comparators_8.csv"))["name"])
miss_wc = el - {p for v in WC_TEAM_PLAYERS.values() for p in v}
miss_cp = cp - {p for v in CPL_TEAM_PLAYERS.values() for p in v}
extra = ({p for v in WC_TEAM_PLAYERS.values() for p in v} - el) | ({p for v in CPL_TEAM_PLAYERS.values() for p in v} - cp)
print(f"  players listed under teams vs elite / comparator files: missing {sorted(miss_wc | miss_cp) or 'none'}; not in the files {sorted(extra) or 'none'}")
bad += len(miss_wc | miss_cp) + len(extra)

print("\n== 5. StatsBomb CPL slide: independent recomputation from the raw API responses")
import json  # noqa: E402
tsb = {r["team_name"]: r for r in json.load(open(os.path.join(D, "sb_cpl_team_stats.json")))}
mt = json.load(open(os.path.join(D, "sb_cpl_matches.json")))
nbad = 0
for t, r in tsb.items():
    nm = sum(1 for m in mt if m["match_status"] == "available" and t in (m["home_team"]["home_team_name"], m["away_team"]["away_team_name"]))
    if nm != r["team_season_matches"]:
        nbad += 1
        print("  MATCH COUNT", t, nm, r["team_season_matches"])
    for shown in (i18n.fmt(r["team_season_defensive_distance"], 1, LANG), i18n.fmt(r["team_season_fhalf_pressures_ratio"] * 100, 0, LANG), i18n.fmt(r["team_season_pressures_pg"], 0, LANG)):
        if shown not in facts:
            nbad += 1
            print("  NOT ON THE SLIDE", t, shown)
print(f"  {len(tsb)} clubs: match counts vs the match list, and the 3 figures per club found on the slide: {nbad} problems")
bad += nbad
rows = rd("sb_cpl_def_actions.csv")
agg = {}
for r in rows:
    a_ = agg.setdefault(r["team"], [0, 0.0])
    a_[0] += int(r["n_def_actions"])
    a_[1] += num(r["sum_x_m"])
xs = [agg[t][1] / agg[t][0] for t in tsb]
ys = [tsb[t]["team_season_defensive_distance"] for t in tsb]
mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
rp = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sum((x - mx) ** 2 for x in xs) * sum((y - my) ** 2 for y in ys)) ** 0.5
print(f"  Pearson between recomputed (raw events, {len({r['match_id'] for r in rows})} matches) and StatsBomb defensive distance: {rp:.3f}; shown on the slide as {i18n.fmt(rp, 2, LANG)}")
if i18n.fmt(rp, 2, LANG) not in facts:
    bad += 1
    print("  CORRELATION NOT ON THE SLIDE")

print("\n" + (f"PROBLEMS: {bad}" if bad else "ALL CHECKS PASSED"))
sys.exit(1 if bad else 0)
