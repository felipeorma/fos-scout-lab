"""CPL 2026 team 'shape' proxies from StatsBomb events (no tracking: only the player who acts has a location).

Per match, team, phase and position group it stores how many located events there are and the sum of x and y (metres).
  phase 'def': defensive actions (Pressure, Interception, Block, Ball Recovery, Clearance, Foul Committed, Duel/Tackle)
  phase 'att': touches on the ball (Ball Receipt*, Pass, Carry)
  group  DEF = backs / centre-backs / wing-backs, MID = midfielders, FWD = wingers / forwards / strikers (goalkeepers excluded)
Output: data/sb_cpl_shape.csv   Run: python3 -I scripts/sb_shape.py
"""
import csv
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
YD = 0.9144
DEF_TYPES = {"Pressure", "Interception", "Block", "Ball Recovery", "Clearance", "Foul Committed"}
ATT_TYPES = {"Ball Receipt*", "Pass", "Carry"}


def group(pos):
    if pos == "Goalkeeper":
        return None
    if "Back" in pos:
        return "DEF"
    if "Midfield" in pos:
        return "MID"
    if "Wing" in pos or "Forward" in pos or "Striker" in pos:
        return "FWD"
    return None


def one(m):
    r = subprocess.run(["curl", "-sS", "-m", "240", "--fail", f"https://data.statsbomb.com/api/v8/events/{m['match_id']}"], capture_output=True, check=True)
    acc = {}
    for e in json.loads(r.stdout):
        loc = e.get("location")
        if not loc or "position" not in e:
            continue
        t = e["type"]["name"]
        if t in DEF_TYPES or (t == "Duel" and e.get("duel", {}).get("type", {}).get("name") == "Tackle"):
            ph = "def"
        elif t in ATT_TYPES:
            ph = "att"
        else:
            continue
        g = group(e["position"]["name"])
        if g is None:
            continue
        a = acc.setdefault((e["team"]["name"], ph, g), [0, 0.0, 0.0])
        a[0] += 1
        a[1] += loc[0] * YD
        a[2] += loc[1] * YD
    return [(m["match_id"], m["match_date"], *k, *v) for k, v in acc.items()]


def main():
    ms = json.load(open(os.path.join(D, "sb_cpl_matches.json")))
    played = [m for m in ms if m.get("match_status") == "available"]
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(one, played))
    with open(os.path.join(D, "sb_cpl_shape.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["match_id", "date", "team", "phase", "group", "n", "sum_x_m", "sum_y_m"])
        for rows in res:
            w.writerows(rows)
    print("done", len(played))


if __name__ == "__main__":
    main()
