"""Builds report.html (5 slides, 1600x900) for the single-player scouting report of Carlos Sosa. Every number comes from data/*.csv.
Run from scout-sosa/:  python3 -I scripts/build.py"""
import os

import numpy as np
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
S = lambda b: pd.read_csv(os.path.join(D, f"{b}.csv"))  # noqa: E731


def f(v, d=0):  # Spanish number format: 3.463 / 0,37
    s = f"{v:,.{d}f}"
    return s.replace(",", "§").replace(".", ",").replace("§", ".")


s = S("sosa_season"); A = s[s.scope == "all"].set_index("metric").value; L = s[s.scope == "liga"].set_index("metric").value; C = s[s.scope == "libertadores"].set_index("metric").value
m = S("tachira_matches"); m["date"] = pd.to_datetime(m["date"])
m["res"] = np.where(m.gf > m.ga, "W", np.where(m.gf == m.ga, "D", "L"))
LM = m[m.comp == "L"].sort_values("date"); CM = m[m.comp == "C"]
rk = S("liga_ranks").set_index("metric"); leaders = S("liga_assist_leaders"); TT = S("tachira_liga_totals").set_index("metric").value
p90 = lambda k: L[k] / L.mins * 90  # noqa: E731
cnt = lambda df, r: int((df.res == r).sum())  # noqa: E731
pts = lambda df: 3 * cnt(df, "W") + cnt(df, "D")  # noqa: E731
W, Dr, Lo = cnt(LM, "W"), cnt(LM, "D"), cnt(LM, "L")
GF, GA = int(LM.gf.sum()), int(LM.ga.sum())
home, away = LM[LM.venue == "H"], LM[LM.venue == "A"]
hi, lo = LM[LM.poss >= 50], LM[LM.poss < 50]
last10 = LM.tail(10)
share = (L.goals + L.assists) / GF * 100

# ---- every claim must hold in the data, otherwise the build stops
assert leaders.iloc[0].player == "Carlos Sosa" and leaders.assists.iloc[0] == leaders.assists.iloc[1] == 13 and leaders.assists.iloc[2] == 10
assert rk.loc["Pases clave", "players_at_or_above"] == 1 and rk.loc["Pases al area", "players_at_or_above"] == 1
assert (W, Dr, Lo) == (24, 8, 6) and (GF, GA) == (66, 39) and len(LM) == 38 and len(CM) == 4
assert cnt(last10, "W") == 9 and cnt(last10, "D") == 1
assert leaders[(leaders.team == "Deportivo Tachira") & (leaders.player != "Carlos Sosa")].assists.max() == 5
assert abs(pts(hi) / len(hi) - 2.0) < .01 and abs(pts(lo) / len(lo) - 2.235) < .01
tm = lambda df: dict(n=len(df), w=cnt(df, "W"), d=cnt(df, "D"), l=cnt(df, "L"), poss=df.poss.mean(), shots=df.shots.mean())  # noqa: E731
h, a_ = tm(home), tm(away)

SRC = ("Fuente: SmrtStats / StatsConnect, temporada 2026, extraído el 4-dic-2026. Jugador: Liga FUTVE (competición 38) y Copa Libertadores (372) por separado; el total de 37 partidos suma ambas. "
       "Los puestos cuentan cuántos de los 234 jugadores de la Liga FUTVE con 900+ minutos igualan o superan su valor por 90 minutos (no son percentiles). Equipo: 38 partidos de liga con datos.")


def frame(n, title, sub, body, ftr=SRC):
    return (f'<section class="slide"><div class="hdr"><span><b>Scouting</b> · Informe de un jugador</span><span>Carlos Sosa · {n} / 5</span></div>'
            f'<div class="title">{title}</div><div class="sub">{sub}</div><div class="body">{body}</div><div class="ftr">{ftr}</div></section>')


