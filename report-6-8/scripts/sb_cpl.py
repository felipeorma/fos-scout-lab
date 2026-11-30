"""CPL 2026 team style from the StatsBomb API (credentials are injected by the environment's network proxy; nothing is stored here).

Writes, under data/ (git-ignored, licensed data):
  sb_cpl_team_stats.json    raw response of /api/v2/competitions/303/seasons/316/team-stats
  sb_cpl_matches.json       raw match list
  sb_cpl_def_actions.csv    per match and team: number of defensive actions and mean / std of their x (metres from own goal)
Defensive actions = Pressure, Interception, Block, Ball Recovery, Clearance, Foul Committed, Duel/Tackle (StatsBomb pitch 120 x 80 yards -> metres x 0.9144).
Run: python3 -I scripts/sb_cpl.py
"""
import csv
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
COMP, SEASON = 303, 316  # Canadian Premier League 2026
YD = 0.9144
DEF_TYPES = {"Pressure", "Interception", "Block", "Ball Recovery", "Clearance", "Foul Committed"}


def get(url):
    r = subprocess.run(["curl", "-sS", "-m", "240", "--fail", url], capture_output=True, check=True)
    return json.loads(r.stdout)


def one_match(m):
    ev = get(f"https://data.statsbomb.com/api/v8/events/{m['match_id']}")
    out = {}
    for e in ev:
        t = e["type"]["name"]
        if not e.get("location"):
            continue
        if t in DEF_TYPES or (t == "Duel" and e.get("duel", {}).get("type", {}).get("name") == "Tackle"):
            out.setdefault(e["team"]["name"], []).append(e["location"][0] * YD)
    rows = []
    for team, xs in out.items():
        n = len(xs)
        mean = sum(xs) / n
        sd = (sum((x - mean) ** 2 for x in xs) / n) ** 0.5
        rows.append((m["match_id"], team, n, mean, sd, sum(xs)))
    return rows


def main():
    ts = get(f"https://data.statsbomb.com/api/v2/competitions/{COMP}/seasons/{SEASON}/team-stats")
    json.dump(ts, open(os.path.join(D, "sb_cpl_team_stats.json"), "w"))
    ms = get(f"https://data.statsbomb.com/api/v6/competitions/{COMP}/seasons/{SEASON}/matches")
    json.dump(ms, open(os.path.join(D, "sb_cpl_matches.json"), "w"))
    played = [m for m in ms if m.get("match_status") == "available"]
    print(len(played), "matches")
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(one_match, played))
    with open(os.path.join(D, "sb_cpl_def_actions.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["match_id", "team", "n_def_actions", "mean_x_m", "std_x_m", "sum_x_m"])
        for rows in res:
            w.writerows(rows)
    print("done")


if __name__ == "__main__":
    main()
