"""Deep audit (run from report-6-8/:  python3 -I scripts/audit.py).

A. Row-level checksums on every transcribed row (passes x pass% must give an integer count; small-denominator %s
   must be a ratio of integers; ranges; thresholds).
B. Wheel labels: regenerate the wheels with live text, compare the printed percentiles/composite with the CSV,
   and check the shipped SVGs are byte-identical to a fresh render (so they are not stale).
C. PDF text vs HTML text (numbers).
D. Sensitivity of the elite and of the gap index to method choices.
E. Evidence behind the qualitative wording used in the slides.
"""
import csv
import glob
import itertools
import math
import os
import re
import subprocess
import sys
import tempfile

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import charts  # noqa: E402
from spec import CAVALRY, CORNERS, ELITE_MIN_MINS, ELITE_N_EXTRA, METRICS, WC  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
problems = []


def flag(msg):
    problems.append(msg)
    print("  !!", msg)


# =============================================================================================
print("A. ROW-LEVEL CHECKSUMS")
frames = {}
for comp in ("wc", "cpl"):
    for role in (6, 8):
        frames[(comp, role)] = pd.read_csv(os.path.join(D, f"{comp}_pool{role}.csv"))
rows_total = sum(len(v) for v in frames.values())
min_thr = {"wc": 270, "cpl": 900}
n_pass = n_ratio = n_range = 0
for (comp, role), df in frames.items():
    for _, r in df.iterrows():
        tag = f"{comp} pool{role} {r['name']}"
        # 1) passes x pass% -> integer completed passes
        comp_p = r["passes"] * r["pass_pct"] / 100
        if abs(comp_p - round(comp_p)) > r["passes"] * 0.00005 + 1e-6:
            flag(f"{tag}: passes {r['passes']} x {r['pass_pct']}% = {comp_p:.3f} is not a whole number")
        n_pass += 1
        # 2) % that must be a ratio of integers n/d (small denominators discriminate typos)
        dmax = {"aerial_pct": 120, "passes_into_duel_pct": 150, "duels_pct": 400}
        for col, dm in dmax.items():
            p = r[col]
            ok = any(abs(round(p * d / 100) / d * 100 - p) <= 0.0051 for d in range(1, dm + 1))
            if not ok:
                flag(f"{tag}: {col}={p} is not a ratio of integers (d<={dm})")
            n_ratio += 1
        # 3) ranges / thresholds
        for col in ("pass_pct", "passes_into_duel_pct", "duels_pct", "aerial_pct", "poss_involved_pct"):
            if not (0 <= r[col] <= 100):
                flag(f"{tag}: {col}={r[col]} out of 0-100")
        for col in ("passes", "key_passes", "prog_passes", "prog_received", "interceptions", "recoveries", "losses",
                    "ft_recoveries", "passes_into_box", "halfspace_prog", "matches", "mins"):
            if r[col] < 0 or r[col] != int(r[col]):
                flag(f"{tag}: {col}={r[col]} not a non-negative integer")
        if r["mins"] < min_thr[comp]:
            flag(f"{tag}: mins {r['mins']} below the {min_thr[comp]} filter")
        if r["mins"] > r["matches"] * 125:
            flag(f"{tag}: {r['mins']} min in {r['matches']} matches is impossible")
        n_range += 1
        # 4) soft sanity: final-third recoveries should not exceed recoveries, passes into box <= passes
        if r["ft_recoveries"] > r["recoveries"] + 5:
            print(f"  note  {tag}: ft_recoveries {r['ft_recoveries']} > recoveries {r['recoveries']} (different counters)")
        if r["passes_into_box"] > r["passes"]:
            flag(f"{tag}: passes_into_box {r['passes_into_box']} > passes {r['passes']}")
print(f"  {rows_total} rows checked: pass-count checksum on {n_pass}, ratio checks on {n_ratio}, range checks on {n_range}")

# =============================================================================================
print("\nB. WHEEL LABELS AND STALENESS")
sc = {k: pd.read_csv(os.path.join(D, f"scored_{k[0]}_pool{k[1]}.csv")) for k in frames}
pick = lambda df, pid: df[df["id"] == pid].iloc[0]  # noqa: E731
jobs = [("rodri", ("wc", 6), WC["rodri"], 6, dict(R=130)), ("vitinha", ("wc", 8), WC["vitinha"], 8, dict(R=130))]
for k, p in CAVALRY.items():
    jobs.append((k, ("cpl", p["role"]), p["id"], p["role"], dict(R=110, label_w=90, label_pt=11)))
