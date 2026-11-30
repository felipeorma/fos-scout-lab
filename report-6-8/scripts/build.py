"""Builds report_<lang>.html (6 slides, 1600x900) from the CSVs.
Every number in the copy is formatted from a data value and recorded in data/slide_facts_<lang>.csv.
Run: REPORT_LANG=es python3 -I scripts/build.py   (from report-6-8/)
"""
import csv
import json
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import charts  # noqa: E402
import i18n  # noqa: E402
from i18n import CORNER_DESC, CORNER_LABEL, LABEL, NATION, PHRASE, fmt  # noqa: E402
from spec import CAVALRY, CORNER_COLOR, CORNERS, EXCLUDE_ELITE, METRICS, WC  # noqa: E402

LANG = i18n.LANG
ES = LANG == "es"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
CARD_W, CARD_H = json.load(open(os.path.join(ROOT, "charts", f"sizes_{LANG}.json")))["card"]
CL = CORNER_LABEL[LANG]

sc = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}
elite = {r: pd.read_csv(os.path.join(D, f"elite_{r}.csv")) for r in (6, 8)}
gap = pd.read_csv(os.path.join(D, "gap_index.csv"))
poss = pd.read_csv(os.path.join(D, "raw_team_possession.csv"))
prof = pd.read_csv(os.path.join(D, "cavalry_profile.csv")).set_index("key")
POSS = poss.groupby("team")["ball_possession_pct"].mean().round(2).to_dict()
POSS_N = poss.groupby("team")["ball_possession_pct"].count().to_dict()

FACTS = {}


def rec(s, src):
    FACTS.setdefault(s, set()).add(src)
    return s


def f0(v, src):
    return rec(fmt(v, 0), src)


def f1(v, src):
    return rec(fmt(v, 1), src)


def f2(v, src):
    return rec(fmt(v, 2), src)


def pctl(p, src):
    k = int(round(p))
    rec(str(k), src)
    return f"percentil {k}" if ES else f"{k}th percentile".replace("1th", "1st").replace("2th", "2nd").replace("3th", "3rd") \
        .replace("11st", "11th").replace("12nd", "12th").replace("13rd", "13th")


def prow(df, pid):
    r = df[df["id"] == pid]
    assert len(r) == 1, pid
    return r.iloc[0]


def V(row, key):
    return float(row[f"v_{key}"])


def P(row, key):
    return float(row[f"p_{key}"])


def G(key, metric):
    r = gap[(gap["key"] == key) & (gap["metric"] == metric)]
    assert len(r) == 1, (key, metric)
    return r.iloc[0]


def X(en, es):
    return es if ES else en


# ---- static info ----------------------------------------------------------------------
FLAG = {"Rodri": "spain", "Leandro Paredes": "argentina", "Joshua Kimmich": "germany", "Granit Xhaka": "switzerland",
        "Sander Berge": "norway", "Vitinha": "portugal", "Ime Okon": "south_africa", "Pedri": "spain",
        "Stephen Eustaquio": "canada", "Elliot Anderson": "england"}
SHORTN = {"Leandro Paredes": "Paredes", "Joshua Kimmich": "Kimmich", "Sander Berge": "Berge", "Granit Xhaka": "Xhaka",
          "Ime Okon": "Okon", "Stephen Eustaquio": "Eustaquio", "Elliot Anderson": "Anderson"}
PHOTO = {"rodri": "rodri", "vitinha": "vitinha", "kobza": "eryk_kobza", "baldisimo": "michael_baldisimo",
         "camargo": "sergio_camargo", "paton": "harry_paton"}
INIT = {"rodri": "R", "vitinha": "V", "kobza": "EK", "baldisimo": "MB", "camargo": "SC", "paton": "HP"}
for df in elite.values():
    for nm in df["name"]:
        assert nm in FLAG, nm


import unicodedata  # noqa: E402


def slug(name):
    return unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower().replace(" ", "_").replace("'", "")


def avatar(name, cls="av"):
    rel = f"assets/photos/{slug(name)}.png"
    if os.path.exists(os.path.join(ROOT, rel)):
        return f'<div class="{cls}"><img src="{rel}" alt=""></div>'
    ini = "".join(w[0] for w in name.split()[:2]).upper()
    return f'<div class="{cls} ini">{ini}</div>'


CAV_INIT = {"kobza": "K", "baldisimo": "B", "camargo": "C", "paton": "P"}


def photo(key, cls=""):
    rel = f"assets/photos/{PHOTO[key]}.png"
    if os.path.exists(os.path.join(ROOT, rel)):
        return f'<div class="photo {cls}"><img src="{rel}" alt=""></div>'
    return f'<div class="photo {cls}">{INIT[key]}</div>'


def logo(name, cls=""):
    return f'<img class="{cls}" src="assets/logos/{name}.png" alt="">'


def wheel_img(key, cls="wheel"):
    w, h = SIZES[key]
    return f'<img class="{cls}" src="charts/wheel_{key}_{LANG}.svg" style="width:{w}px;height:{h}px" alt="">'


SOURCE = X(
    "Source: SmrtStats / StatsConnect — FIFA World Cup 2026 (competition 1662) and Canadian Premier League 2026 "
    "incl. playoffs (competition 70). Per 90 = season total ÷ minutes × 90. Positions (0–100) are calculated inside each "
    "competition and role; the overall rating is the average of the 12 measures. Data pulled from the connector on 29 Nov 2026 and re-checked on 30 Nov 2026.",
    "Fuente: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 (competición 1662) y Canadian Premier League 2026 "
    "con playoffs (competición 70). Por 90 = total de la temporada ÷ minutos × 90. Las posiciones (0–100) se calculan dentro "
    "de cada competición y rol; la nota global es el promedio de las 12 medidas. Datos extraídos del conector el 29-nov-2026 y re-verificados el 30-nov-2026.")
SOURCE_SHORT = X(
    "Source: SmrtStats / StatsConnect — FIFA World Cup 2026 (comp. 1662) and Canadian Premier League 2026 incl. playoffs (comp. 70); pulled on 29 Nov 2026 and re-checked on 30 Nov 2026. "
    "Per 90 = total ÷ minutes × 90; positions (0–100) inside each competition and role; overall rating = average of the 12 measures.",
    "Fuente: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 (comp. 1662) y Canadian Premier League 2026 con playoffs (comp. 70); extraídos el 29-nov-2026 y re-verificados el 30-nov-2026. "
    "Por 90 = total ÷ minutos × 90; posiciones (0–100) dentro de cada competición y rol; nota global = promedio de las 12 medidas.")
HDR_L = X("<b>Task 9</b> · Positional play · Position-specific profile",
          "<b>Tarea 9</b> · Juego de posición · Perfil específico por posición")
HDR_R = X("Canada Soccer Pro Diploma · {n} / 10", "Pro Diploma Canada Soccer · {n} / 10")
ANALYSIS = ""


def frame(n, title, body, cls="", sub="", extra="", ftr=SOURCE):
    return f"""<section class="slide {cls}">
<div class="hdr"><span>{HDR_L}</span><span>{HDR_R.format(n=n)}</span></div>
<div class="title">{title}</div>{sub}{extra}
{body}
<div class="ftr"><span>{ftr}</span><span style="white-space:nowrap">{ANALYSIS}</span></div>
</section>"""


CT = {"technical": "t-tech", "physical": "t-phys", "mental": "t-ment", "social": "t-soc"}


def tag(corner):
    return f'<span class="ct {CT[corner]}">{CL[corner]}.</span>'


def chip_tag(corner):
    return f'<span class="tag" style="background:{CORNER_COLOR[corner]}">{CL[corner]}</span>'


LEGEND = ('<div class="legend">' + "".join(
    f'<span><i class="dot" style="background:{CORNER_COLOR[c]}"></i>{CL[c]}</span>' for c in CORNERS)
    + f'<span><i class="ring"></i>{X("Mid-table (50)", "Nivel medio (50)")}</span></div>')


