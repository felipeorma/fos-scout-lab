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
      "2026", "1662", "70", "0", "4-3-3"}
found = re.findall(i18n.token_regex(LANG), text)
unknown = sorted({t for t in found if t not in facts and t not in WL})
print(f"  {len(found)} numeric tokens, {len(set(found))} distinct; not recorded as facts: {unknown or 'none'}")
bad += len(unknown)
print("\n" + (f"PROBLEMS: {bad}" if bad else "ALL CHECKS PASSED"))
sys.exit(1 if bad else 0)
