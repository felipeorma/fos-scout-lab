"""Audit of the report against the coach's request of 1 Dec 2026 (the list typed below comes from his message, NOT from scripts/spec.py).
Run per language (after render):  REPORT_LANG=es python3 -I scripts/audit_brief.py   (from report-6-8/)
Checks: players and nationality / club, lists on the slides, traits, cover, players removed, teams on the team slide, who appears on which page."""
import glob
import os
import re
import subprocess
import sys
import unicodedata

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import i18n  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
LANG = i18n.LANG
problems = []


def norm(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().casefold()


def check(ok, msg):
    print(("  ok  " if ok else "  !!  ") + msg)
    if not ok:
        problems.append(msg)


# ---- the request, typed from the coach's message (name as in the feed, country / club he gave)
ELITE6 = [("Rodri", "Spain"), ("Vitinha", "Portugal"), ("Granit Xhaka", "Switzerland"), ("Leandro Paredes", "Argentina"), ("Elliot Anderson", "England")]
ELITE8 = [("Declan Rice", "England", "Box-to-box 8", "8 de ida y vuelta"), ("Pedri", "Spain", "Technical 8", "8 técnico"), ("Adrien Rabiot", "France", "Physical 8", "8 físico"),
          ("Enzo Fernández", "Argentina", "Progressive 8", "8 progresivo"), ("Bruno Guimarães", "Brazil", "Aggressive & technical 8", "8 agresivo y técnico")]
CPL6 = [("Michael Baldisimo", "Cavalry FC"), ("Eryk Kobza", "Cavalry FC"), ("Diego Gutiérrez", "Atletico Ottawa"), ("Alessandro Biello", "Supra du Québec"), ("Anthony Aromatario", "Forge FC")]
CPL8 = [("Sergio Camargo", "Cavalry FC"), ("Harry Paton", "Cavalry FC"), ("Lorenzo Callegari", "HFX Wanderers FC"), ("Manuel Aparicio", "Atletico Ottawa"), ("Emrick Fotsing", "Vancouver FC")]
COVER = ("Rodri", ["Enzo Fernández", "Declan Rice"])        # the 8 on the cover: Fernandez or Rice
REMOVED = ["Kimmich", "Berge", "Okon", "Eustaquio", "Lisandro", "Konincks", "Aguilar", "Gomulka", "Bassett", "Germany", "Alemania", "Norway", "Noruega"]
PAGES = {"cover": 1, "wc6": 2, "wc8": 3, "cpl6": 4, "cpl8": 5, "teams": 6, "physical": 7, "prof6": 8, "prof8": 9, "concl": 10}

pdf = [f for f in glob.glob(os.path.join(ROOT, "*.pdf")) if (("_ES" in f) == (LANG == "es"))][0]
txt = {}
for k, n in PAGES.items():
    txt[k] = norm(subprocess.run(["pdftotext", "-f", str(n), "-l", str(n), "-layout", pdf, "-"], capture_output=True, text=True).stdout)
npages = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
check("Pages:           10" in npages, f"the PDF has 10 pages ({LANG})")

sc = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}
wc_all = pd.concat([sc[("wc", 6)], sc[("wc", 8)]]).drop_duplicates("id")
cpl_all = pd.concat([sc[("cpl", 6)], sc[("cpl", 8)]]).drop_duplicates("id")


def short(name):
    return norm(name.split()[-1])


print("\n1. The players exist in the data with the country / club the coach gave")
for nm, country in ELITE6 + [(a, b) for a, b, *_ in ELITE8]:
    r = wc_all[wc_all["name"] == nm]
    check(len(r) == 1 and country in str(r.iloc[0]["nationality"]), f"{nm}: in the World Cup pool, nationality {r.iloc[0]['nationality'] if len(r) else '-'} (asked: {country})")
for nm, club in CPL6 + CPL8:
    r = cpl_all[cpl_all["name"] == nm]
    check(len(r) == 1 and r.iloc[0]["team"] == club, f"{nm}: in the CPL pool, club {r.iloc[0]['team'] if len(r) else '-'} (asked: {club})")

