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
from spec import (ADD_TO_POOL, CAVALRY, COVER, CPL_OTHERS, ELITE_TEAM, METRICS, SHOW_HOW_FAR_SLIDE, SHOW_SHAPE_SLIDE, WC_ELITE)  # noqa: E402
from teams import CPL_TEAM_PLAYERS, WC_TEAM_PLAYERS  # noqa: E402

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
cpl = {6: rd("scored_cpl_pool6.csv"), 8: rd("scored_cpl_pool8.csv")}   # the pools used on the slides: raw pool + the players added to the role (spec.ADD_TO_POOL)
wc = {6: rd("scored_wc_pool6.csv"), 8: rd("scored_wc_pool8.csv")}
prof = {r["key"]: r for r in rd("cavalry_profile.csv")}
for comp, pools in (("wc", wc), ("cpl", cpl)):
    for role in (6, 8):
        raw_ids = {int(r["id"]) for r in rd(f"{comp}_pool{role}.csv")}
        exp_ids = raw_ids | set(ADD_TO_POOL.get((comp, role), []))
        ok = {int(r["id"]) for r in pools[role]} == exp_ids
        bad += 0 if ok else 1
        print(f"  {comp} pool {role}: {len(raw_ids)} players in the raw pool + {len(exp_ids - raw_ids)} added = {len(exp_ids)}; scored pool has {len(pools[role])} {'OK' if ok else 'MISMATCH'}")
for key, p in CAVALRY.items():
    row = next(r for r in cpl[p["role"]] if r["id"] == str(p["id"]))
    comp = composite(cpl[p["role"]], row, p["role"])
    ok = abs(comp - num(prof[key]["composite"])) < 1e-6
    bad += 0 if ok else 1
    print(f"  {p['name']:<18} composite {comp:6.2f} vs file {num(prof[key]['composite']):6.2f} {'OK' if ok else 'MISMATCH'}")
for role in (6, 8):
    pool = wc[role]
    byid = {int(r["id"]): r for r in pool}
    el = [byid[i] for i in WC_ELITE[role]]          # the five chosen for the report, in the coach's order (the first is the reference)
    same = [int(r["id"]) for r in rd(f"elite_{role}.csv")] == WC_ELITE[role]
    bad += 0 if same else 1
    print(f"  elite {role}: {[r['name'] for r in el]} {'matches file' if same else 'MISMATCH'}")
    cbyid = {int(r["id"]): r for r in cpl[role]}
    top = [cbyid[i] for i in CPL_OTHERS[role]]
    same = [int(r["id"]) for r in rd(f"cpl_comparators_{role}.csv")] == CPL_OTHERS[role]
    bad += 0 if same else 1
    print(f"  CPL others {role}: {[r['name'] for r in top]} {'matches file' if same else 'MISMATCH'}")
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
print("  gap index and gap of the three other CPL players re-computed for all 48 player-metric pairs")

print(f"\n== 3. numbers in report_{LANG}.html vs slide_facts_{LANG}.csv")
facts = {r["formatted_number"] for r in rd(f"slide_facts_{LANG}.csv")}
src = open(os.path.join(ROOT, f"report_{LANG}.html"), encoding="utf-8").read()
src = re.sub(r"<style.*?</style>|<script.*?</script>|<head>.*?</head>", " ", src, flags=re.S)
text = html.unescape(re.sub(r"<[^>]+>", " ", src))
WL = {"1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "29", "30", "50", "100", "200", "270", "400", "800", "900",
      "2026", "1662", "70", "0", "4-3-3", "360", "600"}  # 360 = name of the StatsBomb 360 product, not a figure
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
shown_teams = set(WC_TEAM_PLAYERS) | set(CPL_TEAM_PLAYERS)
for t, r in raw.items():
    if t not in shown_teams:
        continue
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
print(f"  derived indicators (5 x {len(shown_teams)} teams) recomputed and found on the slide: {nbad} problems")
bad += nbad
# players shown under each team must be in the elite / comparator files
import pandas as pd  # noqa: E402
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
        if SHOW_SHAPE_SLIDE and shown not in facts:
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
if SHOW_SHAPE_SLIDE and i18n.fmt(rp, 2, LANG) not in facts:
    bad += 1
    print("  CORRELATION NOT ON THE SLIDE")

