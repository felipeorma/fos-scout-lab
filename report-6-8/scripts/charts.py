"""Percentile wheels (matplotlib, SVG) and the schematic 4-3-3 pitch (mplsoccer).

Everything is drawn at exact CSS pixel size: 1 matplotlib point == 1 CSS px when the
SVG is embedded with width = figure width in px (72 pt per inch, dpi 72).
Text is converted to paths (svg.fonttype=path) so the fonts always render.
"""
import os
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from matplotlib import font_manager as fm  # noqa: E402
from mplsoccer import VerticalPitch  # noqa: E402

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import CAVALRY, CORNER_COLOR, METRICS, WC  # noqa: E402
import i18n  # noqa: E402
from i18n import COMPOSITE, PITCH, SHORT, WHEEL_KW  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
OUT = os.path.join(ROOT, "charts")
os.makedirs(OUT, exist_ok=True)

INK = "#13213A"
RED = "#C8102E"
BG = "#F4F6F9"

F = {w: fm.FontProperties(fname=os.path.join(ROOT, "fonts", f))
     for w, f in dict(reg="DMSans_400Regular.ttf", med="DMSans_500Medium.ttf",
                      bold="DMSans_700Bold.ttf", anton="Anton_400Regular.ttf", bc="BarlowCondensed_700Bold.ttf").items()}

plt.rcParams["svg.fonttype"] = "path"
plt.rcParams["svg.hashsalt"] = "fos"  # deterministic ids


def wheel(row, role, out_name, R=130, label_w=96, label_pt=11.5, lang="en", ref=None):
    """12-wedge percentile wheel. `row` is a scored pool row (p_<metric> columns).
    R = pixel radius of the 100th-percentile ring. Returns (width_px, height_px)."""
    metrics = METRICS[role]
    n = len(metrics)
    W = int(2 * (R + label_w))
    H = int(2 * (R + 34))
    hole = 30.0
    rmax = hole + 100.0
    fig = plt.figure(figsize=(W / 72, H / 72), dpi=72)
    ax = fig.add_axes([(W / 2 - R) / W, (H / 2 - R) / H, 2 * R / W, 2 * R / H], projection="polar")
    ax.set_theta_zero_location("N")
    ax.set_theta_direction(-1)
    ax.set_ylim(0, rmax)
    ax.set_axis_off()
    step = 2 * np.pi / n
    thetas = np.arange(n) * step + step / 2
    width = step * 0.92
    colors = [CORNER_COLOR[m["corner"]] for m in metrics]
    pct = np.array([float(row[f"p_{m['key']}"]) for m in metrics])

    # faint full-length wedges (what 100 would look like) + radial guide rings (25 / 75 faint, 50 dotted)
    ax.bar(thetas, [100] * n, width=width, bottom=hole, color=colors, alpha=0.09, linewidth=0)
    full = np.linspace(0, 2 * np.pi, 361)
    for rr in (25, 75):
        ax.plot(full, [hole + rr] * len(full), color=INK, alpha=0.10, lw=0.7)
    # percentile wedges with a radial gradient (light at the centre -> saturated at the tip)
    seg = 16
    for j in range(seg):
        ax.bar(thetas, pct / seg + 0.35, width=width, bottom=hole + pct * j / seg, color=colors,
               alpha=0.50 + 0.50 * (j + 1) / seg, linewidth=0)
    ax.plot(full, [rmax] * len(full), color=INK, alpha=0.18, lw=0.8)
    ax.plot(full, [hole + 50] * len(full), color=INK, alpha=0.85, lw=1.3, ls=(0, (1.6, 2.6)),
            solid_capstyle="round", dash_capstyle="round")
    ax.plot(full, [hole] * len(full), color=INK, alpha=0.18, lw=0.8)
    # reference marker per wedge: average percentile of the reference group (diamond)
    if ref is not None:
        for t, rv in zip(thetas, ref):
            ax.scatter([t], [hole + float(rv)], marker="D", s=15, color="white", edgecolor=INK, linewidth=0.9, zorder=6)

    # percentile numbers
    for t, p, c in zip(thetas, pct, colors):
        if p >= 30:
            ax.text(t, hole + p - 10, f"{p:.0f}", ha="center", va="center", color="white",
                    fontproperties=F["bold"], fontsize=label_pt - 1.5)
        else:
            ax.text(t, hole + p + 9, f"{p:.0f}", ha="center", va="center", color=INK,
                    fontproperties=F["bold"], fontsize=label_pt - 1.5)

    # horizontal labels outside the ring
    gap = 9.0 * rmax / R
    for t, m in zip(thetas, metrics):
        x, y = np.sin(t), np.cos(t)
        ha = "left" if x > 0.12 else ("right" if x < -0.12 else "center")
        va = "bottom" if y > 0.8 else ("top" if y < -0.8 else "center")
        ax.text(t, rmax + gap, SHORT[lang][m["key"]], ha=ha, va=va, rotation=0, color=INK,
                fontproperties=F["med"], fontsize=label_pt, linespacing=1.05, clip_on=False)

    # centre: composite
    comp = float(row["composite"])
    fig.text(0.5, 0.5 + 2 / H, f"{comp:.0f}", ha="center", va="center", color=INK,
             fontproperties=F["anton"], fontsize=R * 0.17)
    fig.text(0.5, 0.5 - R * 0.105 / H, COMPOSITE[lang], ha="center", va="center", color=INK,
             alpha=0.65, fontproperties=F["med"], fontsize=R * 0.066)

    path = os.path.join(OUT, out_name)
    fig.savefig(path, transparent=True, format="svg")
    plt.close(fig)
    return W, H


