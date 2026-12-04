"""Charts of the Carlos Sosa report (no pitch drawings: event locations are not part of the data access).
Run from scout-sosa/:  python3 -I scripts/charts.py"""
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from matplotlib import font_manager  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D, OUT = os.path.join(ROOT, "data"), os.path.join(ROOT, "charts")
os.makedirs(OUT, exist_ok=True)
FONTS = os.path.join(os.path.dirname(ROOT), "report-6-8", "fonts")
for f in ("DMSans_400Regular.ttf", "DMSans_500Medium.ttf", "DMSans_700Bold.ttf", "BarlowCondensed_700Bold.ttf"):
    font_manager.fontManager.addfont(os.path.join(FONTS, f))
plt.rcParams.update({"font.family": "DM Sans", "text.color": "#13213A", "axes.labelcolor": "#13213A", "xtick.color": "#13213A", "ytick.color": "#13213A",
                     "axes.edgecolor": "#cfd5de", "axes.spines.top": False, "axes.spines.right": False})
INK, RED, GREEN, GREY, GOLD = "#13213A", "#C8102E", "#00a383", "#aab3c2", "#e8a400"
S = lambda b: pd.read_csv(os.path.join(D, f"{b}.csv"))  # noqa: E731


def save(fig, name):
    fig.savefig(os.path.join(OUT, name), dpi=200, transparent=True, bbox_inches="tight")
    plt.close(fig)


# 1. assists: the league's top 10 (Liga FUTVE 2026)
a = S("liga_assist_leaders").head(10).iloc[::-1]
fig, ax = plt.subplots(figsize=(7.6, 4.6))
cols = [RED if p == "Carlos Sosa" else (INK if t == "Deportivo Tachira" else GREY) for p, t in zip(a.player, a.team)]
ax.barh(a.player, a.assists, color=cols, height=.66)
for y, (v, g, t) in enumerate(zip(a.assists, a.goals, a.team)):
    ax.text(v + .15, y, f"{v}", va="center", fontsize=13, fontweight="bold")
    ax.text(.25, y, t.replace("Deportivo Tachira", "Táchira").replace("Estudiantes de Merida", "Est. Mérida").replace("Dvo. Rayo Zuliano", "Rayo Zuliano"), va="center", fontsize=9, color="white" if cols[y] != GREY else INK)
ax.set_xlim(0, 15); ax.set_xticks([]); ax.spines["bottom"].set_visible(False); ax.spines["left"].set_visible(False)
ax.tick_params(axis="y", length=0, labelsize=11)
for lab in ax.get_yticklabels():
    if lab.get_text() == "Carlos Sosa":
        lab.set_fontweight("bold"); lab.set_color(RED)
save(fig, "assists_top10.png")

# 2. place in the league (players with 900+ min, n = 234): dot near the left = near the top
r = S("liga_ranks").sort_values("players_at_or_above")
fig, ax = plt.subplots(figsize=(7.6, 4.3))
n = int(r.pool.iloc[0])
for i, (m, p) in enumerate(zip(r.metric, r.players_at_or_above)):
    y = len(r) - 1 - i
    ax.plot([1, n], [y, y], color="#dfe4ec", lw=6, solid_capstyle="round", zorder=1)
    ax.scatter([p], [y], s=260, color=RED if p <= 6 else INK, zorder=3)
    ax.text(p + 7, y, f"{p}.º", va="center", fontsize=12, fontweight="bold", color=RED if p <= 6 else INK)
ax.set_yticks(range(len(r))); ax.set_yticklabels([x.replace("Pases al area", "Pases al área") for x in list(r.metric)[::-1]], fontsize=12)
ax.set_xlim(-4, n + 4); ax.set_xticks([1, 50, 100, 150, 200, 234]); ax.set_xticklabels(["1.º", "50", "100", "150", "200", "234"], fontsize=9)
ax.set_xlabel("puesto entre los 234 jugadores de la Liga FUTVE con 900+ min (por 90 min; 1.º = el mejor)", fontsize=9)
ax.spines["left"].set_visible(False); ax.tick_params(axis="y", length=0)
save(fig, "league_ranks.png")

# 3. share of the team's league goals (66) he took part in directly
s = S("sosa_season"); sl = s[s.scope == "liga"].set_index("metric").value
g, asis = int(sl.goals), int(sl.assists)
fig, ax = plt.subplots(figsize=(3.6, 3.6))
ax.pie([g, asis, 66 - g - asis], colors=[GOLD, RED, "#dfe4ec"], startangle=90, counterclock=False, wedgeprops=dict(width=.36, edgecolor="white", linewidth=2))
ax.text(0, .08, f"{(g + asis) / 66 * 100:.0f}%", ha="center", va="center", fontsize=34, fontweight="bold", fontfamily="Barlow Condensed")
ax.text(0, -.26, f"{g + asis} de 66 goles", ha="center", va="center", fontsize=10)
save(fig, "goal_share.png")

