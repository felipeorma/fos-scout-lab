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
from spec import CAVALRY, CORNERS, ELITE_MIN_MINS, ELITE_N_EXTRA, EXCLUDE_ELITE, METRICS, SHOW_HOW_FAR_SLIDE, SHOW_SHAPE_SLIDE, WC  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
LANG = i18n.LANG
problems = []


def flag(msg):
    problems.append(msg)
    print("  !!", msg)


frames = {(c, r): pd.read_csv(os.path.join(D, f"{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}
sc = {k: pd.read_csv(os.path.join(D, f"scored_{k[0]}_pool{k[1]}.csv")) for k in frames}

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
        if r["mins"] < thr[comp] or r["mins"] > r["matches"] * 125:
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
print(f"  {n_ok} wheels checked (20 players x 2 languages... shared players counted per slide)")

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
    elig = pool[(pool["mins"] >= min_mins) & (~pool["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"], *EXCLUDE_ELITE]))]
    top = elig.sort_values("comp", ascending=False)
    n_extra = n_extra or ELITE_N_EXTRA[role]
    return [anchor] + list(top["id"].head(n_extra)), top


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
print("  Margin at the cut-off (composite, 400+ min, anchor and Lisandro excluded):")
for role in (6, 8):
    _, top = elite_ids(role)
    nx = ELITE_N_EXTRA[role]
    print(f"   role {role}: " + "; ".join(f"{i+1}. {r['name']} {r['comp']:.1f}" for i, (_, r) in enumerate(top.head(nx + 2).iterrows()))
          + f"  -> margin after #{nx}: {top['comp'].iloc[nx-1] - top['comp'].iloc[nx]:.2f}")
base = {r: elite_ids(r)[0] for r in (6, 8)}
base_gap = {r: gap_table(r, base[r]) for r in (6, 8)}
variants = {
    "V0 only 3 others for the 6s (Rodri + 3)": dict(n_extra=3),
    "V1 pool without Lisandro Martinez (6s)": dict(pool_excl=[WC["lisandro"]]),
    "V2 composite without aerial duels % (6s)": dict(drop=["aerial_pct"]),
    "V3 composite without ball losses": dict(drop=["losses"]),
    "V4 elite needs 600+ min": dict(min_mins=600),
    "V5 elite needs 270+ min": dict(min_mins=270),
    "V6 composite without any % metric": dict(drop=["pass_pct", "duels_pct", "aerial_pct", "passes_into_duel_pct", "poss_involved_pct"]),
}
rows_e = {"baseline": base_gap}
for vname, kw in variants.items():
    print(f"\n  {vname}")
    d = {}
    for role in (6, 8):
        if "(6s)" in vname and role == 8 or "for the 6s" in vname and role == 8:
            d[role] = base_gap[role]
            continue
        ids, _ = elite_ids(role, **kw)
        g = gap_table(role, ids)
        d[role] = g
        added = [names[i] for i in ids if i not in base[role]]
        removed = [names[i] for i in base[role] if i not in ids]
        dl = [f"{CAVALRY[k]['name'].split()[-1]} mean|Δ|={np.mean([abs(g[k][m['key']] - base_gap[role][k][m['key']]) for m in METRICS[role]]):.1f}pp" for k in g]
        print(f"   role {role}: +{added or '-'} / -{removed or '-'} | " + "; ".join(dl))
    rows_e[vname] = d

# ---------------------------------------------------------------------------------------------
print("\nE. DO THE SLIDE-8 CONCLUSIONS SURVIVE (direction)?")
CORNER_OF = {r: {m["key"]: m["corner"] for m in METRICS[r]} for r in (6, 8)}


def claims(g6, g8):
    k, b, c, p = g6["kobza"], g6["baldisimo"], g8["camargo"], g8["paton"]
    out = {}
    out["Technical: 6s interceptions >=90% (like the elite), forward & box passes <100%; CPL-best 6s clearly above both"] = (
        min(k["interceptions"], b["interceptions"]) >= 90 and max(k["prog_passes"], b["prog_passes"], k["passes_into_box"], b["passes_into_box"]) < 100
        and k["top_prog_passes"] > max(k["prog_passes"], b["prog_passes"]) + 20 and k["top_passes_into_box"] > max(k["passes_into_box"], b["passes_into_box"]) + 20)
    out["Technical: 8s receive more forward (>100%) but make fewer passes into the box (<100%)"] = (
        min(c["prog_received"], p["prog_received"]) > 100 and max(c["passes_into_box"], p["passes_into_box"]) < 100)
    out["Physical: recoveries >=85% for all four; 8s final-third recoveries <100% (and CPL-best 8s too)"] = (
        min(k["recoveries"], b["recoveries"], c["recoveries"], p["recoveries"]) >= 85
        and max(c["ft_recoveries"], p["ft_recoveries"], c["top_ft_recoveries"]) < 100)
    out["Mental: ball losses <100% for all four; passing under pressure 6s >=90%, 8s <100%"] = (
        max(k["losses"], b["losses"], c["losses"], p["losses"]) < 100
        and min(k["passes_into_duel_pct"], b["passes_into_duel_pct"]) >= 90 and max(c["passes_into_duel_pct"], p["passes_into_duel_pct"]) < 100)
    n_soc = 0
    for role, gg in ((6, g6), (8, g8)):
        for key, g in gg.items():
            means = {cn: np.mean([v for m, v in g.items() if not m.startswith("top_") and CORNER_OF[role][m] == cn]) for cn in CORNERS}
            n_soc += min(means, key=means.get) == "social"
    out["Social: widest gap corner for at least 3 of 4 players"] = n_soc >= 3
    return out


allc = {v: claims(d[6], d[8]) for v, d in rows_e.items()}
for lab in next(iter(allc.values())):
    print(f"  {lab}\n      " + " ".join(("ok " if allc[v][lab] else "NO ") + v.split()[0] for v in allc))
fails = [(lab, v) for lab in next(iter(allc.values())) for v in allc if not allc[v][lab]]
print(f"  conclusions x scenarios failing: {len(fails)} {fails or ''}")

print("  detail, gap index (% of elite average) per scenario:")
print("   scenario   6s: int K/B  fwd K/B  box K/B | CPL-top fwd/box | 8s: recv C/P  box C/P  ftrec C/P/top | losses K/B/C/P | press K/B/C/P")
for v, d in rows_e.items():
    k, b, c, p_ = d[6]["kobza"], d[6]["baldisimo"], d[8]["camargo"], d[8]["paton"]
    f2_ = lambda a, b_: f"{a:4.0f}/{b_:<4.0f}"  # noqa: E731
    print("   " + v.split()[0].ljust(9) + f"  {f2_(k['interceptions'], b['interceptions'])} {f2_(k['prog_passes'], b['prog_passes'])} {f2_(k['passes_into_box'], b['passes_into_box'])}"
          f" | {k['top_prog_passes']:4.0f}/{k['top_passes_into_box']:<4.0f}  |     {f2_(c['prog_received'], p_['prog_received'])} {f2_(c['passes_into_box'], p_['passes_into_box'])}"
          f" {c['ft_recoveries']:3.0f}/{p_['ft_recoveries']:3.0f}/{c['top_ft_recoveries']:3.0f} | {k['losses']:3.0f}/{b['losses']:3.0f}/{c['losses']:3.0f}/{p_['losses']:3.0f}"
          f" | {k['passes_into_duel_pct']:3.0f}/{b['passes_into_duel_pct']:3.0f}/{c['passes_into_duel_pct']:3.0f}/{p_['passes_into_duel_pct']:3.0f}")

print("\n" + (f"PROBLEMS FOUND: {len(problems)}" if problems else "NO ROW/WHEEL/PDF PROBLEMS"))