print("\n== 6. FIFA tracking (World Cup): parser integrity, independent recomputation and values on the slides")
import glob  # noqa: E402
import subprocess  # noqa: E402
shape = rd("fifa_team_shape.csv")
ph_rows = rd("fifa_phases.csv")
phys = rd("fifa_player_physical.csv")
pdfs = sorted(glob.glob(os.path.join(D, "fifa", "PMSR-*.pdf")))
print(f"  {len(pdfs)} reports; shape rows {len(shape)} (expected {len(pdfs) * 2 * 2 * 3}), phase rows {len(ph_rows)} (expected {len(pdfs) * 2 * 7}), player rows {len(phys)}")
nbad = int(len(shape) != len(pdfs) * 12) + int(len(ph_rows) != len(pdfs) * 14)
# anchor read by eye from the page image of the final (Spain, in possession): build-up low 55 / 39 / 22, mid 53 / 31 / 44, final third 45 / 31 / 59
anchor = {(r["phase"]): (int(r["width_m"]), int(r["length_m"]), int(r["line_height_m"])) for r in shape if r["match"] == "M104" and r["team"] == "Spain" and r["kind"] == "in"}
exp = {"Build Up Low": (55, 39, 22), "Build Up Mid": (53, 31, 44), "Final Third Phase": (45, 31, 59)}
nbad += int(anchor != exp)
print(f"  anchor (final, Spain, in possession, read from the page image) {'OK' if anchor == exp else 'MISMATCH ' + str(anchor)}")
# every player row captured? sum of the players' distance vs the team total printed on the key-statistics page
tot_bad = 0
team_tot = {}
for pdf in pdfs:
    m = re.search(r"PMSR-(M\d+)", pdf).group(1)
    t = subprocess.run(["pdftotext", "-f", "3", "-l", "3", "-layout", pdf, "-"], capture_output=True, text=True).stdout
    mm = re.search(r"([\d.]+)\s*km\s+Total Distance Covered\s+([\d.]+)\s*km", t)
    ts_ = sorted({(r["team"]) for r in phys if r["match"] == m})
    if not mm or len(ts_) != 2:
        tot_bad += 1
        continue
    # home team is the first one named in the phases page header; use the order of first appearance in the physical rows
    order = []
    for r in phys:
        if r["match"] == m and r["team"] not in order:
            order.append(r["team"])
    for tm, printed in zip(order, (float(mm.group(1)), float(mm.group(2)))):
        s_ = sum(num(r["total_m"]) for r in phys if r["match"] == m and r["team"] == tm) / 1000
        if abs(s_ - printed) > 1.0:
            tot_bad += 1
            print("  TEAM DISTANCE", m, tm, round(s_, 1), printed)
print(f"  team distance printed in each report vs sum of the parsed player rows ({len(pdfs) * 2} team-matches): {tot_bad} differences")
nbad += tot_bad
# independent recomputation of the aggregates used on the slides
ours = list(WC_TEAM_PLAYERS)
fts = {r["team"]: r for r in rd("fifa_team_style.csv")}
for t in ours:
    ms = {r["match"] for r in shape if r["team"] == t}
    def avg(kind, phase, col):
        v = [num(r[col]) for r in shape if r["team"] == t and r["kind"] == kind and r["phase"] == phase]
        return sum(v) / len(v)
    def share(phase):
        v = [num(r["pct"]) for r in ph_rows if r["team"] == t and r["phase"] == phase]
        return sum(v) / len(v)
    exp = {"matches": len(ms), "low_block_pct": share("Low Block"), "mid_block_pct": share("Mid Block"), "high_block_pct": share("High Block"),
           "mid_block_length_m": avg("def", "Mid Block", "length_m"), "mid_block_line_m": avg("def", "Mid Block", "line_height_m"),
           "final_third_line_m": avg("in", "Final Third Phase", "line_height_m")}
    for k, v in exp.items():
        if abs(v - num(fts[t][k])) > 1e-6:
            nbad += 1
            print("  FIFA TEAM MISMATCH", t, k, v, fts[t][k])
        shown = i18n.fmt(v, 0 if k in ("matches", "low_block_pct", "mid_block_pct", "high_block_pct") else 1, LANG)
        if SHOW_SHAPE_SLIDE and shown not in facts and k != "matches":
            nbad += 1
            print("  NOT ON THE SLIDE", t, k, shown)