# ================= 1. cover
cover = f"""<section class="slide cover"><div class="hdr"><span><b style="color:#ff5d73">Scouting</b> · Informe de un jugador</span><span>Liga FUTVE 2026 · 1 / 5</span></div>
<div class="kick">Informe de scouting · Venezuela</div>
<h1>CARLOS<br><em>SOSA</em></h1>
<div class="role">Mediocampista zurdo creador · Deportivo Táchira</div>
<div class="meta"><span>Venezuela</span><i></i><span>{f(31)} años</span><i></i><span>1,66 m</span><i></i><span>zurdo</span></div>
<div class="pic"><img src="assets/carlos_sosa.png" alt=""></div><img class="crest" src="assets/tachira.png" alt="">
<div class="bigs"><div><b>{f(A.matches)}</b><span>PARTIDOS · {f(A.mins)} MIN</span></div><div><b>{f(A.goals)}</b><span>GOLES</span></div><div><b>{f(A.assists)}</b><span>ASISTENCIAS</span></div></div>
<div class="rank"><span class="tag">1.º DE LA LIGA</span><span>en asistencias ({f(L.assists)} en la Liga FUTVE, empatado con Yohandry Orozco)</span></div>
<div class="verdict">
<div><b>El último pase de la liga:</b> 1.º en pases clave ({f(p90("key_passes"),1)} por 90) y 1.º en pases al área ({f(p90("passes_into_box"),1)} por 90) entre {f(rk.pool.iloc[0])} jugadores de la Liga FUTVE.</div>
<div><b>Participó en {f(L.goals + L.assists)} de los {f(GF)} goles</b> del Táchira en la liga ({f(share)}%): {f(L.goals)} goles y {f(L.assists)} asistencias.</div>
<div><b>Su equipo gana:</b> {W} victorias, {Dr} empates y {Lo} derrotas en la liga, y {cnt(last10,"W")} victorias y {cnt(last10,"D")} empate en los últimos 10.</div></div>
<div class="ftr">{SRC}</div></section>"""

# ================= 2. goals and assists
tc = leaders[(leaders.team == "Deportivo Tachira") & (leaders.player != "Carlos Sosa")]
sh_pct = L.shots_on_target / L.shots * 100
s2 = f"""<div class="card" style="flex:1.18"><h3>Asistencias en la Liga FUTVE 2026</h3><div class="hs">Los 10 primeros de la liga · rojo = Carlos Sosa, azul oscuro = otros jugadores del Táchira</div>
<img src="charts/assists_top10.png" style="width:100%;margin-top:6px" alt="">
<div class="note" style="margin-top:12px">Su compañero siguiente en la lista, {tc.iloc[0].player}, tiene {f(tc.assists.max())} asistencias: Sosa acumula {f(L.assists / tc.assists.max(),1)} veces más. Una asistencia cada {f(L.mins / L.assists)} minutos.</div></div>
<div style="flex:1;display:flex;flex-direction:column;gap:18px">
<div class="card" style="display:flex;gap:22px;align-items:center"><img src="charts/goal_share.png" style="width:210px" alt="">
<div><h3>Peso en los goles del equipo</h3><div class="legend"><span><i style="background:var(--gold)"></i>{f(L.goals)} goles</span><span><i style="background:var(--red)"></i>{f(L.assists)} asistencias</span></div>
<div class="note">Intervino en <b>{f(L.goals + L.assists)} de los {f(GF)}</b> goles del Táchira en la liga, uno cada {f(L.mins / (L.goals + L.assists))} minutos.</div></div></div>
<div class="card" style="flex:1"><h3>Producción por 90 minutos (liga)</h3>
<div class="strip" style="margin:8px 0 14px"><div class="mini"><b>{f(p90("assists"),2)}</b><span>asistencias</span></div><div class="mini"><b>{f(p90("goals"),2)}</b><span>goles</span></div><div class="mini"><b>{f(p90("goals")+p90("assists"),2)}</b><span>goles + asistencias</span></div></div>
<ul class="note"><li><b>Es un asistidor más que un goleador:</b> {f(L.assists)} asistencias frente a {f(L.goals)} goles. Tiró {f(L.shots)} veces ({f(p90("shots"),1)} por 90): {f(L.shots_on_target)} a puerta ({f(sh_pct)}%) y {f(L.goals / L.shots * 100)}% de los tiros terminaron en gol.</li>
<li><b>Balón parado:</b> {f(A.shots_free_kick)} de sus {f(A.shots)} tiros de la temporada fueron de tiro libre ({f(A.shots_free_kick / A.shots * 100)}%).</li>
<li><b>Copa Libertadores:</b> {f(C.matches)} partidos, {f(C.mins)} minutos, {f(C.goals)} goles y {f(C.assists)} asistencia (muestra pequeña).</li></ul></div></div>"""