# ======================================================================================
# Slide 1 — cover
# ======================================================================================
def slide1():
    r6 = prow(sc[("wc", 6)], WC["rodri"])
    r8 = prow(sc[("wc", 8)], WC["vitinha"])
    corners = "".join(f'<span><i class="dot" style="background:{CORNER_COLOR[c]}"></i>{CL[c]}</span>' for c in CORNERS)
    rows_def = [("passes", "per90", False), ("pass_pct", "pct", False), ("prog_passes", "per90", False),
                ("recoveries", "per90", False), ("losses", "per90", True), ("poss_involved_pct", "pct", False)]
    rows = ""
    for k, kind, lower in rows_def:
        va, vb = V(r6, k), V(r8, k)
        mx = max(va, vb)
        wa, wb = va / mx * 100, vb / mx * 100
        a_wins = (va < vb) if lower else (va > vb)
        sa = f1(va, "duel rodri " + k) + ("%" if kind == "pct" else "")
        sb = f1(vb, "duel vitinha " + k) + ("%" if kind == "pct" else "")
        rows += (f'<div class="dr"><b class="v a">{sa}</b><span class="bw a"><i class="{"win" if a_wins else "lose"}" style="width:{wa:.1f}%"></i></span>'
                 f'<span class="dl">{LABEL[LANG][k]}</span><span class="bw b"><i class="{"lose" if a_wins else "win"}" style="width:{wb:.1f}%"></i></span><b class="v b">{sb}</b></div>')
    def side(cls, num, name, nat, key, row, role):
        warn = " ⚠" if row["mins"] < 800 else ""
        return (f'<div class="pl {cls}"><div class="ghost">{num}</div><div class="ph">{avatar(name, "pic")}</div>'
                f'<div class="pn">{name}</div><div class="pm">{logo(FLAG[name], "lg")}{X("No.", "N.º")} {role} · {NATION[LANG][name]} · '
                f'{f0(row["mins"], key + " mins")} min{warn}</div></div>')
    note = X("Different roles (6 vs 8): World Cup 2026 data per 90 minutes. Longer bar = better; for ball losses, the lower one wins. ⚠ = under 800 min.",
             "Roles distintos (6 vs 8): datos del Mundial 2026 cada 90 minutos. Barra más larga = mejor; en pérdidas de balón gana el valor más bajo. ⚠ = menos de 800 min.")
    return f"""<section class="slide cover dark">
<div class="hdr"><span><b>{X("Task 9", "Tarea 9")}</b> · {X("Positional play", "Juego de posición")}</span><span>{HDR_R.format(n=1)}</span></div>
<div class="kicker">{X("Canada Soccer Pro Diploma · Task 9", "Pro Diploma Canada Soccer · Tarea 9")}</div>
<h1>{X('THE <em class="y">6</em><br>AND THE <em class="g">8</em>', 'EL <em class="y">6</em><br>Y EL <em class="g">8</em>')}</h1>
<div class="tsub">{X("Positional Play – Position-Specific Profile", "Juego de posición – Perfil específico por posición")}</div>
<div class="tdesc">{X("What the 2026 World Cup asked of the pivot and the interior midfielder — and where Cavalry FC's four midfielders stand against that standard.",
                       "Qué exigió el Mundial 2026 al pivote y al interior —y dónde están los cuatro mediocampistas de Cavalry FC frente a ese estándar.")}</div>
<div class="corners">{corners}</div>
<div class="who">{X("Presented by <b>Tommy Wheeldon</b>", "Presenta: <b>Tommy Wheeldon</b>")}</div>
<div class="duelhead">{X("Two player styles (roles) · World Cup 2026", "Dos estilos de jugador (roles) · Mundial 2026")}</div>
{side("a", 6, "Rodri", "Spain", "cover rodri", r6, 6)}<div class="vs">VS</div>{side("b", 8, "Vitinha", "Portugal", "cover vitinha", r8, 8)}
<div class="dstats">{rows}<div class="dnote">{note}</div></div>
<div class="cav"><span>Cavalry FC<br>CPL 2026</span></div>
<div class="ftr"><span>{X("Data: SmrtStats / StatsConnect — FIFA World Cup 2026 and Canadian Premier League 2026 (incl. playoffs).", "Datos: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 y Canadian Premier League 2026 (con playoffs).")}</span><span></span></div>
</section>"""


# ======================================================================================
# Slides 2-5 — wheel comparisons (World Cup elite / CPL best)
# ======================================================================================
RODRI_KM = fmt(71.2, 1)  # Marathon Handbook (FIFA tracking data to the quarter-finals); single secondary source
SETS = charts.wheel_sets()
CLUB_LOGO = {"Cavalry FC": "cavalry", "HFX Wanderers FC": "hfx_wanderers", "Pacific FC": "pacific"}
CAB = X({"technical": "Tec", "physical": "Phy", "mental": "Men", "social": "Con"},
        {"technical": "Téc", "physical": "Fís", "mental": "Men", "social": "Con"})


def card(comp, role, pid, hl):
    row = prow(sc[(comp, role)], pid)
    nm, mins = row["name"], row["mins"]
    S = f"{comp}{role} {nm}"
    if comp == "wc":
        place = NATION[LANG][nm]
        lg = logo(FLAG[nm], "lg")
    else:
        place = row["team"].replace("Atletico", "Atlético") if ES else row["team"]
        lg = logo(CLUB_LOGO[row["team"]], "lg crest") if row["team"] in CLUB_LOGO else ""
    warn = ' <span class="w">⚠</span>' if mins < 800 else ""
    ps = sorted(((float(row[f"p_{m['key']}"]), m["key"]) for m in METRICS[role]), reverse=True)
    best = ", ".join(f"{PHRASE[LANG][k]} ({f0(v, S)})" for v, k in ps[:2])
    worst = f"{PHRASE[LANG][ps[-1][1]]} ({f0(ps[-1][0], S)})"
    chips = "".join(f'<span class="cc" style="background:{CORNER_COLOR[c]}">{CAB[c]} {f0(row["corner_"+c], S)}</span>' for c in CORNERS)
    txt = X(f"<b>Strongest:</b> {best}. <b>Weakest:</b> {worst}.", f"<b>Más fuerte:</b> {best}. <b>Más débil:</b> {worst}.")
    return (f'<div class="card wc {"hl" if hl else ""}"><div class="wh">{avatar(nm)}<div class="id"><div class="nm">{nm}</div>'
            f'<div class="pl2">{lg}{place}</div></div>'
            f'<div class="mt"><b>{f1(row["composite"], S)}</b><span>{X("rating", "nota")} · {f0(mins, S)} min{warn}</span></div></div>'
            f'<img class="wheel" src="charts/wheel_{charts.wheel_key(comp, role, pid)}_{LANG}.svg" style="width:{CARD_W}px;height:{CARD_H}px" alt="">'
            f'<div class="cs">{chips}</div><div class="tx">{txt}</div></div>')


def wheel_slide(num, name, title, sub, notes, ftr_extra="", role=6):
    items = SETS[name]
    cards = "".join(card(c, r, i, hl=(k == 0 if c == "wc" else k < 2)) for k, (c, r, i) in enumerate(items))
    guide = (f'<div class="card gd"><img src="charts/pitch_{role}_{LANG}.svg" alt=""><div>'
             f'<div class="gt">{X("How to read the wheel", "Cómo leer la rueda")}</div>{notes}'
             f'<div class="cap" style="text-align:left;margin-top:6px">{X("Schematic 4-3-3 — shows where the role plays, <b>not data</b>", "Esquema 4-3-3: muestra dónde juega el rol, <b>no son datos</b>")}</div></div></div>')
    body = f'<div class="content"><div class="grid">{cards}{guide}</div></div>'
    return frame(num, title, body, "s23", sub=f'<div class="sub">{sub}</div>', extra=LEGEND, ftr=SOURCE_SHORT + ftr_extra)


def read_notes(extra=""):
    for v in ("90", "9", "10"):
        rec(v, "explanatory example: a 90 is better than 9 of every 10")
    return ("<ul>" + X(
        "<li>Each wedge measures one thing in the game, against the other players of the same position and competition: a 90 means better than 9 out of every 10.</li>"
        "<li>Dotted ring = mid-table (50). Centre number = overall rating (average of the 12 measures).</li>"
        "<li>Coloured chips: score in each of the 4 corners of development (technical-tactical, physical, mental, connection with the team).</li>"
        "<li>Numbers in brackets = that 0–100 position. ⚠ = under 800 min.</li>",
        "<li>Cada cuña mide algo del juego frente a los demás de su posición y competición: un 90 es mejor que 9 de cada 10.</li>"
        "<li>Anillo punteado = mitad de la tabla (50). Número central = nota global (promedio de las 12 medidas).</li>"
        "<li>Fichas de color: puntaje en cada una de las 4 esquinas del desarrollo (técnico-táctica, física, mental y conexión con el equipo).</li>"
        "<li>Números entre paréntesis = esa posición de 0 a 100. ⚠ = menos de 800 min.</li>") + extra + "</ul>")