tmp = tempfile.mkdtemp()
charts.OUT = tmp
import matplotlib.pyplot as plt  # noqa: E402

for key, pool, pid, role, kw in jobs:
    row = pick(sc[pool], pid)
    # (i) live-text render -> read the numbers that are actually drawn
    plt.rcParams["svg.fonttype"] = "none"
    charts.wheel(row, role, f"live_{key}.svg", **kw)
    svg = open(os.path.join(tmp, f"live_{key}.svg"), encoding="utf-8").read()
    drawn = sorted(int(t) for t in re.findall(r">(\d{1,3})</text>", svg))
    want = sorted([int(round(float(row[f"p_{m['key']}"]))) for m in METRICS[role]] + [int(round(float(row["composite"])))])
    ok = drawn == want
    print(f"  {key:<10} drawn numbers == CSV percentiles + composite: {'OK' if ok else 'MISMATCH'}")
    if not ok:
        flag(f"wheel {key}: drawn {drawn} != expected {want}")
    # (ii) shipped file vs fresh path render (ignoring the timestamp metadata)
    plt.rcParams["svg.fonttype"] = "path"
    charts.wheel(row, role, f"fresh_{key}.svg", **kw)
    strip = lambda s: re.sub(r"<dc:date>.*?</dc:date>", "", s, flags=re.S)  # noqa: E731
    a = strip(open(os.path.join(tmp, f"fresh_{key}.svg"), encoding="utf-8").read())
    b = strip(open(os.path.join(ROOT, "charts", f"wheel_{key}.svg"), encoding="utf-8").read())
    same = a == b
    print(f"  {key:<10} shipped SVG identical to a fresh render from current CSVs: {'yes' if same else 'NO (stale)'}")
    if not same:
        flag(f"wheel_{key}.svg is stale")

# =============================================================================================
print("\nC. PDF TEXT vs HTML")
pdf = glob.glob(os.path.join(ROOT, "*.pdf"))[0]
ptxt = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True).stdout
pages = ptxt.count("\f")
html_src = open(os.path.join(ROOT, "report.html"), encoding="utf-8").read()
import html as _h  # noqa: E402

htxt = _h.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<style.*?</style>|<head>.*?</head>", " ", html_src, flags=re.S)))
rx = re.compile(r"(?<![\w.])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\w])")
tp, th = rx.findall(ptxt), rx.findall(htxt)
only_pdf, only_html = sorted(set(tp) - set(th)), sorted(set(th) - set(tp))
print(f"  pages in PDF: {pages}; numeric tokens PDF {len(tp)} vs HTML {len(th)}")
print(f"  tokens only in PDF: {only_pdf or 'none'} | only in HTML: {only_html or 'none'}")
if pages != 6:
    flag(f"PDF has {pages} pages")
# Known text-extraction artefacts, verified by context: '68' = the cover's giant 6 and 8 read side by side;
# '0' = letter-spaced "100" in the strip label ("1 0 0").
only_pdf = [t for t in only_pdf if t not in ("68", "0")]
if only_pdf or only_html:
    flag(f"PDF/HTML numeric mismatch {only_pdf} {only_html}")

# =============================================================================================
print("\nD. SENSITIVITY OF THE ELITE AND THE GAP INDEX")


def vals(df, role):
    out = df.copy()
    for m in METRICS[role]:
        k = m["key"]
        out[f"v_{k}"] = out[k] / out["mins"] * 90 if m["kind"] == "per90" else out[k]
    return out


def composite(df, role, drop=()):
    n = len(df)
    ps = []
    for m in METRICS[role]:
        if m["key"] in drop:
            continue
        x = -df[f"v_{m['key']}"] if m["invert"] else df[f"v_{m['key']}"]
        ps.append((x.rank(method="average") - 0.5) / n * 100)
    return pd.concat(ps, axis=1).mean(axis=1)


def elite_ids(role, min_mins=ELITE_MIN_MINS, drop=(), pool_excl=(), n_extra=None):
    pool = vals(frames[("wc", role)], role)
    pool = pool[~pool["id"].isin(pool_excl)].copy()
    pool["comp"] = composite(pool, role, drop)
    anchor = WC["rodri"] if role == 6 else WC["vitinha"]
    elig = pool[(pool["mins"] >= min_mins) & (~pool["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"]]))]
    top = elig.sort_values("comp", ascending=False).head(n_extra or ELITE_N_EXTRA[role])
    return [anchor] + list(top["id"]), pool.sort_values("comp", ascending=False)