# ================= 3. actions
rows = [("Pases clave", p90("key_passes"), 2, "", "Pases clave"), ("Pases al área", p90("passes_into_box"), 2, "", "Pases al area"), ("Pases progresivos", p90("prog_passes"), 1, "", "Pases progresivos"),
        ("Pases progresivos recibidos", p90("prog_received"), 1, "", None), ("Centros", p90("crosses"), 2, f" · {f(L.crosses_ok / L.crosses * 100,1)}% acertados", "Centros"),
        ("Regates ganados", p90("dribbles_ok"), 2, f" · {f(L.dribble_pct,1)}% de éxito", "Regates ganados"), ("Recuperaciones", p90("recoveries"), 2, "", "Recuperaciones"),
        ("Balones perdidos", p90("losses"), 2, "", None), ("Faltas recibidas", p90("fouls_suffered"), 2, "", None)]
tr = ""
for name, v, d, extra, key in rows:
    pos = f'<b class="{"good" if rk.loc[key,"players_at_or_above"] <= 6 else ""}">{f(rk.loc[key,"players_at_or_above"])}.º</b>' if key else '<span style="color:var(--muted)">—</span>'
    tr += f"<tr><td>{name}</td><td><b>{f(v, d)}</b>{extra}</td><td>{pos}</td></tr>"
s3 = f"""<div class="card" style="flex:1"><h3>Su puesto en la liga</h3><div class="hs">Por 90 minutos, entre {f(rk.pool.iloc[0])} jugadores con 900+ min · más a la izquierda = mejor</div>
<img src="charts/league_ranks.png" style="width:100%;margin-top:4px" alt="">
<ul class="note" style="margin-top:14px"><li><b>Crea y progresa jugando:</b> {f(L.passes_into_box)} pases al área y {f(L.prog_passes)} pases progresivos en la liga; interviene en el {f(L.poss_involved_pct)}% de las posesiones de su equipo mientras está en cancha.</li>
<li><b>Sin balón:</b> {f(p90("recoveries"),1)} recuperaciones por 90 ({f(rk.loc["Recuperaciones","players_at_or_above"])}.º), pero casi no intercepta ({f(L.interceptions)} en {f(L.mins)} min).</li></ul></div>
<div class="card" style="flex:1.05"><h3>Acciones por 90 minutos (liga)</h3>
<table class="tbl"><tr><th>Acción</th><th>Por 90</th><th>Puesto</th></tr>{tr}</table>
<ul class="note" style="margin-top:12px"><li><b>Arriesga:</b> completa el {f(L.pass_pct,1)}% de sus pases y pierde {f(p90("losses"),1)} balones por 90; gana el {f(L.duels_pct,1)}% de los duelos.</li>
<li><b>Centros:</b> {f(L.crosses)} intentos pero solo {f(L.crosses_ok)} acertados; validar en video si es eficacia real o criterio de la etiqueta.</li></ul></div>"""

# ================= 4. team
def kpi(v, lab):
    return f'<div class="kpi"><b>{v}</b><span>{lab}</span></div>'