def slides_2_to_5():
    n6, n8 = len(sc[("wc", 6)]), len(sc[("wc", 8)])
    c6, c8 = len(sc[("cpl", 6)]), len(sc[("cpl", 8)])
    km = rec(RODRI_KM, "web:marathonhandbook 71.17 km")
    physical = X(f"<li><b>Physical, from tracking data:</b> Rodri covered the most ground of the tournament, {km} km up to the quarter-finals*.</li>",
                 f"<li><b>Físico, con datos de seguimiento:</b> Rodri fue quien más distancia recorrió en el torneo: {km} km hasta cuartos de final*.</li>")
    star = X(" *Distance: FIFA tracking to the quarter-finals per Marathon Handbook (single source, not confirmed on FIFA.com).",
             " *Distancia: seguimiento FIFA hasta cuartos según Marathon Handbook (fuente única, sin confirmar en FIFA.com).")
    sel = lambda role, k: X(f"Rodri/Vitinha plus the {k} best by composite (400+ min)", f"Rodri/Vitinha más los {k} mejores por índice compuesto (400+ min)")  # noqa: E731
    out = []
    out.append(wheel_slide(2, "wc6", X("World Cup 2026 · the elite 6", "Mundial 2026 · el 6 de élite"),
                           X(f"Rodri and the four best sixes of the World Cup. Each wheel compares the player with the {f0(n6,'wc pool6')} who played as a 6 in the tournament (270+ min)",
                             f"Rodri y los cuatro mejores 6 del Mundial. Cada rueda compara al jugador con los {f0(n6,'wc pool6')} que jugaron de 6 en el torneo (270+ min)"),
                           read_notes(physical), star, 6))
    out.append(wheel_slide(3, "wc8", X("World Cup 2026 · the elite 8", "Mundial 2026 · el 8 de élite"),
                           X(f"Vitinha and the four best eights of the World Cup. Each wheel compares the player with the {f0(n8,'wc pool8')} who played as an 8 in the tournament (270+ min)",
                             f"Vitinha y los cuatro mejores 8 del Mundial. Cada rueda compara al jugador con los {f0(n8,'wc pool8')} que jugaron de 8 en el torneo (270+ min)"),
                           read_notes(), "", 8))
    n100 = rec("100", "web: opta top-100 leagues via wakingthered 2026-11-21")
    n15 = rec("15", "web: opta mls outside top-15 via wakingthered 2026-11-21")
    note_cpl = X(f"<li>Red border = Cavalry; the other three are the league's best (900+ min).</li>"
                 f"<li><b>League level:</b> the World Cup gathers the best national teams; the CPL is not among Opta's top {n100} leagues (MLS fell out of the top {n15}).</li>",
                 f"<li>Borde rojo = Cavalry; los otros tres, los mejores de la liga (900+ min).</li>"
                 f"<li><b>Nivel de la liga:</b> el Mundial reúne a las mejores selecciones; la CPL no figura entre las {n100} mejores ligas del ranking de Opta (la MLS salió del Top {n15}).</li>")
    out.append(wheel_slide(4, "cpl6", X("CPL 2026 · Cavalry's 6s vs the best", "CPL 2026 · los 6 de Cavalry vs los mejores"),
                           X(f"Cavalry's two sixes and the three best sixes of the CPL. Each wheel compares the player only with the {f0(c6,'cpl pool6')} who played as a 6 in the CPL (900+ min)",
                             f"Los dos 6 de Cavalry y los tres mejores 6 de la CPL. Cada rueda compara al jugador solo con los {f0(c6,'cpl pool6')} que jugaron de 6 en la CPL (900+ min)"),
                           read_notes(note_cpl), "", 6))
    out.append(wheel_slide(5, "cpl8", X("CPL 2026 · Cavalry's 8s vs the best", "CPL 2026 · los 8 de Cavalry vs los mejores"),
                           X(f"Cavalry's two eights and the three best eights of the CPL. Each wheel compares the player only with the {f0(c8,'cpl pool8')} who played as an 8 in the CPL (900+ min)",
                             f"Los dos 8 de Cavalry y los tres mejores 8 de la CPL. Cada rueda compara al jugador solo con los {f0(c8,'cpl pool8')} que jugaron de 8 en la CPL (900+ min)"),
                           read_notes(note_cpl), "", 8))
    return out


# ======================================================================================
# Slide 6 — how the teams play (team-level event data; no tracking data)
# ======================================================================================
TS = pd.read_csv(os.path.join(D, "team_style.csv"), index_col=0)
WC_TEAMS = [("Spain", "spain"), ("Portugal", "portugal"), ("Argentina", "argentina"), ("Germany", "germany"),
            ("Norway", "norway"), ("Switzerland", "switzerland"), ("Canada", "canada"), ("England", "england")]
CPL_TEAMS = [("Cavalry FC", "cavalry"), ("HFX Wanderers FC", "hfx_wanderers"), ("Pacific FC", "pacific"),
             ("Atletico Ottawa", None), ("Inter Toronto FC", None), ("Forge FC", None), ("Vancouver FC", None),
             ("Supra du Quebec", None)]
TEAM_NAME = {
    "en": {"Spain": "Spain", "Portugal": "Portugal", "Argentina": "Argentina", "Germany": "Germany", "Norway": "Norway",
           "Switzerland": "Switzerland", "Canada": "Canada", "England": "England", "Cavalry FC": "Cavalry FC",
           "HFX Wanderers FC": "HFX Wanderers", "Pacific FC": "Pacific FC", "Atletico Ottawa": "Atlético Ottawa",
           "Inter Toronto FC": "Inter Toronto", "Forge FC": "Forge FC", "Vancouver FC": "Vancouver FC",
           "Supra du Quebec": "Supra du Québec"},
    "es": {"Spain": "España", "Portugal": "Portugal", "Argentina": "Argentina", "Germany": "Alemania", "Norway": "Noruega",
           "Switzerland": "Suiza", "Canada": "Canadá", "England": "Inglaterra", "Cavalry FC": "Cavalry FC",
           "HFX Wanderers FC": "HFX Wanderers", "Pacific FC": "Pacific FC", "Atletico Ottawa": "Atlético Ottawa",
           "Inter Toronto FC": "Inter Toronto", "Forge FC": "Forge FC", "Vancouver FC": "Vancouver FC",
           "Supra du Quebec": "Supra du Québec"},
}
# column: (field, decimals, scale lo, scale hi, inverted bar, EN title, ES title, EN sub, ES sub)
TCOLS = [
    ("possession_pct", 0, 40, 70, False, "Possession", "Posesión", "% of the ball", "% del balón"),
    ("long_pass_pct", 1, 4, 14, False, "Long passes", "Pases largos", "% of all passes", "% de sus pases"),
    ("positional_attack_pct", 0, 40, 65, False, "Built-up attacks", "Ataque elaborado", "% of attacks", "% de sus ataques"),
    ("ppda", 1, 7, 14, True, "Pressing", "Presión", "opp. passes per defensive action", "pases rival por acción defensiva"),
    ("ft_recoveries_pm", 1, 5, 10, False, "Wins near their box", "Robos en campo rival", "per match", "por partido"),
]


def _crest(team, logo_name):
    if logo_name:
        return logo(logo_name, "tcrest")
    ini = "".join(w[0] for w in TEAM_NAME["en"][team].replace("é", "e").split()[:2]).upper()
    return f'<span class="tcrest ini">{ini}</span>'


