"""Per-90, percentiles, composites, elite selection and gap index.

Reads  data/{wc,cpl}_pool{6,8}.csv  (raw SmrtStats season totals)
Writes data/scored_*.csv, data/elite_*.csv, data/gap_index.csv, data/cavalry_profile.csv
Run:   python3 -I scripts/analyze.py   (from report-6-8/)
"""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
from spec import (CAVALRY, CORNERS, CPL_TOP_N, ELITE_MIN_MINS, ELITE_N_EXTRA, EXCLUDE_ELITE,  # noqa: E402
                  METRICS, SMALL_SAMPLE_MINS, WC)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")


def load(comp, role):
    df = pd.read_csv(os.path.join(D, f"{comp}_pool{role}.csv"))
    assert df["id"].is_unique, f"duplicate ids in {comp} pool {role}"
    return df


def add_values(df, role):
    """Adds v_<key>: per-90 for counts, raw value for percentages."""
    out = df.copy()
    for m in METRICS[role]:
        k = m["key"]
        out[f"v_{k}"] = out[k] / out["mins"] * 90 if m["kind"] == "per90" else out[k]
    return out


def add_percentiles(df, role):
    """Percentile = (average ascending rank - 0.5) / N * 100, inside this pool only.
    Ball losses are inverted (fewer = higher percentile)."""
    out = df.copy()
    n = len(out)
    for m in METRICS[role]:
        k = m["key"]
        x = -out[f"v_{k}"] if m["invert"] else out[f"v_{k}"]
        out[f"p_{k}"] = (x.rank(method="average") - 0.5) / n * 100
    pcols = [f"p_{m['key']}" for m in METRICS[role]]
    out["composite"] = out[pcols].mean(axis=1)
    for c in CORNERS:
        cols = [f"p_{m['key']}" for m in METRICS[role] if m["corner"] == c]
        out[f"corner_{c}"] = out[cols].mean(axis=1)
    out["small_sample"] = out["mins"] < SMALL_SAMPLE_MINS
    return out


scored = {}
for comp in ("wc", "cpl"):
    for role in (6, 8):
        df = add_percentiles(add_values(load(comp, role), role), role)
        scored[(comp, role)] = df
        df.sort_values("composite", ascending=False).to_csv(
            os.path.join(D, f"scored_{comp}_pool{role}.csv"), index=False)
        print(f"{comp} pool {role}: n={len(df)}")

# ---- Elite selection ---------------------------------------------------------
elite = {}
anchor = {6: WC["rodri"], 8: WC["vitinha"]}
for role in (6, 8):
    wc = scored[("wc", role)]
    elig = wc[(wc["mins"] >= ELITE_MIN_MINS)
              & (~wc["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"], *EXCLUDE_ELITE]))]
    top = elig.sort_values("composite", ascending=False).head(ELITE_N_EXTRA[role])
    anc = wc[wc["id"] == anchor[role]]
    assert len(anc) == 1
    el = pd.concat([anc, top])
    el = el.assign(elite_role="anchor").copy()
    el.loc[el["id"].isin(top["id"]), "elite_role"] = "top"
    elite[role] = el
    el.to_csv(os.path.join(D, f"elite_{role}.csv"), index=False)
    print(f"\n=== World Cup pool {role}: composite ranking (>= {ELITE_MIN_MINS} min, excl. anchor + Lisandro) ===")
    print(elig.sort_values("composite", ascending=False)[
        ["name", "team", "mins", "composite"]].head(10).round(1).to_string(index=False))
    print(f"--- elite {role}:")
    print(el[["name", "team", "mins", "composite", "elite_role"]].round(1).to_string(index=False))

# ---- CPL comparators: best CPL players of the role (composite), besides the assigned Cavalry players ----
comps = {}
for role in (6, 8):
    cpl = scored[("cpl", role)]
    assigned = [p["id"] for p in CAVALRY.values() if p["role"] == role]
    top = cpl[~cpl["id"].isin(assigned)].sort_values("composite", ascending=False).head(CPL_TOP_N)
    comps[role] = top
    top.assign(role=role).to_csv(os.path.join(D, f"cpl_comparators_{role}.csv"), index=False)
    print(f"\n=== CPL pool {role}: best {CPL_TOP_N} besides the assigned Cavalry players ===")
    print(top[["name", "team", "mins", "composite"]].round(1).to_string(index=False))
    nxt = cpl[~cpl["id"].isin(assigned)].sort_values("composite", ascending=False).iloc[CPL_TOP_N]
    print(f"   next in line: {nxt['name']} ({nxt['team']}) {nxt['composite']:.1f}")

# ---- Elite mean values and gap index -------------------------------------------
rows = []
for key, p in CAVALRY.items():
    role = p["role"]
    cpl = scored[("cpl", role)]
    me = cpl[cpl["id"] == p["id"]]
    assert len(me) == 1, key
    me = me.iloc[0]
    assert me["team"] == "Cavalry FC", f"{key} is not Cavalry: {me['team']}"
    el = elite[role]
    for m in METRICS[role]:
        k = m["key"]
        elite_mean = el[f"v_{k}"].mean()
        val = me[f"v_{k}"]
        if m["invert"]:
            gap = elite_mean / val * 100 if val > 0 else np.nan
        else:
            gap = val / elite_mean * 100 if elite_mean > 0 else np.nan
        top_mean = comps[role][f"v_{k}"].mean()
        top_gap = elite_mean / top_mean * 100 if m["invert"] else top_mean / elite_mean * 100
        rodri_v = float(el[el["elite_role"] == "anchor"][f"v_{k}"].iloc[0])
        rows.append(dict(player=p["name"], key=key, role=role, mins=me["mins"], metric=k,
                         label=m["label"], corner=m["corner"], invert=m["invert"],
                         cpl_value=val, elite_mean=elite_mean, gap_index=gap,
                         cpl_percentile=me[f"p_{k}"], anchor_value=rodri_v,
                         cpl_top_mean=top_mean, cpl_top_gap=top_gap))
gap = pd.DataFrame(rows)
gap.to_csv(os.path.join(D, "gap_index.csv"), index=False)

prof = []
for key, p in CAVALRY.items():
    cpl = scored[("cpl", p["role"])]
    me = cpl[cpl["id"] == p["id"]].iloc[0]
    g = gap[gap["key"] == key]
    r = dict(player=p["name"], key=key, role=p["role"], mins=me["mins"], pool_n=len(cpl),
             composite=me["composite"], gap_overall=g["gap_index"].mean(),
             small_sample=bool(me["small_sample"]))
    for c in CORNERS:
        r[f"corner_{c}"] = me[f"corner_{c}"]
        r[f"gap_{c}"] = g[g["corner"] == c]["gap_index"].mean()
    prof.append(r)
prof = pd.DataFrame(prof)
prof.to_csv(os.path.join(D, "cavalry_profile.csv"), index=False)

pd.set_option("display.width", 220)
print("\n=== Cavalry profiles ===")
print(prof.round(1).to_string(index=False))
print("\n=== Gap index by metric ===")
for key in CAVALRY:
    g = gap[gap["key"] == key]
    print(f"\n{CAVALRY[key]['name']} (role {CAVALRY[key]['role']}, {int(g['mins'].iloc[0])} min)")
    print(g[["label", "corner", "cpl_value", "elite_mean", "gap_index", "cpl_percentile"]].round(1).to_string(index=False))
