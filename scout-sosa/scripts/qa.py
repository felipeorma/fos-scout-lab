"""Independent check of the numbers in report.html: recomputed in plain Python from the CSVs (not from build.py) and looked up in the page text.
Run from scout-sosa/:  python3 -I scripts/qa.py"""
import csv
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")


def rd(n):
    with open(os.path.join(D, n), newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def es(v, d=0):
    s = f"{v:,.{d}f}"
    return s.replace(",", "§").replace(".", ",").replace("§", ".")


text = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<style.*?</style>|<head>.*?</head>", " ", open(os.path.join(ROOT, "report.html"), encoding="utf-8").read(), flags=re.S)))
S = {(r["scope"], r["metric"]): float(r["value"]) for r in rd("sosa_season.csv")}
M = rd("tachira_matches.csv")
liga = [r for r in M if r["comp"] == "L"]; lib = [r for r in M if r["comp"] == "C"]
bad = 0

# ---- 1. the match transcription against the totals SmrtStats returned (done in data/make_data.py as asserts) is repeated here on the sums
tot = dict(gf=66, ga=39, shots=584, passes=13247, long_passes=1948, attacks=518, positional=262, quick=232, ft_rec=194)
for k, v in tot.items():
    s = sum(int(r[k]) for r in liga)
    ok = s == v
    bad += 0 if ok else 1
    print(f"  Liga {k}: {s} vs SmrtStats {v} {'OK' if ok else 'MISMATCH'}")
print(f"  Liga possession mean {sum(float(r['poss']) for r in liga) / len(liga):.2f} vs 51.09; Libertadores {sum(float(r['poss']) for r in lib) / len(lib):.2f} vs 41.65")

# ---- 2. the numbers of the page
w = sum(1 for r in liga if int(r["gf"]) > int(r["ga"])); dr = sum(1 for r in liga if int(r["gf"]) == int(r["ga"])); lo = len(liga) - w - dr
liga_sorted = sorted(liga, key=lambda r: r["date"]); last10 = liga_sorted[-10:]
w10 = sum(1 for r in last10 if int(r["gf"]) > int(r["ga"])); d10 = sum(1 for r in last10 if int(r["gf"]) == int(r["ga"]))
pts = lambda rows: sum(3 if int(r["gf"]) > int(r["ga"]) else (1 if int(r["gf"]) == int(r["ga"]) else 0) for r in rows)  # noqa: E731
hi = [r for r in liga if float(r["poss"]) >= 50]; low = [r for r in liga if float(r["poss"]) < 50]
home = [r for r in liga if r["venue"] == "H"]; away = [r for r in liga if r["venue"] == "A"]
rec = lambda rows: (sum(1 for r in rows if int(r["gf"]) > int(r["ga"])), sum(1 for r in rows if int(r["gf"]) == int(r["ga"])), sum(1 for r in rows if int(r["gf"]) < int(r["ga"])))  # noqa: E731
mins, ga_t = S[("liga", "mins")], 39
exp = {
    "record": f"{w}-{dr}-{lo}", "last10": f"{w10} victorias y {d10} empate", "goal share": f"{es((S[('liga','goals')] + S[('liga','assists')]) / 66 * 100)}%",
    "G+A": f"{es(S[('liga','goals')] + S[('liga','assists')])} de los 66", "minutes per contribution": f"{es(mins / (S[('liga','goals')] + S[('liga','assists')]))} minutos",
    "assists/90": es(S[("liga", "assists")] / mins * 90, 2), "goals/90": es(S[("liga", "goals")] / mins * 90, 2), "G+A/90": es((S[("liga", "goals")] + S[("liga", "assists")]) / mins * 90, 2),
    "key passes/90": es(S[("liga", "key_passes")] / mins * 90, 2), "box passes/90": es(S[("liga", "passes_into_box")] / mins * 90, 2), "prog passes/90": es(S[("liga", "prog_passes")] / mins * 90, 1),
    "prog received/90": es(S[("liga", "prog_received")] / mins * 90, 1), "crosses/90": es(S[("liga", "crosses")] / mins * 90, 2), "dribbles/90": es(S[("liga", "dribbles_ok")] / mins * 90, 2),
    "recoveries/90": es(S[("liga", "recoveries")] / mins * 90, 2), "losses/90": es(S[("liga", "losses")] / mins * 90, 2), "fouls suffered/90": es(S[("liga", "fouls_suffered")] / mins * 90, 2),
    "shots/90": es(S[("liga", "shots")] / mins * 90, 1), "on target %": f"{es(S[('liga','shots_on_target')] / S[('liga','shots')] * 100)}%", "conversion": f"{es(S[('liga','goals')] / S[('liga','shots')] * 100)}%",
    "free kicks": f"{es(S[('all','shots_free_kick')])} de sus {es(S[('all','shots')])} tiros", "free kick %": f"{es(S[('all','shots_free_kick')] / S[('all','shots')] * 100)}%",
    "cross accuracy": f"{es(S[('liga','crosses_ok')] / S[('liga','crosses')] * 100, 1)}%", "mins/match": f"{es(S[('liga','mins')] / S[('liga','matches')])} min por partido",
    "pts hi": es(pts(hi) / len(hi), 2), "pts low": es(pts(low) / len(low), 2), "home": f"{rec(home)[0]} victorias, {rec(home)[1]} empates y {rec(home)[2]} derrotas", "away": f"{rec(away)[0]}-{rec(away)[1]}-{rec(away)[2]}",
    "home shots": es(sum(int(r["shots"]) for r in home) / len(home), 1), "away shots": es(sum(int(r["shots"]) for r in away) / len(away), 1),
    "home poss": es(sum(float(r["poss"]) for r in home) / len(home)), "away poss": es(sum(float(r["poss"]) for r in away) / len(away)),
    "shots/match": es(sum(int(r["shots"]) for r in liga) / len(liga), 1), "team conversion": f"{es(66 / sum(int(r['shots']) for r in liga) * 100)}%", "GA/match": es(39 / len(liga), 2),
    "clean sheets": f"{sum(1 for r in liga if int(r['ga']) == 0)} partidos sin recibir gol", "long/match": es(sum(int(r["long_passes"]) for r in liga) / len(liga)),
    "long %": f"{es(sum(int(r['long_passes']) for r in liga) / sum(int(r['passes']) for r in liga) * 100, 1)}%", "positional %": f"{es(262 / 518 * 100)}%", "quick %": f"{es(232 / 518 * 100)}%",
    "PPDA": es(sum(int(r["ppda_opp"]) for r in liga) / sum(int(r["ppda_def"]) for r in liga), 1), "ft rec": es(sum(int(r["ft_rec"]) for r in liga) / len(liga), 1),
    "possession": f"{es(sum(float(r['poss']) for r in liga) / len(liga))}%", "Libertadores": f"{len(lib)} partidos ({sum(1 for r in lib if int(r['gf']) > int(r['ga']))} victorias, {sum(1 for r in lib if int(r['gf']) < int(r['ga']))} derrotas) con {es(sum(float(r['poss']) for r in lib) / len(lib))}% de balón",
    "assist x teammate": f"{es(13 / 5, 1)} veces más", "assist every": f"{es(mins / 13)} minutos", "passes %": f"{es(S[('liga','passes_ok')] / S[('liga','passes')] * 100, 1)}%",
}
SK = {r["metric"]: float(r["value"]) for r in rd("sk_misc.csv")}
exp.update({"SKore season": es(SK["skore_season_clausura"], 2), "SKore league average": es(SK["skore_league_average"], 2), "SKore best of last 5": es(max(float(r["skore"]) for r in rd("sk_skore.csv")), 2),
            "SKore worst of last 5": es(min(float(r["skore"]) for r in rd("sk_skore.csv")), 2), "progressive events": es(SK["events"]), "completed": es(SK["passes_completed"]), "accuracy": f"{es(SK['passes_completed'] / SK['passes'] * 100)}%",
            "into box": es(SK["into_box"]), "xT": es(SK["xt_generated"], 2)})
org = rd("sk_origin.csv")
assert sum(int(r["passes"]) for r in org) == SK["passes"] and sum(int(r["completed"]) for r in org) == SK["passes_completed"]
assert all(round(int(r["completed"]) / int(r["passes"]) * 100) == int(r["pct"]) for r in org)
for k, v in exp.items():
    ok = v in text
    bad += 0 if ok else 1
    print(f"  {'OK ' if ok else 'MISSING'} {k}: «{v}»")

# ---- 3. any other number on the page must be one of the known ones (page numbers, rank positions, and the raw totals typed in the CSV)
known = {es(v, d) for v in list(S.values()) + list(SK.values()) for d in (0, 1, 2)} | {es(float(r[c]), d) for r in rd("sk_similar.csv") for c in ("pct", "skore", "age") if r[c] for d in (0, 2)} | {es(float(r[c])) for r in org for c in ("passes", "completed", "pct")} | {es(float(r["skore"]), 2) for r in rd("sk_skore.csv")} | {"6", "7"} | {es(float(r["players_at_or_above"])) for r in rd("liga_ranks.csv")} | {"1", "2", "3", "4", "5", "2026", "38", "37", "234", "900", "66", "31", "29", "101", "0,24", "1,66", "10", "20", "18", "50", "42"}
toks = set(re.findall(r"\d[\d.]*(?:,\d+)?", text))
unknown = sorted(t for t in toks if t.rstrip(".") not in known)
print(f"  numeric tokens not among the recorded ones (review by eye): {unknown}")
print("\n" + (f"PROBLEMS: {bad}" if bad else "ALL CHECKS PASSED"))
sys.exit(1 if bad else 0)