def slide_teams(num):
    S = "team style"
    from teams import CPL_TEAM_PLAYERS, WC_TEAM_PLAYERS

    def panel(title, sub, teams, players, hi):
        head = "".join(f'<div class="tc"><b>{X(c[5], c[6])}</b><i>{X(c[7], c[8])}</i></div>' for c in TCOLS)
        rows = ""
        for team, lg in teams:
            r = TS.loc[team]
            cells = ""
            for fld, dec, lo, hi_, inv, *_ in TCOLS:
                v = float(r[fld])
                frac = (v - lo) / (hi_ - lo)
                frac = 1 - frac if inv else frac
                w = max(4, min(100, frac * 100))
                txt = (f1(v, S + " " + team + " " + fld) if dec else f0(v, S + " " + team + " " + fld)) + ("%" if "pct" in fld else "")
                cells += f'<div class="tc"><b>{txt}</b><span class="tb"><i style="width:{w:.0f}%"></i></span></div>'
            pl = ", ".join(SHORTN.get(p, p.split()[-1]) for p in players[team])
            cls = "trow hi" if team == hi else "trow"
            rows += (f'<div class="{cls}"><div class="tt">{_crest(team, lg)}<div><b>{TEAM_NAME[LANG][team]}</b>'
                     f'<small>{pl + " · " if pl else ""}{f0(r["matches"], S)} {X("matches", "partidos")}</small></div></div>{cells}</div>')
        return (f'<div class="tpanel"><div class="th"><h3>{title}</h3><span>{sub}</span></div>'
                f'<div class="trow thead"><div class="tt"></div>{head}</div>{rows}</div>')

    wc, cp = TS.loc[[t for t, _ in WC_TEAMS]], TS.loc[[t for t, _ in CPL_TEAMS]]
    cav = TS.loc["Cavalry FC"]
    # every claim below must hold in the data, otherwise the build stops
    top5 = ["Spain", "Germany", "England", "Portugal", "Argentina"]
    assert cp["possession_pct"].max() < wc["possession_pct"].max() and cav["possession_pct"] < wc["possession_pct"].median()
    assert cp["long_pass_pct"].min() > wc["long_pass_pct"].min() and cav["long_pass_pct"] > wc["long_pass_pct"].max()
    assert wc.loc[["Spain", "Argentina", "Germany"], "long_pass_pct"].max() < 6
    assert TS.loc[top5, "ft_recoveries_pm"].min() > 8 and cav["ft_recoveries_pm"] < 7 and cp["ft_recoveries_pm"].max() < 8
    assert cav["positional_attack_pct"] < TS.loc[["Spain", "Portugal", "Argentina", "Germany"], "positional_attack_pct"].min()
    pv = [G(k, "passes")["gap_index"] for k in CAVALRY]
    assert 45 <= min(pv) and max(pv) <= 60
    rng = lambda df, fld, d: f"{(f1 if d else f0)(df[fld].min(), S)}–{(f1 if d else f0)(df[fld].max(), S)}"  # noqa: E731
    pc = lambda v: f0(v, S)  # noqa: E731
    lo_hi = lambda df, fld, d, w: (f1 if d else f0)(df[fld].min(), S) + "% " + w + " " + (f1 if d else f0)(df[fld].max(), S) + "%"  # noqa: E731
    notes = X(
        f'<div class="tn"><h4>More ball, kept for longer</h4><p>The national teams of the elite players hold the ball between {lo_hi(wc, "possession_pct", 0, "and")} of the time; '
        f'the CPL clubs between {lo_hi(cp, "possession_pct", 0, "and")}, Cavalry {f0(cav["possession_pct"], S)}%. An average possession lasts {f0(wc["possession_secs"].min(), S)}–{f0(wc["possession_secs"].max(), S)} seconds '
        f'at the World Cup, {f0(cp["possession_secs"].min(), S)}–{f0(cp["possession_secs"].max(), S)} in the CPL.</p></div>'
        f'<div class="tn"><h4>A more direct game in the CPL</h4><p>Between {lo_hi(cp, "long_pass_pct", 1, "and")} of CPL passes are long (Cavalry {f1(cav["long_pass_pct"], S)}%), against '
        f'{lo_hi(wc, "long_pass_pct", 1, "and")} at the World Cup; Spain, Argentina and Germany stay near {f1(wc.loc[["Spain", "Argentina", "Germany"], "long_pass_pct"].max(), S)}%.</p></div>'
        f'<div class="tn"><h4>They win it back higher up</h4><p>Spain, Germany, England, Portugal and Argentina win the ball near the opponent\'s box '
        f'{f1(TS.loc[top5, "ft_recoveries_pm"].min(), S)}–{f1(TS.loc[top5, "ft_recoveries_pm"].max(), S)} times per match; Cavalry {f1(cav["ft_recoveries_pm"], S)} and the best CPL club {f1(cp["ft_recoveries_pm"].max(), S)}.</p></div>'
        f'<div class="tn key"><h4>Why it matters for the 6 and the 8</h4><p>With less ball and a more direct game there are fewer passes to make: '
        f'Cavalry\'s four players reach {pc(min(pv))}–{pc(max(pv))}% of the elite passing volume. Read the gaps on the next slides with this context.</p></div>',
        f'<div class="tn"><h4>Más balón y por más tiempo</h4><p>Las selecciones de los jugadores de élite tienen el balón entre el {lo_hi(wc, "possession_pct", 0, "y el")} del tiempo; '
        f'los clubes de la CPL, entre el {lo_hi(cp, "possession_pct", 0, "y el")}, y Cavalry, el {f0(cav["possession_pct"], S)}%. Una posesión dura en promedio {f0(wc["possession_secs"].min(), S)}–{f0(wc["possession_secs"].max(), S)} segundos '
        f'en el Mundial y {f0(cp["possession_secs"].min(), S)}–{f0(cp["possession_secs"].max(), S)} en la CPL.</p></div>'
        f'<div class="tn"><h4>Un juego más directo en la CPL</h4><p>Entre el {lo_hi(cp, "long_pass_pct", 1, "y el")} de los pases en la CPL son largos (Cavalry, {f1(cav["long_pass_pct"], S)}%), frente a entre el '
        f'{lo_hi(wc, "long_pass_pct", 1, "y el")} en el Mundial; España, Argentina y Alemania se quedan cerca del {f1(wc.loc[["Spain", "Argentina", "Germany"], "long_pass_pct"].max(), S)}%.</p></div>'
        f'<div class="tn"><h4>Recuperan más arriba</h4><p>España, Alemania, Inglaterra, Portugal y Argentina roban el balón cerca del área rival '
        f'{f1(TS.loc[top5, "ft_recoveries_pm"].min(), S)}–{f1(TS.loc[top5, "ft_recoveries_pm"].max(), S)} veces por partido; Cavalry, {f1(cav["ft_recoveries_pm"], S)}, y el mejor club de la CPL, {f1(cp["ft_recoveries_pm"].max(), S)}.</p></div>'
        f'<div class="tn key"><h4>Por qué importa para el 6 y el 8</h4><p>Con menos balón y juego más directo hay menos pases que dar: '
        f'los cuatro jugadores de Cavalry llegan al {pc(min(pv))}–{pc(max(pv))}% del volumen de pases de la élite. Conviene leer las brechas de las slides siguientes con este contexto.</p></div>')
    limit = X("<b>What cannot be measured here:</b> how high the defensive line plays and whether a team is compact or stretched. That needs player-position (tracking) data, which this data access does not include; the columns above are indirect signs of style. The next slide adds, for the CPL only, where each club defends (StatsBomb). "
              "Pressing = opponent passes per defensive action of the team (lower = presses more; the bar is longer for more pressing).",
              "<b>Lo que no se puede medir aquí:</b> a qué altura juega la línea defensiva y si el equipo es compacto o estirado. Eso requiere datos de posición de los jugadores (tracking), que este acceso a los datos no incluye; las columnas de arriba son señales indirectas del estilo. La slide siguiente agrega, solo para la CPL, dónde defiende cada club (StatsBomb). "
              "Presión = pases del rival por cada acción defensiva del equipo (menos = presiona más; la barra es más larga cuanto más presiona).")
    body = ('<div class="content tbody">'
            + panel(X("World Cup 2026 · the elite players' national teams", "Mundial 2026 · las selecciones de los jugadores de élite"),
                    X("4 to 8 matches per team", "de 4 a 8 partidos por selección"), WC_TEAMS, WC_TEAM_PLAYERS, "")
            + panel(X("CPL 2026 · the clubs of the compared players", "CPL 2026 · los clubes de los jugadores comparados"),
                    X("28 to 31 matches per club, playoffs included", "de 28 a 31 partidos por club, con playoffs"), CPL_TEAMS, CPL_TEAM_PLAYERS, "Cavalry FC")
            + f'</div><div class="tnotes">{notes}</div><div class="tlimit">{limit}</div>')
    ftr = X("Source: SmrtStats / StatsConnect, team statistics (event data). Possession and possession length are the average of the per-match values. Built-up attacks = share of attacks the provider labels positional. "
            "Wins near their box = ball recoveries in the final third. World Cup teams played 4 to 8 matches, CPL clubs 28 to 31, so World Cup figures move more from match to match.",
            "Fuente: SmrtStats / StatsConnect, estadísticas de equipo (datos de eventos). La posesión y la duración de la posesión son el promedio de los valores por partido. Ataque elaborado = proporción de ataques que el proveedor etiqueta como posicionales. "
            "Robos en campo rival = recuperaciones en el último tercio. Las selecciones jugaron de 4 a 8 partidos y los clubes de la CPL de 28 a 31, así que las cifras del Mundial varían más de un partido a otro.")
    return frame(num, X("How the teams play", "Cómo juegan los equipos"), body, "s7team", ftr=ftr,
                 sub='<div class="sub">' + X("Style of the national team of each elite player and of the club of each compared CPL player",
                                             "Estilo de la selección de cada jugador de élite y del club de cada jugador comparado de la CPL") + "</div>")