# 4. the team in the league: result of each match (goal difference) and possession
m = S("tachira_matches"); m["date"] = pd.to_datetime(m["date"]); L = m[m.comp == "L"].sort_values("date").reset_index(drop=True)
gd = L.gf - L.ga
fig, ax = plt.subplots(figsize=(10.6, 3.5))
ax.bar(L.index, np.where(gd == 0, .12, gd), color=[GREEN if x > 0 else (RED if x < 0 else GREY) for x in gd], width=.74)
ax.axhline(0, color="#9aa3b2", lw=.8)
ax.set_ylabel("diferencia de goles", fontsize=9); ax.set_ylim(-3.6, 5.6)
ax.set_xticks(range(0, len(L), 3)); ax.set_xticklabels([f"{i + 1}" for i in range(0, len(L), 3)], fontsize=8)
ax.set_xlabel("partido de la Liga FUTVE 2026 (en orden; verde = victoria, gris = empate, rojo = derrota)", fontsize=9)
ax2 = ax.twinx(); ax2.plot(L.index, L.poss, color=INK, lw=1.8, marker="o", ms=3.5)
ax2.axhline(50, color=INK, lw=.7, ls=":"); ax2.set_ylim(20, 80); ax2.set_ylabel("posesión del Táchira (%)", fontsize=9)
ax2.spines["right"].set_visible(True); ax2.spines["top"].set_visible(False)
save(fig, "team_timeline.png")

# 5. attack types and long passes (Liga)
fig, ax = plt.subplots(figsize=(5.4, 1.5))
pos, qui = L.positional.sum(), L.quick.sum(); oth = L.attacks.sum() - pos - qui
ax.barh([0], [pos], color=INK, height=.55); ax.barh([0], [qui], left=[pos], color=RED, height=.55); ax.barh([0], [oth], left=[pos + qui], color=GREY, height=.55)
tot = pos + qui + oth
for x0, w, lab, c in ((0, pos, f"elaborados {pos / tot * 100:.0f}%", "white"), (pos, qui, f"rápidos {qui / tot * 100:.0f}%", "white")):
    ax.text(x0 + w / 2, 0, lab, ha="center", va="center", color=c, fontsize=11, fontweight="bold")
ax.axis("off")
save(fig, "attack_types.png")
# 6. SKore (Statiskicks) of the last 5 matches; the rivals are taken from the team's own match list (the last 5 league matches, oldest first)
sk = S("sk_skore"); msc = S("sk_misc").set_index("metric").value
last5 = L.tail(5).reset_index(drop=True)
lab = [f"{d.strftime('%d-%m')}\n{o.replace('Academia ', '').replace('Estudiantes de Merida', 'Est. Mérida')} ({v})" for d, o, v in zip(last5.date, last5.opponent, last5.venue.replace({"H": "L", "A": "V"}))]
fig, ax = plt.subplots(figsize=(8.2, 3.3))
ax.axhline(msc["skore_league_average"], color=INK, lw=1.2, ls="--")
ax.text(4.35, msc["skore_league_average"] + .08, f"media de la liga ({msc['skore_league_average']:.2f}".replace(".", ",") + ")", ha="right", fontsize=9.5, color=INK)
ax.fill_between(range(5), sk.skore, msc["skore_league_average"], color=GREEN, alpha=.12)
ax.plot(range(5), sk.skore, color=GREEN, lw=3, marker="o", ms=9, zorder=3)
for i, v in enumerate(sk.skore):
    ax.text(i, v + .22, f"{v:.2f}".replace(".", ","), ha="center", fontsize=13, fontweight="bold", color=RED if v == sk.skore.max() else INK)
ax.set_xticks(range(5)); ax.set_xticklabels(lab, fontsize=8.8); ax.set_ylim(6.2, 10.1); ax.set_xlim(-.4, 4.4); ax.set_yticks([])
ax.spines["left"].set_visible(False)
save(fig, "skore_last5.png")

# 7. progressive passes by third of origin (Statiskicks, 16 matches)
o = S("sk_origin")
fig, ax = plt.subplots(figsize=(7.4, 2.7))
y = np.arange(len(o))[::-1]
ax.barh(y + .17, o.passes, height=.34, color="#cfd6e2", label="intentados"); ax.barh(y - .17, o.completed, height=.34, color=GREEN, label="completados")
for yy, p, cmp_, pc in zip(y, o.passes, o.completed, o.pct):
    ax.text(p + 2, yy + .17, f"{p}", va="center", fontsize=11); ax.text(cmp_ + 2, yy - .17, f"{cmp_}  ({pc}%)", va="center", fontsize=11, fontweight="bold", color=GREEN)
ax.set_yticks(y); ax.set_yticklabels([f"tercio {t.lower()}" for t in o.origin], fontsize=12); ax.set_xlim(0, 150); ax.set_xticks([])
ax.spines["bottom"].set_visible(False); ax.spines["left"].set_visible(False); ax.tick_params(axis="y", length=0)
ax.legend(frameon=False, fontsize=10, loc="upper right")
save(fig, "sk_origin.png")
print("charts ok")
