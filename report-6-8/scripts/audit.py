"""Deep audit (run from report-6-8/:  REPORT_LANG=es python3 -I scripts/audit.py).
A row checksums | B wheels (20 per language: drawn numbers == CSV, not stale) | C PDF text vs HTML |
D sensitivity of the elite and the gap index | E robustness of the slide-8 conclusions."""
import glob
import html as _h
import os
import re
import subprocess
import sys
import tempfile

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import charts  # noqa: E402
import i18n  # noqa: E402
from spec import ADD_TO_POOL, CAVALRY, CORNERS, METRICS, SHOW_HOW_FAR_SLIDE, SHOW_SHAPE_SLIDE, WC_ELITE  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
LANG = i18n.LANG
problems = []


def flag(msg):
    problems.append(msg)
    print("  !!", msg)


# the pools used on the slides: raw pool + the players added to the role (spec.ADD_TO_POOL)
sc = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}
frames = sc

# ---------------------------------------------------------------------------------------------
print("A. ROW-LEVEL CHECKSUMS")
thr = {"wc": 270, "cpl": 900}
n_rows = n_ratio = 0
for (comp, role), df in frames.items():
    for _, r in df.iterrows():
        tag = f"{comp} pool{role} {r['name']}"
        cp = r["passes"] * r["pass_pct"] / 100
        if abs(cp - round(cp)) > r["passes"] * 0.00005 + 1e-6:
            flag(f"{tag}: passes {r['passes']} x {r['pass_pct']}% = {cp:.3f} not a whole number")
        for col, dm in {"aerial_pct": 120, "passes_into_duel_pct": 150, "duels_pct": 400}.items():
            p = r[col]
            if not any(abs(round(p * d / 100) / d * 100 - p) <= 0.0051 for d in range(1, dm + 1)):
                flag(f"{tag}: {col}={p} not a ratio of integers")
            n_ratio += 1
        for col in ("pass_pct", "passes_into_duel_pct", "duels_pct", "aerial_pct", "poss_involved_pct"):
            if not 0 <= r[col] <= 100:
                flag(f"{tag}: {col} out of range")
        if (r["mins"] < thr[comp] and r["id"] not in ADD_TO_POOL.get((comp, role), []) and r["id"] not in WC_ELITE.get(role, [])) or r["mins"] > r["matches"] * 125:
            flag(f"{tag}: minutes {r['mins']} / matches {r['matches']} inconsistent")
        n_rows += 1
print(f"  {n_rows} rows: pass-count checksum, {n_ratio} ratio checks, ranges and thresholds")

# ---------------------------------------------------------------------------------------------
print("\nB. WHEELS: drawn numbers == CSV, shipped SVG == fresh render")
import matplotlib.pyplot as plt  # noqa: E402

tmp = tempfile.mkdtemp()
charts.OUT = tmp
n_ok = 0
strip = lambda s_: re.sub(r"<dc:date>.*?</dc:date>", "", s_, flags=re.S)  # noqa: E731
for lang in ("es", "en"):
    kw = i18n.WHEEL_KW[lang]["card"]
    refs = charts.wheel_refs(sc)
    for set_name, items in charts.wheel_sets().items():
        for comp, role, pid in items:
            row = sc[(comp, role)][sc[(comp, role)]["id"] == pid].iloc[0]
            k = charts.wheel_key(comp, role, pid)
            plt.rcParams["svg.fonttype"] = "none"
            charts.wheel(row, role, f"live_{k}_{lang}.svg", lang=lang, ref=None, **kw)
            live = open(os.path.join(tmp, f"live_{k}_{lang}.svg"), encoding="utf-8").read()
            drawn = sorted(int(t) for t in re.findall(r">(\d{1,3})</text>", live))
            want = sorted([int(round(float(row[f"p_{m['key']}"]))) for m in METRICS[role]] + [int(round(float(row["composite"])))])
            if drawn != want:
                flag(f"wheel {k} {lang}: drawn {drawn} != {want}")
            plt.rcParams["svg.fonttype"] = "path"
            charts.wheel(row, role, f"fresh_{k}_{lang}.svg", lang=lang, ref=None, **kw)
            a = strip(open(os.path.join(tmp, f"fresh_{k}_{lang}.svg"), encoding="utf-8").read())
            b = strip(open(os.path.join(ROOT, "charts", f"wheel_{k}_{lang}.svg"), encoding="utf-8").read())
            if a != b:
                flag(f"wheel_{k}_{lang}.svg is stale")
            n_ok += 1
