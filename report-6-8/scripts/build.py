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
HDR_R = X("Canada Soccer Pro Diploma · {n} / 8", "Pro Diploma Canada Soccer · {n} / 8")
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
<div class="cav">{logo("cavalry")}<span>Cavalry FC<br>CPL 2026</span></div>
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
        right += (f'<div class="step">{photo(k)}<div><h4>{p["name"]} <small>{X("No.", "N.º")} {p["role"]} · {f0(prow(sc[("cpl", p["role"])], p["id"])["mins"], S)} min</small></h4>'
                  f'<div class="m4s">{meters}</div><p>{line}</p></div></div>')
    body = (f'<div class="content"><div class="card left"><div class="h">{X("What the comparison tells us", "Lo que nos dice la comparación")}</div>{left}'
            f'<div class="note6">{caution}</div></div>'
            f'<div class="card right"><div class="h">{X("Each player against the elite", "Cada jugador frente a la élite")}</div>'
            f'<div class="hs">{X("How each corner of development compares with the elite level (the line marks the elite)", "Cómo está cada esquina de desarrollo frente al nivel de la élite (la línea marca la élite)")}</div>{right}</div></div>')
    ftr = X(
        "Percentages = Cavalry player compared with the World Cup elite level (100 = elite; ball losses: elite ÷ player). Elite 6s: Rodri, Paredes, Kimmich, Berge, Xhaka. "
        "Elite 8s: Vitinha, Pedri, Eustaquio, Anderson, Berge. CPL best = average of the three best CPL players of the role. xG/xA and progressive carries are excluded (unreliable in this feed).",
        "Porcentajes = jugador de Cavalry frente al nivel de la élite del Mundial (100 = élite; pérdidas de balón: élite ÷ jugador). Élite de los 6: Rodri, "
        "Paredes, Kimmich, Berge, Xhaka. Élite de los 8: Vitinha, Pedri, Eustaquio, Anderson, Berge. Mejores de la CPL = promedio de los tres mejores de la CPL en el rol. xG/xA y conducciones progresivas excluidos (poco fiables en este feed).")
    return frame(8, X("Takeaways · the 4 corners", "Conclusiones · las 4 esquinas"), body, "s6", ftr=ftr)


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