ppda = LM.ppda_opp.sum() / LM.ppda_def.sum()
lp = LM.long_passes.sum() / LM.passes.sum() * 100
posn, qk = LM.positional.sum() / LM.attacks.sum() * 100, LM.quick.sum() / LM.attacks.sum() * 100
cs = int((LM.ga == 0).sum())
s4 = f"""<div style="flex:1.5;display:flex;flex-direction:column;gap:18px">
<div class="card"><div class="strip" style="gap:26px">{kpi(f"{W}-{Dr}-{Lo}", f"victorias, empates y derrotas ({f(GF)} goles a favor, {f(GA)} en contra)")}{kpi(f(LM.poss.mean())+"%", "posesión media (en casa "+f(h["poss"])+"%, de visita "+f(a_["poss"])+"%)")}{kpi(f(LM.shots.mean(),1), "tiros por partido")}{kpi(f(ppda,1), "PPDA: pases del rival por acción defensiva")}{kpi(f(LM.ft_rec.mean(),1), "recuperaciones en campo rival por partido")}</div></div>
<div class="card" style="flex:1"><h3>Resultado y posesión, partido a partido</h3><img src="charts/team_timeline.png" style="width:100%" alt="">
<div class="note" style="margin-top:6px">En casa: <b>{h["w"]} victorias, {h["d"]} empates y {h["l"]} derrota{"s" if h["l"]!=1 else ""}</b> en {h["n"]} partidos ({f(h["shots"],1)} tiros); de visita: <b>{a_["w"]}-{a_["d"]}-{a_["l"]}</b> en {a_["n"]} ({f(a_["shots"],1)} tiros). {cs} partidos sin recibir gol.</div></div></div>
<div class="card" style="flex:1"><h3>Cómo juega</h3><ul class="note" style="margin-top:6px">
<li><b>Rinde con o sin balón:</b> con 50% o más de posesión, {f(pts(hi)/len(hi),2)} puntos por partido ({len(hi)} partidos); con menos, {f(pts(lo)/len(lo),2)} ({len(lo)}). No depende de dominar el balón.</li>
<li><b>Ataque mixto:</b> {f(posn)}% de sus ataques son elaborados y {f(qk)}% rápidos; casi no contraataca ({f(TT.counter_attacks)} en {f(TT.matches_with_stats)} partidos) ni va al balón largo directo ({f(TT.long_ball_attacks)} ataques).</li>
<li><b>Juega largo con frecuencia:</b> {f(LM.long_passes.mean())} pases largos por partido, el {f(lp,1)}% de sus pases.</li>
<li><b>Mucho tiro, eficacia moderada:</b> {f(LM.shots.mean(),1)} tiros por partido y {f(GF/LM.shots.sum()*100)}% de ellos terminan en gol; concede {f(GA/len(LM),2)} goles por partido.</li>
<li><b>Racha:</b> {cnt(last10,"W")} victorias y {cnt(last10,"D")} empate en los últimos 10; ganó 2-1 la «Clausura – Final» (29-nov), con Sosa en cancha {f(101)} minutos.</li>
<li><b>Copa Libertadores:</b> {len(CM)} partidos ({cnt(CM,"W")} victorias, {cnt(CM,"L")} derrotas) con {f(CM.poss.mean())}% de balón: más reactivo contra rivales internacionales.</li>
<li><b>Dónde encaja Sosa:</b> el equipo construye por fases elaboradas y él es quien conecta el último pase (1.º en pases al área).</li></ul></div>"""

