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
from spec import CAVALRY, CORNER_COLOR, CORNERS, METRICS, WC  # noqa: E402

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
    "incl. playoffs (competition 70). Per 90 = season total ÷ minutes × 90. Percentiles are calculated inside each "
    "competition and role; the composite is the average of the 12 percentiles. Data pulled from the connector on 29 Nov 2026 and re-checked on 30 Nov 2026.",
    "Fuente: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 (competición 1662) y Canadian Premier League 2026 "
    "con playoffs (competición 70). Por 90 = total de la temporada ÷ minutos × 90. Los percentiles se calculan dentro "
    "de cada competición y rol; el índice compuesto es el promedio de los 12 percentiles. Datos extraídos del conector el 29-nov-2026 y re-verificados el 30-nov-2026.")
SOURCE_SHORT = X(
    "Source: SmrtStats / StatsConnect — FIFA World Cup 2026 (comp. 1662) and Canadian Premier League 2026 incl. playoffs (comp. 70); pulled on 29 Nov 2026 and re-checked on 30 Nov 2026. "
    "Per 90 = total ÷ minutes × 90; percentiles inside each competition and role; composite = average of the 12 percentiles.",
    "Fuente: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 (comp. 1662) y Canadian Premier League 2026 con playoffs (comp. 70); extraídos el 29-nov-2026 y re-verificados el 30-nov-2026. "
    "Por 90 = total ÷ minutos × 90; percentiles dentro de cada competición y rol; índice compuesto = promedio de los 12 percentiles.")
HDR_L = X("<b>Task 9</b> · Positional play · Position-specific profile",
          "<b>Tarea 9</b> · Juego de posición · Perfil específico por posición")
HDR_R = X("Canada Soccer Pro Diploma · {n} / 8", "Pro Diploma Canada Soccer · {n} / 8")
ANALYSIS = X("Analysis: Felipe Ormazabal", "Análisis: Felipe Ormazabal")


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
    + f'<span><i class="ring"></i>{X("50th percentile", "Percentil 50")}</span></div>')


# ======================================================================================
# Slide 1 — cover
# ======================================================================================
def slide1():
    corners = "".join(f'<span><i class="dot" style="background:{CORNER_COLOR[c]}"></i>{CL[c]}</span>' for c in CORNERS)
    body = f"""
<div class="kicker">{X("Canada Soccer Pro Diploma · Task 9", "Pro Diploma Canada Soccer · Tarea 9")}</div>
<h1>{X("The 6<br>and the 8", "El 6<br>y el 8")}</h1>
<div class="tsub">{X("Positional Play – Position-Specific Profile", "Juego de posición – Perfil específico por posición")}</div>
<div class="tdesc">{X("What the 2026 World Cup asked of the pivot and the interior midfielder — and where Cavalry FC's four midfielders stand against that standard, across the four corners of player development.",
                      "Qué exigió el Mundial 2026 al pivote y al interior —y dónde están los cuatro mediocampistas de Cavalry FC frente a ese estándar—, en las cuatro esquinas del desarrollo del jugador.")}</div>
<div class="corners">{corners}</div>
<div class="who">{X("Presented by <b>Tommy Wheeldon</b>", "Presenta: <b>Tommy Wheeldon</b>")}<br>{X("Analysis: <b>Felipe Ormazabal</b>", "Análisis: <b>Felipe Ormazabal</b>")}</div>
<div class="bignum n6">6</div><div class="bignum n8">8</div>
<div class="role" style="left:876px;color:var(--ink)">{X("The pivot<span>in front of the centre-backs</span>", "El pivote<span>delante de los centrales</span>")}</div>
<div class="role" style="left:1230px;color:var(--red)">{X("The interior<span>in the half-spaces</span>", "El interior<span>en los half-spaces</span>")}</div>
<div class="cav">{logo("cavalry")}<span>Cavalry FC<br>CPL 2026</span></div>"""
    return f"""<section class="slide cover">
<div class="hdr"><span>{HDR_L.split(" · Position")[0].split(" · Perfil")[0]}</span><span>{HDR_R.format(n=1)}</span></div>
{body}
<div class="ftr"><span>{X("Data: SmrtStats / StatsConnect — FIFA World Cup 2026 and Canadian Premier League 2026 (incl. playoffs).",
                         "Datos: SmrtStats / StatsConnect — Copa del Mundo FIFA 2026 y Canadian Premier League 2026 (con playoffs).")}</span><span></span></div>
</section>"""


