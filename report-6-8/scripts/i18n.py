"""Language tables (en / es) shared by charts, build and the QA scripts. Select with REPORT_LANG=es|en."""
import os

LANG = os.environ.get("REPORT_LANG", "es")
assert LANG in ("es", "en"), LANG

CORNER_LABEL = {
    "en": {"technical": "Technical / tactical", "physical": "Physical", "mental": "Mental", "social": "Connection"},
    "es": {"technical": "Técnico / táctico", "physical": "Físico", "mental": "Mental", "social": "Conexión"},
}
CORNER_DESC = {
    "en": {"technical": "passing, progression, reading the game", "physical": "duels and ball recovery",
           "mental": "composure under pressure", "social": "how much the player takes part in the team's play"},
    "es": {"technical": "pase, progresión y lectura del juego", "physical": "duelos y recuperación del balón",
           "mental": "serenidad bajo presión", "social": "cuánto participa en el juego del equipo"},
}
# full metric labels (slides 6 / 7) - football language, not data language
LABEL = {
    "en": {"passes": "Passing volume", "pass_pct": "Pass accuracy %", "prog_passes": "Passes that move the team forward",
           "halfspace_prog": "Moves through the inside lane", "passes_into_box": "Passes into the box",
           "interceptions": "Passes cut out (interceptions)", "duels_pct": "Duels won %", "aerial_pct": "Aerial duels won %",
           "recoveries": "Balls won back", "passes_into_duel_pct": "Passing with pressure on %",
           "losses": "Ball security (losses)", "poss_involved_pct": "Involvement in play %",
           "prog_received": "Forward passes received", "key_passes": "Final pass (key passes)",
           "ft_recoveries": "Wins in the opponent's half"},
    "es": {"passes": "Cantidad de pases", "pass_pct": "Acierto de pase %", "prog_passes": "Pases que hacen avanzar",
           "halfspace_prog": "Entradas por el carril interior", "passes_into_box": "Pases al área",
           "interceptions": "Cortes de pase (intercepciones)", "duels_pct": "Duelos ganados %", "aerial_pct": "Juego aéreo ganado %",
           "recoveries": "Balones recuperados", "passes_into_duel_pct": "Pase con presión encima %",
           "losses": "Cuidado del balón (pérdidas)", "poss_involved_pct": "Participación en el juego %",
           "prog_received": "Pases recibidos hacia adelante", "key_passes": "Último pase (pase clave)",
           "ft_recoveries": "Robos en campo rival"},
}
# short labels around the wheel
SHORT = {
    "en": {"passes": "Passing\nvolume", "pass_pct": "Pass\naccuracy", "prog_passes": "Passes that\nmove forward",
           "halfspace_prog": "Inside-lane\nmovement", "passes_into_box": "Passes into\nthe box",
           "interceptions": "Passes\ncut out", "duels_pct": "Duels\nwon %", "aerial_pct": "Aerial\nduels %",
           "recoveries": "Balls won\nback", "passes_into_duel_pct": "Passing under\npressure",
           "losses": "Ball\nsecurity", "poss_involved_pct": "Involvement\nin play",
           "prog_received": "Receives\nforward passes", "key_passes": "Final\npass",
           "ft_recoveries": "Wins in the\nopponent's half"},
    "es": {"passes": "Cantidad\nde pases", "pass_pct": "Acierto\nde pase", "prog_passes": "Pases que\nhacen avanzar",
           "halfspace_prog": "Entradas por\ncarril interior", "passes_into_box": "Pases al\náreа".replace("а","a"),
           "interceptions": "Cortes\nde pase", "duels_pct": "Duelos\nganados %", "aerial_pct": "Juego\naéreo %",
           "recoveries": "Balones\nrecuperados", "passes_into_duel_pct": "Pase con\npresión encima",
           "losses": "Cuidado\ndel balón", "poss_involved_pct": "Participación\nen el juego",
           "prog_received": "Recibe pases\nhacia adelante", "key_passes": "Último\npase",
           "ft_recoveries": "Robos en\ncampo rival"},
}
PITCH = {
    "en": {"GK": "GK", "LB": "LB", "LCB": "CB", "RCB": "CB", "RB": "RB", "6": "6", "8L": "8", "8R": "8",
           "LW": "LW", "ST": "ST", "RW": "RW"},
    "es": {"GK": "POR", "LB": "LI", "LCB": "DFC", "RCB": "DFC", "RB": "LD", "6": "6", "8L": "8", "8R": "8",
           "LW": "EI", "ST": "DC", "RW": "ED"},
}
COMPOSITE = {"en": "rating", "es": "nota"}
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
    "en": {"passes": "passing volume", "pass_pct": "pass accuracy", "prog_passes": "moving the team forward",
           "halfspace_prog": "inside-lane movement", "passes_into_box": "passes into the box",
           "interceptions": "cutting out passes", "duels_pct": "duels won",
           "aerial_pct": "aerial game", "recoveries": "winning the ball back", "passes_into_duel_pct": "passing under pressure",
           "losses": "ball security", "poss_involved_pct": "involvement in play",
           "prog_received": "receiving forward passes", "key_passes": "final pass",
           "ft_recoveries": "winning it in the opponent's half"},
    "es": {"passes": "cantidad de pases", "pass_pct": "acierto de pase", "prog_passes": "hacer avanzar al equipo",
           "halfspace_prog": "entradas por el carril interior", "passes_into_box": "pases al área",
           "interceptions": "cortar pases", "duels_pct": "duelos ganados",
           "aerial_pct": "juego aéreo", "recoveries": "recuperar el balón", "passes_into_duel_pct": "pase con presión encima",
           "losses": "cuidado del balón", "poss_involved_pct": "participación en el juego",
           "prog_received": "recibir pases hacia adelante", "key_passes": "último pase",
           "ft_recoveries": "robar en campo rival"},
}
NATION = {
    "en": {"Rodri": "Spain", "Leandro Paredes": "Argentina", "Joshua Kimmich": "Germany", "Sander Berge": "Norway",
           "Granit Xhaka": "Switzerland", "Vitinha": "Portugal", "Ime Okon": "South Africa", "Pedri": "Spain",
           "Stephen Eustaquio": "Canada", "Elliot Anderson": "England", "Declan Rice": "England", "Adrien Rabiot": "France",
           "Enzo Fernández": "Argentina", "Bruno Guimarães": "Brazil"},
    "es": {"Rodri": "España", "Leandro Paredes": "Argentina", "Joshua Kimmich": "Alemania", "Sander Berge": "Noruega",
           "Granit Xhaka": "Suiza", "Vitinha": "Portugal", "Ime Okon": "Sudáfrica", "Pedri": "España",
           "Stephen Eustaquio": "Canadá", "Elliot Anderson": "Inglaterra", "Declan Rice": "Inglaterra", "Adrien Rabiot": "Francia",
           "Enzo Fernández": "Argentina", "Bruno Guimarães": "Brasil"},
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
