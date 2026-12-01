"""Three ways to make the Cavalry-vs-World-Cup comparison tidier (all from SmrtStats, same provider in both leagues).

The elite groups are the coach's fixed lists (spec.WC_ELITE: five 6s and five 8s).

1. wc_rank.csv         where each Cavalry player's value would rank inside the World Cup pool of his role (percentile, losses inverted),
                       with the pool restricted to 270+ (the pool used on the wheels), 400+ and 600+ minutes.
2. gap_ranges.csv      the 'typical level' (median of the 12 gap indices against the elite) with the five players, and leaving each of the five
                       out in turn (5 scenarios + baseline) -> min and max.
3. gap_adjusted.csv    the gap index after adjusting the volume measures to a 50 % share of the ball
                       (ball measures x 50 / team possession %, defensive measures x 50 / (100 - team possession %)).
Run: python3 -I scripts/robust.py
"""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import CAVALRY, ELITE_TEAM, METRICS, WC_ELITE  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
BALL = {"passes", "prog_passes", "halfspace_prog", "passes_into_box", "key_passes", "prog_received", "losses"}
DEF = {"interceptions", "recoveries", "ft_recoveries"}


def vals(df, role):
    out = df.copy()
    for m in METRICS[role]:
        k = m["key"]
        out[f"v_{k}"] = out[k] / out["mins"] * 90 if m["kind"] == "per90" else out[k]
    return out


# the scored pools already hold the players the coach added to each role pool (spec.ADD_TO_POOL)
frames = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}


def gaps(role, ids, adjust=None):
    """gap index (% of the elite level) of each Cavalry player of the role; adjust = {id: possession %} for the elite and {'cav': possession %}"""
    wc = vals(frames[("wc", role)], role).set_index("id")
    cp = vals(frames[("cpl", role)], role).set_index("id")
    out = {}
    for key, p in CAVALRY.items():
        if p["role"] != role:
            continue
        g = {}
        for m in METRICS[role]:
            k = m["key"]
            ev = wc.loc[ids, f"v_{k}"].copy()
            v = cp.loc[p["id"], f"v_{k}"]
            if adjust is not None and k in BALL | DEF:
                if k in BALL:
                    ev = ev * np.array([50 / adjust[i] for i in ids])
                    v = v * 50 / adjust["cav"]
                else:
                    ev = ev * np.array([50 / (100 - adjust[i]) for i in ids])
                    v = v * 50 / (100 - adjust["cav"])
            e = ev.mean()
            g[k] = e / v * 100 if m["invert"] else v / e * 100
        out[key] = g
    return out


def build():
    # ---- 1. ranking inside the World Cup pool
    rows = []
    for key, p in CAVALRY.items():
        role = p["role"]
        wc = vals(frames[("wc", role)], role)
        cp = vals(frames[("cpl", role)], role).set_index("id")
        for m in METRICS[role]:
            k = m["key"]
            v = cp.loc[p["id"], f"v_{k}"]
            r = {"key": key, "role": role, "metric": k, "corner": m["corner"], "cpl_value": v}
            for thr in (270, 400, 600):
                x = wc[wc["mins"] >= thr][f"v_{k}"].values
                pct = ((x < v).sum() + 0.5 * (x == v).sum()) / len(x) * 100
                r[f"pool{thr}_n"] = len(x)
                r[f"pct_{thr}"] = 100 - pct if m["invert"] else pct
            rows.append(r)
    rk = pd.DataFrame(rows)
    rk.to_csv(os.path.join(D, "wc_rank.csv"), index=False)
    # ---- 2. typical level with the five and leaving each one out
    names = {}
    for r in (6, 8):
        names.update(frames[("wc", r)].set_index("id")["name"].to_dict())
    res = {k: {} for k in CAVALRY}
    for role in (6, 8):
        base = WC_ELITE[role]
        scen = {"baseline": base}
        for i in base:
            scen["without " + names[i]] = [x for x in base if x != i]
        for vname, ids in scen.items():
            for key, g in gaps(role, ids).items():
                res[key][vname] = float(np.median(list(g.values())))
    out = pd.DataFrame([{"key": k, "typical_baseline": v["baseline"], "typical_min": min(v.values()), "typical_max": max(v.values()),
                         "scenarios": len(v), "scenario_min": min(v, key=v.get), "scenario_max": max(v, key=v.get)} for k, v in res.items()])
    out.to_csv(os.path.join(D, "gap_ranges.csv"), index=False)
    # ---- 3. adjusted to a 50 % share of the ball
    raw = pd.read_csv(os.path.join(D, "raw_team_style.csv")).set_index("team")["poss_pct_mean"]
    adj_rows = []
    for role in (6, 8):
        base_ids = WC_ELITE[role]
        adjust = {i: float(raw[ELITE_TEAM[i]]) for i in base_ids}
        adjust["cav"] = float(raw["Cavalry FC"])
        g0, g1 = gaps(role, base_ids), gaps(role, base_ids, adjust)
        for key in g0:
            for m in METRICS[role]:
                k = m["key"]
                adj_rows.append({"key": key, "role": role, "metric": k, "volume": k in BALL | DEF, "gap_raw": g0[key][k], "gap_adjusted": g1[key][k]})
    pd.DataFrame(adj_rows).to_csv(os.path.join(D, "gap_adjusted.csv"), index=False)
    return rk, out, pd.DataFrame(adj_rows)


if __name__ == "__main__":
    rk, rg, ad = build()
    t = rk.groupby("key")[["pct_270", "pct_400", "pct_600"]].median().round(1)
    print(t.to_string()); print(rg.round(1).to_string())
    v = ad[ad["volume"]].pivot(index="metric", columns="key", values=["gap_raw", "gap_adjusted"]).round(0)
    print(v.to_string())