mins = {r["name"]: num(r["mins"]) for f_ in ("scored_wc_pool6.csv", "scored_wc_pool8.csv") for r in rd(f_)}
who = {"Rodri": ("rodri", "Spain"), "Vitinha": ("vitinha", "Portugal"), "Granit Xhaka": ("xhaka", "Switzerland"), "Leandro Paredes": ("paredes", "Argentina"),
       "Elliot Anderson": ("anderson", "England"), "Declan Rice": ("rice", "England"), "Pedri": ("pedri", "Spain"), "Adrien Rabiot": ("rabiot", "France"),
       "Enzo Fernández": ("fernandez", "Argentina"), "Bruno Guimarães": ("guimaraes", "Brazil")}
import unicodedata  # noqa: E402
fe = {r["player"]: r for r in rd("fifa_elite_physical.csv")}
for name, (sur, team) in who.items():
    rows_ = [r for r in phys if r["team"] == team and unicodedata.normalize("NFKD", r["player"]).encode("ascii", "ignore").decode().lower().split()[-1] == sur]
    exp = {"dist_km_per90": sum(num(r["total_m"]) for r in rows_) / mins[name] * 90 / 1000,
           "fast_m_per90": sum(num(r["z4_m"]) + num(r["z5_m"]) for r in rows_) / mins[name] * 90,
           "sprints_per90": sum(num(r["sprints"]) for r in rows_) / mins[name] * 90, "top_kmh": max(num(r["top_kmh"]) for r in rows_)}
    for k, v in exp.items():
        if abs(v - num(fe[name][k])) > 1e-6:
            nbad += 1
            print("  FIFA PLAYER MISMATCH", name, k, v, fe[name][k])
        shown = i18n.fmt(v, 0 if k in ("fast_m_per90", "sprints_per90") else 1, LANG)
        if k in ("dist_km_per90", "fast_m_per90") and shown not in facts:
            nbad += 1
            print("  NOT ON THE SLIDE", name, k, shown)
for r in rd("fifa_checks.csv"):
    ok = abs(num(r["fifa"]) - num(r["other"])) < (0.01 if "Rodri total" in r["check"] else 1e-9)
    nbad += 0 if ok else 1
    if not ok:
        print("  CHECK FAILED", r["check"], r["fifa"], r["other"])
print(f"  FIFA aggregates (7 teams x 7 values, 10 players x 4 values) recomputed from the parsed rows, appearances vs SmrtStats, Rodri vs the published 71.17 km: {nbad} problems")
bad += nbad

print("\n== 7. Tidier comparison: World Cup ranking, elite-definition ranges, ball adjustment (independent recomputation)")
import numpy as np  # noqa: E402
from scipy.stats import percentileofscore, rankdata  # noqa: E402
nbad = 0
rkc = rd("wc_rank.csv")
pool_v = {}
for role in (6, 8):
    pool_v[role] = rd(f"scored_wc_pool{role}.csv")
nrk = 0
for r in rkc:
    role = int(r["role"])
    m = next(x for x in METRICS[role] if x["key"] == r["metric"])
    cpl_row = next(x for x in rd(f"scored_cpl_pool{role}.csv") if int(x["id"]) == CAVALRY[r["key"]]["id"])
    v = per90(cpl_row, m)
    if abs(v - num(r["cpl_value"])) > 1e-6:
        nbad += 1
    for thr in (270, 400, 600):
        xs = [per90(x, m) for x in pool_v[role] if num(x["mins"]) >= thr]
        p_ = percentileofscore(xs, v, kind="mean")
        p_ = 100 - p_ if m["invert"] else p_
        nrk += 1
        if abs(p_ - num(r[f"pct_{thr}"])) > 1e-6:
            nbad += 1
            print("  RANK MISMATCH", r["key"], r["metric"], thr, p_, r[f"pct_{thr}"])
    shown = i18n.fmt(num(r["pct_270"]), 0, LANG)
    if shown not in facts:
        nbad += 1
        print("  RANK NOT ON THE SLIDE", r["key"], r["metric"], shown)
print(f"  World Cup ranking: {nrk} percentiles recomputed with scipy percentileofscore (mean of strict and weak), and the 48 shown on the profile slides: {nbad} problems")


