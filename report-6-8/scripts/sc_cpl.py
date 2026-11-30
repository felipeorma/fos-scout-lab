"""CPL 2026 physical tracking of the four Cavalry players from the SkillCorner API (credentials injected by the environment's network proxy).

Writes (data/, git-ignored): sc_cpl_physical.json (raw response), sc_cavalry_physical.csv
Columns used: total distance and high-intensity distance (> 20 km/h = high-speed running 20-25 + sprinting > 25) per 90 minutes,
the same thresholds as FIFA's zones 4 and 5. Counts of efforts and top speed are kept in the CSV but NOT compared with FIFA (different definitions).
Run: python3 -I scripts/sc_cpl.py
"""
import csv
import datetime as dt
import json
import os
import subprocess
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
EDITION = 1370  # CAN - Canadian Premier League - 2026
PLAYERS = {"kobza": (734166, "Eryk Kobza"), "baldisimo": (36569, "Michael Baldisimo"), "camargo": (458788, "Sergio Andres Camargo"), "paton": (29307, "Harry Paton")}


def main():
    q = urllib.parse.urlencode({"competition_edition": EDITION, "possession": "all", "playing_time__gte": 60, "data_version": 3,
                                "page_size": 2000, "average_per": "p90", "group_by": "player,team,season"})
    raw = subprocess.run(["curl", "-sS", "-m", "120", "--fail", f"https://skillcorner.com/api/physical/?{q}"], capture_output=True, check=True).stdout
    data = json.loads(raw)
    json.dump(data, open(os.path.join(D, "sc_cpl_physical.json"), "w"))
    rows = {r["player_id"]: r for r in data["results"]}
    with open(os.path.join(D, "sc_cavalry_physical.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["key", "sc_player_id", "sc_name", "team", "birthdate", "tracked_matches", "minutes_per_match", "dist_km_per90", "fast_m_per90", "hi_count_per90", "psv99"])
        for key, (pid, nm) in PLAYERS.items():
            r = rows[pid]
            assert r["team_name"] == "Cavalry FC" and r["player_name"] == nm, (key, r["team_name"], r["player_name"])
            w.writerow([key, pid, nm, r["team_name"], r["player_birthdate"], r["count_match"], r["minutes_full_all"],
                        r["total_distance_full_all_p90"] / 1000, r["hi_distance_full_all_p90"], r["hi_count_full_all_p90"], r["psv99"]])
    print("league players:", len(rows), "edition", EDITION, dt.date.today())


if __name__ == "__main__":
    main()