print("\n2. The lists used by the analysis are exactly the coach's (same names, 5 + 5, 5 + 5)")
e6 = list(pd.read_csv(os.path.join(D, "elite_6.csv"))["name"])
e8 = list(pd.read_csv(os.path.join(D, "elite_8.csv"))["name"])
c6 = list(pd.read_csv(os.path.join(D, "cpl_comparators_6.csv"))["name"])
c8 = list(pd.read_csv(os.path.join(D, "cpl_comparators_8.csv"))["name"])
check(sorted(e6) == sorted(n for n, _ in ELITE6), f"elite 6 = {sorted(e6)}")
check(sorted(e8) == sorted(n for n, *_ in ELITE8), f"elite 8 = {sorted(e8)}")
check(sorted(c6) == sorted(n for n, _ in CPL6 if "Cavalry" not in _), f"CPL 6 others = {sorted(c6)}")
check(sorted(c8) == sorted(n for n, _ in CPL8 if "Cavalry" not in _), f"CPL 8 others = {sorted(c8)}")
gap = pd.read_csv(os.path.join(D, "gap_index.csv"))
check(sorted(gap["player"].unique()) == sorted([n for n, c in CPL6 + CPL8 if "Cavalry" in c]), "the four Cavalry players measured: " + ", ".join(sorted(gap["player"].unique())))

print("\n3. Each list is on its slide (full names on the wheels, page 2 to 5)")
for key, lst in (("wc6", [n for n, _ in ELITE6]), ("wc8", [n for n, *_ in ELITE8]), ("cpl6", [n for n, _ in CPL6]), ("cpl8", [n for n, _ in CPL8])):
    miss = [n for n in lst if norm(n) not in re.sub(r"\s+", " ", txt[key])]
    check(not miss, f"page {PAGES[key]} ({key}): {len(lst) - len(miss)}/{len(lst)} names" + (f" missing {miss}" if miss else ""))

print("\n4. The traits of the 8s (and of Vitinha) are written on the cards")
for nm, _c, en, es in ELITE8:
    t = es if LANG == "es" else en
    check(norm(t) in re.sub(r"\s+", " ", txt["wc8"]), f"{nm}: «{t}» on page 3")
t = "Organizador desde atrás" if LANG == "es" else "Deep-lying playmaker"
check(norm(t) in re.sub(r"\s+", " ", txt["wc6"]), f"Vitinha: «{t}» on page 2")

print("\n5. Cover: Rodri as the 6 and Fernández or Rice as the 8")
cv = re.sub(r"\s+", " ", txt["cover"])
has8 = [n for n in COVER[1] if norm(n) in cv]
check(norm(COVER[0]) in cv and len(has8) >= 1, f"cover shows {COVER[0]} and {has8}")
sm = sc[("wc", 8)].set_index("name")            # both are compared as 8s
for n in COVER[1]:
    r = sm.loc[n]
    print(f"      candidate {n}: {int(r['mins'])} min, rating as an 8 {r['composite']:.1f}, goals {int(r['goals'])}, assists {int(r['assists'])}")
hl = pd.read_csv(os.path.join(D, "fifa_elite_headline.csv")).set_index("player")
wins = {n: 0 for n in COVER[1]}
for col, per90 in (("pass_att", True), ("pass_pct", False), ("line_break_comp", True), ("tackles_won", True), ("interceptions", True)):
    v = {n: (float(hl.loc[n, col]) / float(sm.loc[n, "mins"]) * 90 if per90 else float(hl.loc[n, col])) for n in COVER[1]}
    wins[max(v, key=v.get)] += 1
ph = pd.read_csv(os.path.join(D, "fifa_elite_physical.csv")).set_index("player")
v = {n: float(ph.loc[n, "dist_km_per90"]) for n in COVER[1]}
wins[max(v, key=v.get)] += 1
print(f"      FIFA rows on the cover led by each candidate (6 rows): {wins}")
shp = pd.read_csv(os.path.join(D, "fifa_team_shape.csv"))
m_ = lambda team: set(shp[shp.team == team]["match"])
print(f"      tournament path: Argentina played {sorted(m_('Argentina'), key=lambda x: int(x[1:]))[-2:]}, England {sorted(m_('England'), key=lambda x: int(x[1:]))[-2:]}; "
      f"M104 = final {sorted(shp[shp.match == 'M104'].team.unique())}, M103 = third place {sorted(shp[shp.match == 'M103'].team.unique())}; semi-final M102 played by both: {'M102' in m_('Argentina') and 'M102' in m_('England')}")

print("\n6. The players removed by the coach do not appear anywhere in the report")
alltxt = " ".join(txt.values())
check(not [w for w in REMOVED if norm(w) in alltxt], "no trace of: " + ", ".join(REMOVED))

