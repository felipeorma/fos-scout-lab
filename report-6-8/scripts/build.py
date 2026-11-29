"""Builds report.html (6 slides, 1600x900) from the CSVs. Every number in the copy is formatted
from a data value and recorded in data/slide_facts.csv so it can be audited afterwards.
Run: python3 -I scripts/build.py   (from report-6-8/)
"""
import csv
import html
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import CAVALRY, CORNER_COLOR, CORNER_LABEL, CORNERS, METRICS, WC  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")

sc = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv")) for c in ("wc", "cpl") for r in (6, 8)}
elite = {r: pd.read_csv(os.path.join(D, f"elite_{r}.csv")) for r in (6, 8)}
gap = pd.read_csv(os.path.join(D, "gap_index.csv"))
poss = pd.read_csv(os.path.join(D, "raw_team_possession.csv"))
POSS = poss.groupby("team")["ball_possession_pct"].mean().round(2).to_dict()
POSS_N = poss.groupby("team")["ball_possession_pct"].count().to_dict()

FACTS = {}


def rec(s, src):
    FACTS.setdefault(s, set()).add(src)
    return s


def f0(v, src):
    return rec(f"{v:,.0f}", src)


def f1(v, src):
    return rec(f"{v:,.1f}", src)


def ordn(p, src):
    k = int(round(p))
    suf = "th" if 10 <= k % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(k % 10, "th")
    rec(str(k), src)
    return f"{k}{suf}"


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


# ---- static info -------------------------------------------------------------------
FLAG = {"Rodri": "spain", "Leandro Paredes": "argentina", "Joshua Kimmich": "germany",
        "Sander Berge": "norway", "Vitinha": "portugal", "Ime Okon": "south_africa", "Pedri": "spain",
        "Stephen Eustaquio": "canada", "Elliot Anderson": "england"}
