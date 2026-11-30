"""Language tables (en / es) shared by charts, build and the QA scripts. Select with REPORT_LANG=es|en."""
import os

LANG = os.environ.get("REPORT_LANG", "es")
assert LANG in ("es", "en"), LANG

CORNER_LABEL = {
    "en": {"technical": "Technical / tactical", "physical": "Physical", "mental": "Mental", "social": "Social"},
    "es": {"technical": "Técnico / táctico", "physical": "Físico", "mental": "Mental", "social": "Social"},
}
CORNER_DESC = {
    "en": {"technical": "passing, progression, reading the game", "physical": "duels and ball recovery",
           "mental": "composure under pressure", "social": "involvement in the team's possession"},
    "es": {"technical": "pase, progresión y lectura del juego", "physical": "duelos y recuperación del balón",
           "mental": "serenidad bajo presión", "social": "participación en la posesión del equipo"},
}
# full metric labels (slides 4 / 5)
LABEL = {
    "en": {"passes": "Passes", "pass_pct": "Pass accuracy %", "prog_passes": "Passes forward",
           "halfspace_prog": "Half-space entries", "passes_into_box": "Passes into the box",
           "interceptions": "Interceptions", "duels_pct": "Duels won %", "aerial_pct": "Aerial duels won %",
           "recoveries": "Ball recoveries", "passes_into_duel_pct": "Passes under pressure %",
           "losses": "Ball losses (fewer = better)", "poss_involved_pct": "Possessions involved %",
           "prog_received": "Forward passes received", "key_passes": "Key passes",
           "ft_recoveries": "Recoveries in final third"},
    "es": {"passes": "Pases", "pass_pct": "Precisión de pase %", "prog_passes": "Pases progresivos",
           "halfspace_prog": "Progresiones por half-space", "passes_into_box": "Pases al área",
           "interceptions": "Intercepciones", "duels_pct": "Duelos ganados %", "aerial_pct": "Duelos aéreos ganados %",
           "recoveries": "Recuperaciones de balón", "passes_into_duel_pct": "Pases bajo presión %",
           "losses": "Pérdidas de balón (menos = mejor)", "poss_involved_pct": "Posesiones en que participa %",
           "prog_received": "Pases progresivos recibidos", "key_passes": "Pases clave",
           "ft_recoveries": "Recuperaciones en último tercio"},
}
# short two/three-line labels around the wheel
SHORT = {
    "en": {"passes": "Passes", "pass_pct": "Pass\naccuracy", "prog_passes": "Passes\nforward",
           "halfspace_prog": "Half-space\nentries", "passes_into_box": "Passes into\nthe box",
           "interceptions": "Interceptions", "duels_pct": "Duels\nwon %", "aerial_pct": "Aerial\nduels %",
           "recoveries": "Ball\nrecoveries", "passes_into_duel_pct": "Passes under\npressure %",
           "losses": "Ball losses\n(fewer = better)", "poss_involved_pct": "Possessions\ninvolved %",
           "prog_received": "Forward passes\nreceived", "key_passes": "Key\npasses",
           "ft_recoveries": "Final-third\nrecoveries"},
    "es": {"passes": "Pases", "pass_pct": "Precisión\nde pase", "prog_passes": "Pases\nprogresivos",
           "halfspace_prog": "Progresión por\nhalf-space", "passes_into_box": "Pases al\nárea",
           "interceptions": "Intercepciones", "duels_pct": "Duelos\nganados %", "aerial_pct": "Duelos\naéreos %",
           "recoveries": "Recuperaciones\nde balón", "passes_into_duel_pct": "Pases bajo\npresión %",
           "losses": "Pérdidas\n(menos = mejor)", "poss_involved_pct": "Posesiones en\nque participa %",
           "prog_received": "Pases\nprogresivos\nrecibidos", "key_passes": "Pases\nclave",
           "ft_recoveries": "Recuperaciones\nen último tercio"},
}
PITCH = {
    "en": {"GK": "GK", "LB": "LB", "LCB": "CB", "RCB": "CB", "RB": "RB", "6": "6", "8L": "8", "8R": "8",
           "LW": "LW", "ST": "ST", "RW": "RW"},
    "es": {"GK": "POR", "LB": "LI", "LCB": "DFC", "RCB": "DFC", "RB": "LD", "6": "6", "8L": "8", "8R": "8",
           "LW": "EI", "ST": "DC", "RW": "ED"},
}
COMPOSITE = {"en": "composite", "es": "compuesto"}
COUNTRY = {"en": {"Spain": "Spain", "Portugal": "Portugal"}, "es": {"Spain": "España", "Portugal": "Portugal"}}

