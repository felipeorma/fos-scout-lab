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
from spec import (CAVALRY, CORNER_COLOR, CORNERS, COVER, CPL_OTHERS, METRICS, SHOW_HOW_FAR_SLIDE, SHOW_SHAPE_SLIDE, WC_TRAIT)  # noqa: E402

TOTAL_SLIDES = 10 + int(SHOW_SHAPE_SLIDE) + int(SHOW_HOW_FAR_SLIDE)

LANG = i18n.LANG
ES = LANG == "es"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
CARD_W, CARD_H = json.load(open(os.path.join(ROOT, "charts", f"sizes_{LANG}.json")))["card"]
CL = CORNER_LABEL[LANG]

sc = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}
elite = {r: pd.read_csv(os.path.join(D, f"elite_{r}.csv")) for r in (6, 8)}
gap = pd.read_csv(os.path.join(D, "gap_index.csv"))
TS = pd.read_csv(os.path.join(D, "team_style.csv"), index_col=0)
prof = pd.read_csv(os.path.join(D, "cavalry_profile.csv")).set_index("key")
RK = pd.read_csv(os.path.join(D, "wc_rank.csv"))
GR = pd.read_csv(os.path.join(D, "gap_ranges.csv")).set_index("key")
GA = pd.read_csv(os.path.join(D, "gap_adjusted.csv"))
POSS = TS["possession_pct"].round(2).to_dict()
POSS_N = TS["matches"].to_dict()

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
FLAG = {"Rodri": "spain", "Vitinha": "portugal", "Granit Xhaka": "switzerland", "Leandro Paredes": "argentina", "Elliot Anderson": "england",
        "Declan Rice": "england", "Pedri": "spain", "Adrien Rabiot": "france", "Enzo Fernández": "argentina", "Bruno Guimarães": "brazil"}
SHORTN = {"Leandro Paredes": "Paredes", "Granit Xhaka": "Xhaka", "Elliot Anderson": "Anderson", "Declan Rice": "Rice", "Adrien Rabiot": "Rabiot",
          "Enzo Fernández": "E. Fernández", "Bruno Guimarães": "Guimarães"}
PHOTO = {"rodri": "rodri", "vitinha": "vitinha", "kobza": "eryk_kobza", "baldisimo": "michael_baldisimo",
         "camargo": "sergio_camargo", "paton": "harry_paton"}
INIT = {"rodri": "R", "vitinha": "V", "kobza": "EK", "baldisimo": "MB", "camargo": "SC", "paton": "HP"}


def join_names(names):
    names = list(names)
    return ", ".join(names[:-1]) + X(" and ", " y ") + names[-1] if len(names) > 1 else names[0]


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
    "competition and role; the overall rating is the average of the 12 measures. Data pulled from the connector on 29 Nov–1 Dec 2026 and re-checked on 30 Nov and 1 Dec 2026.",
    "Fuente: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 (competición 1662) y Canadian Premier League 2026 "
    "con playoffs (competición 70). Por 90 = total de la temporada ÷ minutos × 90. Las posiciones (0–100) se calculan dentro "
    "de cada competición y rol; la nota global es el promedio de las 12 medidas. Datos extraídos del conector entre el 29-nov y el 1-dic-2026 y re-verificados el 30-nov y el 1-dic-2026.")
SOURCE_SHORT = X(
    "Source: SmrtStats / StatsConnect — FIFA World Cup 2026 (comp. 1662) and Canadian Premier League 2026 incl. playoffs (comp. 70); pulled on 29 Nov–1 Dec 2026 and re-checked on 30 Nov and 1 Dec 2026. "
    "Per 90 = total ÷ minutes × 90; positions (0–100) inside each competition and role; overall rating = average of the 12 measures.",
    "Fuente: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 (comp. 1662) y Canadian Premier League 2026 con playoffs (comp. 70); extraídos entre el 29-nov y el 1-dic-2026 y re-verificados el 30-nov y el 1-dic-2026. "
    "Por 90 = total ÷ minutos × 90; posiciones (0–100) dentro de cada competición y rol; nota global = promedio de las 12 medidas.")
HDR_L = X("<b>Task 9</b> · Positional play · Position-specific profile",
          "<b>Tarea 9</b> · Juego de posición · Perfil específico por posición")