def gap_table(role, ids):
    wc = vals(frames[("wc", role)], role).set_index("id")
    cp = vals(frames[("cpl", role)], role).set_index("id")
    out = {}
    for key, p in CAVALRY.items():
        if p["role"] != role:
            continue
        g = {}
        for m in METRICS[role]:
            e = wc.loc[ids, f"v_{m['key']}"].mean()
            v = cp.loc[p["id"], f"v_{m['key']}"]
            g[m["key"]] = e / v * 100 if m["invert"] else v / e * 100
        out[key] = g
    return out


names = {}
for role in (6, 8):
    d = frames[("wc", role)].set_index("id")["name"]
    names.update(d.to_dict())

print("  Margin at the cut-off (composite, WC pool, 400+ min, anchor and Lisandro excluded):")
for role in (6, 8):
    ids, ranked = elite_ids(role, n_extra=ELITE_N_EXTRA[role] + 3)
    ranked = ranked[(ranked["mins"] >= 400) & (~ranked["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"]]))]
    line = "; ".join(f"{i + 1}. {r['name']} {r['comp']:.1f}" for i, (_, r) in enumerate(ranked.head(ELITE_N_EXTRA[role] + 3).iterrows()))
    cut = ELITE_N_EXTRA[role]
    gapv = ranked["comp"].iloc[cut - 1] - ranked["comp"].iloc[cut]
    print(f"   role {role}: {line}")
    print(f"           cut-off after #{cut}: margin {gapv:.2f} composite points")

base = {r: elite_ids(r)[0] for r in (6, 8)}
base_gap = {r: gap_table(r, base[r]) for r in (6, 8)}
variants = {
    "V1 pool without Lisandro Martinez (6s)": dict(pool_excl=[WC["lisandro"]]),
    "V2 composite without aerial duels % (6s)": dict(drop=["aerial_pct"]),
    "V3 composite without ball losses": dict(drop=["losses"]),
    "V4 elite needs 600+ min": dict(min_mins=600),
    "V5 elite needs 270+ min": dict(min_mins=270),
    "V6 composite without any % metric": dict(drop=["pass_pct", "duels_pct", "aerial_pct", "passes_into_duel_pct", "poss_involved_pct"]),
}
for vname, kw in variants.items():
    print(f"\n  {vname}")
    for role in (6, 8):
        if "(6s)" in vname and role == 8:
            continue
        ids, _ = elite_ids(role, **kw)
        added = [names[i] for i in ids if i not in base[role]]
        removed = [names[i] for i in base[role] if i not in ids]
        g = gap_table(role, ids)
        worst = []
        for key in g:
            diffs = {k: g[key][k] - base_gap[role][key][k] for k in g[key]}
            mx = max(diffs, key=lambda k: abs(diffs[k]))
            worst.append(f"{CAVALRY[key]['name'].split()[-1]} mean|Δ|={np.mean(np.abs(list(diffs.values()))):.1f}pp max {mx} {diffs[mx]:+.0f}pp")
        print(f"   role {role}: elite change: +{added or '-'} / -{removed or '-'} | " + "; ".join(worst))

# =============================================================================================
print("\nE. EVIDENCE FOR QUALITATIVE WORDING (CPL / WC percentiles, per-90 and gap)")
cs = {k: sc[("cpl", p["role"])].set_index("id").loc[p["id"]] for k, p in CAVALRY.items()}
w6, w8 = sc[("wc", 6)].set_index("id"), sc[("wc", 8)].set_index("id")
r6, r8 = w6.loc[WC["rodri"]], w8.loc[WC["vitinha"]]
pc = lambda row, k: f"{float(row['p_' + k]):.0f}"  # noqa: E731
print(f"  Rodri 'sets the tempo': passes p{pc(r6,'passes')}, pass% p{pc(r6,'pass_pct')} | 'calm': under-pressure p{pc(r6,'passes_into_duel_pct')}, losses p{pc(r6,'losses')}")
print(f"  Vitinha 'connector': passes p{pc(r8,'passes')} | 'wins it back high': final-third recoveries p{pc(r8,'ft_recoveries')} | into box p{pc(r8,'passes_into_box')}, key passes p{pc(r8,'key_passes')}")
for k in ("kobza", "baldisimo"):
    c = cs[k]
    print(f"  {k}: interceptions p{pc(c,'interceptions')}, recoveries p{pc(c,'recoveries')}, duels p{pc(c,'duels_pct')}, aerial p{pc(c,'aerial_pct')}, fwd passes p{pc(c,'prog_passes')}, into box p{pc(c,'passes_into_box')}, losses p{pc(c,'losses')}, possessions p{pc(c,'poss_involved_pct')}")