print("\n7. Pages 6 to 10 (team trends and the impact of the players) are rebuilt with the new players")
teams_wc = {"Spain": ["Rodri", "Pedri"], "Portugal": ["Vitinha"], "Switzerland": ["Granit Xhaka"], "Argentina": ["Leandro Paredes", "Enzo Fernández"], "England": ["Elliot Anderson", "Declan Rice"],
            "France": ["Adrien Rabiot"], "Brazil": ["Bruno Guimarães"]}
from teams import CPL_TEAM_PLAYERS, WC_TEAM_PLAYERS  # noqa: E402
check({k: sorted(v) for k, v in WC_TEAM_PLAYERS.items()} == {k: sorted(v) for k, v in teams_wc.items()}, "page 6: each national team lists the right elite players")
exp_cpl = {"Cavalry FC": ["Eryk Kobza", "Michael Baldisimo", "Sergio Camargo", "Harry Paton"], "HFX Wanderers FC": ["Lorenzo Callegari"], "Atletico Ottawa": ["Diego Gutiérrez", "Manuel Aparicio"],
           "Supra du Quebec": ["Alessandro Biello"], "Forge FC": ["Anthony Aromatario"], "Vancouver FC": ["Emrick Fotsing"]}
check({k: sorted(v) for k, v in CPL_TEAM_PLAYERS.items() if v} == {k: sorted(v) for k, v in exp_cpl.items()}, "page 6: each CPL club lists the right compared players (Pacific and Inter Toronto have none)")
for key in ("teams", "physical", "prof6", "prof8", "concl"):
    names = [n for n, _ in ELITE6] + [n for n, *_ in ELITE8] if key in ("physical",) else []
    if key == "physical":
        miss = [n for n in names if short(n) not in txt[key]]
        check(not miss, f"page 7: all 10 elite players and the 4 Cavalry players" + (f" - missing {miss}" if miss else ""))
        miss = [n for n in ("kobza", "baldisimo", "camargo", "paton") if n not in txt[key]]
        check(not miss, "page 7: Cavalry players present")
for key, lst in (("prof6", [n for n, _ in ELITE6]), ("prof8", [n for n, *_ in ELITE8])):
    miss = [n for n in lst if short(n) not in txt[key]]
    check(not miss, f"page {PAGES[key]}: the five elite names in the strip" + (f" - missing {miss}" if miss else ""))
miss = [n for n in ("kobza", "baldisimo", "camargo", "paton") if n not in txt["concl"]]
check(not miss, "page 10: the four Cavalry players")
miss = [n for n in [x for x, _ in ELITE6] + [x for x, *_ in ELITE8] if short(n) not in txt["teams"]]
check(not miss, "page 6: the ten elite players appear under their national teams" + (f" - missing {miss}" if miss else ""))
miss = [n for n, c in CPL6 + CPL8 if short(n) not in txt["teams"]]
check(not miss, "page 6: the ten CPL players appear under their clubs" + (f" - missing {miss}" if miss else ""))

print("\n8. Images: every player has a photo, every national team a flag and every CPL club a crest (no initials left)")
html = open(os.path.join(ROOT, f"report_{LANG}.html"), encoding="utf-8").read()
check(len(re.findall(r'class="(?:av|pic|photo)[^"]*\bini\b', html)) == 0, "no player shown with initials instead of a photo")
check(len(re.findall(r'tcrest ini', html)) == 0, "no club shown with initials instead of a crest")
check(len([c for c in re.findall(r'<div class="pl2">(.*?)</div>', html) if "<img" not in c]) == 0, "every wheel card shows a flag or a crest next to the team")
refs = sorted(set(re.findall(r'src="(assets/[^"]+)"', html)))
check(not [r for r in refs if not os.path.exists(os.path.join(ROOT, r))], f"all {len(refs)} image files referenced by the page exist")
ph = [os.path.join("assets", "photos", norm(n).replace(" ", "_").replace("'", "") + ".png") for n, *_ in ELITE6 + ELITE8 + CPL6 + CPL8]
check(all(os.path.exists(os.path.join(ROOT, f)) for f in ph), f"photo files of the {len(set(ph))} players exist")
flags = ["spain", "portugal", "switzerland", "argentina", "england", "france", "brazil"]
crests = ["cavalry", "hfx_wanderers", "pacific", "atletico_ottawa", "inter_toronto", "forge_fc", "vancouver_fc", "supra_du_quebec"]
check(all(os.path.exists(os.path.join(ROOT, "assets", "logos", f + ".png")) for f in flags + crests), f"{len(flags)} flags and {len(crests)} club crests exist")

print("\n" + (f"PROBLEMS: {len(problems)}" if problems else "ALL POINTS OF THE REQUEST CHECKED"))
sys.exit(1 if problems else 0)
