"""StatsBomb no escribe igual a un jugador en la temporada y en sus partidos.

~/.rembg-venv/bin/python tests/puente/test_nombres.py
"""
import importlib.util
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("bg_server_nombres", RAIZ / "scripts" / "bg-server.py")
bg = importlib.util.module_from_spec(spec)
sys.modules["bg_server_nombres"] = bg
spec.loader.exec_module(bg)


def test_un_nombre_mas_corto_en_sus_partidos_es_el_mismo():
    # La temporada lo llama así y sus partidos sin "Ferial": la forma reciente salía vacía.
    assert bg._mismo_jugador("Oliver Isak Ferial Kass Kawo", "Oliver Isak Kass Kawo")
    assert bg._mismo_jugador("Oliver Isak Kass Kawo", "Oliver Isak Ferial Kass Kawo")
    assert bg._mismo_jugador("José Pérez", "jose perez")


def test_el_nombre_propio_sin_el_del_padre_es_el_mismo():
    # Nombres malayos: sus partidos dicen "Wan Kuzain" y la temporada "Wan Kuzain Wan Kamal".
    assert bg._mismo_jugador("Wan Kuzain Wan Kamal", "Wan Kuzain")
    assert bg._mismo_jugador("Wan Kuzain", "Wan Kuzain Wan Kamal")
    assert not bg._mismo_jugador("Wan", "Wan Kuzain Wan Kamal")  # una palabra no basta


def test_no_casa_otro_jugador():
    assert not bg._mismo_jugador("Oliver Smith", "Oliver Kawo")
    assert not bg._mismo_jugador("Kawo", "Oliver Kawo")  # un apellido suelto no basta
    assert not bg._mismo_jugador("Isak Kass Kawo", "Oliver Isak Kass Kawo")  # otro primer nombre
    assert not bg._mismo_jugador("Oliver Kass Isak Kawo", "Oliver Isak Kass Kawo")  # otro orden
    assert not bg._mismo_jugador("", "Oliver Kawo")


if __name__ == "__main__":
    for nombre, prueba in list(globals().items()):
        if nombre.startswith("test_"):
            prueba()
            print("ok", nombre)