HDR_R = X("Canada Soccer Pro Diploma · {n} / " + str(TOTAL_SLIDES), "Pro Diploma Canada Soccer · {n} / " + str(TOTAL_SLIDES))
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
    r6 = prow(sc[("wc", 6)], COVER[6])
    r8 = prow(sc[("wc", 8)], COVER[8])
    n6, n8 = r6["name"], r8["name"]
    corners = "".join(f'<span><i class="dot" style="background:{CORNER_COLOR[c]}"></i>{CL[c]}</span>' for c in CORNERS)
    HL = pd.read_csv(os.path.join(D, "fifa_elite_headline.csv")).set_index("player")
    PH = pd.read_csv(os.path.join(D, "fifa_elite_physical.csv")).set_index("player")

    def fifa90(nm, col, mins):
        return float(HL.loc[nm, col]) / float(mins) * 90

    ra, rb = r6["mins"], r8["mins"]
    rows_def = [  # FIFA figures (post-match reports): the same numbers as in the World Cup material
        (X("Passing volume", "Cantidad de pases"), fifa90(n6, "pass_att", ra), fifa90(n8, "pass_att", rb), ""),
        (X("Pass accuracy %", "Acierto de pase %"), float(HL.loc[n6, "pass_pct"]), float(HL.loc[n8, "pass_pct"]), "%"),
        (X("Line-breaking passes", "Pases que rompen líneas"), fifa90(n6, "line_break_comp", ra), fifa90(n8, "line_break_comp", rb), ""),
        (X("Tackles won", "Entradas ganadas"), fifa90(n6, "tackles_won", ra), fifa90(n8, "tackles_won", rb), ""),
        (X("Interceptions", "Intercepciones"), fifa90(n6, "interceptions", ra), fifa90(n8, "interceptions", rb), ""),
        (X("Distance covered (km)", "Distancia recorrida (km)"), float(PH.loc[n6, "dist_km_per90"]), float(PH.loc[n8, "dist_km_per90"]), ""),
    ]
    rows = ""
    for lab, va, vb, suf in rows_def:
        mx = max(va, vb)
        wa, wb = va / mx * 100, vb / mx * 100
        a_wins = va > vb
        sa = f1(va, "cover 6 fifa " + lab) + suf
        sb = f1(vb, "cover 8 fifa " + lab) + suf
        rows += (f'<div class="dr"><b class="v a">{sa}</b><span class="bw a"><i class="{"win" if a_wins else "lose"}" style="width:{wa:.1f}%"></i></span>'
                 f'<span class="dl">{lab}</span><span class="bw b"><i class="{"lose" if a_wins else "win"}" style="width:{wb:.1f}%"></i></span><b class="v b">{sb}</b></div>')
    def side(cls, num, name, nat, key, row, role):
        warn = " ⚠" if row["mins"] < 800 else ""
        return (f'<div class="pl {cls}"><div class="ghost">{num}</div><div class="ph">{avatar(name, "pic")}</div>'
                f'<div class="pn">{name}</div><div class="pm">{logo(FLAG[name], "lg")}{X("No.", "N.º")} {role} · {NATION[LANG][name]} · '
                f'{f0(row["mins"], key + " mins")} min{warn}</div></div>')
    note = X("Different roles (6 vs 8): FIFA World Cup 2026 match-report data per 90 minutes. Longer bar = more. ⚠ = under 800 min.",
             "Roles distintos (6 vs 8): datos de los informes de partido de FIFA del Mundial 2026 cada 90 minutos. Barra más larga = más. ⚠ = menos de 800 min.")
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
{side("a", 6, n6, "", "cover 6", r6, 6)}<div class="vs">VS</div>{side("b", 8, n8, "", "cover 8", r8, 8)}
<div class="dstats">{rows}<div class="dnote">{note}</div></div>
<div class="cav"><span>Cavalry FC<br>CPL 2026</span></div>
<div class="ftr"><span>{X("Data: FIFA Training Centre match reports (World Cup 2026); SmrtStats / StatsConnect for the comparison with Canadian Premier League 2026 (incl. playoffs).", "Datos: informes de partido del Centro de Entrenamiento de FIFA (Mundial 2026); SmrtStats / StatsConnect para la comparación con la Canadian Premier League 2026 (con playoffs).")}</span><span></span></div>
</section>"""


# ======================================================================================
# Slides 2-5 — wheel comparisons (World Cup elite / CPL best)
# ======================================================================================
_hl = pd.read_csv(os.path.join(D, "fifa_elite_headline.csv")).set_index("player")  # FIFA post-match reports, all of each player's matches
SETS = charts.wheel_sets()
CLUB_LOGO = {"Cavalry FC": "cavalry", "HFX Wanderers FC": "hfx_wanderers", "Pacific FC": "pacific", "Atletico Ottawa": "atletico_ottawa", "Forge FC": "forge_fc",
             "Vancouver FC": "vancouver_fc", "Supra du Québec": "supra_du_quebec", "Inter Toronto FC": "inter_toronto"}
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
    trait = WC_TRAIT.get(int(pid)) if comp == "wc" else None
    trt = f'<span class="trt">· {trait[1] if ES else trait[0]}</span>' if trait else ""
    ps = sorted(((float(row[f"p_{m['key']}"]), m["key"]) for m in METRICS[role]), reverse=True)
    best = ", ".join(f"{PHRASE[LANG][k]} ({f0(v, S)})" for v, k in ps[:2])
    worst = f"{PHRASE[LANG][ps[-1][1]]} ({f0(ps[-1][0], S)})"
    chips = "".join(f'<span class="cc" style="background:{CORNER_COLOR[c]}">{CAB[c]} {f0(row["corner_"+c], S)}</span>' for c in CORNERS)
    txt = X(f"<b>Strongest:</b> {best}. <b>Weakest:</b> {worst}.", f"<b>Más fuerte:</b> {best}. <b>Más débil:</b> {worst}.")
    return (f'<div class="card wc {"hl" if hl else ""}"><div class="wh">{avatar(nm)}<div class="id"><div class="nm">{nm}</div>'
            f'<div class="pl2">{lg}{place}{trt}</div></div>'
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
    _all_a = pd.read_csv(os.path.join(D, "fifa_player_actions.csv"))
    _all_p = pd.read_csv(os.path.join(D, "fifa_player_physical.csv"))
    _tw = _all_a.groupby(["player", "team"])["tackles_won"].sum().sort_values(ascending=False)
    _km = (_all_p.groupby(["player", "team"])["total_m"].sum() / 1000).sort_values(ascending=False)
    assert _all_a["match"].nunique() == 104 and _tw.index[0] == ("RODRI", "Spain") and _tw.iloc[0] - _tw.iloc[1] >= 5 and _km.index[0] == ("RODRI", "Spain") and _km.iloc[0] - _km.iloc[1] >= 5
    hr = _hl.loc["Rodri"]
    el_names = {r: [SHORTN.get(n, n) for n in elite[r]["name"]] for r in (6, 8)}
    fa, fc, fp, ft_, fk_ = (f0(hr["pass_att"], "fifa rodri pass att"), f0(hr["pass_comp"], "fifa rodri pass comp"), f1(hr["pass_pct"], "fifa rodri pass pct"),
                            f0(hr["tackles_won"], "fifa rodri tackles won"), f1(hr["total_km"], "fifa rodri km"))
    physical = X(f"<li><b>Rodri in FIFA's match reports (8 matches):</b> {fa} passes attempted, {fc} completed ({fp}%), {ft_} tackles won and {fk_} km covered*, the most of the tournament in both.</li>",
                 f"<li><b>Rodri en los informes de FIFA (8 partidos):</b> {fa} pases intentados, {fc} completados ({fp}%), {ft_} entradas ganadas y {fk_} km recorridos*, lo más alto del torneo en ambas cosas.</li>")
    gaps_ = (_hl["pass_pct"] - _hl["smrt_pass_pct"])
    assert gaps_.min() > 2 and gaps_.max() < 8
    star = X(f" *FIFA post-match summary reports. FIFA counts completed passes more generously than SmrtStats (Rodri {fp}% against {f1(float(hr['smrt_pass_pct']), 'smrtstats rodri pass pct')}%; across the {f0(len(_hl), "n elite")} elite players the difference is {f1(gaps_.min(), 'fifa-smrt gap min')}–{f1(gaps_.max(), 'fifa-smrt gap max')} points), so every comparison with Cavalry uses SmrtStats on both sides.",
             f" *Informes de resumen de partido de FIFA. FIFA cuenta los pases completados de forma más generosa que SmrtStats (Rodri {fp}% frente a {f1(float(hr['smrt_pass_pct']), 'smrtstats rodri pass pct')}%; en los {f0(len(_hl), "n elite")} jugadores de élite la diferencia es de {f1(gaps_.min(), 'fifa-smrt gap min')}–{f1(gaps_.max(), 'fifa-smrt gap max')} puntos), por eso toda comparación con Cavalry usa SmrtStats en los dos lados.")
    out = []
    out.append(wheel_slide(2, "wc6", X("World Cup 2026 · the elite 6s", "Mundial 2026 · los 6 de élite"),
                           X(f"The five 6s chosen as the reference: {join_names(el_names[6])}. Each wheel compares the player with the {f0(n6,'wc pool6')} who played as a 6 in the tournament (270+ min)",
                             f"Los cinco 6 de referencia: {join_names(el_names[6])}. Cada rueda compara al jugador con los {f0(n6,'wc pool6')} que jugaron de 6 en el torneo (270+ min)"),
                           read_notes(physical), star, 6))
    out.append(wheel_slide(3, "wc8", X("World Cup 2026 · the elite 8s", "Mundial 2026 · los 8 de élite"),
                           X(f"The five 8s chosen as the reference, each with a different trait (written on each card). Each wheel compares the player with the {f0(n8,'wc pool8')} who played as an 8 in the tournament (270+ min)",
                             f"Los cinco 8 de referencia, cada uno con un rasgo distinto (escrito en cada ficha). Cada rueda compara al jugador con los {f0(n8,'wc pool8')} que jugaron de 8 en el torneo (270+ min)"),
                           read_notes(), "", 8))
    n100 = rec("100", "web: opta top-100 leagues via wakingthered 2026-11-21")
    n15 = rec("15", "web: opta mls outside top-15 via wakingthered 2026-11-21")
    def cpl_other_names(role):
        row = lambda i: prow(sc[("cpl", role)], i)  # noqa: E731
        return [f"{row(i)['name'].split()[-1]} ({TEAM_NAME[LANG][row(i)['team'].replace('Québec', 'Quebec')]})" for i in CPL_OTHERS[role]]

    def note_cpl(role):
        ids = [p["id"] for p in CAVALRY.values() if p["role"] == role] + list(CPL_OTHERS[role])
        low = [f"{prow(sc[('cpl', role)], i)['name']} ({f0(prow(sc[('cpl', role)], i)['mins'], 'cpl pool min')} min)" for i in ids if prow(sc[("cpl", role)], i)["mins"] < 900]
        extra = ""
        if low:
            extra = X(f"<li>{join_names(low)}: under 900 min, kept in the pool because he is one of the players chosen for this comparison.</li>",
                      f"<li>{join_names(low)}: menos de 900 min, se mantiene en el grupo por ser uno de los jugadores elegidos para esta comparación.</li>")
        return X(f"<li>Red border = Cavalry; the other three are the players of other clubs chosen for the comparison.</li>"
                 f"<li><b>League level:</b> the World Cup gathers the best national teams; the CPL is not among Opta's top {n100} leagues (MLS fell out of the top {n15}).</li>" + extra,
                 f"<li>Borde rojo = Cavalry; los otros tres son los jugadores de otros clubes elegidos para la comparación.</li>"
                 f"<li><b>Nivel de la liga:</b> el Mundial reúne a las mejores selecciones; la CPL no figura entre las {n100} mejores ligas del ranking de Opta (la MLS salió del Top {n15}).</li>" + extra)

    out.append(wheel_slide(4, "cpl6", X("CPL 2026 · Cavalry's 6s vs three more 6s", "CPL 2026 · los 6 de Cavalry vs otros tres 6"),
                           X(f"Cavalry's two sixes and three sixes of other clubs: {join_names(cpl_other_names(6))}. Each wheel compares only with the {f0(c6,'cpl pool6')} who played as a 6 in the CPL (900+ min)",
                             f"Los dos 6 de Cavalry y tres 6 de otros clubes: {join_names(cpl_other_names(6))}. Cada rueda compara solo con los {f0(c6,'cpl pool6')} que jugaron de 6 en la CPL (900+ min)"),
                           read_notes(note_cpl(6)), "", 6))
    out.append(wheel_slide(5, "cpl8", X("CPL 2026 · Cavalry's 8s vs three more 8s", "CPL 2026 · los 8 de Cavalry vs otros tres 8"),
                           X(f"Cavalry's two eights and three eights of other clubs: {join_names(cpl_other_names(8))}. Each wheel compares only with the {f0(c8,'cpl pool8')} who played as an 8 in the CPL (900+ min)",
                             f"Los dos 8 de Cavalry y tres 8 de otros clubes: {join_names(cpl_other_names(8))}. Cada rueda compara solo con los {f0(c8,'cpl pool8')} que jugaron de 8 en la CPL (900+ min)"),
                           read_notes(note_cpl(8)), "", 8))
    return out


# ======================================================================================
# Slide 6 — how the teams play (team-level event data; no tracking data)
# ======================================================================================
WC_TEAMS = [("Spain", "spain"), ("Portugal", "portugal"), ("Switzerland", "switzerland"), ("Argentina", "argentina"),
            ("England", "england"), ("France", "france"), ("Brazil", "brazil")]
CPL_TEAMS = [("Cavalry FC", "cavalry"), ("HFX Wanderers FC", "hfx_wanderers"), ("Pacific FC", "pacific"),
             ("Atletico Ottawa", "atletico_ottawa"), ("Inter Toronto FC", "inter_toronto"), ("Forge FC", "forge_fc"), ("Vancouver FC", "vancouver_fc"),
             ("Supra du Quebec", "supra_du_quebec")]
TEAM_NAME = {
    "en": {"Spain": "Spain", "Portugal": "Portugal", "Argentina": "Argentina", "Germany": "Germany", "Norway": "Norway",
           "Switzerland": "Switzerland", "Canada": "Canada", "England": "England", "Cavalry FC": "Cavalry FC",
           "HFX Wanderers FC": "HFX Wanderers", "Pacific FC": "Pacific FC", "Atletico Ottawa": "Atlético Ottawa",
           "Inter Toronto FC": "Inter Toronto", "Forge FC": "Forge FC", "Vancouver FC": "Vancouver FC",
           "Supra du Quebec": "Supra du Québec", "France": "France", "Brazil": "Brazil"},
    "es": {"Spain": "España", "Portugal": "Portugal", "Argentina": "Argentina", "Germany": "Alemania", "Norway": "Noruega",
           "Switzerland": "Suiza", "Canada": "Canadá", "England": "Inglaterra", "Cavalry FC": "Cavalry FC",
           "HFX Wanderers FC": "HFX Wanderers", "Pacific FC": "Pacific FC", "Atletico Ottawa": "Atlético Ottawa",
           "Inter Toronto FC": "Inter Toronto", "Forge FC": "Forge FC", "Vancouver FC": "Vancouver FC",
           "Supra du Quebec": "Supra du Québec", "France": "Francia", "Brazil": "Brasil"},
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
    top4 = ["Spain", "England", "Portugal", "Argentina"]
    assert cp["possession_pct"].max() < wc["possession_pct"].max() and cav["possession_pct"] < wc["possession_pct"].median()
    assert cp["long_pass_pct"].min() > wc["long_pass_pct"].min() and cav["long_pass_pct"] > wc["long_pass_pct"].max()
    assert wc.loc[["Spain", "Argentina"], "long_pass_pct"].max() < 6
    assert TS.loc[top4, "ft_recoveries_pm"].min() > 8 and cav["ft_recoveries_pm"] < 7 and cp["ft_recoveries_pm"].max() < 8
    assert cav["positional_attack_pct"] < TS.loc[["Spain", "Portugal", "Argentina"], "positional_attack_pct"].min()
    pv = [G(k, "passes")["gap_index"] for k in CAVALRY]
    assert 45 <= min(pv) and max(pv) <= 75
    # the player follows the team: among the elite 8s the passing volume goes with the possession of their national team
    from spec import ELITE_TEAM
    e8 = elite[8].set_index("name")
    t8 = {nm: ELITE_TEAM[int(e8.loc[nm, "id"])] for nm in e8.index}
    hi8, lo8 = max(e8.index, key=lambda n: e8.loc[n, "v_passes"]), min(e8.index, key=lambda n: e8.loc[n, "v_passes"])
    assert hi8 == "Pedri" and lo8 == "Bruno Guimarães" and TS.loc[t8[hi8], "possession_pct"] == max(TS.loc[t, "possession_pct"] for t in t8.values()) \
        and TS.loc[t8[lo8], "possession_pct"] == min(TS.loc[t, "possession_pct"] for t in t8.values())
    rng = lambda df, fld, d: f"{(f1 if d else f0)(df[fld].min(), S)}–{(f1 if d else f0)(df[fld].max(), S)}"  # noqa: E731
    pc = lambda v: f0(v, S)  # noqa: E731
    lo_hi = lambda df, fld, d, w: (f1 if d else f0)(df[fld].min(), S) + "% " + w + " " + (f1 if d else f0)(df[fld].max(), S) + "%"  # noqa: E731
    pp = lambda n: f0(e8.loc[n, "v_passes"], S)  # noqa: E731
    pq = lambda n: f0(TS.loc[t8[n], "possession_pct"], S)  # noqa: E731
    notes = X(
        f'<div class="tn"><h4>More ball, kept for longer</h4><p>The national teams of the elite players hold the ball between {lo_hi(wc, "possession_pct", 0, "and")} of the time; '
        f'the CPL clubs between {lo_hi(cp, "possession_pct", 0, "and")}, Cavalry {f0(cav["possession_pct"], S)}%. An average possession lasts {f0(wc["possession_secs"].min(), S)}–{f0(wc["possession_secs"].max(), S)} seconds '
        f'at the World Cup, {f0(cp["possession_secs"].min(), S)}–{f0(cp["possession_secs"].max(), S)} in the CPL.</p></div>'
        f'<div class="tn"><h4>A more direct game in the CPL</h4><p>Between {lo_hi(cp, "long_pass_pct", 1, "and")} of CPL passes are long (Cavalry {f1(cav["long_pass_pct"], S)}%), against '
        f'{lo_hi(wc, "long_pass_pct", 1, "and")} at the World Cup; Spain and Argentina stay near {f1(wc.loc[["Spain", "Argentina"], "long_pass_pct"].max(), S)}%.</p></div>'
        f'<div class="tn"><h4>They win it back higher up</h4><p>Spain, England, Portugal and Argentina win the ball near the opponent\'s box '
        f'{f1(TS.loc[top4, "ft_recoveries_pm"].min(), S)}–{f1(TS.loc[top4, "ft_recoveries_pm"].max(), S)} times per match; Cavalry {f1(cav["ft_recoveries_pm"], S)} and the best CPL club {f1(cp["ft_recoveries_pm"].max(), S)}.</p></div>'
        f'<div class="tn key"><h4>The player follows his team</h4><p>Pedri, with Spain ({pq(hi8)}% of the ball), makes {pp(hi8)} passes per 90; Guimarães, with Brazil ({pq(lo8)}%), {pp(lo8)}: both are 8s. '
        f'Cavalry has {f0(cav["possession_pct"], S)}% of the ball and its four players reach {pc(min(pv))}–{pc(max(pv))}% of the elite passing volume. Read the gaps on the next slides with this context.</p></div>',
        f'<div class="tn"><h4>Más balón y por más tiempo</h4><p>Las selecciones de los jugadores de élite tienen el balón entre el {lo_hi(wc, "possession_pct", 0, "y el")} del tiempo; '
        f'los clubes de la CPL, entre el {lo_hi(cp, "possession_pct", 0, "y el")}, y Cavalry, el {f0(cav["possession_pct"], S)}%. Una posesión dura en promedio {f0(wc["possession_secs"].min(), S)}–{f0(wc["possession_secs"].max(), S)} segundos '
        f'en el Mundial y {f0(cp["possession_secs"].min(), S)}–{f0(cp["possession_secs"].max(), S)} en la CPL.</p></div>'
        f'<div class="tn"><h4>Un juego más directo en la CPL</h4><p>Entre el {lo_hi(cp, "long_pass_pct", 1, "y el")} de los pases en la CPL son largos (Cavalry, {f1(cav["long_pass_pct"], S)}%), frente a entre el '
        f'{lo_hi(wc, "long_pass_pct", 1, "y el")} en el Mundial; España y Argentina se quedan cerca del {f1(wc.loc[["Spain", "Argentina"], "long_pass_pct"].max(), S)}%.</p></div>'
        f'<div class="tn"><h4>Recuperan más arriba</h4><p>España, Inglaterra, Portugal y Argentina roban el balón cerca del área rival '
        f'{f1(TS.loc[top4, "ft_recoveries_pm"].min(), S)}–{f1(TS.loc[top4, "ft_recoveries_pm"].max(), S)} veces por partido; Cavalry, {f1(cav["ft_recoveries_pm"], S)}, y el mejor club de la CPL, {f1(cp["ft_recoveries_pm"].max(), S)}.</p></div>'
        f'<div class="tn key"><h4>El jugador sigue a su equipo</h4><p>Pedri, con España ({pq(hi8)}% del balón), da {pp(hi8)} pases cada 90; Guimarães, con Brasil ({pq(lo8)}%), {pp(lo8)}: los dos son 8. '
        f'Cavalry tiene el {f0(cav["possession_pct"], S)}% del balón y sus cuatro jugadores llegan al {pc(min(pv))}–{pc(max(pv))}% del volumen de pases de la élite. Conviene leer las brechas de las slides siguientes con este contexto.</p></div>')
    limit = X("<b>What cannot be measured here:</b> how high the defensive line plays and whether a team is compact or stretched. That needs player-position (tracking) data, which this data access does not include; the columns above are indirect signs of style. The next slide adds, for the CPL only, where each club defends (StatsBomb). "
              "Pressing = opponent passes per defensive action of the team (lower = presses more; the bar is longer for more pressing).",
              "<b>Lo que no se puede medir aquí:</b> a qué altura juega la línea defensiva y si el equipo es compacto o estirado. Eso requiere datos de posición de los jugadores (tracking), que este acceso a los datos no incluye; las columnas de arriba son señales indirectas del estilo. La slide siguiente agrega, solo para la CPL, dónde defiende cada club (StatsBomb). "
              "Presión = pases del rival por cada acción defensiva del equipo (menos = presiona más; la barra es más larga cuanto más presiona).")
    body = ('<div class="content tbody">'
            + panel(X("World Cup 2026 · the elite players' national teams", "Mundial 2026 · las selecciones de los jugadores de élite"),
                    X(f"{f0(wc['matches'].min(), S)} to {f0(wc['matches'].max(), S)} matches per team", f"de {f0(wc['matches'].min(), S)} a {f0(wc['matches'].max(), S)} partidos por selección"), WC_TEAMS, WC_TEAM_PLAYERS, "")
            + panel(X("CPL 2026 · the 8 clubs (compared players named under each)", "CPL 2026 · los 8 clubes (con los jugadores comparados)"),
                    X("28 to 31 matches per club, playoffs included", "de 28 a 31 partidos por club, con playoffs"), CPL_TEAMS, CPL_TEAM_PLAYERS, "Cavalry FC")
            + f'</div><div class="tnotes">{notes}</div><div class="tlimit">{limit}</div>')
    ftr = X("Source: SmrtStats / StatsConnect, team statistics (event data). Possession and possession length are the average of the per-match values. Built-up attacks = share of attacks the provider labels positional. "
            "Wins near their box = ball recoveries in the final third. World Cup teams played 5 to 8 matches, CPL clubs 28 to 31, so World Cup figures move more from match to match.",
            "Fuente: SmrtStats / StatsConnect, estadísticas de equipo (datos de eventos). La posesión y la duración de la posesión son el promedio de los valores por partido. Ataque elaborado = proporción de ataques que el proveedor etiqueta como posicionales. "
            "Robos en campo rival = recuperaciones en el último tercio. Las selecciones jugaron de 5 a 8 partidos y los clubes de la CPL de 28 a 31, así que las cifras del Mundial varían más de un partido a otro.")
    return frame(num, X("How the teams play", "Cómo juegan los equipos"), body, "s7team", ftr=ftr,
                 sub='<div class="sub">' + X("Style of the national team of each elite player and of the 8 CPL clubs (Pacific and Inter Toronto have no player in the comparison)",
                                             "Estilo de la selección de cada jugador de élite y de los 8 clubes de la CPL (Pacific e Inter Toronto no tienen jugadores en la comparación)") + "</div>")



# ======================================================================================
# Slide 7 — where the CPL clubs defend (StatsBomb team-season stats; CPL only)
# ======================================================================================
SB = pd.read_csv(os.path.join(D, "sb_cpl_team_style.csv"), index_col=0)
SBV = pd.read_csv(os.path.join(D, "sb_cpl_validation.csv")).iloc[0]
SB2SM = {"Atlético Ottawa": "Atletico Ottawa", "FC Supra": "Supra du Quebec"}
SBLOGO = {"Cavalry FC": "cavalry", "HFX Wanderers FC": "hfx_wanderers", "Pacific FC": "pacific"}
# column: (field, decimals, axis lo, axis hi, suffix, EN title, ES title, EN sub, ES sub)
SBCOLS = [
    ("defensive_distance_m", 1, 41, 49.5, " m", "Height of the defence", "Altura de la defensa", "m from own goal of their defensive actions", "m del propio arco de sus acciones defensivas"),
    ("team_length_m", 1, 24, 32, " m", "Team length (approx.)", "Largo del equipo (aprox.)", "defenders to forwards, when defending", "de defensas a delanteros, al defender"),
    ("fhalf_pressures_pct", 0, 40, 54, "%", "Pressing in the rival half", "Presión en campo rival", "% of pressures in the opponent's half", "% de sus presiones en la mitad rival"),
    ("pressures_pg", 0, 125, 152, "", "Pressures per match", "Presiones por partido", "how often they press", "cuántas veces presionan"),
]


def _dot(v, lo, hi_):
    return max(3, min(97, (v - lo) / (hi_ - lo) * 100))


def slide_defence(num):
    """Left: World Cup national teams (FIFA tracking, positions of all 22 players). Right: CPL clubs (StatsBomb events)."""
    S = "teams shape"
    from teams import CPL_TEAM_PLAYERS, WC_TEAM_PLAYERS
    FT = pd.read_csv(os.path.join(D, "fifa_team_style.csv"), index_col=0)
    cav = "Cavalry FC"
    rank = {c[0]: SB[c[0]].rank(ascending=False, method="min").astype(int) for c in SBCOLS}
    order = SB.sort_values("defensive_distance_m", ascending=False)
    ord_ = lambda k: f"{k}.º" if ES else {1: "1st", 2: "2nd", 3: "3rd"}.get(k, f"{k}th")  # noqa: E731
    # ---- left panel: FIFA
    fcols = [
        ("blocks", X("Block: high · mid · low", "Bloque: alto · medio · bajo"), X("% of the match defending in each", "% del partido defendiendo en cada uno"), None),
        ("mid_block_length_m", X("Length in a mid block", "Largo en bloque medio"), X("m, rearmost to front line", "m, de la última a la primera línea"), (23, 30.5)),
        ("mid_block_line_m", X("Line height in a mid block", "Altura de línea en bloque medio"), X("m from own goal to rearmost line", "m del propio arco a la última línea"), (36, 41.5)),
        ("final_third_line_m", X("Rear line when attacking", "Última línea al atacar"), X("m from own goal, attacking in the final third", "m del propio arco, atacando en el último tercio"), (56, 65)),
    ]
    head = "".join(f'<div class="tc"><b>{c[1]}</b><i>{c[2]}</i></div>' for c in fcols)
    rows = ""
    for team, lg in WC_TEAMS:
        r = FT.loc[team]
        cells = ""
        for fld, _t, _s, ax in fcols:
            if fld == "blocks":
                hi_, mi, lo_ = r["high_block_pct"], r["mid_block_pct"], r["low_block_pct"]
                cells += (f'<div class="tc"><b>{f0(hi_, S + " " + team + " high")} · {f0(mi, S + " " + team + " mid")} · {f0(lo_, S + " " + team + " low")}</b>'
                          f'<span class="tb stk"><i class="sh" style="width:{hi_ / 35 * 100:.0f}%"></i><i class="sm" style="width:{mi / 35 * 100:.0f}%"></i><i class="sl" style="width:{lo_ / 35 * 100:.0f}%"></i></span></div>')
            else:
                v = float(r[fld])
                cells += f'<div class="tc"><b>{f1(v, S + " " + team + " " + fld)} m</b><span class="tb dp"><i style="left:{_dot(v, *ax):.0f}%"></i></span></div>'
        pl = ", ".join(SHORTN.get(p, p.split()[-1]) for p in WC_TEAM_PLAYERS[team])
        rows += (f'<div class="trow"><div class="tt">{_crest(team, lg)}<div><b>{TEAM_NAME[LANG][team]}</b>'
                 f'<small>{pl} · {f0(r["matches"], S)} {X("matches", "partidos")}</small></div></div>{cells}</div>')
    pan_wc = ('<div class="tpanel"><div class="th"><h3>' + X("World Cup 2026 · national teams", "Mundial 2026 · selecciones")
              + f'</h3><span>{X("FIFA tracking: position of all 22 players", "Tracking de FIFA: posición de los 22 jugadores")}</span></div>'
              f'<div class="trow thead sb"><div class="tt"></div>{head}</div>{rows}</div>')
    # ---- right panel: StatsBomb
    head = "".join(f'<div class="tc"><b>{X(c[5], c[6])}</b><i>{X(c[7], c[8])}</i></div>' for c in SBCOLS)
    rows = ""
    for team, r in order.iterrows():
        sm = SB2SM.get(team, team)
        cells = ""
        for fld, dec, lo, hi_, suf, *_ in SBCOLS:
            v = float(r[fld])
            txt = (f1(v, S + " " + team + " " + fld) if dec else f0(v, S + " " + team + " " + fld)) + suf
            cells += f'<div class="tc"><b>{txt}</b><span class="tb dp"><i style="left:{_dot(v, lo, hi_):.0f}%"></i></span></div>'
        pl = ", ".join(SHORTN.get(p, p.split()[-1]) for p in CPL_TEAM_PLAYERS[sm])
        rows += (f'<div class="{"trow hi" if team == cav else "trow"}"><div class="tt">{_crest(sm, SBLOGO.get(team))}<div><b>{TEAM_NAME[LANG][sm]}</b>'
                 f'<small>{pl + " · " if pl else ""}{f0(r["matches"], S)} {X("matches", "partidos")}</small></div></div>{cells}</div>')
    pan_cpl = ('<div class="tpanel"><div class="th"><h3>' + X("CPL 2026 · clubs", "CPL 2026 · clubes")
               + f'</h3><span>{X("StatsBomb events: only where the acting player is", "Eventos de StatsBomb: solo dónde está el jugador que actúa")}</span></div>'
               f'<div class="trow thead sb"><div class="tt"></div>{head}</div>{rows}</div>')
    # ---- claims, checked in code
    assert SB["defensive_distance_m"].idxmax() == "Forge FC" and SB["defensive_distance_m"].idxmin() == "Atlético Ottawa"
    assert rank["defensive_distance_m"][cav] == 4 and rank["pressures_pg"][cav] == 7
    assert SBV["highest_official"] == SBV["highest_events"] and SBV["lowest_official"] == SBV["lowest_events"] and SBV["pearson"] > 0.97
    assert SBV["length_split_half_r"] > 0.8 and abs(SBV["length_vs_official_height_r"]) < 0.2
    L = SB["team_length_m"]
    assert L.idxmax() == "HFX Wanderers FC" and L[cav] <= L.nsmallest(2).max() + 0.01 and L[cav] < 26
    low = FT["low_block_pct"]
    assert low[["Argentina", "Norway", "England"]].min() > 24 and low["Spain"] < 13 and low["Canada"] < 5
    assert FT["final_third_line_m"].nlargest(2).index.tolist() == ["Germany", "Canada"]
    dd, nt = SB["defensive_distance_m"], len(SB)
    notes = X(
        f'<div class="tn"><h4>World Cup: who defends deep</h4><p>Argentina, Norway and England defend in a low block {f0(low[["Argentina", "Norway", "England"]].min(), S)}–{f0(low.max(), S)}% of the match; Spain {f0(low["Spain"], S)}% and Canada only {f0(low["Canada"], S)}%. '
        f'Germany and Canada push their rearmost line to {f0(FT.loc[["Germany", "Canada"], "final_third_line_m"].min(), S)} m or more from their own goal when attacking.</p></div>'
        f'<div class="tn"><h4>CPL: Cavalry is compact</h4><p>Its defensive actions happen {f1(dd[cav], S)} m from its own goal ({ord_(rank["defensive_distance_m"][cav])} of {f0(nt, S)} clubs) and only {f1(L[cav], S)} m separate its defenders\' and forwards\' actions, '
        f'the shortest in the league together with Atlético Ottawa; HFX is the most stretched ({f1(L.max(), S)} m). It presses {f0(SB.loc[cav, "pressures_pg"], S)} times per match ({ord_(rank["pressures_pg"][cav])} of {f0(nt, S)}).</p></div>'
        f'<div class="tn limit"><h4>Do not subtract one side from the other</h4><p>FIFA measures all 22 players in each phase of play; StatsBomb only knows where the player who acts is, so its length is an approximation. '
        f'They describe each group\'s style; they are not the same ruler. No StatsBomb 360 data exists for the CPL 2026.</p></div>',
        f'<div class="tn"><h4>Mundial: quién defiende atrás</h4><p>Argentina, Noruega e Inglaterra defienden en bloque bajo del {f0(low[["Argentina", "Norway", "England"]].min(), S)} al {f0(low.max(), S)}% del partido; España el {f0(low["Spain"], S)}% y Canadá solo el {f0(low["Canada"], S)}%. '
        f'Alemania y Canadá suben su última línea a {f0(FT.loc[["Germany", "Canada"], "final_third_line_m"].min(), S)} m o más de su arco cuando atacan.</p></div>'
        f'<div class="tn"><h4>CPL: Cavalry es compacto</h4><p>Sus acciones defensivas ocurren a {f1(dd[cav], S)} m de su arco ({ord_(rank["defensive_distance_m"][cav])} de {f0(nt, S)} clubes) y solo {f1(L[cav], S)} m separan las acciones de sus defensas y sus delanteros, '
        f'lo más corto de la liga junto con Atlético Ottawa; HFX es el más estirado ({f1(L.max(), S)} m). Presiona {f0(SB.loc[cav, "pressures_pg"], S)} veces por partido ({ord_(rank["pressures_pg"][cav])} de {f0(nt, S)}).</p></div>'
        f'<div class="tn limit"><h4>No restar un lado del otro</h4><p>FIFA mide a los 22 jugadores en cada fase del juego; StatsBomb solo sabe dónde está el jugador que actúa, así que su largo es una aproximación. '
        f'Describen el estilo de cada grupo; no son la misma regla. Para la CPL 2026 no existen datos de StatsBomb 360.</p></div>')
    body = f'<div class="content tbody sbbody sb2">{pan_wc}{pan_cpl}</div><div class="tnotes sbnotes">{notes}</div>'
    n_fifa = f0(int(FT["matches"].sum()), S)
    ftr = X(f"Source: FIFA Training Centre post-match summary reports of the 44 matches of these eight teams (line height = distance from the own goal to the rearmost line; length = rearmost to front line; phases of play as defined by FIFA; averages of the match values). "
            f"StatsBomb API, CPL 2026 (all matches): height of the defence = \"Defensive Distance\" (average distance from the own goal of the defensive actions); team length (approx.) = distance between the average position of the forwards' and the defenders' defensive actions, "
            f"stable between odd and even matches (correlation {f2(SBV['length_split_half_r'], S)}, 8 clubs) and independent of the height; height recomputed from the raw events of {f0(SBV['matches_checked'], S)} matches: correlation {f2(SBV['pearson'], S)}.",
            f"Fuente: informes de resumen de partido del Centro de Entrenamiento de FIFA, 44 partidos de estas ocho selecciones (altura de línea = distancia del propio arco a la última línea; largo = de la última a la primera línea; fases de juego según FIFA; promedio de los valores de cada partido). "
            f"API de StatsBomb, CPL 2026 (todos los partidos): altura de la defensa = «Defensive Distance» (distancia media al propio arco de las acciones defensivas); largo del equipo (aprox.) = distancia entre la posición media de las acciones defensivas de delanteros y defensas, "
            f"estable entre partidos pares e impares (correlación {f2(SBV['length_split_half_r'], S)}, 8 clubes) e independiente de la altura; altura recalculada con los eventos de {f0(SBV['matches_checked'], S)} partidos: correlación {f2(SBV['pearson'], S)}.")
    return frame(num, X("How the teams are set up when defending", "Cómo se ordenan los equipos al defender"), body, "s7team", ftr=ftr,
                 sub='<div class="sub">' + X("World Cup: FIFA tracking data. CPL: StatsBomb event data. Two different instruments", "Mundial: datos de tracking de FIFA. CPL: datos de eventos de StatsBomb. Dos instrumentos distintos") + "</div>")


# ======================================================================================
# Slide 7 — physical profile: elite (FIFA tracking) next to the Cavalry players (SkillCorner tracking)
# ======================================================================================
PCOLS = [
    ("dist_km_per90", 1, 8, 12, " km", "Distance per 90", "Distancia por 90", "total km covered", "km recorridos"),
    ("fast_m_per90", 0, 350, 950, " m", "At speed per 90", "A alta velocidad por 90", "m above 20 km/h", "m a más de 20 km/h"),
]


def slide_physical(num):
    S = "fifa physical"
    ph = pd.read_csv(os.path.join(D, "fifa_elite_physical.csv")).set_index("player")
    scp = pd.read_csv(os.path.join(D, "sc_cavalry_physical.csv")).set_index("key")
    rodri_km = float(pd.read_csv(os.path.join(D, "fifa_elite_headline.csv")).set_index("player").loc["Rodri", "total_km"])
    head = "".join(f'<div class="tc"><b>{X(c[5], c[6])}</b><i>{X(c[7], c[8])}</i></div>' for c in PCOLS)

    def cells(vals_, tag):
        out = ""
        for (fld, dec, lo, hi_, suf, *_), v in zip(PCOLS, vals_):
            w = max(4, min(100, (v - lo) / (hi_ - lo) * 100))
            out += f'<div class="tc"><b>{(f1 if dec else f0)(v, S + " " + tag + " " + fld)}{suf}</b><span class="tb"><i style="width:{w:.0f}%"></i></span></div>'
        return out

    def panel(role, title):
        rows = ""
        for _, e in elite[role].iterrows():
            nm = e["name"]
            r = ph.loc[nm]
            rows += (f'<div class="trow"><div class="tt">{avatar(nm, "av xs")}<div><b>{SHORTN.get(nm, nm)}</b>'
                     f'<small>{NATION[LANG][nm]} · {f0(r["matches"], S)} {X("matches", "partidos")} · {f0(r["mins"], S)} min · FIFA</small></div></div>'
                     + cells([r["dist_km_per90"], r["fast_m_per90"]], nm) + "</div>")
        for k, p in CAVALRY.items():
            if p["role"] != role:
                continue
            r = scp.loc[k]
            rows += (f'<div class="trow hi"><div class="tt">{photo(k)}<div><b>{p["name"]}</b>'
                     f'<small>Cavalry · {f0(r["tracked_matches"], S)} {X("matches measured", "partidos medidos")} · SkillCorner</small></div></div>'
                     + cells([r["dist_km_per90"], r["fast_m_per90"]], k) + "</div>")
        return (f'<div class="tpanel"><div class="th"><h3>{title}</h3><span>{X("per 90 minutes", "por 90 minutos")}</span></div>'
                f'<div class="trow thead sb"><div class="tt"></div>{head}</div>{rows}</div>')

    d, f = ph["dist_km_per90"], ph["fast_m_per90"]
    cd, cf = scp["dist_km_per90"], scp["fast_m_per90"]
    assert d.idxmin() == "Leandro Paredes" and d.idxmax() == "Pedri" and abs(rodri_km - 96.2) < 0.05
    assert cd.idxmax() == "camargo" and cd["camargo"] > d.max() and cf["camargo"] > f.max()
    assert all(cd[k] <= d.max() for k in ("kobza", "baldisimo", "paton")) and all(cf[k] <= f.max() for k in ("kobza", "baldisimo", "paton"))
    assert cf[["kobza", "baldisimo"]].max() < ph.loc[elite[6]["name"], "fast_m_per90"].max() + 1
    notes = X(
        f'<div class="tn"><h4>What the World Cup asks for</h4><p>The elite 6s and 8s cover between {f1(d.min(), S)} km (Paredes) and {f1(d.max(), S)} km (Pedri) per 90 minutes, '
        f'{f0(f.min(), S)}–{f0(f.max(), S)} m of it above 20 km/h. Rodri covered {f1(rodri_km, S)} km in his eight matches, about {f1(rodri_km / 8, S)} km per match.</p></div>'
        f'<div class="tn"><h4>Physically, Cavalry is at the same level</h4><p>Its four players cover {f1(cd.min(), S)}–{f1(cd.max(), S)} km per 90 and {f0(cf.min(), S)}–{f0(cf.max(), S)} m above 20 km/h. '
        f'Kobza, Baldisimo and Paton are inside the elite range; Camargo ({f1(cd["camargo"], S)} km, {f0(cf["camargo"], S)} m) is above it. The physical side does not look like the gap.</p></div>'
        f'<div class="tn limit"><h4>Two providers: read it as an order of magnitude</h4><p>The elite is measured by FIFA, Cavalry by SkillCorner. The speed thresholds are the same, but no player is measured by both, so they cannot be calibrated against each other. '
        f'Sprint counts and top speed are not compared (each provider defines them differently), and Cavalry\'s figures cover only the matches SkillCorner measured.</p></div>',
        f'<div class="tn"><h4>Qué exige el Mundial</h4><p>Los 6 y 8 de élite recorren entre {f1(d.min(), S)} km (Paredes) y {f1(d.max(), S)} km (Pedri) por 90 minutos, '
        f'{f0(f.min(), S)}–{f0(f.max(), S)} m de ellos a más de 20 km/h. Rodri recorrió {f1(rodri_km, S)} km en sus ocho partidos, unos {f1(rodri_km / 8, S)} km por partido.</p></div>'
        f'<div class="tn"><h4>Físicamente, Cavalry está al mismo nivel</h4><p>Sus cuatro jugadores recorren {f1(cd.min(), S)}–{f1(cd.max(), S)} km por 90 y {f0(cf.min(), S)}–{f0(cf.max(), S)} m a más de 20 km/h. '
        f'Kobza, Baldisimo y Paton están dentro del rango de la élite; Camargo ({f1(cd["camargo"], S)} km, {f0(cf["camargo"], S)} m) por encima. El físico no parece ser la brecha.</p></div>'
        f'<div class="tn limit"><h4>Dos proveedores: leerlo como orden de magnitud</h4><p>La élite la mide FIFA y Cavalry, SkillCorner. Los umbrales de velocidad son los mismos, pero ningún jugador está medido por ambos y no se pueden calibrar entre sí. '
        f'No se comparan los sprints ni la velocidad máxima (cada proveedor los define distinto) y las cifras de Cavalry cubren solo los partidos que SkillCorner midió.</p></div>')
    body = ('<div class="content tbody sbbody sb2 ph2">' + panel(6, X("The 6s", "Los 6")) + panel(8, X("The 8s", "Los 8")) + f'</div><div class="tnotes sbnotes">{notes}</div>')
    ftr = X("Source: elite = FIFA Training Centre post-match summary reports (player tracking), all the matches of each player's team at the 2026 World Cup; per 90 = tracked total ÷ minutes played (SmrtStats) × 90. "
            "Cavalry = SkillCorner physical data, CPL 2026, per 90 minutes over the matches SkillCorner tracked (players identified by name, club and age). High-speed distance = distance above 20 km/h (FIFA zones 4 and 5; SkillCorner high-speed running plus sprinting). "
            "",
            "Fuente: élite = informes de resumen de partido del Centro de Entrenamiento de FIFA (tracking de jugadores), todos los partidos de la selección de cada jugador en el Mundial 2026; por 90 = total medido ÷ minutos jugados (SmrtStats) × 90. "
            "Cavalry = datos físicos de SkillCorner, CPL 2026, por 90 minutos en los partidos que SkillCorner midió (jugadores identificados por nombre, club y edad). Distancia a alta velocidad = distancia a más de 20 km/h (zonas 4 y 5 de FIFA; carrera de alta velocidad más sprint en SkillCorner). "
            "")
    return frame(num, X("The physical side: the elite and Cavalry", "El físico: la élite y Cavalry"), body, "s7team", ftr=ftr,
                 sub='<div class="sub">' + X("Same speed thresholds, two tracking providers: FIFA for the elite, SkillCorner for Cavalry", "Mismos umbrales de velocidad, dos proveedores de tracking: FIFA para la élite, SkillCorner para Cavalry") + "</div>")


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
    anchor = SHORTN.get(el.iloc[0]["name"], el.iloc[0]["name"])
    el_list = join_names([SHORTN.get(n, n) for n in el["name"]])
    oth = pd.read_csv(os.path.join(D, f"cpl_comparators_{role}.csv"))
    oth_list = join_names([n.split()[-1] for n in oth["name"]])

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
            lanes = vals = wr = ""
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
                rp = float(RK[(RK["key"] == key) & (RK["metric"] == k)]["pct_270"].iloc[0])
                wr += f'<div class="wr {"lo" if rp < 33.3 else ("hi" if rp >= 66.7 else "mid")}"><b>{f0(rp, "wc rank " + key + " " + k)}</b></div>'
            rows.append(f'<div class="row"><div class="ml"><b>{LABEL[LANG][k]}</b><span>{sub}</span></div>'
                        f'<div class="dvw"><div class="dv"><i class="zl"></i><i class="zr"></i><i class="ax"></i>{lanes}{tk}</div>'
                        f'<div class="vals">{vals}</div><div class="wcr">{wr}</div></div></div>')
        return (f'<div class="card pan {"full" if corner=="technical" else ""}" style="--c:{CORNER_COLOR[corner]}">'
                f'<div class="ph"><h3>{CL[corner]}</h3><span>{CORNER_DESC[LANG][corner]}</span><span class="vh">{X("% of elite · figure · World Cup rank", "% de la élite · cifra · puesto en el Mundial")}</span>'
                f'</div>'
                f'<div class="rows">{"".join(rows)}</div>{extra_note}</div>')

    cv = POSS["Cavalry FC"]
    wcp = TS.loc[[t for t, _ in WC_TEAMS], "possession_pct"]
    n100 = rec("100", "web: opta top-100 leagues via wakingthered 2026-11-21")
    n15 = rec("15", "web: opta mls outside top-15 via wakingthered 2026-11-21")
    ctx = ('<div class="note">' + X(
        f'Possession: Cavalry had {f1(cv,"poss Cavalry")}% of the ball over {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} CPL games; the national teams of the elite players, {f0(wcp.min(),"poss wc min")}–{f0(wcp.max(),"poss wc max")}% at the World Cup.<br>'
        f"<b>League level:</b> the World Cup gathers the best national teams; the CPL is not among Opta's top {n100} leagues (MLS fell out of the top {n15}).",
        f'Posesión: Cavalry tuvo el balón el {f1(cv,"poss Cavalry")}% del tiempo en {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} partidos de CPL; las selecciones de los jugadores de élite, entre el {f0(wcp.min(),"poss wc min")} y el {f0(wcp.max(),"poss wc max")}% en el Mundial.<br>'
        f"<b>Nivel de las ligas:</b> el Mundial reúne a las mejores selecciones del planeta; la CPL no figura entre las {n100} mejores ligas del ranking de Opta (la MLS salió del Top {n15}).") + '</div>')
    body = ('<div class="content"><div class="left">' + panel("technical") + '</div><div class="right">'
            + "".join(f'<div style="display:flex;flex-direction:column;flex:{ {"physical":200,"mental":148,"social":150}[c] } 1 0">'
                      + panel(c, ctx if c == "social" else "") + "</div>" for c in ("physical", "mental", "social"))
            + "</div></div>")
    elite_desc = X(f"the five {role}s chosen as the reference ({el_list})", f"los cinco {role} de referencia ({el_list})")
    ftr = X(
        f"How to read it: the black centre line is the elite level (100). A bar to the left means the player falls short of it (50 = half of what the elite does); to the right, the player beats it (200 = double). "
        f"For ball losses, fewer is better, so the bar is flipped. Elite = {elite_desc}. ◆ = average of the three other CPL {role}s ({oth_list}). ⚠ = under 800 min. "
        f"xG/xA and progressive carries are left out (unreliable in this feed). World Cup rank (0–100) = how many of every 100 World Cup players of the position the figure beats (270+ min; 50 = middle of the table).",
        f"Cómo se lee: la línea negra del centro es el nivel de la élite (100). Barra a la izquierda = al jugador le falta (50 = la mitad de lo que hace la élite); a la derecha = la supera (200 = el doble). "
        f"En pérdidas de balón, menos es mejor, por eso la barra va al revés. Élite = {elite_desc}. ◆ = promedio de los otros tres {role} de la CPL ({oth_list}). ⚠ = menos de 800 min. "
        f"xG/xA y conducciones progresivas excluidos (poco fiables en este feed). Puesto en el Mundial (0–100) = a cuántos de cada 100 jugadores del Mundial de su posición supera la cifra (270+ min; 50 = mitad de la tabla).")
    for v in ("50", "200", "270"):
        rec(v, "explanatory example for the bars: 50 = half, 200 = double")
    title = X(f"Position profile of the {role}: World Cup elite vs Cavalry", f"Perfil de posición del {role}: élite del Mundial vs Cavalry")
    n_el, rl = f0(len(el), "elite n"), f0(role, "role")
    vs = ('<div class="sub vsline">' + X(
        f"Cavalry's {rl}s are measured against the average of {n_el} World Cup references: {el_list}. 100 = matching those {n_el}.",
        f"Los {rl} de Cavalry se miden contra el promedio de {n_el} referentes del Mundial: {el_list}. 100 = igualar a esos {n_el}.") + '</div>')
    sub = vs + ('<div class="sub keyline">' + X("◀ below the elite", "◀ por debajo de la élite") + '<i class="c0">' + X("100 = elite level at the World Cup", "100 = nivel de la élite del Mundial")
           + '</i>' + X("better than the elite ▶", "mejor que la élite ▶") + '<u class="dm"></u>' + X("the three other CPL players", "los otros tres de la CPL") + '</div>')
    return frame(num, title, body, "s45", extra=strip, ftr=ftr, sub=sub)


# ======================================================================================
# Slide 11 — three readings of "how far from the elite"
# ======================================================================================
def slide_three(num):
    """Plain version: one question, one answer per player, three short notes."""
    S = "how far"
    keys = list(CAVALRY)
    med = lambda col, k: float(RK[RK["key"] == k][col].median())  # noqa: E731
    typ = {k: GR.loc[k] for k in keys}
    rk = {k: (med("pct_270", k), min(med("pct_270", k), med("pct_400", k), med("pct_600", k)), max(med("pct_270", k), med("pct_400", k), med("pct_600", k))) for k in keys}
    vol = GA[GA["volume"]]
    pas = vol[vol["metric"] == "passes"].set_index("key")
    rec_ = vol[vol["metric"] == "recoveries"].set_index("key")
    wcp, cvp = TS.loc[[t for t, _ in WC_TEAMS], "possession_pct"], float(TS.loc["Cavalry FC", "possession_pct"])
    # every claim below must hold in the data, otherwise the build stops
    assert pas["gap_adjusted"].min() > pas["gap_raw"].max() and 45 <= pas["gap_raw"].min() and pas["gap_adjusted"].max() <= 70
    assert (rec_["gap_adjusted"] < rec_["gap_raw"]).all() and rec_["gap_adjusted"].max() < 100 and rec_["gap_raw"].min() >= 90
    assert all(40 <= v[0] <= 60 for v in rk.values()) and all(typ[k]["typical_min"] > 65 and typ[k]["typical_max"] < 95 for k in keys) and cvp < wcp.min()
    cards = ""
    for k in keys:
        p = CAVALRY[k]
        base, lo, hi = float(typ[k]["typical_baseline"]), float(typ[k]["typical_min"]), float(typ[k]["typical_max"])
        a, b = 40, 120
        band = f'<i class="rng" style="left:{_dot(lo, a, b):.0f}%;width:{max(_dot(hi, a, b) - _dot(lo, a, b), 1):.0f}%"></i>'
        cards += (f'<div class="c3"><div class="c3h">{photo(k)}<div><b>{p["name"]}</b><small>{X("No.", "N.º")} {p["role"]}</small></div></div>'
                  f'<div class="c3q">{X("Against the five best of the World Cup", "Frente a los cinco mejores del Mundial")}</div>'
                  f'<div class="c3n"><b>{f0(base, S)}%</b><span>{X("of their level", "de su nivel")}</span></div>'
                  f'<span class="tb rb">{band}<i class="tk100" style="left:{_dot(100, a, b):.0f}%"></i><em class="tl" style="left:{_dot(100, a, b):.0f}%">{X("matching the five", "igualar a los cinco")}</em><i class="pt" style="left:{_dot(base, a, b):.0f}%"></i></span>'
                  f'<div class="c3r">{X("between", "entre")} {f0(lo, S)} {X("and", "y")} {f0(hi, S)}% {X("depending on how the five are chosen", "según cómo se elijan los cinco")}</div>'
                  f'<div class="c3q">{X("Among all World Cup players of the position", "Entre todos los del Mundial de su posición")}</div>'
                  f'<div class="c3n"><b>{f0(rk[k][0], S)}</b><span>{X("out of 100: the middle of the table", "de 100: la mitad de la tabla")}</span></div></div>')
    notes = X(
        f'<div class="tn"><h4>Against the five best</h4><p>The four players are at {f0(min(float(typ[k]["typical_baseline"]) for k in keys), S)}–{f0(max(float(typ[k]["typical_baseline"]) for k in keys), S)}% of the elite level; 100% would be matching them. '
        f'Choosing the five in other reasonable ways gives between {f0(min(typ[k]["typical_min"] for k in keys), S)} and {f0(max(typ[k]["typical_max"] for k in keys), S)}%.</p></div>'
        f'<div class="tn"><h4>Against the whole World Cup</h4><p>If they played the World Cup, their numbers would sit around the middle of the table of their position (place {f0(min(v[0] for v in rk.values()), S)}–{f0(max(v[0] for v in rk.values()), S)} out of 100), not among the best.</p></div>'
        f'<div class="tn"><h4>Part of the gap is the team</h4><p>Cavalry has the ball {f0(cvp, S)}% of the time; the elite teams, {f0(wcp.min(), S)}–{f0(wcp.max(), S)}%. Adjusting for that, passing volume rises from {f0(pas["gap_raw"].min(), S)}–{f0(pas["gap_raw"].max(), S)}% to {f0(pas["gap_adjusted"].min(), S)}–{f0(pas["gap_adjusted"].max(), S)}% '
        f'of the elite and ball recoveries fall from {f0(rec_["gap_raw"].min(), S)}–{f0(rec_["gap_raw"].max(), S)}% to {f0(rec_["gap_adjusted"].min(), S)}–{f0(rec_["gap_adjusted"].max(), S)}%.</p></div>',
        f'<div class="tn"><h4>Frente a los cinco mejores</h4><p>Los cuatro están al {f0(min(float(typ[k]["typical_baseline"]) for k in keys), S)}–{f0(max(float(typ[k]["typical_baseline"]) for k in keys), S)}% del nivel de la élite; 100% sería igualarlos. '
        f'Eligiendo a los cinco de otras formas razonables, el resultado va de {f0(min(typ[k]["typical_min"] for k in keys), S)} a {f0(max(typ[k]["typical_max"] for k in keys), S)}%.</p></div>'
        f'<div class="tn"><h4>Frente a todo el Mundial</h4><p>Si jugaran el Mundial, sus números quedarían hacia la mitad de la tabla de su posición (puesto {f0(min(v[0] for v in rk.values()), S)}–{f0(max(v[0] for v in rk.values()), S)} de 100), no entre los mejores.</p></div>'
        f'<div class="tn"><h4>Parte de la diferencia es del equipo</h4><p>Cavalry tiene el balón el {f0(cvp, S)}% del tiempo; los equipos de élite, entre el {f0(wcp.min(), S)} y el {f0(wcp.max(), S)}%. Ajustando por eso, el volumen de pases sube del {f0(pas["gap_raw"].min(), S)}–{f0(pas["gap_raw"].max(), S)}% al {f0(pas["gap_adjusted"].min(), S)}–{f0(pas["gap_adjusted"].max(), S)}% '
        f'de la élite y las recuperaciones bajan del {f0(rec_["gap_raw"].min(), S)}–{f0(rec_["gap_raw"].max(), S)}% al {f0(rec_["gap_adjusted"].min(), S)}–{f0(rec_["gap_adjusted"].max(), S)}%.</p></div>')
    body = f'<div class="content tbody s3body">{cards}</div><div class="tnotes s3n">{notes}</div>'
    ftr = X("Level against the five best = the middle value (median) of the player\'s 12 measures divided by the same measure of the five elite players. The range uses the usual definition plus seven other reasonable ones (for example 600+ minutes, or leaving out the % measures). "
            "World Cup place = how many of every 100 World Cup players of the position (270+ minutes) the player\'s figure beats, median of the 12 measures (400+ and 600+ minutes give 25 to 52). "
            "Adjusting for the ball brings the measures to a 50% share of possession: a simple adjustment that ignores style and opponent.",
            "Nivel frente a los cinco mejores = valor central (mediana) de las 12 medidas del jugador dividido por el de los cinco jugadores de élite. El rango usa la definición habitual y otras siete razonables (por ejemplo 600+ minutos, o sin las medidas en %). "
            "Puesto en el Mundial = a cuántos de cada 100 jugadores del Mundial de su posición (270+ minutos) supera la cifra del jugador, valor central de las 12 medidas (con 400+ y 600+ minutos sale entre 25 y 52). "
            "Ajustar por el balón lleva las medidas a un 50% de posesión: un ajuste simple que no considera estilo ni rival.")
    return frame(num, X("How far from the elite?", "¿Qué tan lejos de la élite?"), body, "s7team", ftr=ftr,
                 sub='<div class="sub">' + X("One question, two answers for each player", "Una pregunta, dos respuestas para cada jugador") + "</div>")


# ======================================================================================
# Slide 8 — one conclusion per corner + next step per player
# ======================================================================================
def slide8(num):
    S = "s8"
    g = G
    k_int, b_int = g("kobza", "interceptions"), g("baldisimo", "interceptions")
    k_pr, b_pr = g("kobza", "prog_passes"), g("baldisimo", "prog_passes")
    k_bx, b_bx = g("kobza", "passes_into_box"), g("baldisimo", "passes_into_box")
    c_rc, p_rc = g("camargo", "prog_received"), g("paton", "prog_received")
    c_pr, p_pr = g("camargo", "prog_passes"), g("paton", "prog_passes")
    c_bx, p_bx = g("camargo", "passes_into_box"), g("paton", "passes_into_box")
    rec_ = {k: g(k, "recoveries") for k in CAVALRY}
    dl = {k: g(k, "duels_pct") for k in CAVALRY}
    c_ft, p_ft = g("camargo", "ft_recoveries"), g("paton", "ft_recoveries")
    ls = {k: g(k, "losses") for k in CAVALRY}
    up = {k: g(k, "passes_into_duel_pct") for k in CAVALRY}
    soc = {k: g(k, "poss_involved_pct") for k in CAVALRY}
    ra = {k: f0(float(GA[(GA["key"] == k) & (GA["metric"] == "recoveries")]["gap_adjusted"].iloc[0]), S) for k in CAVALRY}
    assert 70 <= min(float(v) for v in ra.values()) and max(float(v) for v in ra.values()) < 100
    wcp = TS.loc[[t for t, _ in WC_TEAMS], "possession_pct"]
    cv = POSS["Cavalry FC"]

    # every claim below must hold in the data, otherwise the build stops
    assert min(k_int["gap_index"], b_int["gap_index"]) >= 100
    assert max(k_pr["gap_index"], b_pr["gap_index"]) < 70 and k_bx["gap_index"] < 50
    assert c_rc["gap_index"] > 100 and min(c_pr["gap_index"], p_pr["gap_index"]) >= 85 and max(c_bx["gap_index"], p_bx["gap_index"]) < 85
    assert max(k_pr["cpl_top_gap"], k_bx["cpl_top_gap"]) < 70                     # the other three CPL 6s are in the same place
    assert min(r["gap_index"] for r in rec_.values()) >= 85 and min(r["gap_index"] for r in dl.values()) >= 85
    assert c_ft["gap_index"] < 30 and p_ft["gap_index"] >= 85 and c_ft["cpl_top_gap"] >= 85
    assert ls["kobza"]["gap_index"] >= 100 and max(ls[k]["gap_index"] for k in ("baldisimo", "camargo")) < 80 and ls["paton"]["gap_index"] < 90
    assert min(r["gap_index"] for r in up.values()) >= 85
    assert max(r["gap_index"] for r in soc.values()) < 90 and soc["kobza"]["cpl_top_gap"] < 100 and soc["camargo"]["cpl_top_gap"] < 100
    widest = {k: min(CORNERS, key=lambda c: prof.loc[k, f"gap_{c}"]) for k in CAVALRY}
    assert [k for k, v in widest.items() if v != "social"] == ["camargo"] and widest["camargo"] == "mental"

    mins_el = pd.concat([elite[6]["mins"], elite[8]["mins"]])
    n_el, n_small = len(mins_el), int((mins_el < 800).sum())
    lv = lambda k: f1(ls[k]["cpl_value"], S)  # noqa: E731
    le = lambda k: f1(ls[k]["elite_mean"], S)  # noqa: E731
    gi = lambda r: f0(r["gap_index"], S)  # noqa: E731
    gt = lambda r: f0(r["cpl_top_gap"], S)  # noqa: E731
    rmin, rmax = f0(min(r["gap_index"] for r in rec_.values()), S), f0(max(r["gap_index"] for r in rec_.values()), S)
    umin, umax = f0(min(r["gap_index"] for r in up.values()), S), f0(max(r["gap_index"] for r in up.values()), S)

    takes = [
        ("technical",
         X("They break up play like an elite 6, but the 6s move the team forward far less; the 8s lack the final pass.",
           "Cortan el juego como un 6 de élite, pero los 6 hacen avanzar mucho menos al equipo; a los 8 les falta el último pase."),
         X(f"Kobza and Baldisimo intercept at {gi(k_int)}% and {gi(b_int)}% of the elite level, but pass forward at {gi(k_pr)}% and {gi(b_pr)}% and slip fewer passes into the box "
           f"({gi(k_bx)}% and {gi(b_bx)}%). The other three CPL 6s are in the same place ({gt(k_pr)}% and {gt(k_bx)}%): a league trait. "
           f"The 8s do move the ball (forward passes {gi(c_pr)}% and {gi(p_pr)}%; Camargo receives at {gi(c_rc)}%); the pass into the box is missing ({gi(c_bx)}% and {gi(p_bx)}%).",
           f"Kobza y Baldisimo interceptan al {gi(k_int)}% y {gi(b_int)}% del nivel de la élite, pero pasan hacia adelante al {gi(k_pr)}% y {gi(b_pr)}% y filtran menos al área "
           f"({gi(k_bx)}% y {gi(b_bx)}%). Los otros tres 6 de la CPL están igual ({gt(k_pr)}% y {gt(k_bx)}%): un rasgo de la liga. "
           f"Los 8 sí mueven el balón (pases hacia adelante {gi(c_pr)}% y {gi(p_pr)}%; Camargo recibe al {gi(c_rc)}%); falta el pase al área ({gi(c_bx)}% y {gi(p_bx)}%).")),
        ("physical",
         X("They win duels and recover balls about like the elite; what is missing is winning it high up (Camargo).",
           "Ganan duelos y recuperan casi como la élite; lo que falta es robar arriba (Camargo)."),
         X(f"Balls won back: {gi(rec_['kobza'])}% (Kobza), {gi(rec_['baldisimo'])}% (Baldisimo), {gi(rec_['camargo'])}% (Camargo) and {gi(rec_['paton'])}% (Paton) of the elite level "
           f"({ra['kobza']}%, {ra['baldisimo']}%, {ra['camargo']}% and {ra['paton']}% adjusted for possession); duels won {gi(dl['kobza'])}%, {gi(dl['baldisimo'])}%, {gi(dl['camargo'])}% and {gi(dl['paton'])}%. "
           f"The gap is where: near the opponent's box Camargo reaches only {gi(c_ft)}% of the elite rate, Paton {gi(p_ft)}% and the other three CPL 8s {gt(c_ft)}%.",
           f"Balones recuperados: {gi(rec_['kobza'])}% (Kobza), {gi(rec_['baldisimo'])}% (Baldisimo), {gi(rec_['camargo'])}% (Camargo) y {gi(rec_['paton'])}% (Paton) del nivel de la élite "
           f"({ra['kobza']}%, {ra['baldisimo']}%, {ra['camargo']}% y {ra['paton']}% ajustado por posesión); duelos ganados {gi(dl['kobza'])}%, {gi(dl['baldisimo'])}%, {gi(dl['camargo'])}% y {gi(dl['paton'])}%. "
           f"La diferencia está en dónde: cerca del área rival Camargo llega solo al {gi(c_ft)}% del ritmo de la élite, Paton al {gi(p_ft)}% y los otros tres 8 de la CPL al {gt(c_ft)}%.")),
        ("mental",
         X("Under pressure they hold up; looking after the ball, Baldisimo and Camargo lose it clearly more than the elite.",
           "Bajo presión aguantan; cuidando el balón, Baldisimo y Camargo lo pierden claramente más que la élite."),
         X(f"With pressure on, the four complete their passes at {umin}–{umax}% of the elite level. Balls lost per 90: Kobza {lv('kobza')} against {le('kobza')} for the elite 6s; Baldisimo {lv('baldisimo')} ({gi(ls['baldisimo'])}% of the elite level); "
           f"Camargo {lv('camargo')} and Paton {lv('paton')} against {le('camargo')} for the elite 8s ({gi(ls['camargo'])}% and {gi(ls['paton'])}%).",
           f"Con presión encima, los cuatro completan sus pases al {umin}–{umax}% del nivel de la élite. Pérdidas por 90: Kobza {lv('kobza')} frente a {le('kobza')} de los 6 de élite; Baldisimo {lv('baldisimo')} ({gi(ls['baldisimo'])}% del nivel de la élite); "
           f"Camargo {lv('camargo')} y Paton {lv('paton')} frente a {le('camargo')} de los 8 de élite ({gi(ls['camargo'])}% y {gi(ls['paton'])}%).")),
        ("social",
         X("They take part less in the team's combinations — partly because of the team context.",
           "Participan menos del juego asociado — en parte por el contexto del equipo."),
         X(f"They join fewer team moves than the elite: Kobza {gi(soc['kobza'])}%, Baldisimo {gi(soc['baldisimo'])}%, Camargo {gi(soc['camargo'])}% and Paton {gi(soc['paton'])}% "
           f"(the other three CPL 6s, {gt(soc['kobza'])}%; the other three 8s, {gt(soc['camargo'])}%). Cavalry had the ball {f1(cv,S)}% of the time, the elite's national teams {f0(wcp.min(),S)}–{f0(wcp.max(),S)}%: "
           f"less ball, fewer moves to join. For Camargo, the mental side is what separates him most.",
           f"Participan en menos jugadas del equipo que la élite: Kobza {gi(soc['kobza'])}%, Baldisimo {gi(soc['baldisimo'])}%, Camargo {gi(soc['camargo'])}% y Paton {gi(soc['paton'])}% "
           f"(los otros tres 6 de la CPL, {gt(soc['kobza'])}%; los otros tres 8, {gt(soc['camargo'])}%). Cavalry tuvo el balón el {f1(cv,S)}% del tiempo y las selecciones de élite, entre el {f0(wcp.min(),S)} y el {f0(wcp.max(),S)}%: "
           f"con menos balón hay menos jugadas en las que participar. En Camargo, lo que más lo separa de la élite es lo mental.")),
    ]
    left = "".join(f'<div class="take"><div class="n">{i+1}</div><div>{chip_tag(c)}<h4>{h}</h4><p>{t}</p></div></div>'
                   for i, (c, h, t) in enumerate(takes))
    n100 = rec("100", "web: opta top-100 leagues via wakingthered 2026-11-21")
    n15 = rec("15", "web: opta mls outside top-15 via wakingthered 2026-11-21")
    _med = {k: float(RK[RK["key"] == k]["pct_270"].median()) for k in CAVALRY}
    wc_lo, wc_hi = min(_med.values()), max(_med.values())
    assert 40 <= wc_lo and wc_hi <= 60  # "around the middle of the table"
    caution = X(
        f"<b>How to read it:</b> a direction, not a verdict. {f0(n_small,S)} of the {f0(n_el,S)} elite players played under 800 minutes and the leagues differ in level "
        f"(the CPL is not among Opta's top {n100}; MLS fell out of the top {n15}). Against all World Cup players of their position, the four would sit around the middle of the table (place {f0(wc_lo,S)}–{f0(wc_hi,S)} of 100).",
        f"<b>Cómo leerlo:</b> es una orientación, no una sentencia. {f0(n_small,S)} de los {f0(n_el,S)} jugadores de élite jugaron menos de 800 minutos y las ligas son de distinto nivel "
        f"(la CPL no está entre las {n100} mejores del ranking de Opta; la MLS salió del Top {n15}). Frente a todos los jugadores del Mundial de su posición, los cuatro quedarían hacia la mitad de la tabla (puesto {f0(wc_lo,S)}–{f0(wc_hi,S)} de 100).")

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
        typ = f0(float(gs["gap_index"].median()), S) + "%</b> <small>(" + f0(float(GR.loc[k, "typical_min"]), S) + "–" + f0(float(GR.loc[k, "typical_max"]), S) + ")"
        right += (f'<div class="step">{photo(k)}<div><h4>{p["name"]} <small>{X("No.", "N.º")} {p["role"]} · {f0(prow(sc[("cpl", p["role"])], p["id"])["mins"], S)} min</small>'
                  f'<span class="typ">{X("Typical level", "Nivel típico")} <b>{typ}</small></span></h4>'
                  f'<div class="m4s">{meters}</div><p>{line}</p></div></div>')
    body = (f'<div class="content"><div class="card left"><div class="h">{X("What the comparison tells us", "Lo que nos dice la comparación")}</div>{left}'
            f'<div class="note6">{caution}</div></div>'
            f'<div class="card right"><div class="h">{X("Each player against the elite", "Cada jugador frente a la élite")}</div>'
            f'<div class="hs">{X("How each corner of development compares with the elite level (the line marks the elite)", "Cómo está cada esquina de desarrollo frente al nivel de la élite (la línea marca la élite)")}</div>{right}</div></div>')
    e6, e8_ = join_names([SHORTN.get(n, n) for n in elite[6]["name"]]), join_names([SHORTN.get(n, n) for n in elite[8]["name"]])
    ftr = X(
        f"Percentages = Cavalry player compared with the World Cup elite level (100 = elite; ball losses: elite ÷ player). Elite 6s: {e6}. "
        f"Elite 8s: {e8_}. The three other CPL players of each role: average of Gutiérrez, Biello and Aromatario (6s) and Callegari, Aparicio and Fotsing (8s). xG/xA and progressive carries are excluded (unreliable in this feed). "
        f"Typical level = the middle value of the player's 12 measures against the five elite players; in brackets, the lowest and highest result when each of the five is left out in turn.",
        f"Porcentajes = jugador de Cavalry frente al nivel de la élite del Mundial (100 = élite; pérdidas de balón: élite ÷ jugador). Élite de los 6: {e6}. "
        f"Élite de los 8: {e8_}. Los otros tres de la CPL en cada rol: promedio de Gutiérrez, Biello y Aromatario (6) y de Callegari, Aparicio y Fotsing (8). xG/xA y conducciones progresivas excluidos (poco fiables en este feed). "
        f"Nivel típico = el valor del medio de las 12 medidas del jugador frente a los cinco jugadores de élite; entre paréntesis, el resultado más bajo y más alto al dejar fuera a cada uno de los cinco por turno.")
    return frame(num, X("Takeaways · the 4 corners", "Conclusiones · las 4 esquinas"), body, "s6", ftr=ftr)


def main():
    rec("22", "players on the pitch (FIFA tracks all of them)")
    n = [5]

    def nxt():
        n[0] += 1
        return n[0]

    parts = [slide1(), *slides_2_to_5(), slide_teams(nxt())]
    if SHOW_SHAPE_SLIDE:
        parts.append(slide_defence(nxt()))
    parts += [slide_physical(nxt()), profile_slide(nxt(), 6, ["kobza", "baldisimo"]), profile_slide(nxt(), 8, ["camargo", "paton"])]
    if SHOW_HOW_FAR_SLIDE:
        parts.append(slide_three(nxt()))
    parts.append(slide8(nxt()))
    assert len(parts) == TOTAL_SLIDES, len(parts)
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