def gap_ind(role, ids, adjust=None):
    by = {int(r["id"]): r for r in pool_v[role]}
    out = {}
    for key, p in CAVALRY.items():
        if p["role"] != role:
            continue
        cr = next(x for x in rd(f"scored_cpl_pool{role}.csv") if int(x["id"]) == p["id"])
        g = []
        for m in METRICS[role]:
            ev = [per90(by[i], m) for i in ids]
            v = per90(cr, m)
            if adjust and m["key"] in ("passes", "prog_passes", "halfspace_prog", "passes_into_box", "key_passes", "prog_received", "losses"):
                ev = [e * 50 / adjust[i] for e, i in zip(ev, ids)]
                v = v * 50 / adjust["cav"]
            elif adjust and m["key"] in ("interceptions", "recoveries", "ft_recoveries"):
                ev = [e * 50 / (100 - adjust[i]) for e, i in zip(ev, ids)]
                v = v * 50 / (100 - adjust["cav"])
            e = sum(ev) / len(ev)
            g.append(e / v * 100 if m["invert"] else v / e * 100)
        out[key] = g
    return out


typ = {k: [] for k in CAVALRY}
for role in (6, 8):
    base = WC_ELITE[role]
    for ids in [base] + [[x for x in base if x != i] for i in base]:   # the five, and leaving each one out in turn
        for key, g in gap_ind(role, ids).items():
            typ[key].append(float(np.median(g)))
gr = {r["key"]: r for r in rd("gap_ranges.csv")}
for k in CAVALRY:
    for col, val in (("typical_baseline", typ[k][0]), ("typical_min", min(typ[k])), ("typical_max", max(typ[k]))):
        if abs(val - num(gr[k][col])) > 1e-6:
            nbad += 1
            print("  RANGE MISMATCH", k, col, val, gr[k][col])
    if i18n.fmt(min(typ[k]), 0, LANG) not in facts or i18n.fmt(max(typ[k]), 0, LANG) not in facts:
        nbad += 1
        print("  RANGE NOT ON THE SLIDE", k)
print("  Typical level and its range (the five, and leaving each of the five out), recomputed with another implementation: done")
teamposs = {r["team"]: num(r["poss_pct_mean"]) for r in rd("raw_team_style.csv")}
ga = {(r["key"], r["metric"]): r for r in rd("gap_adjusted.csv")}
nadj = 0
adj_seen = {}
for role in (6, 8):
    ids = [int(r["id"]) for r in rd(f"elite_{role}.csv")]
    adj = {i: teamposs[ELITE_TEAM[i]] for i in ids}
    adj["cav"] = teamposs["Cavalry FC"]
    g = gap_ind(role, ids, adj)
    for key, vals_ in g.items():
        for m, x in zip(METRICS[role], vals_):
            nadj += 1
            if abs(x - num(ga[(key, m["key"])]["gap_adjusted"])) > 1e-6:
                nbad += 1
                print("  ADJUSTED MISMATCH", key, m["key"], x, ga[(key, m["key"])]["gap_adjusted"])
            adj_seen.setdefault(m["key"], []).append(x)
for mk in (("passes", "recoveries") if SHOW_HOW_FAR_SLIDE else ("recoveries",)):
    for v_ in (min(adj_seen[mk]), max(adj_seen[mk])):
        if i18n.fmt(v_, 0, LANG) not in facts:
            nbad += 1
            print("  ADJUSTED NOT ON THE SLIDE", mk, v_)
meds = [float(np.median([num(r["pct_270"]) for r in rkc if r["key"] == k_])) for k_ in CAVALRY]
for mpct in (min(meds), max(meds)):
    if i18n.fmt(mpct, 0, LANG) not in facts:
        nbad += 1
        print("  TYPICAL WORLD CUP PLACE NOT ON THE SLIDE", mpct)
print(f"  Ball adjustment: {nadj} player-metric gaps recomputed independently: {nbad} problems in this section")
bad += nbad