# ---- schematic 4-3-3 pitch ----------------------------------------------------
# (x along the pitch [0=own goal, 105=opp. goal], y across [0..68]); positional lines
# at y=13.84 / 24.84 / 43.16 / 54.16 -> half-spaces are the strips next to the central lane.
P433 = {
    "GK": (6, 34),
    "LB": (26, 8), "LCB": (22, 25), "RCB": (22, 43), "RB": (26, 60),
    "6": (40, 34),
    "8L": (56, 19.3), "8R": (56, 48.7),
    "LW": (84, 9), "ST": (90, 34), "RW": (84, 59),
}
LABEL = {"GK": "GK", "LB": "LB", "LCB": "CB", "RCB": "CB", "RB": "RB", "6": "6",
         "8L": "8", "8R": "8", "LW": "LW", "ST": "ST", "RW": "RW"}


def mini_pitch(highlight, out_name, w=150, h=222, lang="en"):
    """highlight: list of P433 keys to emphasise (e.g. ['6'] or ['8L','8R'])."""
    pitch = VerticalPitch(pitch_type="uefa", pitch_color="none", line_color=INK, linewidth=0.9,
                          line_alpha=0.45, pad_top=1, pad_bottom=1, pad_left=1, pad_right=1)
    fig, ax = pitch.draw(figsize=(w / 72, h / 72))
    fig.patch.set_alpha(0)
    # lanes of the positional game: central lane + two half-spaces (box edge -> six-yard line)
    lanes = [(24.84, 43.16, INK, 0.07), (13.84, 24.84, RED, 0.10), (43.16, 54.16, RED, 0.10)]
    for y0, y1, col, a in lanes:
        ax.add_patch(plt.Rectangle((y0, 0), y1 - y0, 105, color=col, alpha=a, lw=0, zorder=1))
    for yy in (13.84, 24.84, 43.16, 54.16):
        ax.plot([yy, yy], [0, 105], color=INK, alpha=0.30, lw=0.6, ls=(0, (2, 2)), zorder=2)
    for k, (x, y) in P433.items():
        on = k in highlight
        r = 3.9 if on else 3.1
        yy = 68 - y  # uefa pitch type has y running the other way
        ax.add_patch(plt.Circle((yy, x), r, color=RED if on else "#AEB8C9", alpha=1 if on else 0.95, zorder=5))
        ax.text(yy, x, PITCH[lang][k], ha="center", va="center", zorder=6,
                color="white" if on else INK, fontproperties=F["bold"],
                fontsize=11 if on else 6.6)
    path = os.path.join(OUT, out_name)
    fig.savefig(path, transparent=True, format="svg", bbox_inches="tight", pad_inches=0.01)
    plt.close(fig)


def wheel_key(comp, role, pid):
    return f"{comp}{role}_{int(pid)}"


def wheel_sets():
    """Players drawn on each wheel slide, in display order (anchor / assigned Cavalry players first)."""
    rd = lambda n: pd.read_csv(os.path.join(D, n))  # noqa: E731
    sets = {
        "wc6": [("wc", 6, int(i)) for i in rd("elite_6.csv")["id"]],
        "wc8": [("wc", 8, int(i)) for i in rd("elite_8.csv")["id"]],
        "cpl6": [("cpl", 6, CAVALRY["kobza"]["id"]), ("cpl", 6, CAVALRY["baldisimo"]["id"])]
                + [("cpl", 6, int(i)) for i in rd("cpl_comparators_6.csv")["id"]],
        "cpl8": [("cpl", 8, CAVALRY["camargo"]["id"]), ("cpl", 8, CAVALRY["paton"]["id"])]
                + [("cpl", 8, int(i)) for i in rd("cpl_comparators_8.csv")["id"]],
    }
    return sets


def wheel_refs(sc):
    """Reference marker per wedge: mean percentile of the reference group (elite five / CPL's three best)."""
    out = {}
    for name, items in wheel_sets().items():
        grp = items if name.startswith("wc") else items[2:]
        cols = [f"p_{m['key']}" for m in METRICS[items[0][1]]]
        out[name] = pd.concat([sc[(c, r)][sc[(c, r)]["id"] == i] for c, r, i in grp])[cols].mean().values
    return out


def build_all(lang=None):
    lang = lang or i18n.LANG
    sc = {(c, r): pd.read_csv(os.path.join(D, f"scored_{c}_pool{r}.csv"))
          for c in ("wc", "cpl") for r in (6, 8)}
    kw = WHEEL_KW[lang]["card"]
    size = None
    refs = wheel_refs(sc)
    for name, items in wheel_sets().items():
        for comp, role, pid in items:
            row = sc[(comp, role)][sc[(comp, role)]["id"] == pid].iloc[0]
            size = wheel(row, role, f"wheel_{wheel_key(comp, role, pid)}_{lang}.svg", lang=lang, ref=refs[name], **kw)
    mini_pitch(["6"], f"pitch_6_{lang}.svg", lang=lang)
    mini_pitch(["8L", "8R"], f"pitch_8_{lang}.svg", lang=lang)
    import json
    with open(os.path.join(OUT, f"sizes_{lang}.json"), "w") as fh:
        json.dump({"card": size}, fh)
    return size


if __name__ == "__main__":
    for lg in ("es", "en"):
        print(lg, build_all(lg))