# wheel geometry per language (label room differs)
WHEEL_KW = {
    "en": {"big": dict(R=130, label_w=96, label_pt=11.5), "small": dict(R=110, label_w=90, label_pt=11),
           "card": dict(R=76, label_w=88, label_pt=10.2)},
    "es": {"big": dict(R=130, label_w=108, label_pt=11.5), "small": dict(R=110, label_w=100, label_pt=11),
           "card": dict(R=76, label_w=98, label_pt=10.2)},
}
# short football phrases used in the "strongest / weakest" line of each wheel card
PHRASE = {
    "en": {"passes": "passing volume", "pass_pct": "pass accuracy", "prog_passes": "forward passing",
           "halfspace_prog": "half-space progression", "passes_into_box": "passes into the box",
           "interceptions": "interceptions", "duels_pct": "duels won", "aerial_pct": "aerial duels",
           "recoveries": "ball recoveries", "passes_into_duel_pct": "passing under pressure",
           "losses": "ball security", "poss_involved_pct": "involvement in possession",
           "prog_received": "receiving forward", "key_passes": "key passes",
           "ft_recoveries": "final-third recoveries"},
    "es": {"passes": "volumen de pase", "pass_pct": "precisión de pase", "prog_passes": "pase progresivo",
           "halfspace_prog": "progresión por half-space", "passes_into_box": "pases al área",
           "interceptions": "intercepciones", "duels_pct": "duelos ganados", "aerial_pct": "juego aéreo",
           "recoveries": "recuperaciones", "passes_into_duel_pct": "pase bajo presión",
           "losses": "cuidado del balón", "poss_involved_pct": "participación en la posesión",
           "prog_received": "recepción progresiva", "key_passes": "pases clave",
           "ft_recoveries": "recuperación en último tercio"},
}
NATION = {
    "en": {"Rodri": "Spain", "Leandro Paredes": "Argentina", "Joshua Kimmich": "Germany", "Sander Berge": "Norway",
           "Granit Xhaka": "Switzerland", "Vitinha": "Portugal", "Ime Okon": "South Africa", "Pedri": "Spain",
           "Stephen Eustaquio": "Canada", "Elliot Anderson": "England"},
    "es": {"Rodri": "España", "Leandro Paredes": "Argentina", "Joshua Kimmich": "Alemania", "Sander Berge": "Noruega",
           "Granit Xhaka": "Suiza", "Vitinha": "Portugal", "Ime Okon": "Sudáfrica", "Pedri": "España",
           "Stephen Eustaquio": "Canadá", "Elliot Anderson": "Inglaterra"},
}


def fmt(v, d, lang=None):
    """Localised number: es -> '2.120' / '63,0'; en -> '2,120' / '63.0'."""
    lang = lang or LANG
    s = f"{v:,.{d}f}"  # en style
    if lang == "es":
        s = s.replace(",", "\x00").replace(".", ",").replace("\x00", ".")
    return s


def token_regex(lang=None):
    """Regex for numeric tokens as printed in `lang` (used by the QA scripts)."""
    lang = lang or LANG
    if lang == "es":
        return r"(?<![\w,.])(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?(?![\w])"
    return r"(?<![\w.])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\w])"