# ======================================================================================
# Slide 7 — where the CPL clubs defend (StatsBomb team-season stats; CPL only)
# ======================================================================================
SB = pd.read_csv(os.path.join(D, "sb_cpl_team_style.csv"), index_col=0)
SBV = pd.read_csv(os.path.join(D, "sb_cpl_validation.csv")).iloc[0]
SB2SM = {"Atlético Ottawa": "Atletico Ottawa", "FC Supra": "Supra du Quebec"}
SBLOGO = {"Cavalry FC": "cavalry", "HFX Wanderers FC": "hfx_wanderers", "Pacific FC": "pacific"}
# column: (field, decimals, axis lo, axis hi, suffix, EN title, ES title, EN sub, ES sub)
SBCOLS = [
    ("defensive_distance_m", 1, 41, 49.5, " m", "Height of the defence", "Altura de la defensa", "average distance from their own goal of their defensive actions", "distancia media a su propio arco de sus acciones defensivas"),
    ("fhalf_pressures_pct", 0, 40, 54, "%", "Pressing in the rival half", "Presión en campo rival", "% of their pressures made in the opponent's half", "% de sus presiones hechas en la mitad rival"),
    ("pressures_pg", 0, 125, 152, "", "Pressures per match", "Presiones por partido", "how often they press", "cuántas veces presionan"),
]


def slide_defence(num):
    S = "statsbomb cpl"
    from teams import CPL_TEAM_PLAYERS
    order = SB.sort_values("defensive_distance_m", ascending=False)
    rank = {c[0]: SB[c[0]].rank(ascending=False, method="min").astype(int) for c in SBCOLS}
    cav = "Cavalry FC"
    head = "".join(f'<div class="tc"><b>{X(c[5], c[6])}</b><i>{X(c[7], c[8])}</i></div>' for c in SBCOLS)
    rows = ""
    for team, r in order.iterrows():
        sm = SB2SM.get(team, team)
        cells = ""
        for fld, dec, lo, hi_, suf, *_ in SBCOLS:
            v = float(r[fld])
            w = max(3, min(97, (v - lo) / (hi_ - lo) * 100))
            txt = (f1(v, S + " " + team + " " + fld) if dec else f0(v, S + " " + team + " " + fld)) + suf
            cells += f'<div class="tc"><b>{txt}</b><span class="tb dp"><i style="left:{w:.0f}%"></i></span></div>'
        pl = ", ".join(SHORTN.get(p, p.split()[-1]) for p in CPL_TEAM_PLAYERS[sm])
        rows += (f'<div class="{"trow hi" if team == cav else "trow"}"><div class="tt">{_crest(sm, SBLOGO.get(team))}<div><b>{TEAM_NAME[LANG][sm]}</b>'
                 f'<small>{pl + " · " if pl else ""}{f0(r["matches"], S)} {X("matches", "partidos")}</small></div></div>{cells}</div>')
    axis = "".join(f'<div class="tc ax"><span>{(f1 if c[1] else f0)(c[2], S)}{c[4]}</span><span>{(f1 if c[1] else f0)(c[3], S)}{c[4]}</span></div>' for c in SBCOLS)
    # claims, checked in code
    assert SB["defensive_distance_m"].idxmax() == "Forge FC" and SB["defensive_distance_m"].idxmin() == "Atlético Ottawa"
    assert rank["defensive_distance_m"][cav] == 4 and rank["pressures_pg"][cav] == 7 and rank["fhalf_pressures_pct"][cav] == 4
    assert SBV["highest_official"] == SBV["highest_events"] and SBV["lowest_official"] == SBV["lowest_events"] and SBV["pearson"] > 0.97
    dd = SB["defensive_distance_m"]
    nt = len(SB)
    ord_ = lambda k: f"{k}.º" if ES else {1: "1st", 2: "2nd", 3: "3rd"}.get(k, f"{k}th")  # noqa: E731
    notes = X(
        f'<div class="tn"><h4>Cavalry defends at a middle height</h4><p>On average its defensive actions happen {f1(dd[cav], S)} m from its own goal, '
        f'{ord_(rank["defensive_distance_m"][cav])} of {f0(nt, S)} clubs. Forge defends highest ({f1(dd.max(), S)} m), Atlético Ottawa lowest ({f1(dd.min(), S)} m).</p></div>'
        f'<div class="tn"><h4>Among the clubs that press least</h4><p>{f0(SB.loc[cav, "fhalf_pressures_pct"], S)}% of its pressures come in the opponent\'s half ({ord_(rank["fhalf_pressures_pct"][cav])} of {f0(nt, S)}) '
        f'and it presses {f0(SB.loc[cav, "pressures_pg"], S)} times per match ({ord_(rank["pressures_pg"][cav])} of {f0(nt, S)}).</p></div>'
        f'<div class="tn limit"><h4>Compact or stretched?</h4><p>It cannot be measured. It needs the position of all players (StatsBomb 360), and for the CPL 2026 the API returns no 360 data. '
        f'This measure does not exist either for the World Cup teams in the data we have access to.</p></div>',
        f'<div class="tn"><h4>Cavalry defiende a media altura</h4><p>En promedio, sus acciones defensivas ocurren a {f1(dd[cav], S)} m de su propio arco: '
        f'{ord_(rank["defensive_distance_m"][cav])} de {f0(nt, S)} clubes. Forge defiende más arriba ({f1(dd.max(), S)} m) y Atlético Ottawa más abajo ({f1(dd.min(), S)} m).</p></div>'
        f'<div class="tn"><h4>De los clubes que menos presionan</h4><p>El {f0(SB.loc[cav, "fhalf_pressures_pct"], S)}% de sus presiones ocurre en la mitad rival ({ord_(rank["fhalf_pressures_pct"][cav])} de {f0(nt, S)}) '
        f'y presiona {f0(SB.loc[cav, "pressures_pg"], S)} veces por partido ({ord_(rank["pressures_pg"][cav])} de {f0(nt, S)}).</p></div>'
        f'<div class="tn limit"><h4>¿Compacto o estirado?</h4><p>No se puede medir. Haría falta la posición de todos los jugadores (StatsBomb 360) y, para la CPL 2026, la API no devuelve datos 360. '
        f'Tampoco existe esta medida para las selecciones del Mundial en los datos a los que tenemos acceso.</p></div>')
    body = ('<div class="content tbody sbbody"><div class="tpanel"><div class="th"><h3>'
            + X("CPL 2026 · where each club defends and how much it presses", "CPL 2026 · dónde defiende cada club y cuánto presiona")
            + f'</h3><span>{X("StatsBomb · sorted from the highest to the lowest defence", "StatsBomb · de la defensa más alta a la más baja")}</span></div>'
            f'<div class="trow thead sb"><div class="tt"></div>{head}</div>{rows}'
            f'<div class="trow thead sb axis"><div class="tt"></div>{axis}</div></div></div>'
            f'<div class="tnotes sbnotes">{notes}</div>')
    ftr = X("Source: StatsBomb API, Canadian Premier League 2026 team season statistics (all matches, playoffs included). Height of the defence = StatsBomb's \"Defensive Distance\": the average distance, in metres, from the team's own goal at which it makes defensive actions; "
            f"it shows where a team defends, not the exact position of its defensive line. Check: recomputed from the raw events of the {f0(SBV['matches_checked'], S)} matches, it keeps the same highest and lowest clubs and correlates {f2(SBV['pearson'], S)} with StatsBomb's figure (the level differs by about 3 m because the set of actions counted differs).",
            "Fuente: API de StatsBomb, estadísticas de temporada por equipo de la Canadian Premier League 2026 (todos los partidos, con playoffs). Altura de la defensa = «Defensive Distance» de StatsBomb: la distancia media, en metros, a su propio arco a la que el equipo hace acciones defensivas; "
            f"muestra dónde defiende un equipo, no la posición exacta de su línea defensiva. Control: recalculada con los eventos de los {f0(SBV['matches_checked'], S)} partidos mantiene el club más alto y el más bajo y correlaciona {f2(SBV['pearson'], S)} con la cifra de StatsBomb (el nivel difiere unos 3 m porque el conjunto de acciones contadas es distinto).")
    return frame(num, X("Where the CPL clubs defend", "Dónde defienden los clubes de la CPL"), body, "s7team", ftr=ftr,
                 sub='<div class="sub">' + X("Only the CPL: StatsBomb data for the clubs of the compared players",
                                             "Solo la CPL: datos de StatsBomb de los clubes de los jugadores comparados") + "</div>")