print("\n== 8. SkillCorner (Cavalry physical): independent recomputation, identity and values on the slide")
import datetime as _dt  # noqa: E402
sc_raw = {r["player_id"]: r for r in json.load(open(os.path.join(D, "sc_cpl_physical.json")))["results"]}
scc = {r["key"]: r for r in rd("sc_cavalry_physical.csv")}
nbad = 0
ages = {int(r["id"]): int(r["age"]) for role in (6, 8) for r in rd(f"cpl_pool{role}.csv")}
for key, p in CAVALRY.items():
    r = sc_raw[int(scc[key]["sc_player_id"])]
    if r["team_name"] != "Cavalry FC":
        nbad += 1
        print("  WRONG CLUB", key, r["team_name"])
    age = (_dt.date(2026, 11, 30) - _dt.date.fromisoformat(r["player_birthdate"])).days / 365.25
    if abs(age - ages[p["id"]]) > 1.0:
        nbad += 1
        print("  AGE MISMATCH", key, age, ages[p["id"]])
    for col, raw_v in (("dist_km_per90", r["total_distance_full_all_p90"] / 1000), ("fast_m_per90", r["hi_distance_full_all_p90"])):
        if abs(raw_v - num(scc[key][col])) > 1e-6:
            nbad += 1
            print("  SC MISMATCH", key, col)
        if i18n.fmt(raw_v, 1 if col.startswith("dist") else 0, LANG) not in facts:
            nbad += 1
            print("  SC NOT ON THE SLIDE", key, col)
print(f"  4 Cavalry players: club, age (SmrtStats vs birth date), distance and high-speed distance recomputed from the raw response and found on the slide: {nbad} problems")
bad += nbad

print("\n== 9. FIFA headline figures (cover, slide 2, slide 7): integrity and match with the World Cup material")
acts9 = rd("fifa_player_actions.csv")
phys9 = rd("fifa_player_physical.csv")
nbad = 0
# the passes printed in each report ('Total Passes (Complete)') vs the sum of the players' rows
pdfs9 = sorted(glob.glob(os.path.join(D, "fifa", "PMSR-*.pdf")))
tp_bad = 0
for pdf in pdfs9:
    m = re.search(r"PMSR-(M\d+)", pdf).group(1)
    t = subprocess.run(["pdftotext", "-f", "3", "-l", "3", "-layout", pdf, "-"], capture_output=True, text=True).stdout
    mm = re.search(r"(\d+)\s*\((\d+)\)\s+Total Passes \(Complete\)\s+(\d+)\s*\((\d+)\)", t)
    order = []
    for r in phys9:
        if r["match"] == m and r["team"] not in order:
            order.append(r["team"])
    if not mm or len(order) != 2:
        tp_bad += 1
        continue
    for tm, (pa, pc) in zip(order, ((int(mm.group(1)), int(mm.group(2))), (int(mm.group(3)), int(mm.group(4))))):
        rows_ = [r for r in acts9 if r["match"] == m and r["team"] == tm]
        if sum(int(r["pass_att"]) for r in rows_) != pa or sum(int(r["pass_comp"]) for r in rows_) != pc:
            tp_bad += 1
            print("  TEAM PASSES", m, tm, sum(int(r["pass_att"]) for r in rows_), pa, sum(int(r["pass_comp"]) for r in rows_), pc)
print(f"  passes printed per team in each report vs the sum of the parsed players ({len(pdfs9) * 2} team-matches): {tp_bad} differences")
nbad += tp_bad
hl = {r["player"]: r for r in rd("fifa_elite_headline.csv")}
# Rodri: the figures quoted in the World Cup material (passes attempted / completed / %, tackles won, km covered over his eight matches)
ro = [r for r in acts9 if r["team"] == "Spain" and r["player"] == "RODRI"]
rk_ = sum(num(r["total_m"]) for r in phys9 if r["team"] == "Spain" and r["player"] == "RODRI") / 1000
anchor = (sum(int(r["pass_att"]) for r in ro), sum(int(r["pass_comp"]) for r in ro), round(sum(int(r["pass_comp"]) for r in ro) / sum(int(r["pass_att"]) for r in ro) * 100, 1),
          sum(int(r["tackles_won"]) for r in ro), round(rk_, 1))
print(f"  Rodri over {len(ro)} matches: {anchor} (material: 799 attempted, 747 completed, 93.5 %, 18 tackles won, 96.2 km)")
nbad += int(anchor != (799, 747, 93.5, 18, 96.2) or len(ro) != 8)
for name, (sur, team) in who.items():
    rr = [r for r in acts9 if r["team"] == team and unicodedata.normalize("NFKD", r["player"]).encode("ascii", "ignore").decode().lower().split()[-1] == sur]
    pp_ = [r for r in phys9 if r["team"] == team and unicodedata.normalize("NFKD", r["player"]).encode("ascii", "ignore").decode().lower().split()[-1] == sur]
    exp = {"pass_att": sum(int(r["pass_att"]) for r in rr), "pass_comp": sum(int(r["pass_comp"]) for r in rr), "tackles_won": sum(int(r["tackles_won"]) for r in rr),
           "interceptions": sum(int(r["interceptions"]) for r in rr), "line_break_comp": sum(int(r["line_break_comp"]) for r in rr), "total_km": sum(num(r["total_m"]) for r in pp_) / 1000}
    for k, v in exp.items():
        if abs(v - num(hl[name][k])) > 1e-6:
            nbad += 1
            print("  HEADLINE MISMATCH", name, k, v, hl[name][k])
