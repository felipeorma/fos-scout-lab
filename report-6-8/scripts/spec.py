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

# ---- Selection made by the coach (Tommy Wheeldon, 1 Dec 2026): fixed lists instead of "top by composite" ----------
# World Cup references (SmrtStats ids). The first one of each role is the reference shown next to the Cavalry figures.
WC_ELITE = {6: [53130, 53301, 52657, 62629, 53269],      # Rodri, Vitinha (deep-lying playmaker), Xhaka, Paredes, E. Anderson
            8: [203611, 52639, 106803, 62133, 53526]}    # Enzo Fernandez (the 8 on the cover), Rice, Pedri, Rabiot, Bruno Guimaraes
COVER = {6: 53130, 8: 203611}   # the two players shown on the cover (Rodri; Enzo Fernandez - change to 52639 for Declan Rice)
WC_TRAIT = {52639: ("Box-to-box 8", "8 de ida y vuelta"), 106803: ("Technical 8", "8 técnico"), 62133: ("Physical 8", "8 físico"),
            203611: ("Progressive 8", "8 progresivo"), 53526: ("Aggressive & technical 8", "8 agresivo y técnico"),
            53301: ("Deep-lying playmaker", "Organizador desde atrás")}
# CPL: the two Cavalry players of each role plus three players of other clubs
CPL_OTHERS = {6: [40842, 389358, 525807],   # Diego Gutierrez (Ottawa), Alessandro Biello (Supra), Anthony Aromatario (Forge)
              8: [62137, 40881, 424098]}    # Lorenzo Callegari (HFX), Manuel Aparicio (Ottawa), Emrick Fotsing (Vancouver)
# players that the pool files only hold under the other role (or not at all) are added to the pool of the role the coach gave them
ADD_TO_POOL = {("wc", 6): [53301, 53269], ("wc", 8): [52639], ("cpl", 6): [389358, 525807], ("cpl", 8): [424098]}
ELITE_TEAM = {53130: "Spain", 53301: "Portugal", 52657: "Switzerland", 62629: "Argentina", 53269: "England",
              52639: "England", 106803: "Spain", 62133: "France", 203611: "Argentina", 53526: "Brazil"}
EXCLUDE_ELITE = {366509: "Ime Okon"}  # left out of the elite by decision (402 min only); the next best by composite enters
SHOW_HOW_FAR_SLIDE = False  # "how far from the elite" slide: its content is folded into the conclusions slide (code and data stay available)
SHOW_SHAPE_SLIDE = False  # FIFA (tracking) vs StatsBomb (events) team shape: two different instruments, kept out of the deck; the code and data stay available
ELITE_MIN_MINS = 400
ELITE_N_EXTRA = {6: 4, 8: 4}  # besides Rodri / Vitinha ("Rodri + 3-4 others")
CPL_TOP_N = 3  # best CPL players of the role used as comparators, besides the assigned Cavalry players
SMALL_SAMPLE_MINS = 800
