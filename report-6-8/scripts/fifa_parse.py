"""FIFA World Cup 2026 post-match summary reports (PMSR, Training Centre) -> tracking-based team shape and player physical data.

Input : data/fifa/PMSR-*.pdf  (downloaded from https://www.fifatrainingcentre.com/en/fifa-world-cup-2026/match-report-hub*.php)
Output: data/fifa_team_shape.csv     match, team, kind (in|def), phase, width_m, length_m, line_height_m
        data/fifa_phases.csv         match, team, phase, pct   (share of the match in each phase of play)
        data/fifa_player_physical.csv match, team, shirt, player, total_m, z1_m..z5_m, hsr, sprints, top_kmh
        data/fifa_player_actions.csv  match, team, shirt, player, pass_att, pass_comp, line_break_att, line_break_comp, tackles_made, tackles_won, blocks, interceptions
Line height = distance from the own goal line to the rearmost line of the team; length = rearmost to front line; width = widest point.
(Read from the diagrams: the three labels of each panel, left to right, are length, width, line height; every row is checked below.)
Run: python3 -I scripts/fifa_parse.py
"""
import csv
import glob
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
PANELS = {"in": ["Build Up Low", "Build Up Mid", "Final Third Phase"], "def": ["High Block / Press", "Mid Block", "Low Block"]}


def run(*a):
    return subprocess.run(list(a), capture_output=True, text=True, check=True).stdout


def pages(pdf):
    return int(re.search(r"Pages:\s+(\d+)", run("pdfinfo", pdf)).group(1))


def page_text(pdf, p):
    return run("pdftotext", "-f", str(p), "-l", str(p), "-layout", pdf, "-")


def words(pdf, p):
    out = run("pdftotext", "-bbox", "-f", str(p), "-l", str(p), pdf, "-")
    return [(float(m.group(1)), float(m.group(2)), float(m.group(3)), float(m.group(4)), m.group(5))
            for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', out)]


def team_of_page(ws):
    # the team name sits in the title band, right-hand side
    t = [w for w in ws if w[1] < 80 and w[0] > 650]
    return " ".join(w[4] for w in sorted(t))


def shape_page(pdf, p, kind, match, rows, problems):
    ws = words(pdf, p)
    team = team_of_page(ws)
    labels = [w for w in ws if re.fullmatch(r"\d+m", w[4])]
    W = 960
    for i, title in enumerate(PANELS[kind]):
        lab = sorted([w for w in labels if i * W / 3 <= w[0] < (i + 1) * W / 3], key=lambda w: w[0])
        if len(lab) != 3:
            problems.append(f"{match} {team} {kind} {title}: {len(lab)} labels")
            continue
        length, width, lh = (int(w[4][:-1]) for w in lab)
        if width > 68 or length + lh > 108:
            problems.append(f"{match} {team} {kind} {title}: implausible {length}/{width}/{lh}")
            continue
        rows.append([match, team, kind, title, width, length, lh])


def main():
    shape, phases, phys, acts, problems = [], [], [], {}, []
    for pdf in sorted(glob.glob(os.path.join(D, "fifa", "PMSR-*.pdf"))):
        match = re.search(r"PMSR-(M\d+)", os.path.basename(pdf)).group(1)
        n = pages(pdf)
        for p in range(1, n + 1):
            t = page_text(pdf, p)
            if "In Possession Line Height" in t:
                shape_page(pdf, p, "in", match, shape, problems)
            elif "Defensive Line Height" in t:
                shape_page(pdf, p, "def", match, shape, problems)
            elif "In Possession - Distributions" in t:
                team = team_of_page(words(pdf, p))
                for line in t.split("\n"):
                    w = line.split()
                    if len(w) >= 16 and w[0].isdigit() and all(re.fullmatch(r"\d+%?", x) for x in w[-14:]):
                        a = acts.setdefault((match, team, w[0], " ".join(w[1:-14])), {})
                        a.update(pass_att=int(w[-14]), pass_comp=int(w[-13]), line_break_att=int(w[-8]), line_break_comp=int(w[-7]))
            elif re.search(r"^\s*Out of Possession\s{2,}", t, flags=re.M):
                team = team_of_page(words(pdf, p))
                for line in t.split("\n"):
                    w = line.split()
                    if len(w) >= 16 and w[0].isdigit() and re.fullmatch(r"\d+/\d+", w[-14]) and all(re.fullmatch(r"\d+", x) for x in w[-13:]):
                        a = acts.setdefault((match, team, w[0], " ".join(w[1:-14])), {})
                        a.update(tackles_made=int(w[-14].split("/")[0]), tackles_won=int(w[-14].split("/")[1]), blocks=int(w[-13]), interceptions=int(w[-12]))
            elif re.search(r"Phases of Play", t):
                head = [l for l in t.split("\n") if "Phases of Play" in l][0]
                a, b = [s.strip() for s in head.split("Phases of Play")]
                for line in t.split("\n"):
                    m = re.search(r"(\d+)%\s+(Build Up Unopposed|Build Up Opposed|Progression|Final Third|High Block|Mid Block|Low Block)\s+(\d+)%", line)
                    if m:
                        phases.append([match, a, m.group(2), int(m.group(1))])
                        phases.append([match, b, m.group(2), int(m.group(3))])
            elif re.search(r"^Physical Data", t, flags=re.M) or "Physical Data" in t.split("\n")[3:8].__str__():
                team = team_of_page(words(pdf, p))
                for line in t.split("\n"):
                    m = re.match(r"^\s*(\d+)\s+(\S.*?)\s{2,}" + r"\s+".join([r"([\d.]+)"] * 9) + r"\s*$", line)
                    if m:
                        phys.append([match, team, m.group(1), m.group(2).strip()] + [float(m.group(i)) for i in range(3, 12)])
    with open(os.path.join(D, "fifa_team_shape.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["match", "team", "kind", "phase", "width_m", "length_m", "line_height_m"])
        w.writerows(shape)
    with open(os.path.join(D, "fifa_phases.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["match", "team", "phase", "pct"])
        w.writerows(phases)
    with open(os.path.join(D, "fifa_player_physical.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["match", "team", "shirt", "player", "total_m", "z1_m", "z2_m", "z3_m", "z4_m", "z5_m", "hsr", "sprints", "top_kmh"])
        w.writerows(phys)
    cols = ["pass_att", "pass_comp", "line_break_att", "line_break_comp", "tackles_made", "tackles_won", "blocks", "interceptions"]
    with open(os.path.join(D, "fifa_player_actions.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["match", "team", "shirt", "player"] + cols)
        for (m, t, sh, nm), v in sorted(acts.items()):
            w.writerow([m, t, sh, nm] + [v.get(c, "") for c in cols])
    print(f"shape rows {len(shape)}, phase rows {len(phases)}, player rows {len(phys)}, player-action rows {len(acts)}, problems {len(problems)}")
    for x in problems[:40]:
        print("  ", x)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