# the figures shown on the cover and on slide 2
cover = []
for nm, mins_ in ((next(r_["name"] for r_ in rd(f"scored_wc_pool{ro_}.csv") if int(r_["id"]) == COVER[ro_]), None) for ro_ in (6, 8)):
    mins_ = mins[nm]
    h = hl[nm]
    cover += [num(h["pass_att"]) / mins_ * 90, num(h["pass_pct"]), num(h["line_break_comp"]) / mins_ * 90, num(h["tackles_won"]) / mins_ * 90, num(h["interceptions"]) / mins_ * 90]
    cover.append(num(fe[nm]["dist_km_per90"]))
for v in cover:
    if i18n.fmt(v, 1, LANG) not in facts:
        nbad += 1
        print("  COVER VALUE NOT RECORDED", v)
for shown in (i18n.fmt(799, 0, LANG), i18n.fmt(747, 0, LANG), i18n.fmt(93.5, 1, LANG), i18n.fmt(18, 0, LANG), i18n.fmt(96.2, 1, LANG)):
    if shown not in facts:
        nbad += 1
        print("  RODRI FIGURE NOT RECORDED", shown)
gaps_ = [num(hl[n]["pass_pct"]) - num(hl[n]["smrt_pass_pct"]) for n in hl]
print(f"  FIFA minus SmrtStats pass completion, ten elite players: {min(gaps_):.1f} to {max(gaps_):.1f} points; problems in this section: {nbad}")
bad += nbad

print("\n== 10. WC26 Explorer (public compilation of the FIFA reports) vs my own parse, and the 'tournament high' claims over all 104 matches")
ex = json.load(open(os.path.join(D, "wc26_explorer.json")))
exp_ = {(r[0], int(r[2]), r[3]): dict(zip(ex["player_cols"], r)) for r in ex["player_rows"]}
nbad = 0
cmp_d = cmp_p = diff_d = diff_p = 0
for r in phys9:
    key = (int(r["match"][1:]), int(r["shirt"]), r["player"])
    e = exp_.get(key)
    if e and e["dist_total_m"] is not None:
        cmp_d += 1
        # total distance and top speed must be identical; the zone distances may differ by 1 m (goalkeepers: the Explorer shows 1 where the report prints 0)
        diff_d += int(abs(e["dist_total_m"] - num(r["total_m"])) > 0.05 or abs(e["top_speed_kmh"] - num(r["top_kmh"])) > 0.05 or abs(e["dist_z4_m"] - num(r["z4_m"])) > 1.05 or abs(e["dist_z5_m"] - num(r["z5_m"])) > 1.05)
for r in acts9:
    e = exp_.get((int(r["match"][1:]), int(r["shirt"]), r["player"]))
    if e and e["passes_attempted"] is not None:
        cmp_p += 1
        diff_p += int(e["passes_attempted"] != int(r["pass_att"]) or e["passes_completed"] != int(r["pass_comp"]) or e["lb_completed"] != int(r["line_break_comp"]))
print(f"  distance, zones 4-5 and top speed: {cmp_d} player-matches compared, {diff_d} differences; passes and line breaks: {cmp_p} compared, {diff_p} differences")
nbad += int(diff_d > 0 or diff_p > 1)
km_t = {}
tw_t = {}
for r in phys9:
    km_t[(r["player"], r["team"])] = km_t.get((r["player"], r["team"]), 0) + num(r["total_m"]) / 1000
for r in acts9:
    if r["tackles_won"] != "":
        tw_t[(r["player"], r["team"])] = tw_t.get((r["player"], r["team"]), 0) + int(r["tackles_won"])