print(f"  {n_ok} wheels checked (20 cards x 1 language per loop; shared players counted per slide)")

# ---------------------------------------------------------------------------------------------
print(f"\nC. PDF TEXT vs HTML ({LANG})")
pdf = [f for f in glob.glob(os.path.join(ROOT, "*.pdf")) if (("_ES" in f) == (LANG == "es"))][0]
ptxt = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True).stdout
pages = ptxt.count("\f")
htxt = _h.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<style.*?</style>|<head>.*?</head>", " ", open(os.path.join(ROOT, f"report_{LANG}.html"), encoding="utf-8").read(), flags=re.S)))
rx = re.compile(i18n.token_regex(LANG))
tp, th = rx.findall(ptxt), rx.findall(htxt)
only_pdf = [t for t in sorted(set(tp) - set(th)) if t not in ("68", "0", "1")]  # '68' = giant 6 and 8 on the cover; '0','1' = letter-spaced "100"
only_html = [t for t in sorted(set(th) - set(tp)) if t != str(10 + int(SHOW_SHAPE_SLIDE) + int(SHOW_HOW_FAR_SLIDE))]  # the page total in the letter-spaced header is extracted as "1 1"
print(f"  pages: {pages}; numeric tokens PDF {len(tp)} vs HTML {len(th)}; only in PDF {only_pdf or 'none'}; only in HTML {only_html or 'none'}")
if pages != 10 + int(SHOW_SHAPE_SLIDE) + int(SHOW_HOW_FAR_SLIDE) or only_pdf or only_html:
    flag(f"PDF mismatch: pages={pages} {only_pdf} {only_html}")

# ---------------------------------------------------------------------------------------------
print("\nD. SENSITIVITY: the five elite players, leaving each one out in turn")


def vals(df, role):
    out = df.copy()
    for m in METRICS[role]:
        k = m["key"]
        out[f"v_{k}"] = out[k] / out["mins"] * 90 if m["kind"] == "per90" else out[k]
    return out


def gap_table(role, ids):
    wc = vals(frames[("wc", role)], role).set_index("id")
    cp = vals(frames[("cpl", role)], role).set_index("id")
    top_ids = list(pd.read_csv(os.path.join(D, f"cpl_comparators_{role}.csv"))["id"])
    out = {}
    for key, p in CAVALRY.items():
        if p["role"] != role:
            continue
        g = {}
        for m in METRICS[role]:
            e = wc.loc[ids, f"v_{m['key']}"].mean()
            v = cp.loc[p["id"], f"v_{m['key']}"]
            t = cp.loc[top_ids, f"v_{m['key']}"].mean()
            g[m["key"]] = e / v * 100 if m["invert"] else v / e * 100
            g["top_" + m["key"]] = e / t * 100 if m["invert"] else t / e * 100
        out[key] = g
    return out


names = {}
for r in (6, 8):
    names.update(frames[("wc", r)].set_index("id")["name"].to_dict())
base = {r: list(WC_ELITE[r]) for r in (6, 8)}
base_gap = {r: gap_table(r, base[r]) for r in (6, 8)}
rows_e = {"baseline": base_gap}
for pos in range(5):
    vname = f"L{pos + 1} without the {pos + 1}th of each list"
    print(f"\n  {vname}")
    d = {}
    for role in (6, 8):
        ids = [i for n_, i in enumerate(base[role]) if n_ != pos]
        g = gap_table(role, ids)
        d[role] = g
        dl = [f"{CAVALRY[k]['name'].split()[-1]} mean|Δ|={np.mean([abs(g[k][m['key']] - base_gap[role][k][m['key']]) for m in METRICS[role]]):.1f}pp" for k in g]
        print(f"   role {role}: -{names[base[role][pos]]} | " + "; ".join(dl))
    rows_e[vname] = d

# ---------------------------------------------------------------------------------------------
print("\nE. DO THE SLIDE-10 CONCLUSIONS SURVIVE (direction)?")
CORNER_OF = {r: {m["key"]: m["corner"] for m in METRICS[r]} for r in (6, 8)}


