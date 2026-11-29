"""Final control: every figure in the slide text vs the CSVs (independent re-computation)."""
import csv
import html
import os
import re
import sys

from scipy.stats import percentileofscore

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import CAVALRY, METRICS, WC  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
bad = 0


def rd(name):
    with open(os.path.join(D, name), newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def num(x):
    return float(x)


# ---- 1. duplicates typed twice must agree -------------------------------------------------
print("== 1. players present in two pools of the same competition: identical values?")
for comp in ("wc", "cpl"):
    a = {r["id"]: r for r in rd(f"{comp}_pool6.csv")}
    b = {r["id"]: r for r in rd(f"{comp}_pool8.csv")}
    common = sorted(set(a) & set(b))
    diffs = 0
    for i in common:
        for col in a[i]:
            if col in ("poss_involved_pct",):
                # the feed itself returned 18.88 vs 18.87 for Noah Jensen between the two queries
                if abs(num(a[i][col]) - num(b[i][col])) > 0.02:
                    diffs += 1
                    print("  DIFF", comp, a[i]["name"], col, a[i][col], b[i][col])
            elif a[i][col] != b[i][col]:
                diffs += 1
                print("  DIFF", comp, a[i]["name"], col, a[i][col], b[i][col])
    print(f"  {comp}: {len(common)} shared players, {diffs} differences")
    bad += diffs

# ---- 2. independent recomputation: percentiles + composite + gap -----------------------------
print("\n== 2. independent recomputation (plain python + scipy.percentileofscore)")


def per90(r, m):
    return num(r[m["key"]]) / num(r["mins"]) * 90 if m["kind"] == "per90" else num(r[m["key"]])


def composite(pool, row, role):
    ps = []
    for m in METRICS[role]:
        vals = [per90(r, m) for r in pool]
        v = per90(row, m)
        if m["invert"]:
            ps.append(percentileofscore([-x for x in vals], -v, kind="mean"))
        else:
            ps.append(percentileofscore(vals, v, kind="mean"))
    return sum(ps) / len(ps)


gap_rows = rd("gap_index.csv")
cpl = {6: rd("cpl_pool6.csv"), 8: rd("cpl_pool8.csv")}
wc = {6: rd("wc_pool6.csv"), 8: rd("wc_pool8.csv")}
prof = {r["key"]: r for r in rd("cavalry_profile.csv")}
for key, p in CAVALRY.items():
    role = p["role"]
    row = next(r for r in cpl[role] if r["id"] == str(p["id"]))
    comp = composite(cpl[role], row, role)
    ok = abs(comp - num(prof[key]["composite"])) < 1e-6
    bad += 0 if ok else 1
    print(f"  {p['name']:<18} composite {comp:6.2f} vs file {num(prof[key]['composite']):6.2f} {'OK' if ok else 'MISMATCH'}")

# elite re-selection, independent
for role, anchor in ((6, WC["rodri"]), (8, WC["vitinha"])):
    pool = wc[role]
    cands = [r for r in pool if num(r["mins"]) >= 400 and int(r["id"]) not in (WC["rodri"], WC["vitinha"], WC["lisandro"])]
    cands.sort(key=lambda r: -composite(pool, r, role))
    top = cands[: {6: 3, 8: 4}[role]]
    el = [next(r for r in pool if int(r["id"]) == anchor)] + top
    el_file = [r["name"] for r in rd(f"elite_{role}.csv")]
    same = [r["name"] for r in el] == el_file
    bad += 0 if same else 1
    print(f"  elite {role}: {[r['name'] for r in el]} {'matches file' if same else 'MISMATCH ' + str(el_file)}")
    for key, p in CAVALRY.items():
        if p["role"] != role:
            continue
        row = next(r for r in cpl[role] if r["id"] == str(p["id"]))
        for m in METRICS[role]:
            em = sum(per90(r, m) for r in el) / len(el)
            v = per90(row, m)
            g = em / v * 100 if m["invert"] else v / em * 100
            ref = next(x for x in gap_rows if x["key"] == key and x["metric"] == m["key"])
            if abs(g - num(ref["gap_index"])) > 1e-6:
                bad += 1
                print("  GAP MISMATCH", key, m["key"], g, ref["gap_index"])
print("  gap index re-computed for all 48 player-metric pairs")

# ---- 3. every number in the slide text is a recorded, data-derived fact ---------------------
print("\n== 3. numbers in report.html vs slide_facts.csv")
facts = {r["formatted_number"] for r in rd("slide_facts.csv")}
src = open(os.path.join(ROOT, "report.html"), encoding="utf-8").read()
src = re.sub(r"<style.*?</style>|<script.*?</script>|<head>.*?</head>", " ", src, flags=re.S)
text = html.unescape(re.sub(r"<[^>]+>", " ", src))
# whitelist: structural numbers that are not data (slide counters, labels, thresholds, ids)
WL = {"1", "2", "3", "4", "5", "6", "7", "8", "9", "12", "50", "100", "200", "270", "400", "800", "900", "2026", "1662",
      "70", "4-3-3", "0", "10"}
found = re.findall(r"(?<![\w.])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\w])", text)
unknown = sorted({t for t in found if t not in facts and t not in WL})
print(f"  {len(found)} numeric tokens, {len(set(found))} distinct; not recorded as facts: {unknown or 'none'}")
bad += len(unknown)

# ---- 4. whitelisted tokens (not recorded as data): show where they occur, to confirm they are structural ----
print("\n== 4. whitelisted tokens in context (must all be structural, never a data value)")
seen = set()
for t in sorted(WL):
    if t in facts:
        continue
    for m in re.finditer(r"(?<![\w.])" + re.escape(t) + r"(?![\w.])", text):
        c = re.sub(r"\s+", " ", text[max(0, m.start() - 28): m.end() + 22]).strip()
        if c not in seen and not re.search(r"\d+ / 6", c):
            seen.add(c)
            print(f"  [{t}] ...{c}...")

if bad:
    print(f"\nPROBLEMS: {bad}")
    sys.exit(1)
print("\nALL CHECKS PASSED")
