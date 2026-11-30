"""Three ways to make the Cavalry-vs-World-Cup comparison tidier (all from SmrtStats, same provider in both leagues).

1. wc_rank.csv         where each Cavalry player's value would rank inside the World Cup pool of his role (percentile, losses inverted),
                       with the pool restricted to 270+ (the pool used on the wheels), 400+ and 600+ minutes.
2. gap_ranges.csv      the 'typical level' (median of the 12 gap indices against the elite) under the baseline elite and 7 other reasonable
                       definitions of the elite (the same ones used by scripts/audit.py) -> min and max.
3. gap_adjusted.csv    the gap index after adjusting the volume measures to a 50 % share of the ball
                       (ball measures x 50 / team possession %, defensive measures x 50 / (100 - team possession %)).
Run: python3 -I scripts/robust.py
"""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import CAVALRY, ELITE_MIN_MINS, ELITE_N_EXTRA, EXCLUDE_ELITE, METRICS, WC  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
BALL = {"passes", "prog_passes", "halfspace_prog", "passes_into_box", "key_passes", "prog_received", "losses"}
DEF = {"interceptions", "recoveries", "ft_recoveries"}
ELITE_TEAM = {"Rodri": "Spain", "Leandro Paredes": "Argentina", "Joshua Kimmich": "Germany", "Sander Berge": "Norway", "Granit Xhaka": "Switzerland",
              "Vitinha": "Portugal", "Pedri": "Spain", "Stephen Eustaquio": "Canada", "Elliot Anderson": "England"}


def vals(df, role):
    out = df.copy()
    for m in METRICS[role]:
        k = m["key"]
        out[f"v_{k}"] = out[k] / out["mins"] * 90 if m["kind"] == "per90" else out[k]
    return out


frames = {(c, r): pd.read_csv(os.path.join(D, f"{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}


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
    return [anchor] + list(top["id"].head(n_extra or ELITE_N_EXTRA[role]))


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
    # ---- 2. typical level under 8 definitions of the elite
    variants = {
        "baseline": {},
        "V0 only 3 others for the 6s": dict(n_extra=3),
        "V1 pool without Lisandro Martinez (6s)": dict(pool_excl=[WC["lisandro"]]),
        "V2 composite without aerial duels % (6s)": dict(drop=["aerial_pct"]),
        "V3 composite without ball losses": dict(drop=["losses"]),
        "V4 elite needs 600+ min": dict(min_mins=600),
        "V5 elite needs 270+ min": dict(min_mins=270),
        "V6 composite without any % metric": dict(drop=["pass_pct", "duels_pct", "aerial_pct", "passes_into_duel_pct", "poss_involved_pct"]),
    }
    res = {k: {} for k in CAVALRY}
    for vname, kw in variants.items():
        for role in (6, 8):
            if ("(6s)" in vname or "for the 6s" in vname) and role == 8:
                kw_ = {}
            else:
                kw_ = kw
            ids = elite_ids(role, **kw_)
            for key, g in gaps(role, ids).items():
                res[key][vname] = float(np.median(list(g.values())))
    out = pd.DataFrame([{"key": k, "typical_baseline": v["baseline"], "typical_min": min(v.values()), "typical_max": max(v.values()),
                         "scenarios": len(v), "scenario_min": min(v, key=v.get), "scenario_max": max(v, key=v.get)} for k, v in res.items()])
    out.to_csv(os.path.join(D, "gap_ranges.csv"), index=False)
    # ---- 3. adjusted to a 50 % share of the ball
    raw = pd.read_csv(os.path.join(D, "raw_team_style.csv")).set_index("team")["poss_pct_mean"]
    names = {}
    for r in (6, 8):
        names.update(frames[("wc", r)].set_index("id")["name"].to_dict())
    adj_rows = []
    for role in (6, 8):
        base_ids = elite_ids(role)
        adjust = {i: float(raw[ELITE_TEAM[names[i]]]) for i in base_ids}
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