# ======================================================================================
# Slides 4 / 5 — position profile
# ======================================================================================
CORNER_ID = {"technical": "tech", "physical": "phys", "mental": "ment", "social": "soc"}
BAR_COLOR = ["#C8102E", "#13213A"]


def fmtv(v, kind, src):
    return f1(v, src) + ("%" if kind == "pct" else "")


def profile_slide(num, role, keys):
    el = elite[role]
    metrics = METRICS[role]
    chips = []
    for _, r in el.iterrows():
        nm = SHORTN.get(r["name"], r["name"])
        w = ' <span class="w">⚠</span>' if r["mins"] < 800 else ""
        chips.append(f'<span class="elite">{avatar(r["name"], "av xs")}{nm} <small>{f0(r["mins"],"elite "+nm+" mins")} min</small>{w}</span>')
    pls = []
    for i, k in enumerate(keys):
        row = prow(sc[("cpl", role)], CAVALRY[k]["id"])
        pls.append(f'<span class="pl"><span class="avw" style="--pc:{BAR_COLOR[i]}">{avatar(CAVALRY[k]["name"], "av xs")}</span>{CAVALRY[k]["name"]} '
                   f'<small>{f0(row["mins"],k+" mins")} min</small></span>')
    strip = (f'<div class="strip"><div class="grp"><span class="lab">{X("Elite = 100", "Élite = 100")}</span>{"".join(chips)}</div>'
             f'<div class="sep"></div><div class="grp"><span class="lab">Cavalry FC</span>{"".join(pls)}</div></div>')
    anchor = "Rodri" if role == 6 else "Vitinha"

    def panel(corner, extra_note=""):
        ms = [m for m in metrics if m["corner"] == corner]
        rows = []
        for m in ms:
            k = m["key"]
            g0 = gap[(gap["key"] == keys[0]) & (gap["metric"] == k)].iloc[0]
            ev = f1(float(g0["elite_mean"]), f"elite mean {k}") + ("%" if m["kind"] == "pct" else "")
            av = fmtv(float(g0["anchor_value"]), m["kind"], f"anchor {k}")
            sub = (X("elite ", "élite ") + ev + " · " + anchor + " " + av + (X(" per 90 min", " cada 90 min") if m["kind"] == "per90" else ""))
            tk = f'<div class="tk" style="left:{4 + min(float(g0["cpl_top_gap"]), 200) / 200 * 92:.1f}%"></div>'
            lanes = vals = ""
            for i, key in enumerate(keys):
                g = G(key, k)
                gi = float(g["gap_index"])
                x = 4 + min(gi, 200) / 200 * 92
                lo, hi = (x, 50) if x < 50 else (50, x)
                cls = "neg" if gi < 100 else "pos"
                nm_ = CAVALRY[key]["name"]
                pf = os.path.exists(os.path.join(ROOT, f"assets/photos/{slug(nm_)}.png"))
                inner = f'<img src="assets/photos/{slug(nm_)}.png" alt="">' if pf else CAV_INIT[key]
                lanes += (f'<div class="ln"><i class="seg {cls}" style="left:{lo:.1f}%;width:{hi - lo:.1f}%"></i>'
                          f'<b class="dt{" ph" if pf else ""}" style="left:{x:.1f}%;--pc:{BAR_COLOR[i]}">{inner}</b></div>')
                lab = rec(f"{gi:.0f}", f"gap {key} {k}")
                rv = fmtv(float(g["cpl_value"]), m["kind"], f"cpl {key} {k}")
                vals += f'<div class="vl {cls}"><b>{lab}%</b><small>{rv}</small></div>'
            rows.append(f'<div class="row"><div class="ml"><b>{LABEL[LANG][k]}</b><span>{sub}</span></div>'
                        f'<div class="dvw"><div class="dv"><i class="zl"></i><i class="zr"></i><i class="ax"></i>{lanes}{tk}</div>'
                        f'<div class="vals">{vals}</div></div></div>')
        return (f'<div class="card pan {"full" if corner=="technical" else ""}" style="--c:{CORNER_COLOR[corner]}">'
                f'<div class="ph"><h3>{CL[corner]}</h3><span>{CORNER_DESC[LANG][corner]}</span><span class="vh">{X("% of the elite level · player figure", "% del nivel élite · cifra del jugador")}</span>'
                f'</div>'
                f'<div class="rows">{"".join(rows)}</div>{extra_note}</div>')

    sp, po, cv = POSS["Spain"], POSS["Portugal"], POSS["Cavalry FC"]
    n100 = rec("100", "web: opta top-100 leagues via wakingthered 2026-11-21")
    n15 = rec("15", "web: opta mls outside top-15 via wakingthered 2026-11-21")
    ctx = ('<div class="note">' + X(
        f'Possession: Cavalry had {f1(cv,"poss Cavalry")}% of the ball over {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} CPL games; Spain {f1(sp,"poss Spain")}% and Portugal {f1(po,"poss Portugal")}% at the World Cup.<br>'
        f"<b>League level:</b> the World Cup gathers the best national teams; the CPL is not among Opta's top {n100} leagues (MLS fell out of the top {n15}).",
        f'Posesión: Cavalry tuvo el balón el {f1(cv,"poss Cavalry")}% del tiempo en {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} partidos de CPL; España {f1(sp,"poss Spain")}% y Portugal {f1(po,"poss Portugal")}% en el Mundial.<br>'
        f"<b>Nivel de las ligas:</b> el Mundial reúne a las mejores selecciones del planeta; la CPL no figura entre las {n100} mejores ligas del ranking de Opta (la MLS salió del Top {n15}).") + '</div>')
    body = ('<div class="content"><div class="left">' + panel("technical") + '</div><div class="right">'
            + "".join(f'<div style="display:flex;flex-direction:column;flex:{ {"physical":200,"mental":148,"social":150}[c] } 1 0">'
                      + panel(c, ctx if c == "social" else "") + "</div>" for c in ("physical", "mental", "social"))
            + "</div></div>")
    if role == 6:
        elite_desc = X("Rodri + the four best sixes by overall rating", "Rodri + los cuatro mejores 6 por nota global")
        excl = X("; Lisandro Martínez excluded as a centre-back", "; Lisandro Martínez excluido por ser central")
    else:
        elite_desc = X("Vitinha + the four best eights by overall rating", "Vitinha + los cuatro mejores 8 por nota global")
        okon = float(sc[("wc", 8)][sc[("wc", 8)]["id"] == 366509]["mins"].iloc[0])
        excl = X(f"; Ime Okon left out ({f0(okon, 'okon mins')} min only)", f"; sin Ime Okon (solo {f0(okon, 'okon mins')} min)")
    ftr = X(
        f"How to read it: the black centre line is the elite level (100). A bar to the left means the player falls short of it (50 = half of what the elite does); to the right, the player beats it (200 = double). "
        f"For ball losses, fewer is better, so the bar is flipped. Elite = {elite_desc}, 400+ min{excl}. ◆ = average of the three best CPL players of the role. ⚠ = under 800 min. "
        f"xG/xA and progressive carries are left out (unreliable in this feed). League level: Opta Power Rankings, via Waking The Red (21 Nov 2026).",
        f"Cómo se lee: la línea negra del centro es el nivel de la élite (100). Barra a la izquierda = al jugador le falta (50 = la mitad de lo que hace la élite); a la derecha = la supera (200 = el doble). "
        f"En pérdidas de balón, menos es mejor, por eso la barra va al revés. Élite = {elite_desc}, 400+ min{excl}. ◆ = promedio de los tres mejores de la CPL en el rol. ⚠ = menos de 800 min. "
        f"xG/xA y conducciones progresivas excluidos (poco fiables en este feed). Nivel de las ligas: Opta Power Rankings, vía Waking The Red (21-nov-2026).")
    for v in ("50", "200"):
        rec(v, "explanatory example for the bars: 50 = half, 200 = double")
    title = X(f"Position profile of the {role}: World Cup elite vs Cavalry", f"Perfil de posición del {role}: élite del Mundial vs Cavalry")
    n_el, n_ex, rl = f0(len(el), "elite n"), f0(len(el) - 1, "elite n extra"), f0(role, "role")
    vs = ('<div class="sub vsline">' + X(
        f"Cavalry's {rl}s are measured against the average of {n_el} World Cup references: {anchor} and the tournament's {n_ex} best {rl}s. 100 = matching those {n_el}.",
        f"Los {rl} de Cavalry se miden contra el promedio de {n_el} referentes del Mundial: {anchor} y los {n_ex} mejores {rl} del torneo. 100 = igualar a esos {n_el}.") + '</div>')
    sub = vs + ('<div class="sub keyline">' + X("◀ below the elite", "◀ por debajo de la élite") + '<i class="c0">' + X("100 = elite level at the World Cup", "100 = nivel de la élite del Mundial")
           + '</i>' + X("better than the elite ▶", "mejor que la élite ▶") + '<u class="dm"></u>' + X("the CPL's three best players", "los tres mejores de la CPL") + '</div>')
    return frame(num, title, body, "s45", extra=strip, ftr=ftr, sub=sub)