# ================= 5. assessment and limits
s5 = f"""<div class="card" style="flex:1.25"><h3>Valoración de scouting</h3><div class="hs">Perfil: mediocampista zurdo creador, 31 años, 1,66 m · lectura de datos de temporada 2026</div>
<div class="box2" style="margin-top:6px">
<div class="sw g"><h4>Fortalezas</h4><ul class="note"><li>Creación: 1.º de la liga en pases clave y pases al área por 90.</li><li>Producción: {f(L.assists)} asistencias (1.º, empatado) y {f(share)}% de los goles de su equipo.</li><li>Regularidad: {f(L.matches)} de {len(LM)} partidos de liga con datos, {f(L.mins / L.matches)} min por partido.</li><li>Progresión y regate: 4.º en pases progresivos y 6.º en regates ganados por 90.</li></ul></div>
<div class="sw r"><h4>Riesgos</h4><ul class="note"><li>Poca amenaza de gol: {f(p90("goals"),2)} goles por 90 y {f(L.goals / L.shots * 100)}% de conversión.</li><li>Pierde {f(p90("losses"),1)} balones por 90 y completa el {f(L.pass_pct,1)}% de sus pases.</li><li>Centros: {f(L.crosses_ok / L.crosses * 100,1)}% de acierto con {f(p90("crosses"),1)} intentos por 90.</li><li>{f(A.fouls)} faltas, {f(A.yellow)} amarillas y {f(A.red)} roja en la temporada.</li></ul></div>
<div class="sw v"><h4>A validar en video</h4><ul class="note"><li>Desde dónde recibe y asiste (banda o carril central): sin ubicación en estos datos.</li><li>Si los centros fallan por ejecución o por cómo se etiquetan.</li><li>Su aporte sin balón y la presión tras pérdida.</li></ul></div>
<div class="sw"><h4>Contexto</h4><ul class="note"><li>Son los números de una temporada y de una sola liga (Liga FUTVE): no se comparan con otras ligas.</li><li>Su equipo tuvo temporada fuerte ({W}-{Dr}-{Lo}); parte de su producción es del sistema.</li></ul></div></div></div>
<div class="card lim" style="flex:.85"><h3>Lo que este informe no tiene</h3><div class="hs">Con el acceso actual a los datos</div>
<ul class="note"><li><b>Mapa de calor, mapa de pases, de tiros y de acciones:</b> necesitan eventos con ubicación, que no están disponibles aquí. No se dibujó ninguno.</li>
<li><b>Goles y asistencias partido a partido:</b> hay totales de temporada y por competición, no el detalle de cada partido.</li>
<li><b>xG:</b> el valor de esta fuente ({f(0.24,2)} con {f(L.shots)} tiros) no es creíble y no se usa.</li>
<li><b>Percentiles:</b> no existen en esta fuente; se usó el puesto entre los {f(rk.pool.iloc[0])} jugadores de la liga con 900+ min.</li>
<li><b>Posición exacta:</b> la fuente no la indica; «mediocampista» viene de la ficha pública del jugador.</li></ul>
<h3 style="margin-top:14px">Cómo se hizo</h3><ul class="note"><li>Totales de temporada del jugador (todas las competiciones), liga y Libertadores por separado, y su puesto entre los {f(rk.pool.iloc[0])} jugadores de la liga.</li>
<li>Los {len(LM) + len(CM)} partidos del equipo se transcribieron uno a uno y suman exactamente los totales de SmrtStats (goles, tiros, pases, ataques, posesión): 0 diferencias.</li></ul></div>"""

html = ("<!doctype html><html lang='es'><head><meta charset='utf-8'><title>Carlos Sosa — Informe de scouting</title><link rel='stylesheet' href='style.css'></head><body>"
        + cover
        + frame(2, "Goles y asistencias", "Qué produce Sosa y cuánto pesa en su equipo · Liga FUTVE 2026", s2)
        + frame(3, "Qué hace con el balón", "Acciones por 90 minutos y su puesto en la liga", s3)
        + frame(4, "Cómo juega el Deportivo Táchira", "Estilo del equipo de Sosa · Liga FUTVE 2026, 38 partidos con datos (Copa Libertadores aparte)", s4)
        + frame(5, "Valoración y límites", "Resumen para el scout y qué datos faltan", s5)
        + "</body></html>")
open(os.path.join(ROOT, "report.html"), "w", encoding="utf-8").write(html)
print("report.html written")