# ======================================================================================
# Slides 2-5 — wheel comparisons (World Cup elite / CPL best)
# ======================================================================================
RODRI_KM = fmt(71.2, 1)  # Marathon Handbook (FIFA tracking data to the quarter-finals); single secondary source
SETS = charts.wheel_sets()
CLUB_LOGO = {"Cavalry FC": "cavalry", "HFX Wanderers FC": "hfx_wanderers", "Pacific FC": "pacific"}
CAB = X({"technical": "Tec", "physical": "Phy", "mental": "Men", "social": "Soc"},
        {"technical": "Téc", "physical": "Fís", "mental": "Men", "social": "Soc"})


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
    return (f'<div class="card wc {"hl" if hl else ""}"><div class="wh">{lg}<div class="nm">{nm}</div>'
            f'<div class="mt">{place}<br>{f0(mins, S)} min{warn} · {X("composite", "compuesto")} {f1(row["composite"], S)}</div></div>'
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
    return ("<ul>" + X(
        "<li>Each wedge is a percentile (0–100) inside its own competition and role.</li>"
        "<li>The dotted ring is the 50th percentile; the centre number is the composite (average of the 12 percentiles).</li>"
        "<li>Coloured chips: the average percentile of each corner of development.</li>"
        "<li>Numbers in brackets in the text are percentiles. ⚠ = under 800 min (small sample).</li>",
        "<li>Cada cuña es un percentil (0–100) dentro de su competición y rol.</li>"
        "<li>El anillo punteado es el percentil 50; el número central es el índice compuesto (promedio de los 12 percentiles).</li>"
        "<li>Fichas de color: percentil promedio de cada esquina de desarrollo.</li>"
        "<li>Los números entre paréntesis del texto son percentiles. ⚠ = menos de 800 min (muestra pequeña).</li>") + extra + "</ul>")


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
                           X(f"Rodri plus the four best-rated sixes of the tournament (composite, 400+ min), against all {f0(n6,'wc pool6')} players used in the role (270+ min)",
                             f"Rodri y los cuatro 6 mejor puntuados del torneo (índice compuesto, 400+ min), frente a los {f0(n6,'wc pool6')} jugadores usados en el rol (270+ min)"),
                           read_notes(physical), star, 6))
    out.append(wheel_slide(3, "wc8", X("World Cup 2026 · the elite 8", "Mundial 2026 · el 8 de élite"),
                           X(f"Vitinha plus the four best-rated eights of the tournament (composite, 400+ min), against all {f0(n8,'wc pool8')} players used in the role (270+ min)",
                             f"Vitinha y los cuatro 8 mejor puntuados del torneo (índice compuesto, 400+ min), frente a los {f0(n8,'wc pool8')} jugadores usados en el rol (270+ min)"),
                           read_notes(), "", 8))
    note_cpl = X("<li>Red top border: Cavalry players. The three others are the best of the league by composite (900+ min).</li>",
                 "<li>Borde rojo: jugadores de Cavalry. Los otros tres son los mejores de la liga por índice compuesto (900+ min).</li>")
    out.append(wheel_slide(4, "cpl6", X("CPL 2026 · Cavalry's 6s vs the best", "CPL 2026 · los 6 de Cavalry vs los mejores"),
                           X(f"Cavalry's two sixes and the three best sixes of the CPL, ranked only against the {f0(c6,'cpl pool6')} CPL players of the role (900+ min)",
                             f"Los dos 6 de Cavalry y los tres mejores 6 de la CPL, comparados solo con los {f0(c6,'cpl pool6')} jugadores de la CPL en el rol (900+ min)"),
                           read_notes(note_cpl), "", 6))
    out.append(wheel_slide(5, "cpl8", X("CPL 2026 · Cavalry's 8s vs the best", "CPL 2026 · los 8 de Cavalry vs los mejores"),
                           X(f"Cavalry's two eights and the three best eights of the CPL, ranked only against the {f0(c8,'cpl pool8')} CPL players of the role (900+ min)",
                             f"Los dos 8 de Cavalry y los tres mejores 8 de la CPL, comparados solo con los {f0(c8,'cpl pool8')} jugadores de la CPL en el rol (900+ min)"),
                           read_notes(note_cpl), "", 8))
    return out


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
        chips.append(f'<span class="elite">{logo(FLAG[r["name"]])}{nm} <small>{f0(r["mins"],"elite "+nm+" mins")} min</small>{w}</span>')
    pls = []
    for i, k in enumerate(keys):
        row = prow(sc[("cpl", role)], CAVALRY[k]["id"])
        pls.append(f'<span class="pl"><i class="sw" style="background:{BAR_COLOR[i]}"></i>{CAVALRY[k]["name"]} '
                   f'<small>{f0(row["mins"],k+" mins")} min</small></span>')
    strip = (f'<div class="strip"><div class="grp"><span class="lab">{X("World Cup elite = 100", "Élite = 100")}</span>{"".join(chips)}</div>'
             f'<div class="sep"></div><div class="grp"><span class="lab">Cavalry FC</span>{"".join(pls)}</div></div>')

    def panel(corner, extra_note=""):
        ms = [m for m in metrics if m["corner"] == corner]
        rows = []
        for m in ms:
            k = m["key"]
            e = float(gap[(gap["key"] == keys[0]) & (gap["metric"] == k)].iloc[0]["elite_mean"])
            ev = f1(e, f"elite mean {k}") + ("%" if m["kind"] == "pct" else "")
            av = fmtv(float(gap[(gap["key"] == keys[0]) & (gap["metric"] == k)].iloc[0]["anchor_value"]), m["kind"], f"anchor {k}")
            anchor = "Rodri" if role == 6 else "Vitinha"
            sub = (X("elite ", "élite ") + ev + " · " + anchor + " " + av + (X(" per 90", " por 90") if m["kind"] == "per90" else ""))
            tg = float(gap[(gap["key"] == keys[0]) & (gap["metric"] == k)].iloc[0]["cpl_top_gap"])
            tk = f'<div class="tk" style="left:{min(tg, 200) / 200 * 100:.1f}%"></div>' 
            bars = []
            for i, key in enumerate(keys):
                g = G(key, k)
                gi = float(g["gap_index"])
                w = min(gi, 200) / 200 * 100
                lab = rec(f"{gi:.0f}", f"gap {key} {k}") + "%"
                rv = fmtv(float(g["cpl_value"]), m["kind"], f"cpl {key} {k}")
                if w >= 70:
                    bars.append(f'<div class="bar in" style="--bc:{BAR_COLOR[i]}"><i style="width:{w:.1f}%">'
                                f'<em>{lab} <small>{rv}</small></em></i></div>')
                else:
                    bars.append(f'<div class="bar" style="--bc:{BAR_COLOR[i]}"><i style="width:{w:.1f}%"></i>'
                                f'<em style="left:calc({w:.1f}% + 8px)">{lab} <small>{rv}</small></em></div>')
            rows.append(f'<div class="row"><div class="ml"><b>{LABEL[LANG][k]}</b><span>{sub}</span></div>'
                        f'<div class="bars">{"".join(bars)}{tk}</div></div>')
        return (f'<div class="card pan {"full" if corner=="technical" else ""}" style="--c:{CORNER_COLOR[corner]}">'
                f'<div class="ph"><h3>{CL[corner]}</h3><span>{CORNER_DESC[LANG][corner]}</span>'
                f'<span class="k"><i></i>{X("elite average = 100", "promedio de la élite = 100")} <u class="dm"></u>{X("CPL top 3", "mejores 3 de la CPL")}</span></div>'
                f'<div class="rows">{"".join(rows)}</div>{extra_note}</div>')

    sp, po, cv = POSS["Spain"], POSS["Portugal"], POSS["Cavalry FC"]
    ctx = ('<div class="note">' + X(
        f'Context: Cavalry averaged {f1(cv,"poss Cavalry")}% of the ball over {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} CPL games; '
        f'Spain {f1(sp,"poss Spain")}% and Portugal {f1(po,"poss Portugal")}% at the World Cup (mean of per-match %).',
        f'Contexto: Cavalry promedió {f1(cv,"poss Cavalry")}% de posesión en {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} partidos de CPL; '
        f'España {f1(sp,"poss Spain")}% y Portugal {f1(po,"poss Portugal")}% en el Mundial (promedio de los % por partido).') + '</div>')
    body = ('<div class="content"><div class="left">' + panel("technical") + '</div><div class="right">'
            + "".join(f'<div style="display:flex;flex-direction:column;flex:{ {"physical":200,"mental":148,"social":132}[c] } 1 0">'
                      + panel(c, ctx if c == "social" else "") + "</div>" for c in ("physical", "mental", "social"))
            + "</div></div>")
    if role == 6:
        elite_desc = X("Rodri + the four best sixes by composite", "Rodri + los cuatro mejores 6 por índice compuesto")
        excl = X("; Lisandro Martínez excluded as a centre-back", "; Lisandro Martínez excluido por ser central")
    else:
        elite_desc = X("Vitinha + the four best eights by composite", "Vitinha + los cuatro mejores 8 por índice compuesto")
        excl = ""
    ftr = X(
        f"Bars = player ÷ elite average × 100 (ball losses: elite ÷ player), capped at 200. Small figure = the player's own value. "
        f"Elite = {elite_desc} with 400+ min{excl}. ◆ = average of the three best CPL players of the role. ⚠ = under 800 min. xG/xA and progressive carries are left out (unreliable in this feed).",
        f"Barras = jugador ÷ promedio de la élite × 100 (pérdidas de balón: élite ÷ jugador), con tope en 200. Cifra pequeña = valor del propio jugador. "
        f"Élite = {elite_desc} con 400+ min{excl}. ◆ = promedio de los tres mejores de la CPL en el rol. ⚠ = menos de 800 min. xG/xA y conducciones progresivas excluidos (poco fiables en este feed).")
    title = X(f"Position profile of the {role}: World Cup elite vs Cavalry",
              f"Perfil de posición del {role}: élite del Mundial vs Cavalry")
    return frame(num, title, body, "s45", extra=strip, ftr=ftr)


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
    assert min(c_rc["gap_index"], p_rc["gap_index"]) > 100 and max(c_bx["gap_index"], p_bx["gap_index"]) < 60
    assert k_pr["cpl_top_gap"] >= 90 and k_bx["cpl_top_gap"] >= 100          # CPL best 6s reach the elite
    assert c_bx["cpl_top_gap"] < 80 and c_ft["cpl_top_gap"] < 60 and c_rc["cpl_top_gap"] > 100   # CPL best 8s
    assert min(r["gap_index"] for r in rec_.values()) >= 90
    assert max(c_ft["gap_index"], p_ft["gap_index"]) < 60
    assert max(r["gap_index"] for r in ls.values()) < 100
    assert min(up["kobza"]["gap_index"], up["baldisimo"]["gap_index"]) >= 100
    assert max(up["camargo"]["gap_index"], up["paton"]["gap_index"]) < 90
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
        w = w[(w["mins"] >= 400) & (~w["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"]]))].sort_values("composite", ascending=False)
        margin[role] = float(w["composite"].iloc[nx - 1] - w["composite"].iloc[nx])
    lv = lambda k: f1(ls[k]["cpl_value"], S)  # noqa: E731
    le = lambda k: f1(ls[k]["elite_mean"], S)  # noqa: E731
    gi = lambda r: f0(r["gap_index"], S)  # noqa: E731
    gt = lambda r: f0(r["cpl_top_gap"], S)  # noqa: E731

    takes = [
        ("technical",
         X("The 6s intercept like the elite but progress less — the CPL's best sixes do reach it.",
           "Los 6 interceptan como la élite pero progresan menos — los mejores 6 de la CPL sí llegan."),
         X(f"Interceptions: {gi(k_int)}% (Kobza) and {gi(b_int)}% (Baldisimo) of the elite; but they play {gi(k_pr)}% and {gi(b_pr)}% of its forward passes "
           f"and {gi(k_bx)}% and {gi(b_bx)}% of its passes into the box. The CPL's three best sixes reach {gt(k_pr)}% and {gt(k_bx)}%. "
           f"The 8s receive more than the elite but make {gi(c_bx)}% (Camargo) and {gi(p_bx)}% (Paton) of its passes into the box.",
           f"Intercepciones: {gi(k_int)}% (Kobza) y {gi(b_int)}% (Baldisimo) de la élite; pero juegan {gi(k_pr)}% y {gi(b_pr)}% de sus pases progresivos "
           f"y {gi(k_bx)}% y {gi(b_bx)}% de sus pases al área. Los tres mejores 6 de la CPL sí llegan: {gt(k_pr)}% y {gt(k_bx)}%. "
           f"Los 8 reciben más que la élite, pero hacen {gi(c_bx)}% (Camargo) y {gi(p_bx)}% (Paton) de sus pases al área.")),
        ("physical",
         X("They recover like the elite; the 8s hardly do it in the final third — and neither does the league.",
           "Recuperan como la élite; los 8 casi no lo hacen en el último tercio — y la liga tampoco."),
         X(f"Recoveries per 90: {gi(rec_['kobza'])}% (Kobza), {gi(rec_['baldisimo'])}% (Baldisimo), {gi(rec_['camargo'])}% (Camargo) and "
           f"{gi(rec_['paton'])}% (Paton) of the elite. In the final third Camargo and Paton reach {gi(c_ft)}% and {gi(p_ft)}%; "
           f"the CPL's three best eights, {gt(c_ft)}%: a league-wide gap.",
           f"Recuperaciones por 90: {gi(rec_['kobza'])}% (Kobza), {gi(rec_['baldisimo'])}% (Baldisimo), {gi(rec_['camargo'])}% (Camargo) y "
           f"{gi(rec_['paton'])}% (Paton) de la élite. En el último tercio Camargo y Paton llegan al {gi(c_ft)}% y {gi(p_ft)}%; "
           f"los tres mejores 8 de la CPL, al {gt(c_ft)}%: una brecha de toda la liga.")),
        ("mental",
         X("They lose the ball more than the elite; under pressure the 6s hold up and the 8s fall short.",
           "Pierden el balón más que la élite; bajo presión los 6 resisten y los 8 se quedan cortos."),
         X(f"Ball losses per 90: {lv('kobza')} (Kobza) and {lv('baldisimo')} (Baldisimo) against {le('kobza')} for the elite 6s; "
           f"{lv('camargo')} (Camargo) and {lv('paton')} (Paton) against {le('camargo')} for the elite 8s. Passes under pressure: "
           f"{gi(up['kobza'])}% and {gi(up['baldisimo'])}% of the elite for the 6s; {gi(up['camargo'])}% and {gi(up['paton'])}% for the 8s.",
           f"Pérdidas por 90: {lv('kobza')} (Kobza) y {lv('baldisimo')} (Baldisimo) frente a {le('kobza')} de la élite de los 6; "
           f"{lv('camargo')} (Camargo) y {lv('paton')} (Paton) frente a {le('camargo')} de la de los 8. Pases bajo presión: "
           f"{gi(up['kobza'])}% y {gi(up['baldisimo'])}% de la élite en los 6; {gi(up['camargo'])}% y {gi(up['paton'])}% en los 8.")),
        ("social",
         X("Taking part in the possession is the widest gap for three of the four — partly team context.",
           "Participar en la posesión es la brecha más ancha en tres de los cuatro — en parte por el contexto del equipo."),
         X(f"Possessions involved, as % of the elite: Kobza {gi(soc['kobza'])}, Baldisimo {gi(soc['baldisimo'])}, Camargo {gi(soc['camargo'])}, "
           f"Paton {gi(soc['paton'])}; the CPL's best sixes, {gt(soc['kobza'])}. Camargo's widest gap is the mental one. Cavalry averaged "
           f"{f1(cv,S)}% of the ball; Spain {f1(sp,S)}% and Portugal {f1(po,S)}%.",
           f"Posesiones en que participan, como % de la élite: Kobza {gi(soc['kobza'])}, Baldisimo {gi(soc['baldisimo'])}, Camargo {gi(soc['camargo'])}, "
           f"Paton {gi(soc['paton'])}; los mejores 6 de la CPL, {gt(soc['kobza'])}. Para Camargo la brecha más ancha es la mental. Cavalry promedió "
           f"{f1(cv,S)}% de posesión; España {f1(sp,S)}% y Portugal {f1(po,S)}%.")),
    ]
    left = "".join(f'<div class="take"><div class="n">{i+1}</div><div>{chip_tag(c)}<h4>{h}</h4><p>{t}</p></div></div>'
                   for i, (c, h, t) in enumerate(takes))
    caution = X(
        f"<b>How to read it:</b> direction, not verdict. {f0(n_small,S)} of the {f0(n_el,S)} elite players have under 800 minutes "
        f"(Cavalry's four have {f0(min(cav_mins),S)}–{f0(max(cav_mins),S)}); the last elite player in and the first one left out differ by "
        f"{f2(margin[6],S)} composite points among the sixes and {f2(margin[8],S)} among the eights. The CPL pools hold only "
        f"{f0(len(sc[('cpl',6)]),S)} sixes and {f0(len(sc[('cpl',8)]),S)} eights.",
        f"<b>Cómo leerlo:</b> dirección, no veredicto. {f0(n_small,S)} de los {f0(n_el,S)} jugadores de élite tienen menos de 800 minutos "
        f"(los cuatro de Cavalry tienen {f0(min(cav_mins),S)}–{f0(max(cav_mins),S)}); el último de la élite que entra y el primero que queda fuera se separan por "
        f"{f2(margin[6],S)} puntos de índice compuesto entre los 6 y {f2(margin[8],S)} entre los 8. Los universos de la CPL son pequeños: "
        f"{f0(len(sc[('cpl',6)]),S)} del 6 y {f0(len(sc[('cpl',8)]),S)} del 8.")

    kp, bp = g("kobza", "prog_passes"), g("kobza", "passes_into_box")
    steps = {
        "kobza": (["technical"], X(
            f"Keep the defensive base and add forward passing: from {f1(kp['cpl_value'],S)} toward the elite's {f1(kp['elite_mean'],S)} per 90 "
            f"(the CPL's best sixes already average {f1(kp['cpl_top_mean'],S)}), and find the box more often ({f1(bp['cpl_value'],S)} vs {f1(bp['elite_mean'],S)} passes into the box per 90).",
            f"Mantener la base defensiva y sumar pase progresivo: de {f1(kp['cpl_value'],S)} a los {f1(kp['elite_mean'],S)} por 90 de la élite "
            f"(los mejores 6 de la CPL ya promedian {f1(kp['cpl_top_mean'],S)}) y llegar más al área ({f1(bp['cpl_value'],S)} vs {f1(bp['elite_mean'],S)} pases al área por 90).")),
        "baldisimo": (["mental", "social"], X(
            f"Secure the ball and get more involved: {lv('baldisimo')} losses per 90 against the elite's {le('baldisimo')}, and "
            f"{f1(soc['baldisimo']['cpl_value'],S)}% of possessions against {f1(soc['baldisimo']['elite_mean'],S)}%.",
            f"Cuidar el balón y participar más: {lv('baldisimo')} pérdidas por 90 frente a {le('baldisimo')} de la élite, y "
            f"{f1(soc['baldisimo']['cpl_value'],S)}% de las posesiones frente a {f1(soc['baldisimo']['elite_mean'],S)}%.")),
        "camargo": (["physical", "mental"], X(
            f"Join the press and protect the ball: final-third recoveries from {f1(c_ft['cpl_value'],S)} toward {f1(c_ft['elite_mean'],S)} per 90, "
            f"and ball losses from {lv('camargo')} toward {le('camargo')}.",
            f"Sumarse a la presión y proteger el balón: recuperaciones en el último tercio de {f1(c_ft['cpl_value'],S)} hacia {f1(c_ft['elite_mean'],S)} "
            f"por 90, y pérdidas de {lv('camargo')} hacia {le('camargo')}.")),
        "paton": (["technical"], X(
            f"Become more of a passer between the lines: {f1(g('paton','passes')['cpl_value'],S)} passes per 90 against "
            f"{f1(g('paton','passes')['elite_mean'],S)}, and {f1(g('paton','passes_into_box')['cpl_value'],S)} passes into the box against "
            f"{f1(g('paton','passes_into_box')['elite_mean'],S)}.",
            f"Ser más pasador entre líneas: {f1(g('paton','passes')['cpl_value'],S)} pases por 90 frente a "
            f"{f1(g('paton','passes')['elite_mean'],S)}, y {f1(g('paton','passes_into_box')['cpl_value'],S)} pases al área frente a "
            f"{f1(g('paton','passes_into_box')['elite_mean'],S)}.")),
    }
    right = ""
    for k, p in CAVALRY.items():
        corners, txt = steps[k]
        right += (f'<div class="step">{photo(k)}<div><h4>{p["name"]} <small>{X("No.", "N.º")} {p["role"]}</small></h4>'
                  f'<div class="tags">{"".join(chip_tag(c) for c in corners)}</div>'
                  f'<p><b>{X("Next step:", "Siguiente paso:")}</b> {txt}</p></div></div>')
    body = (f'<div class="content"><div class="card left"><div class="h">{X("What the comparison tells us", "Lo que nos dice la comparación")}</div>{left}'
            f'<div class="note6">{caution}</div></div>'
            f'<div class="card right"><div class="h">{X("Next step for each player", "Siguiente paso de cada jugador")}</div>{right}</div></div>')
    ftr = X(
        "Gap index = Cavalry value ÷ World Cup elite average × 100 (ball losses: elite ÷ player). Elite 6s: Rodri, Paredes, Kimmich, Berge, Xhaka. "
        "Elite 8s: Vitinha, Okon, Pedri, Eustaquio, Anderson. CPL best = average of the three best CPL players of the role. xG/xA and progressive carries are excluded (unreliable in this feed).",
        "Índice de brecha = valor de Cavalry ÷ promedio de la élite del Mundial × 100 (pérdidas de balón: élite ÷ jugador). Élite de los 6: Rodri, "
        "Paredes, Kimmich, Berge, Xhaka. Élite de los 8: Vitinha, Okon, Pedri, Eustaquio, Anderson. Mejores de la CPL = promedio de los tres mejores de la CPL en el rol. xG/xA y conducciones progresivas excluidos (poco fiables en este feed).")
    return frame(8, X("Takeaways and next steps", "Conclusiones y próximos pasos"), body, "s6", ftr=ftr)


def main():
    parts = [slide1(), *slides_2_to_5(), profile_slide(6, 6, ["kobza", "baldisimo"]),
             profile_slide(7, 8, ["camargo", "paton"]), slide8()]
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