SHORTN = {"Leandro Paredes": "Paredes", "Joshua Kimmich": "Kimmich", "Sander Berge": "Berge",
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


SOURCE = ("Source: SmrtStats / StatsConnect — FIFA World Cup 2026 (competition 1662) and Canadian Premier League 2026 "
          "incl. playoffs (competition 70). Per 90 = season total ÷ minutes × 90. Percentiles are calculated inside each "
          "competition and role; the composite is the average of the 12 percentiles.")


def frame(n, title, body, cls="", sub="", extra="", ftr=SOURCE):
    return f"""<section class="slide {cls}">
<div class="hdr"><span><b>Task 9</b> · Positional play · Position-specific profile</span><span>Canada Soccer Pro Diploma · {n} / 6</span></div>
<div class="title">{title}</div>{sub}{extra}
{body}
<div class="ftr"><span>{ftr}</span><span style="white-space:nowrap">Analysis: Felipe Ormazabal</span></div>
</section>"""


def tag(corner, text=None):
    cls = {"technical": "t-tech", "physical": "t-phys", "mental": "t-ment", "social": "t-soc"}[corner]
    return f'<span class="ct {cls}">{text or CORNER_LABEL[corner]}.</span>'


LEGEND = ('<div class="legend">' + "".join(
    f'<span><i class="dot" style="background:{CORNER_COLOR[c]}"></i>{CORNER_LABEL[c]}</span>' for c in CORNERS)
    + '<span><i class="ring"></i>50th percentile</span></div>')

# ======================================================================================
# Slide 1 — cover
# ======================================================================================


def slide1():
    corners = "".join(f'<span><i class="dot" style="background:{CORNER_COLOR[c]}"></i>{CORNER_LABEL[c]}</span>'
                      for c in CORNERS)
    body = f"""
<div class="kicker">Canada Soccer Pro Diploma · Task 9</div>
<h1>The 6<br>and the 8</h1>
<div class="tsub">Positional Play – Position-Specific Profile</div>
<div class="tdesc">What the 2026 World Cup asked of the pivot and the interior midfielder — and where Cavalry FC's four
midfielders stand against that standard, across the four corners of player development.</div>
<div class="corners">{corners}</div>
<div class="who">Presented by <b>Tommy Wheeldon</b><br>Analysis: <b>Felipe Ormazabal</b></div>
<div class="bignum n6">6</div><div class="bignum n8">8</div>
<div class="role" style="left:876px;color:var(--ink)">The pivot<span>in front of the centre-backs</span></div>
<div class="role" style="left:1230px;color:var(--red)">The interior<span>in the half-spaces</span></div>
<div class="cav">{logo("cavalry")}<span>Cavalry FC<br>CPL 2026</span></div>"""
    return f"""<section class="slide cover">
<div class="hdr"><span><b>Task 9</b> · Positional play</span><span>Canada Soccer Pro Diploma · 1 / 6</span></div>
{body}
<div class="ftr"><span>Data: SmrtStats / StatsConnect — FIFA World Cup 2026 and Canadian Premier League 2026 (incl. playoffs).</span><span></span></div>
</section>"""


# ======================================================================================
# Slide 2 — World Cup elite: Rodri and Vitinha
# ======================================================================================
RODRI_KM = "71.2"  # Marathon Handbook (FIFA tracking data to the quarter-finals); verified by web search, single source


def slide2():
    r6 = prow(sc[("wc", 6)], WC["rodri"])
    r8 = prow(sc[("wc", 8)], WC["vitinha"])
    sp, po = POSS["Spain"], POSS["Portugal"]
    S = "rodri"
    say_r = {
        "technical": (f"Sets Spain's tempo: {f1(V(r6,'passes'),S)} passes per 90 at {f1(V(r6,'pass_pct'),S)}% accuracy, "
                      f"{f1(V(r6,'prog_passes'),S)} of them forward, plus {f1(V(r6,'halfspace_prog'),S)} entries into the "
                      f"half-spaces and {f1(V(r6,'passes_into_box'),S)} passes into the box."),
        "physical": (f"Wins {f1(V(r6,'duels_pct'),S)}% of his duels and {f1(V(r6,'aerial_pct'),S)}% in the air, with "
                     f"{f1(V(r6,'recoveries'),S)} recoveries per 90. Covered the most ground at the tournament: "
                     f"{rec(RODRI_KM,'web:marathonhandbook 71.17 km')} km up to the quarter-finals*."),
        "mental": (f"Calm under pressure: {f1(V(r6,'passes_into_duel_pct'),S)}% of his passes under pressure are completed and "
                   f"he loses the ball only {f1(V(r6,'losses'),S)} times per 90."),
        "social": (f"Takes part in {f1(V(r6,'poss_involved_pct'),S)}% of Spain's possessions; Spain averaged "
                   f"{f1(sp,'poss Spain')}% of the ball over {f0(POSS_N['Spain'],'poss Spain n')} matches."),
    }
    S = "vitinha"
    say_v = {
        "technical": (f"The connector: {f1(V(r8,'passes'),S)} passes per 90 at {f1(V(r8,'pass_pct'),S)}%, "
                      f"{f1(V(r8,'prog_passes'),S)} of them forward — but only {f1(V(r8,'passes_into_box'),S)} passes into the "
                      f"box per 90 ({ordn(P(r8,'passes_into_box'),S)} percentile) and {f1(V(r8,'key_passes'),S)} key passes."),
        "physical": (f"Wins {f1(V(r8,'duels_pct'),S)}% of his duels, {f1(V(r8,'recoveries'),S)} recoveries per 90 and "
                     f"{f1(V(r8,'ft_recoveries'),S)} recoveries in the final third per 90: he helps win the ball back high."),
        "mental": (f"{f1(V(r8,'passes_into_duel_pct'),S)}% of his passes under pressure are completed; he loses the ball "
                   f"{f1(V(r8,'losses'),S)} times per 90, more than Rodri's {f1(V(r6,'losses'),'rodri')}."),
        "social": (f"Takes part in {f1(V(r8,'poss_involved_pct'),S)}% of Portugal's possessions; Portugal averaged "
                   f"{f1(po,'poss Portugal')}% of the ball over {f0(POSS_N['Portugal'],'poss Portugal n')} matches."),
    }

    def panel(key, row, role, name, club, flagname, pitch, say, pool_n):
        mins = row["mins"]
        warn = ('<span class="chip warn">⚠ Small sample: under 800 min</span>' if mins < 800 else "")
        qs = "".join(f'<div class="q">{tag(c)} {say[c]}</div>' for c in CORNERS)
        chips = (f'<div class="chips"><span class="chip">{f0(mins,key+" mins")} min · {f0(row["matches"],key+" matches")} matches'
                 f'</span><span class="chip">Composite {f1(row["composite"],key+" composite")} · pool of {f0(pool_n,key+" pool")}'
                 f' World Cup players</span>{warn}</div>')
        return f"""<div class="card panel">
<div class="phead">{photo(key)}<div><div class="pname">{name}</div>
<div class="pmeta">No. {role} · {flagname} · {club}</div></div><div class="flag">{logo(flagname.lower())}</div></div>
{chips}
<div class="pbody"><img class="wheel" src="charts/wheel_{key}.svg" alt="">
<div class="pitchcol"><img src="charts/pitch_{role}.svg" alt=""><div class="cap">Schematic 4-3-3 — shows where the role plays, <b>not data</b></div></div></div>
<div class="quads">{qs}</div></div>"""

    body = ('<div class="content">'
            + panel("rodri", r6, 6, "Rodri", "FC Barcelona", "Spain", "6", say_r, len(sc[("wc", 6)]))
            + panel("vitinha", r8, 8, "Vitinha", "Paris Saint-Germain", "Portugal", "8", say_v, len(sc[("wc", 8)]))
            + "</div>")
    ftr = (SOURCE + " *Distance: FIFA tracking data to the quarter-finals as reported by Marathon Handbook — single secondary "
           "source, not confirmed on FIFA.com.")
    return frame(2, "World Cup 2026: the elite 6 and 8", body, "s2", ftr=ftr,
                 sub='<div class="sub">Rodri and Vitinha, percentile wheels against every World Cup player used in the role (270+ min)</div>',
                 extra=LEGEND)


# ======================================================================================
# Slide 3 — Cavalry in the CPL
# ======================================================================================


def slide3():
    out = []
    for key, p in CAVALRY.items():
        role = p["role"]
        df = sc[("cpl", role)]
        row = prow(df, p["id"])
        S = key
        pn = len(df)
        if key == "kobza":
            say = (f"A defending 6: {f1(V(row,'interceptions'),S)} interceptions per 90 "
                   f"({ordn(P(row,'interceptions'),S)} percentile in the CPL) and {f1(V(row,'duels_pct'),S)}% of duels won. "
                   f"The gap is going forward: {f1(V(row,'prog_passes'),S)} forward passes and "
                   f"{f1(V(row,'passes_into_box'),S)} passes into the box per 90.")
        elif key == "baldisimo":
            say = (f"The recoverer: {f1(V(row,'recoveries'),S)} recoveries per 90 ({ordn(P(row,'recoveries'),S)} percentile) "
                   f"and {f1(V(row,'aerial_pct'),S)}% of aerial duels won, but only {f1(V(row,'duels_pct'),S)}% of all duels "
                   f"({ordn(P(row,'duels_pct'),S)} percentile). He loses the ball {f1(V(row,'losses'),S)} times per 90 and takes "
                   f"part in only {f1(V(row,'poss_involved_pct'),S)}% of possessions.")
        elif key == "camargo":
            say = (f"The outlet: receives {f1(V(row,'prog_received'),S)} forward passes per 90 ({ordn(P(row,'prog_received'),S)} "
                   f"percentile) and wins {f1(V(row,'duels_pct'),S)}% of duels. Little pressing high up — "
                   f"{f1(V(row,'ft_recoveries'),S)} final-third recoveries per 90 — and {f1(V(row,'losses'),S)} ball losses per 90.")
        else:
            e = gap[(gap["key"] == "paton") & (gap["metric"] == "recoveries")].iloc[0]["elite_mean"]
            say = (f"The engine: {f1(V(row,'recoveries'),S)} recoveries per 90 (the elite average is {f1(e,S)}) and "
                   f"{f1(V(row,'ft_recoveries'),S)} in the final third ({ordn(P(row,'ft_recoveries'),S)} percentile). "
                   f"With the ball he is quieter: {f1(V(row,'passes'),S)} passes per 90 at {f1(V(row,'pass_pct'),S)}%.")
        mins = row["mins"]
        warn = '<span class="chip warn">⚠ under 800 min</span>' if mins < 800 else ""
        nm = p["name"]
        label = "sixes" if role == 6 else "eights"
        out.append(f"""<div class="card pc"><img class="wheel" src="charts/wheel_{key}.svg" alt="">
<div class="info"><div class="phead">{photo(key,"sm")}<div><div class="pname">{nm}</div>
<div class="pmeta">No. {role} · Cavalry FC</div></div></div>
<div class="chips"><span class="chip">{f0(mins,S+' mins')} min</span><span class="chip">Composite {f1(row['composite'],S+' composite')} · {f0(pn,S+' pool')} CPL {label}</span>{warn}</div>
<div class="say">{say}</div></div></div>""")
    body = '<div class="content"><div class="grid">' + "".join(out) + "</div></div>"
    n6, n8 = len(sc[("cpl", 6)]), len(sc[("cpl", 8)])
    ftr = (SOURCE + f" CPL pools: players with 900+ min, {f0(n6,'cpl pool6')} in the 6 pool and {f0(n8,'cpl pool8')} in the 8 pool. "
           "Percentiles here are inside the CPL, so they do not compare directly with the World Cup wheels.")
    return frame(3, "Cavalry in the CPL: the four players", body, "s3", ftr=ftr,
                 sub='<div class="sub">Same twelve measures, ranked only against CPL players in the same role (900+ min)</div>',
                 extra=LEGEND)


# ======================================================================================
# Slides 4 / 5 — position profile
# ======================================================================================
CORNER_ID = {"technical": "tech", "physical": "phys", "mental": "ment", "social": "soc"}
CORNER_DESC = {"technical": "passing, progression, reading the game", "physical": "duels and ball recovery",
               "mental": "composure under pressure", "social": "involvement in the team's possession"}
BAR_COLOR = ["#C8102E", "#13213A"]


def fmtv(v, kind, src):
    return f1(v, src) + ("%" if kind == "pct" else "")


def profile_slide(num, role, keys):
    el = elite[role]
    metrics = METRICS[role]
    names = [CAVALRY[k]["name"] for k in keys]
    # strip ------------------------------------------------------------------------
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
    strip = (f'<div class="strip"><div class="grp"><span class="lab">World Cup elite = 100</span>{"".join(chips)}</div>'
             f'<div class="sep"></div><div class="grp"><span class="lab">Cavalry FC</span>{"".join(pls)}</div></div>')

    # panels -----------------------------------------------------------------------
    def panel(corner, extra_note=""):
        c = CORNER_ID[corner]
        ms = [m for m in metrics if m["corner"] == corner]
        rows = []
        for m in ms:
            k = m["key"]
            e = float(gap[(gap["key"] == keys[0]) & (gap["metric"] == k)].iloc[0]["elite_mean"])
            unit = "per 90" if m["kind"] == "per90" else "%"
            ev = f1(e, f"elite mean {k}") + ("%" if m["kind"] == "pct" else "")
            sub = f"elite {ev}" + (" per 90" if m["kind"] == "per90" else "") + (" · fewer = better" if m["invert"] else "")
            bars = []
            for i, key in enumerate(keys):
                g = G(key, k)
                gi = float(g["gap_index"])
                w = min(gi, 200) / 200 * 100
                lab = rec(f"{gi:.0f}", f"gap {key} {k}") + "%"
                rv = fmtv(float(g["cpl_value"]), m["kind"], f"cpl {key} {k}")
                inside = w >= 70
                if inside:
                    bars.append(f'<div class="bar in" style="--bc:{BAR_COLOR[i]}"><i style="width:{w:.1f}%">'
                                f'<em>{lab} <small>{rv}</small></em></i></div>')
                else:
                    bars.append(f'<div class="bar" style="--bc:{BAR_COLOR[i]}"><i style="width:{w:.1f}%"></i>'
                                f'<em style="left:calc({w:.1f}% + 8px)">{lab} <small>{rv}</small></em></div>')
            rows.append(f'<div class="row"><div class="ml"><b>{m["label"]}</b><span>{sub}</span></div>'
                        f'<div class="bars">{"".join(bars)}</div></div>')
        return (f'<div class="card pan {"full" if corner=="technical" else ""}" style="--c:{CORNER_COLOR[corner]}">'
                f'<div class="ph"><h3>{CORNER_LABEL[corner]}</h3><span>{CORNER_DESC[corner]}</span>'
                f'<span class="k"><i></i>elite average = 100</span></div>'
                f'<div class="rows">{"".join(rows)}</div>{extra_note}</div>')

    sp, po, cv = POSS["Spain"], POSS["Portugal"], POSS["Cavalry FC"]
    ctx = (f'<div class="note">Context: Cavalry averaged {f1(cv,"poss Cavalry")}% of the ball over {f0(POSS_N["Cavalry FC"],"poss Cavalry n")} '
           f'CPL games; Spain {f1(sp,"poss Spain")}% and Portugal {f1(po,"poss Portugal")}% at the World Cup (mean of per-match %).</div>')
    body = ('<div class="content"><div class="left">' + panel("technical") + '</div><div class="right">'
            + "".join(f'<div style="display:flex;flex-direction:column;flex:{ {"physical":200,"mental":148,"social":132}[c] } 1 0">'
                      + panel(c, ctx if c == "social" else "") + "</div>" for c in ("physical", "mental", "social"))
            + "</div></div>")
    elite_desc = ("Rodri + the three best sixes by composite" if role == 6 else "Vitinha + the four best eights by composite")
    ftr = (f"Bars = player ÷ elite average × 100 (ball losses: elite ÷ player), capped at 200. Small figure = the player's own value. "
           f"Elite = {elite_desc} with 400+ min"
           + ("; Lisandro Martínez excluded as a centre-back" if role == 6 else "")
           + ". ⚠ = under 800 min. xG/xA and progressive carries are left out (unreliable in this feed).")
    title = f"Position profile of the {role}: World Cup elite vs Cavalry"
    return frame(num, title, body, "s45", extra=strip, ftr=ftr)


# ======================================================================================
# Slide 6 — takeaways
# ======================================================================================


def slide6():
    S = "s6"
    g = lambda k, m: G(k, m)  # noqa: E731
    k_duel, k_int = g("kobza", "duels_pct"), g("kobza", "interceptions")
    k_pr, b_pr = g("kobza", "prog_passes"), g("baldisimo", "prog_passes")
    k_bx, b_bx = g("kobza", "passes_into_box"), g("baldisimo", "passes_into_box")
    c_rc = g("camargo", "prog_received")
    c_ft, p_ft = g("camargo", "ft_recoveries"), g("paton", "ft_recoveries")
    c_ls, p_ls = g("camargo", "losses"), g("paton", "losses")
    soc = {k: g(k, "poss_involved_pct") for k in CAVALRY}
    cv, sp, po = POSS["Cavalry FC"], POSS["Spain"], POSS["Portugal"]
    mins_el = pd.concat([elite[6]["mins"], elite[8]["mins"]])
    n_el, n_small = len(mins_el), int((mins_el < 800).sum())
    cav_mins = [prow(sc[("cpl", p["role"])], p["id"])["mins"] for p in CAVALRY.values()]

    b_rc, k_rc = g("baldisimo", "recoveries"), g("kobza", "recoveries")
    b_int, k_int2 = g("baldisimo", "interceptions"), g("kobza", "interceptions")
    p_rc = g("paton", "prog_received")
    # claims must hold in the data, otherwise the build stops
    assert min(k_rc["gap_index"], b_rc["gap_index"], k_int2["gap_index"], b_int["gap_index"]) >= 100
    assert max(k_pr["gap_index"], b_pr["gap_index"], k_bx["gap_index"], b_bx["gap_index"]) < 60
    assert c_rc["gap_index"] > 100 and p_rc["gap_index"] > 100
    prof = pd.read_csv(os.path.join(D, "cavalry_profile.csv")).set_index("key")
    widest = {k: min(CORNERS, key=lambda c: prof.loc[k, f"gap_{c}"]) for k in CAVALRY}
    assert [k for k, v in widest.items() if v != "social"] == ["camargo"] and widest["camargo"] == "mental"
    ranked = {}
    for role, nx in ((6, 3), (8, 4)):
        w = sc[("wc", role)]
        w = w[(w["mins"] >= 400) & (~w["id"].isin([WC["rodri"], WC["vitinha"], WC["lisandro"]]))].sort_values("composite", ascending=False)
        ranked[role] = float(w["composite"].iloc[nx - 1] - w["composite"].iloc[nx])
    c1 = (f"Recoveries per 90 are {f0(k_rc['gap_index'],S)}% (Kobza) and {f0(b_rc['gap_index'],S)}% (Baldisimo) of the elite "
          f"average, interceptions {f0(k_int2['gap_index'],S)}% and {f0(b_int['gap_index'],S)}%. But they play "
          f"{f0(k_pr['gap_index'],S)}% and {f0(b_pr['gap_index'],S)}% of the elite's forward passes and reach "
          f"{f0(k_bx['gap_index'],S)}% and {f0(b_bx['gap_index'],S)}% of its passes into the box.")
    c2 = (f"Both eights receive more forward passes than the elite (Camargo {f1(c_rc['cpl_value'],S)}, Paton "
          f"{f1(p_rc['cpl_value'],S)} per 90; elite {f1(c_rc['elite_mean'],S)}). They trail on final-third recoveries "
          f"({f0(c_ft['gap_index'],S)}% and {f0(p_ft['gap_index'],S)}% of the elite) and lose the ball more: "
          f"{f1(c_ls['cpl_value'],S)} and {f1(p_ls['cpl_value'],S)} per 90 against {f1(c_ls['elite_mean'],S)}.")
    c3 = (f"Possessions involved, as % of the elite average: Kobza {f0(soc['kobza']['gap_index'],S)}, Baldisimo "
          f"{f0(soc['baldisimo']['gap_index'],S)}, Camargo {f0(soc['camargo']['gap_index'],S)}, Paton "
          f"{f0(soc['paton']['gap_index'],S)}. Camargo's widest gap is the mental one (passes under pressure, ball losses). "
          f"Cavalry averaged {f1(cv,S)}% of the ball; Spain {f1(sp,S)}% and Portugal {f1(po,S)}%.")
    c4 = (f"{f0(n_small,S)} of the {f0(n_el,S)} elite players have under 800 minutes (Cavalry's four have "
          f"{f0(min(cav_mins),S)}–{f0(max(cav_mins),S)}), and the cut-off is tight: the last elite six and the first one left out "
          f"differ by {rec(f'{ranked[6]:.2f}',S)} composite points ({rec(f'{ranked[8]:.2f}',S)} among the eights). "
          f"The CPL pools hold only {f0(len(sc[('cpl',6)]),S)} sixes and {f0(len(sc[('cpl',8)]),S)} eights.")
    takes = [
        ("The 6s match the elite at winning the ball back — the gap is in moving it forward.", c1),
        ("The 8s are good outlets, weaker in the final third and in keeping the ball.", c2),
        ("Taking part in the possession is the widest gap for three of the four — partly team context.", c3),
        ("Read the gaps as direction, not as a verdict.", c4),
    ]
    left = "".join(f'<div class="take"><div class="n">{i+1}</div><div><h4>{h}</h4><p>{t}</p></div></div>'
                   for i, (h, t) in enumerate(takes))

    kp, bp = g("kobza", "prog_passes"), g("kobza", "passes_into_box")
    steps = {
        "kobza": (f"Keep the defensive base and add forward passing: move from {f1(kp['cpl_value'],S)} toward the elite's "
                  f"{f1(kp['elite_mean'],S)} forward passes per 90, and find the box more often ({f1(bp['cpl_value'],S)} vs "
                  f"{f1(bp['elite_mean'],S)} passes into the box per 90)."),
        "baldisimo": (f"Secure the ball and get more involved: {f1(g('baldisimo','losses')['cpl_value'],S)} losses per 90 against "
                      f"the elite's {f1(g('baldisimo','losses')['elite_mean'],S)}, and {f1(g('baldisimo','poss_involved_pct')['cpl_value'],S)}% "
                      f"of possessions against {f1(g('baldisimo','poss_involved_pct')['elite_mean'],S)}%."),
        "camargo": (f"Join the press and protect the ball: final-third recoveries from {f1(c_ft['cpl_value'],S)} toward "
                    f"{f1(c_ft['elite_mean'],S)} per 90, and ball losses from {f1(c_ls['cpl_value'],S)} toward {f1(c_ls['elite_mean'],S)}."),
        "paton": (f"Become more of a passer between the lines: {f1(g('paton','passes')['cpl_value'],S)} passes per 90 against "
                  f"{f1(g('paton','passes')['elite_mean'],S)}, and {f1(g('paton','passes_into_box')['cpl_value'],S)} passes into the box "
                  f"against {f1(g('paton','passes_into_box')['elite_mean'],S)}."),
    }
    right = ""
    for k, p in CAVALRY.items():
        right += (f'<div class="step">{photo(k)}<div><h4>{p["name"]} <small>No. {p["role"]}</small></h4>'
                  f'<p><b>Next step:</b> {steps[k]}</p></div></div>')
    body = (f'<div class="content"><div class="card left"><div class="h">What the comparison tells us</div>{left}</div>'
            f'<div class="card right"><div class="h">Next step for each player</div>{right}</div></div>')
    ftr = ("Gap index = Cavalry value ÷ World Cup elite average × 100 (ball losses: elite ÷ player). Elite 6s: Rodri, Paredes, Kimmich, Berge. "
           "Elite 8s: Vitinha, Okon, Pedri, Eustaquio, Anderson. xG/xA and progressive carries are excluded (unreliable in this feed).")
    return frame(6, "Takeaways and next steps", body, "s6", ftr=ftr)


def main():
    parts = [slide1(), slide2(), slide3(), profile_slide(4, 6, ["kobza", "baldisimo"]),
             profile_slide(5, 8, ["camargo", "paton"]), slide6()]
    doc = ("<!doctype html><html lang='en'><head><meta charset='utf-8'><title>The 6 and the 8 — Task 9</title>"
           "<link rel='stylesheet' href='style.css'></head><body>" + "\n".join(parts) + "</body></html>")
    with open(os.path.join(ROOT, "report.html"), "w", encoding="utf-8") as fh:
        fh.write(doc)
    with open(os.path.join(D, "slide_facts.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["formatted_number", "source"])
        for k in sorted(FACTS):
            w.writerow([k, " | ".join(sorted(FACTS[k]))])
    print("slides:", len(parts), "| facts:", len(FACTS))


if __name__ == "__main__":
    main()