for k in ("camargo", "paton"):
    c = cs[k]
    hs = float(c["halfspace_prog"]) / float(c["mins"]) * 90
    pool = sc[("cpl", 8)]
    hs_p = ((pool["halfspace_prog"] / pool["mins"] * 90).rank() - 0.5).loc[pool["id"] == CAVALRY[k]["id"]].iloc[0] / len(pool) * 100
    print(f"  {k}: fwd received p{pc(c,'prog_received')}, half-space entries {hs:.1f}/90 (p{hs_p:.0f} among CPL 8s, not one of the 12 metrics), recoveries p{pc(c,'recoveries')}, final-third rec p{pc(c,'ft_recoveries')}, losses p{pc(c,'losses')}, passes p{pc(c,'passes')}, pass% p{pc(c,'pass_pct')}")
prof = pd.read_csv(os.path.join(D, "cavalry_profile.csv")).set_index("key")
print("  corner gap index (mean of metric gaps; lowest corner per player is the widest gap):")
for k in CAVALRY:
    g = {c: prof.loc[k, f"gap_{c}"] for c in CORNERS}
    low = min(g, key=g.get)
    print(f"   {k:<10} " + "  ".join(f"{c[:4]} {v:5.1f}" for c, v in g.items()) + f"   widest: {low}")


# =============================================================================================
print("\nF. DO THE TAKEAWAYS SURVIVE THE METHOD VARIANTS?")
CORNER_OF = {r: {m["key"]: m["corner"] for m in METRICS[r]} for r in (6, 8)}


def claims(g6, g8):
    out = {}
    k, b = g6["kobza"], g6["baldisimo"]
    c, p = g8["camargo"], g8["paton"]
    out["T1 direction, 6s: interceptions >=100%, recoveries >=85%, forward and box passes <100%"] = (
        min(k["interceptions"], b["interceptions"]) >= 100 and min(k["recoveries"], b["recoveries"]) >= 85
        and max(k["prog_passes"], b["prog_passes"], k["passes_into_box"], b["passes_into_box"]) < 100)
    out["T2 direction, 8s: forward passes received >100%, final-third recoveries <100%, ball losses <100%"] = (
        min(c["prog_received"], p["prog_received"]) > 100 and max(c["ft_recoveries"], p["ft_recoveries"]) < 100
        and max(c["losses"], p["losses"]) < 100)
    n_soc = 0
    for role, gg in ((6, g6), (8, g8)):
        for key, g in gg.items():
            means = {cn: np.mean([v for m, v in g.items() if CORNER_OF[role][m] == cn]) for cn in CORNERS}
            n_soc += min(means, key=means.get) == "social"
    out["T3 social is the widest corner for >=3 of 4 players"] = n_soc >= 3
    out["T3b ... for exactly 3"] = n_soc == 3
    return out


rows_f = {"baseline": {r: base_gap[r] for r in (6, 8)}}
for vname, kw in variants.items():
    d = {}
    for role in (6, 8):
        if "(6s)" in vname and role == 8:
            d[role] = base_gap[role]
        else:
            ids, _ = elite_ids(role, **kw)
            d[role] = gap_table(role, ids)
    rows_f[vname] = d
allc = {v: claims(d[6], d[8]) for v, d in rows_f.items()}
labels = list(next(iter(allc.values())).keys())
for lab in labels:
    res = " ".join(("ok " if allc[v][lab] else "NO ") + v.split()[0] for v in allc)
    print(f"  {lab}\n      {res}")


print("  detail (gap index, % of elite average) per variant:")
print("   " + "variant".ljust(11) + "6s: rec K/B   int K/B    fwd K/B    box K/B   | 8s: recv C/P   ftrec C/P   loss C/P")
for v, d in rows_f.items():
    k, b, c, p_ = d[6]["kobza"], d[6]["baldisimo"], d[8]["camargo"], d[8]["paton"]
    f = lambda a, b_: f"{a:4.0f}/{b_:<4.0f}"  # noqa: E731
    print("   " + v.split()[0].ljust(11) + f"    {f(k['recoveries'], b['recoveries'])} {f(k['interceptions'], b['interceptions'])} "
          f"{f(k['prog_passes'], b['prog_passes'])} {f(k['passes_into_box'], b['passes_into_box'])}  |    "
          f"{f(c['prog_received'], p_['prog_received'])}  {f(c['ft_recoveries'], p_['ft_recoveries'])}  {f(c['losses'], p_['losses'])}")
print("\n" + ("PROBLEMS FOUND: " + str(len(problems)) if problems else "NO ROW/WHEEL/PDF PROBLEMS"))
