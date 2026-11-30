"""Shared definition of the 12 metrics per role, corners and colours."""

CORNERS = ["technical", "physical", "mental", "social"]
CORNER_LABEL = {
    "technical": "Technical / tactical",
    "physical": "Physical",
    "mental": "Mental",
    "social": "Connection",
}
CORNER_COLOR = {
    "technical": "#257de0",
    "physical": "#f47230",
    "mental": "#6a4ce2",
    "social": "#00b894",
}

# key = column in the raw CSV. kind: "per90" (total / mins * 90) or "pct" (already a %).
# invert=True -> fewer is better (ball losses).
# label = football language used on the slides.
_M = lambda key, label, corner, kind, invert=False: dict(
    key=key, label=label, corner=corner, kind=kind, invert=invert
)

METRICS = {
    6: [
        _M("passes", "Passes", "technical", "per90"),
        _M("pass_pct", "Pass accuracy %", "technical", "pct"),
        _M("prog_passes", "Passes forward", "technical", "per90"),
        _M("halfspace_prog", "Half-space entries", "technical", "per90"),
        _M("passes_into_box", "Passes into the box", "technical", "per90"),
        _M("interceptions", "Interceptions", "technical", "per90"),
        _M("duels_pct", "Duels won %", "physical", "pct"),
        _M("aerial_pct", "Aerial duels won %", "physical", "pct"),
        _M("recoveries", "Ball recoveries", "physical", "per90"),
        _M("passes_into_duel_pct", "Passes under pressure %", "mental", "pct"),
        _M("losses", "Ball losses (fewer = better)", "mental", "per90", True),
        _M("poss_involved_pct", "Possessions involved %", "social", "pct"),
    ],
    8: [
        _M("passes", "Passes", "technical", "per90"),
        _M("pass_pct", "Pass accuracy %", "technical", "pct"),
        _M("prog_passes", "Passes forward", "technical", "per90"),
        _M("prog_received", "Forward passes received", "technical", "per90"),
        _M("key_passes", "Key passes", "technical", "per90"),
        _M("passes_into_box", "Passes into the box", "technical", "per90"),
        _M("duels_pct", "Duels won %", "physical", "pct"),
        _M("recoveries", "Ball recoveries", "physical", "per90"),
        _M("ft_recoveries", "Recoveries in final third", "physical", "per90"),
        _M("passes_into_duel_pct", "Passes under pressure %", "mental", "pct"),
        _M("losses", "Ball losses (fewer = better)", "mental", "per90", True),
        _M("poss_involved_pct", "Possessions involved %", "social", "pct"),
    ],
}

# Players (by SmrtStats id) -----------------------------------------------------
WC = {"rodri": 53130, "vitinha": 53301, "lisandro": 22378}  # lisandro: centre-back, excluded from elite
CAVALRY = {
    "kobza": dict(id=201072, role=6, name="Eryk Kobza"),
    "baldisimo": dict(id=499, role=6, name="Michael Baldisimo"),  # Cavalry (NOT Matthew, Pacific)
    "camargo": dict(id=40768, role=8, name="Sergio Camargo"),
    "paton": dict(id=101133, role=8, name="Harry Paton"),  # Cavalry (NOT Ben, Forge id 101288)
}

# Short two-line labels for the wheels (horizontal text around the ring)
SHORT = {
    "passes": "Passes",
    "pass_pct": "Pass\naccuracy",
    "prog_passes": "Passes\nforward",
    "halfspace_prog": "Half-space\nentries",
    "passes_into_box": "Passes into\nthe box",
    "interceptions": "Interceptions",
    "duels_pct": "Duels\nwon %",
    "aerial_pct": "Aerial\nduels %",
    "recoveries": "Ball\nrecoveries",
    "passes_into_duel_pct": "Passes under\npressure %",
    "losses": "Ball losses\n(fewer = better)",
    "poss_involved_pct": "Possessions\ninvolved %",
    "prog_received": "Forward passes\nreceived",
    "key_passes": "Key\npasses",
    "ft_recoveries": "Final-third\nrecoveries",
}

EXCLUDE_ELITE = {366509: "Ime Okon"}  # left out of the elite by decision (402 min only); the next best by composite enters
SHOW_HOW_FAR_SLIDE = False  # "how far from the elite" slide: its content is folded into the conclusions slide (code and data stay available)
SHOW_SHAPE_SLIDE = False  # FIFA (tracking) vs StatsBomb (events) team shape: two different instruments, kept out of the deck; the code and data stay available
ELITE_MIN_MINS = 400
ELITE_N_EXTRA = {6: 4, 8: 4}  # besides Rodri / Vitinha ("Rodri + 3-4 others")
CPL_TOP_N = 3  # best CPL players of the role used as comparators, besides the assigned Cavalry players
SMALL_SAMPLE_MINS = 800