# ======================================================================================
# Slide 8 — one conclusion per corner + next step per player
# ======================================================================================
def slide8():
    S = "s8"
    g = G
    k_int, b_int = g("kobza", "interceptions"), g("baldisimo", "interceptions")
    k_pr, b_pr = g("kobza", "prog_passes"), g("baldisimo", "prog_passes")
    k_bx, b_bx = g("kobza", "passes_into_box"), g("baldisimo", "passes_into_box")
    c_rc, p_rc = g("camargo", "prog_received"), g("paton", "prog_received")
    c_bx, p_bx = g("camargo", "passes_into_box"), g("paton", "passes_into_box")
    rec_ = {k: g(k, "recoveries") for k in CAVALRY}
    c_ft, p_ft = g("camargo", "ft_recoveries"), g("paton", "ft_recoveries")
    ls = {k: g(k, "losses") for k in CAVALRY}
    up = {k: g(k, "passes_into_duel_pct") for k in CAVALRY}
    soc = {k: g(k, "poss_involved_pct") for k in CAVALRY}
    cv, sp, po = POSS["Cavalry FC"], POSS["Spain"], POSS["Portugal"]

    # every claim below must hold in the data, otherwise the build stops
    assert min(k_int["gap_index"], b_int["gap_index"]) >= 100
    assert max(k_pr["gap_index"], b_pr["gap_index"]) < 60 and max(k_bx["gap_index"], b_bx["gap_index"]) < 70
    assert min(c_rc["gap_index"], p_rc["gap_index"]) > 100 and max(c_bx["gap_index"], p_bx["gap_index"]) < 80
    assert k_pr["cpl_top_gap"] >= 90 and k_bx["cpl_top_gap"] >= 100          # CPL best 6s reach the elite
    assert c_ft["cpl_top_gap"] < 80 and c_rc["cpl_top_gap"] > 100   # CPL best 8s
    assert min(r["gap_index"] for r in rec_.values()) >= 90
    assert c_ft["gap_index"] < 30 and p_ft["gap_index"] < 80
    assert max(r["gap_index"] for r in ls.values()) < 100
    assert min(up["kobza"]["gap_index"], up["baldisimo"]["gap_index"]) >= 100
    assert max(up["camargo"]["gap_index"], up["paton"]["gap_index"]) < 95
    assert soc["kobza"]["cpl_top_gap"] < 100
    widest = {k: min(CORNERS, key=lambda c: prof.loc[k, f"gap_{c}"]) for k in CAVALRY}
    assert [k for k, v in widest.items() if v != "social"] == ["camargo"] and widest["camargo"] == "mental"

    mins_el = pd.concat([elite[6]["mins"], elite[8]["mins"]])
    n_el, n_small = len(mins_el), int((mins_el < 800).sum())
    cav_mins = [prow(sc[("cpl", p["role"])], p["id"])["mins"] for p in CAVALRY.values()]
    margin = {}
    for role in (6, 8):
        nx = len(elite[role]) - 1
        w = sc[("wc", role)]
        w = w[(w["mins"] >= 400) & (~w["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"], *EXCLUDE_ELITE]))].sort_values("composite", ascending=False)
        margin[role] = float(w["composite"].iloc[nx - 1] - w["composite"].iloc[nx])
    lv = lambda k: f1(ls[k]["cpl_value"], S)  # noqa: E731
    le = lambda k: f1(ls[k]["elite_mean"], S)  # noqa: E731
    gi = lambda r: f0(r["gap_index"], S)  # noqa: E731
    gt = lambda r: f0(r["cpl_top_gap"], S)  # noqa: E731

    takes = [
        ("technical",
         X("They read the game well, but struggle to move the team forward.",
           "Leen bien el juego, pero les cuesta hacer avanzar al equipo."),
         X(f"Kobza and Baldisimo cut out passes like an elite 6 ({gi(k_int)}% and {gi(b_int)}% of the elite level), but move the game forward with the pass far less "
           f"({gi(k_pr)}% and {gi(b_pr)}%) and rarely slip one into the box ({gi(k_bx)}% and {gi(b_bx)}%). The CPL's three best 6s do reach that level "
           f"({gt(k_pr)}% and {gt(k_bx)}%). Camargo and Paton show up to receive forward, but fall short in the final pass into the box ({gi(c_bx)}% and {gi(p_bx)}%).",
           f"Kobza y Baldisimo cortan pases como un 6 de élite ({gi(k_int)}% y {gi(b_int)}% del nivel de la élite), pero hacen avanzar el juego con el pase mucho menos "
           f"({gi(k_pr)}% y {gi(b_pr)}%) y casi no filtran hacia el área ({gi(k_bx)}% y {gi(b_bx)}%). Los tres mejores 6 de la CPL sí llegan a ese nivel "
           f"({gt(k_pr)}% y {gt(k_bx)}%). Camargo y Paton aparecen para recibir hacia adelante, pero se quedan cortos en el pase final al área ({gi(c_bx)}% y {gi(p_bx)}%).")),
        ("physical",
         X("They win the ball back like the elite, but the 8s win it less in the opponent's half.",
           "Recuperan como la élite, pero los 8 roban menos en campo rival."),
         X(f"Balls won back: {gi(rec_['kobza'])}% (Kobza), {gi(rec_['baldisimo'])}% (Baldisimo), {gi(rec_['camargo'])}% (Camargo) and {gi(rec_['paton'])}% (Paton) of the elite level. "
           f"The difference is where: near the opponent's box Camargo reaches only {gi(c_ft)}% and Paton {gi(p_ft)}%; the CPL's three best 8s, {gt(c_ft)}%: "
           f"a shortfall of the whole league.",
           f"Balones recuperados: {gi(rec_['kobza'])}% (Kobza), {gi(rec_['baldisimo'])}% (Baldisimo), {gi(rec_['camargo'])}% (Camargo) y {gi(rec_['paton'])}% (Paton) del nivel de la élite. "
           f"La diferencia está en dónde: cerca del área rival Camargo llega solo al {gi(c_ft)}% y Paton al {gi(p_ft)}%; los tres mejores 8 de la CPL, al {gt(c_ft)}%: "
           f"es una carencia de toda la liga.")),
        ("mental",
         X("They look after the ball less than the elite; under pressure the 6s hold up and the 8s slip a little.",
           "Cuidan menos el balón que la élite; bajo presión los 6 aguantan y los 8 flaquean un poco."),
         X(f"Balls lost every 90 minutes: {lv('kobza')} (Kobza) and {lv('baldisimo')} (Baldisimo) against {le('kobza')} for the elite 6s; {lv('camargo')} (Camargo) and "
           f"{lv('paton')} (Paton) against {le('camargo')} for the elite 8s. With pressure on, the 6s complete their passes like the elite ({gi(up['kobza'])}% and {gi(up['baldisimo'])}%); "
           f"the 8s slip to {gi(up['camargo'])}% and {gi(up['paton'])}%.",
           f"Pérdidas cada 90 minutos: {lv('kobza')} (Kobza) y {lv('baldisimo')} (Baldisimo) frente a {le('kobza')} de la élite en el 6; {lv('camargo')} (Camargo) y "
           f"{lv('paton')} (Paton) frente a {le('camargo')} en el 8. Con presión encima, los 6 completan sus pases como la élite ({gi(up['kobza'])}% y {gi(up['baldisimo'])}%); "
           f"los 8 bajan a {gi(up['camargo'])}% y {gi(up['paton'])}%.")),
        ("social",
         X("They take part less in the team's combinations — partly because of the team context.",
           "Participan menos del juego asociado — en parte por el contexto del equipo."),
         X(f"They are involved in fewer team moves than the elite: Kobza {gi(soc['kobza'])}%, Baldisimo {gi(soc['baldisimo'])}%, Camargo {gi(soc['camargo'])}% and Paton {gi(soc['paton'])}% "
           f"of the elite level (the CPL's best 6s, {gt(soc['kobza'])}%). Cavalry had the ball {f1(cv,S)}% of the time; Spain {f1(sp,S)}% and Portugal {f1(po,S)}%: "
           f"with less ball there are fewer moves to join. For Camargo, what separates him most from the elite is the mental side.",
           f"Intervienen en menos jugadas del equipo que la élite: Kobza {gi(soc['kobza'])}%, Baldisimo {gi(soc['baldisimo'])}%, Camargo {gi(soc['camargo'])}% y Paton {gi(soc['paton'])}% "
           f"del nivel de la élite (los mejores 6 de la CPL, {gt(soc['kobza'])}%). Cavalry tuvo el balón el {f1(cv,S)}% del tiempo; España, {f1(sp,S)}%, y Portugal, {f1(po,S)}%: "
           f"con menos balón hay menos jugadas en las que participar. Para Camargo, lo que más lo separa de la élite es lo mental.")),
    ]
    left = "".join(f'<div class="take"><div class="n">{i+1}</div><div>{chip_tag(c)}<h4>{h}</h4><p>{t}</p></div></div>'
                   for i, (c, h, t) in enumerate(takes))
    n100 = rec("100", "web: opta top-100 leagues via wakingthered 2026-11-21")
    n15 = rec("15", "web: opta mls outside top-15 via wakingthered 2026-11-21")
    caution = X(
        f"<b>How to read it:</b> a direction, not a verdict. {f0(n_small,S)} of the {f0(n_el,S)} elite players played under 800 minutes (Cavalry's four, between "
        f"{f0(min(cav_mins),S)} and {f0(max(cav_mins),S)}), and the competitions are at different levels: the World Cup gathers the best national teams, while the CPL is not among "
        f"Opta's top {n100} leagues (MLS fell out of the top {n15}).",
        f"<b>Cómo leerlo:</b> es una orientación, no una sentencia. {f0(n_small,S)} de los {f0(n_el,S)} jugadores de élite jugaron menos de 800 minutos (los cuatro de Cavalry, entre "
        f"{f0(min(cav_mins),S)} y {f0(max(cav_mins),S)}) y las competiciones son de distinto nivel: el Mundial reúne a las mejores selecciones, mientras la CPL no figura entre las "
        f"{n100} mejores ligas del ranking de Opta (la MLS salió del Top {n15}).")

    right = ""
    for k, p in CAVALRY.items():
        gs = gap[gap["key"] == k]
        best = gs.sort_values("gap_index", ascending=False).iloc[0]
        worst = gs.sort_values("gap_index").iloc[0]
        meters = ""
        for c in CORNERS:
            v = float(prof.loc[k, f"gap_{c}"])
            w = min(v, 150) / 150 * 100
            meters += (f'<div class="m4"><span class="mn" style="color:{CORNER_COLOR[c]}">{CL[c]}</span>'
                       f'<span class="tr"><i style="width:{w:.1f}%;background:{CORNER_COLOR[c]}"></i><u></u></span><b>{f0(v, S)}%</b></div>')
        line = X(f"<b>Closest to the elite level:</b> {PHRASE['en'][best['metric']]} ({f0(best['gap_index'], S)}%). <b>Furthest from it:</b> {PHRASE['en'][worst['metric']]} ({f0(worst['gap_index'], S)}%).",
                 f"<b>Lo más cercano a la élite:</b> {PHRASE['es'][best['metric']]} ({f0(best['gap_index'], S)}%). <b>Lo que más le falta:</b> {PHRASE['es'][worst['metric']]} ({f0(worst['gap_index'], S)}%).")
        typ = f0(float(gs["gap_index"].median()), S)
        right += (f'<div class="step">{photo(k)}<div><h4>{p["name"]} <small>{X("No.", "N.º")} {p["role"]} · {f0(prow(sc[("cpl", p["role"])], p["id"])["mins"], S)} min</small>'
                  f'<span class="typ">{X("Typical level", "Nivel típico")} <b>{typ}%</b></span></h4>'
                  f'<div class="m4s">{meters}</div><p>{line}</p></div></div>')
    body = (f'<div class="content"><div class="card left"><div class="h">{X("What the comparison tells us", "Lo que nos dice la comparación")}</div>{left}'
            f'<div class="note6">{caution}</div></div>'
            f'<div class="card right"><div class="h">{X("Each player against the elite", "Cada jugador frente a la élite")}</div>'
            f'<div class="hs">{X("How each corner of development compares with the elite level (the line marks the elite)", "Cómo está cada esquina de desarrollo frente al nivel de la élite (la línea marca la élite)")}</div>{right}</div></div>')
    ftr = X(
        "Percentages = Cavalry player compared with the World Cup elite level (100 = elite; ball losses: elite ÷ player). Elite 6s: Rodri, Paredes, Kimmich, Berge, Xhaka. "
        "Elite 8s: Vitinha, Pedri, Eustaquio, Anderson, Berge. CPL best = average of the three best CPL players of the role. xG/xA and progressive carries are excluded (unreliable in this feed). Typical level = the middle value (median) of the 12 measures against the elite: half of them are above it, half below.",
        "Porcentajes = jugador de Cavalry frente al nivel de la élite del Mundial (100 = élite; pérdidas de balón: élite ÷ jugador). Élite de los 6: Rodri, "
        "Paredes, Kimmich, Berge, Xhaka. Élite de los 8: Vitinha, Pedri, Eustaquio, Anderson, Berge. Mejores de la CPL = promedio de los tres mejores de la CPL en el rol. xG/xA y conducciones progresivas excluidos (poco fiables en este feed). Nivel típico = valor central (mediana) de las 12 medidas frente a la élite: la mitad queda por encima y la otra mitad por debajo.")
    return frame(10, X("Takeaways · the 4 corners", "Conclusiones · las 4 esquinas"), body, "s6", ftr=ftr)


def main():
    parts = [slide1(), *slides_2_to_5(), slide_teams(6), slide_defence(7), profile_slide(8, 6, ["kobza", "baldisimo"]),
             profile_slide(9, 8, ["camargo", "paton"]), slide8()]
    doc = (f"<!doctype html><html lang='{LANG}'><head><meta charset='utf-8'>"
           f"<title>{X('The 6 and the 8 — Task 9', 'El 6 y el 8 — Tarea 9')}</title>"
           "<link rel='stylesheet' href='style.css'></head><body>" + "\n".join(parts) + "</body></html>")
    with open(os.path.join(ROOT, f"report_{LANG}.html"), "w", encoding="utf-8") as fh:
        fh.write(doc)
    with open(os.path.join(D, f"slide_facts_{LANG}.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["formatted_number", "source"])
        for k in sorted(FACTS):
            w.writerow([k, " | ".join(sorted(FACTS[k]))])
    print(LANG, "slides:", len(parts), "| facts:", len(FACTS))


if __name__ == "__main__":
    main()