top_km = sorted(km_t.items(), key=lambda kv: -kv[1])[:2]
top_tw = sorted(tw_t.items(), key=lambda kv: -kv[1])[:2]
max_one = max(int(r["tackles_won"]) for r in acts9 if r["tackles_won"] != "")
miss_ = [(r["player"], r["team"]) for r in acts9 if r["tackles_won"] == ""]
worst = max(tw_t.get(k, 0) + max_one * sum(1 for m_ in miss_ if m_ == k) for k in set(miss_))
print(f"  distance leaders: {top_km[0][0][0]} {top_km[0][1]:.1f} km, then {top_km[1][0][0]} {top_km[1][1]:.1f}; tackles won: {top_tw[0][0][0]} {top_tw[0][1]}, then {top_tw[1][0][0]} {top_tw[1][1]}; "
      f"{len(miss_)} player-matches without the defending row (best case for any of them: {worst} tackles won)")
nbad += int(top_km[0][0][0] != "RODRI" or top_tw[0][0][0] != "RODRI" or worst >= top_tw[0][1] or len({r["match"] for r in acts9}) != 104)
bad += nbad

print("\n== 11. Independent re-extraction (1-dic-2026) of the players and teams added with the coach's lists, typed apart and compared by machine")
nbad = 0
pool_rows = {}
for comp in ("wc", "cpl"):
    for role in (6, 8):
        for r in rd(f"scored_{comp}_pool{role}.csv"):
            pool_rows.setdefault(int(r["id"]), []).append((comp, role, r))
vr = rd("verify_repull_20261201.csv")
ncmp = 0
for v in vr:
    rows_ = pool_rows.get(int(v["id"]), [])
    if not rows_:
        nbad += 1
        print("  PLAYER NOT IN THE POOLS", v["name"])
        continue
    for comp, role, r in rows_:
        if r["name"] != v["name"] or int(float(r["age"])) != int(v["age"]) or r["team"] != v["team"]:
            nbad += 1
            print("  IDENTITY MISMATCH", v["name"], r["name"], r["age"], r["team"], v["team"])
        for col, val in v.items():
            if col in ("id", "name", "age", "team"):
                continue
            ncmp += 1
            if abs(num(val) - num(r[col])) > 0.0051:
                nbad += 1
                print("  RE-PULL MISMATCH", v["name"], comp, role, col, val, r[col])
print(f"  {len(vr)} players (9 World Cup, 3 CPL), {ncmp} values compared with the pools used on the slides: {nbad} differences")
raw = {r["team"]: r for r in rd("raw_team_style.csv")}
chk = {r["team"]: r for r in rd("raw_team_style_check.csv")}
vt = rd("verify_team_20261201.csv")
tmap = {"passes": "passes", "long_passes": "long_passes", "attacks_all": "attacks_all", "attacks_positional": "attacks_positional", "attacks_quick": "attacks_quick",
        "attacks_counter": "attacks_counter", "attacks_long_ball": "attacks_long_ball", "ft_recoveries": "ft_recoveries", "ppda_opp_passes": "ppda_opp_passes", "ppda_def_actions": "ppda_def_actions"}
nt = 0
for team in ("France", "Brazil"):
    ms = [r for r in vt if r["team"] == team]
    if len(ms) != int(raw[team]["matches"]):
        nbad += 1
        print("  MATCH COUNT", team, len(ms), raw[team]["matches"])
    for col, rc in tmap.items():
        tot = sum(num(r[col]) for r in ms)
        nt += 1
        if abs(tot - num(raw[team][rc])) > 1e-9:
            nbad += 1
            print("  TEAM TOTAL MISMATCH", team, col, tot, raw[team][rc])
        pm_ = tot / len(ms)
        nt += 1
        if abs(pm_ - num(chk[team][rc + "_pm"])) > 0.0051:
            nbad += 1
            print("  TEAM PER-MATCH MISMATCH", team, col, pm_, chk[team][rc + "_pm"])
    for col, rc in (("possession_pct", "poss_pct_mean"), ("poss_dur_min", "poss_dur_min_mean")):
        mean = sum(num(r[col]) for r in ms) / len(ms)
        nt += 1
        if abs(mean - num(raw[team][rc])) > 0.0051:
            nbad += 1
            print("  TEAM MEAN MISMATCH", team, col, mean, raw[team][rc])
print(f"  France and Brazil: {len(vt)} per-match rows (incl. possession per match) vs the typed season totals, per-match values and possession means: {nt} comparisons, {nbad} differences in total")
bad += nbad

print("\n" + (f"PROBLEMS: {bad}" if bad else "ALL CHECKS PASSED"))
sys.exit(1 if bad else 0)