def claims(g6, g8):
    k, b, c, p = g6["kobza"], g6["baldisimo"], g8["camargo"], g8["paton"]
    out = {}
    out["Technical: 6s interceptions >=90%, forward passes <80%, Kobza box passes <60%; the other three CPL 6s below 80% on both"] = (
        min(k["interceptions"], b["interceptions"]) >= 90 and max(k["prog_passes"], b["prog_passes"]) < 80 and k["passes_into_box"] < 60
        and max(k["top_prog_passes"], k["top_passes_into_box"]) < 80)
    out["Technical: 8s receive more forward (Camargo >100%), forward passes >=80%, passes into the box <90%"] = (
        c["prog_received"] > 100 and min(c["prog_passes"], p["prog_passes"]) >= 80 and max(c["passes_into_box"], p["passes_into_box"]) < 90)
    out["Physical: recoveries and duels >=80% for all four; Camargo final-third recoveries <40%, Paton >=80% and the other three 8s >=70%"] = (
        min(k["recoveries"], b["recoveries"], c["recoveries"], p["recoveries"], k["duels_pct"], b["duels_pct"], c["duels_pct"], p["duels_pct"]) >= 80
        and c["ft_recoveries"] < 40 and p["ft_recoveries"] >= 80 and c["top_ft_recoveries"] >= 70)
    out["Mental: passing under pressure >=85% for all four; Kobza ball losses >=95%, Baldisimo and Camargo <80%"] = (
        min(k["passes_into_duel_pct"], b["passes_into_duel_pct"], c["passes_into_duel_pct"], p["passes_into_duel_pct"]) >= 85
        and k["losses"] >= 95 and max(b["losses"], c["losses"]) < 80)
    out["Connection: involved in fewer team moves (<90%) for all four"] = max(k["poss_involved_pct"], b["poss_involved_pct"], c["poss_involved_pct"], p["poss_involved_pct"]) < 90
    n_soc = 0
    for role, gg in ((6, g6), (8, g8)):
        for key, g in gg.items():
            means = {cn: np.mean([v for m, v in g.items() if not m.startswith("top_") and CORNER_OF[role][m] == cn]) for cn in CORNERS}
            n_soc += min(means, key=means.get) == "social"
    out["Connection: widest-gap corner for at least 3 of 4 players"] = n_soc >= 3
    return out


allc = {v: claims(d[6], d[8]) for v, d in rows_e.items()}
for lab in next(iter(allc.values())):
    print(f"  {lab}\n      " + " ".join(("ok " if allc[v][lab] else "NO ") + v.split()[0] for v in allc))
fails = [(lab, v) for lab in next(iter(allc.values())) for v in allc if not allc[v][lab]]
print(f"  conclusions x scenarios failing: {len(fails)} {fails or ''}")

print("  detail, gap index (% of elite average) per scenario:")
print("   scenario   6s: int K/B  fwd K/B  box K/B | other CPL 6s fwd/box | 8s: recv C/P  box C/P  ftrec C/P/others | losses K/B/C/P | press K/B/C/P")
for v, d in rows_e.items():
    k, b, c, p_ = d[6]["kobza"], d[6]["baldisimo"], d[8]["camargo"], d[8]["paton"]
    f2_ = lambda a, b_: f"{a:4.0f}/{b_:<4.0f}"  # noqa: E731
    print("   " + v.split()[0].ljust(9) + f"  {f2_(k['interceptions'], b['interceptions'])} {f2_(k['prog_passes'], b['prog_passes'])} {f2_(k['passes_into_box'], b['passes_into_box'])}"
          f" | {k['top_prog_passes']:4.0f}/{k['top_passes_into_box']:<4.0f}  |     {f2_(c['prog_received'], p_['prog_received'])} {f2_(c['passes_into_box'], p_['passes_into_box'])}"
          f" {c['ft_recoveries']:3.0f}/{p_['ft_recoveries']:3.0f}/{c['top_ft_recoveries']:3.0f} | {k['losses']:3.0f}/{b['losses']:3.0f}/{c['losses']:3.0f}/{p_['losses']:3.0f}"
          f" | {k['passes_into_duel_pct']:3.0f}/{b['passes_into_duel_pct']:3.0f}/{c['passes_into_duel_pct']:3.0f}/{p_['passes_into_duel_pct']:3.0f}")

print("\n" + (f"PROBLEMS FOUND: {len(problems)}" if problems else "NO ROW/WHEEL/PDF PROBLEMS"))
