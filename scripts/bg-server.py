"""Servidor local de recorte de fondos para Felipe Ormazabal Scouting.

Usa rembg como librería con los modelos BiRefNet (los más precisos) y añade
lo que al servidor estándar de rembg le falta:

- Header `Access-Control-Allow-Private-Network` para que el sitio publicado
  en GitHub Pages (https) pueda llamar a este servidor local desde Chrome.
- Modelo elegible por petición (campo `model`), con sesiones cacheadas.
- Respuesta con el header `X-Bg-Engine` para saber qué modelo procesó la foto.

Arranque: npm run bg:server  (o: ~/.rembg-venv/bin/uvicorn bg-server:app)
"""

import io

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import PlainTextResponse, Response
from PIL import Image
from rembg import new_session, remove

app = FastAPI()
# Las rutas de lectura son `def`, no `async def`: todas hacen peticiones
# bloqueantes a StatsBomb, SkillCorner o Transfermarkt, y dentro de un
# `async def` bloqueaban el bucle entero. El puente atendía una petición
# cada vez, así que mientras bajaba una liga sin caché —minutos, la primera
# vez— Estilo de juego, la ficha o una foto se quedaban esperando sin
# respuesta. Como `def`, FastAPI las reparte en su grupo de hilos y cada una
# avanza por su lado.

DEFAULT_MODEL = "birefnet-portrait"
# Si el recorte principal falla de forma evidente (borra casi todo o casi
# nada), se reintenta con el generalista más potente.
RESCUE_MODEL = "birefnet-general"
ALLOWED_MODELS = {
    "birefnet-portrait",
    "birefnet-general",
    "birefnet-general-lite",
    "birefnet-massive",
    "isnet-general-use",
    "u2net_human_seg",
    "u2net",
}
_sessions = {}


def session_for(model: str):
    if model not in _sessions:
        _sessions[model] = new_session(model)
    return _sessions[model]


def cors_headers(extra=None):
    # Sin Access-Control-Allow-Origin: lo pone `solo_la_app`, con el origen
    # concreto que ya comprobó. Un "*" aquí dejaba a cualquier web abierta en
    # el navegador leer StatsBomb y SkillCorner y gastar la API de Claude.
    headers = {
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "*",
        # Chrome exige este header para permitir que una página pública
        # (GitHub Pages) hable con un servidor de la red local.
        "Access-Control-Allow-Private-Network": "true",
    }
    if extra:
        headers.update(extra)
    return headers


# ---- Quién puede hablar con el puente ---------------------------------------
# El puente vive en 127.0.0.1, pero el navegador deja que cualquier web le
# mande peticiones: leer la respuesta lo frena CORS, mandarla no. Así que el
# filtro va aquí y no en las cabeceras. Pasan solo:
# - la app publicada y la que se sirve desde esta máquina (cualquier puerto
#   local: el propio puente, `npm run dev`, una vista previa);
# - lo que no viene de un navegador (curl, scripts), que no trae Origin ni
#   Sec-Fetch-Site: si alguien ya corre programas aquí, el puente no lo frena.
# Y se exige que el Host sea local, para que una web que haga apuntar su
# dominio a 127.0.0.1 (DNS rebinding) no cuele como si fuera de aquí.
import re as _re
import os as _os

_ORIGEN_LOCAL = _re.compile(r"^http://(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$")
_ORIGENES_PUBLICADOS = {"https://felipeorma.github.io"} | {
    origen.strip().rstrip("/") for origen in _os.environ.get("FOS_ORIGENES", "").split(",") if origen.strip()
}
_HOSTS_LOCALES = {"127.0.0.1", "localhost", "[::1]"}


def origen_permitido(origen: str) -> bool:
    return origen in _ORIGENES_PUBLICADOS or bool(_ORIGEN_LOCAL.match(origen))


def _rechazo(motivo: str):
    import json as _json
    return Response(_json.dumps({"error": motivo}), status_code=403, media_type="application/json")


@app.middleware("http")
async def solo_la_app(request: Request, call_next):
    host = (request.headers.get("host") or "").lower()
    nombre = host.split("]")[0] + "]" if host.startswith("[") else host.split(":")[0]
    if nombre not in _HOSTS_LOCALES:
        return _rechazo("host no local")

    origen = request.headers.get("origin")
    if origen is not None:
        if not origen_permitido(origen):
            return _rechazo("origen no permitido")
    else:
        # Sin Origin, un navegador manda igual Sec-Fetch-Site. Una petición
        # "cross-site" sin Origin es un <img>, <script> o <link> de otra web:
        # no puede leer la respuesta, pero sí gastar cuota o tiempo. Abrir el
        # puente desde un enlace (navegación) sí vale, salvo hacia la API.
        sitio = request.headers.get("sec-fetch-site")
        navegacion = request.headers.get("sec-fetch-mode") == "navigate" and request.method == "GET"
        if sitio in ("cross-site", "same-site") and not (navegacion and not request.url.path.startswith("/api/")):
            return _rechazo("petición de otra web")

    respuesta = await call_next(request)
    if origen is not None:
        respuesta.headers["Access-Control-Allow-Origin"] = origen
        respuesta.headers["Vary"] = "Origin"
    return respuesta


@app.options("/{path:path}")
async def preflight(path: str):
    return PlainTextResponse("", headers=cors_headers())


# Los errores también salen con CORS. Sin las cabeceras, el navegador
# esconde la respuesta y la app solo ve "no respondió": una ruta que no
# existe (un puente sin actualizar) o un fallo interno se confundían con
# el puente apagado.
from starlette.exceptions import HTTPException as _HTTPException  # noqa: E402


@app.exception_handler(_HTTPException)
async def _error_http(request: Request, exc: _HTTPException):
    import json as _json
    return Response(_json.dumps({"error": str(exc.detail), "ruta": request.url.path}), status_code=exc.status_code,
                    media_type="application/json", headers=cors_headers())


@app.exception_handler(Exception)
async def _error_interno(request: Request, exc: Exception):
    import json as _json
    return Response(_json.dumps({"error": f"{type(exc).__name__}: {exc}", "ruta": request.url.path}), status_code=500,
                    media_type="application/json", headers=cors_headers())


@app.get("/api/health")
def health():
    return Response('{"ok": true}', media_type="application/json", headers=cors_headers())


def foreground_ratio(png_bytes: bytes) -> float:
    """Fracción de la imagen que quedó visible tras el recorte."""
    image = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    histogram = image.getchannel("A").histogram()
    visible = sum(histogram[16:])
    return visible / float(image.width * image.height)


@app.post("/api/remove")
async def remove_background(
    file: UploadFile = File(...),
    model: str = Form(DEFAULT_MODEL),
    post_process: bool = Form(False),
):
    chosen = model if model in ALLOWED_MODELS else DEFAULT_MODEL
    payload = await file.read()
    result = remove(payload, session=session_for(chosen), post_process_mask=post_process)
    engine = chosen

    # Rescate: un recorte que deja <5% o >98% de la imagen visible es un
    # fallo evidente; se reintenta con el modelo generalista y se entrega el
    # resultado más plausible.
    try:
        ratio = foreground_ratio(result)
        if (ratio < 0.05 or ratio > 0.98) and chosen != RESCUE_MODEL:
            rescued = remove(payload, session=session_for(RESCUE_MODEL), post_process_mask=post_process)
            rescued_ratio = foreground_ratio(rescued)
            # Solo se reemplaza si el rescate cae en la banda plausible; si
            # ambos fallan se conserva el original (una imagen intacta al 99%
            # es mejor que una casi vacía al 1%).
            if 0.05 <= rescued_ratio <= 0.98:
                result = rescued
                engine = f"{RESCUE_MODEL} (rescate)"
    except Exception:
        pass

    return Response(
        result,
        media_type="image/png",
        headers=cors_headers({"X-Bg-Engine": engine}),
    )


# ============================================================================
# Puente de datos: StatsBomb y SkillCorner → filas normalizadas para la app.
# Las credenciales viven SOLO en esta máquina: variables de entorno o
# ~/.fos-scouting/credentials.json  →  {"statsbomb": {"username", "password"},
#                                       "skillcorner": {"username", "password"}}
# ============================================================================

import datetime as _dt
import os
import sys
from pathlib import Path

import requests as _requests

_CREDENTIALS_FILE = Path.home() / ".fos-scouting" / "credentials.json"


class _CacheAcotada(dict):
    """Un diccionario que no crece sin fin: pasado el tope, sale lo menos usado.

    Las cachés de respuestas del puente nunca soltaban nada —ni siquiera lo
    caducado, que se quedaba hasta que alguien lo volviera a pedir— y el
    proceso llegó a 727 MB. Se usa igual que un dict (`get`, `[clave] =`);
    leer una entrada la marca como reciente.
    """

    def __init__(self, maximo: int):
        super().__init__()
        import threading as _threading_cache
        self._maximo = maximo
        self._cerrojo = _threading_cache.Lock()

    def get(self, clave, defecto=None):
        with self._cerrojo:
            if clave not in self:
                return defecto
            valor = super().pop(clave)
            super().__setitem__(clave, valor)
            return valor

    def __setitem__(self, clave, valor):
        with self._cerrojo:
            if clave in self:
                super().pop(clave)
            super().__setitem__(clave, valor)
            while len(self) > self._maximo:
                super().pop(next(iter(self)))


# Respuestas de StatsBomb y SkillCorner: catálogos, partidos y estadísticas por
# competición. Cuatrocientas cubren con holgura las dieciséis ligas cargadas.
_cache: dict = _CacheAcotada(400)
_keychain_cache: dict = {}


def _keychain_credentials(platform: str) -> dict:
    """Credenciales cifradas en el Llavero de macOS.

    Se guardan una vez con:
      security add-generic-password -U -s fos-scouting -a <plataforma> -w 'usuario:contraseña'
    El Llavero las cifra en reposo; nunca tocan el repositorio.
    """
    if platform in _keychain_cache:
        return _keychain_cache[platform]
    creds: dict = {}
    try:
        import subprocess as _sp
        out = _sp.run(
            ["/usr/bin/security", "find-generic-password", "-s", "fos-scouting", "-a", platform, "-w"],
            capture_output=True, text=True, timeout=5,
        )
        if out.returncode == 0 and ":" in out.stdout:
            user, _, password = out.stdout.strip().partition(":")
            if user and password:
                creds = {"username": user, "password": password}
    except Exception:
        creds = {}
    _keychain_cache[platform] = creds
    return creds


def _file_credentials(platform: str) -> dict:
    try:
        import json as _json
        # En utf-8 siempre: Windows lee por defecto en su página de códigos. Y
        # con -sig, porque el Bloc de notas puede guardarlo con BOM.
        return _json.loads(_CREDENTIALS_FILE.read_text(encoding="utf-8-sig")).get(platform, {})
    except Exception:
        return {}


def _stored_credentials(platform: str) -> dict:
    return _keychain_credentials(platform) or _file_credentials(platform)


def _statsbomb_auth():
    creds = _stored_credentials("statsbomb")
    user = os.environ.get("SB_USERNAME") or os.environ.get("STATSBOMB_USERNAME") or creds.get("username")
    password = os.environ.get("SB_PASSWORD") or os.environ.get("STATSBOMB_PASSWORD") or creds.get("password")
    return (user, password) if user and password else None


def _skillcorner_auth():
    creds = _stored_credentials("skillcorner")
    user = os.environ.get("SKILLCORNER_USERNAME") or creds.get("username")
    password = os.environ.get("SKILLCORNER_PASSWORD") or creds.get("password")
    return (user, password) if user and password else None


# El caché en memoria se pierde al reiniciar el puente, y armar un fondo de
# búsqueda son dieciséis descargas seguidas. Las filas ya montadas de una
# competición se guardan en disco para que la segunda vez sea instantánea.
_POOL_CACHE_DIR = Path.home() / ".fos-scouting" / "pool-cache"
# La temporada en curso cambia cada jornada, así que un día es lo máximo que
# se puede guardar sin arriesgarse a mostrar una base vieja. Una temporada
# cerrada ya no cambia: guardarla tres días ahorra descargas enteras sin
# arriesgar nada.
_POOL_TTL_SEGUNDOS = 24 * 3600
_POOL_TTL_CERRADA = 72 * 3600


def _escribir_atomico(ruta: Path, texto: str):
    """Escribe entero o no escribe.

    Las rutas de lectura corren en hilos (ver la nota junto a `app`): dos
    peticiones de la misma liga pueden guardar la misma caché a la vez, y con
    `write_text` directo una podía leer el JSON a medio escribir de la otra.
    Se escribe en un temporal propio del hilo y se renombra, que es atómico.
    """
    import threading as _threading

    temporal = ruta.with_name(f"{ruta.name}.{os.getpid()}.{_threading.get_ident()}.tmp")
    temporal.write_text(texto, encoding="utf-8")
    os.chmod(temporal, 0o600)
    os.replace(temporal, ruta)


def _pool_cache_leer(clave: str, ttl: int | None = None):
    import json as _json
    ruta = _POOL_CACHE_DIR / f"{clave}.json"
    if not ruta.exists():
        return None
    try:
        if _dt.datetime.now().timestamp() - ruta.stat().st_mtime > (ttl or _POOL_TTL_SEGUNDOS):
            return None
        return _json.loads(ruta.read_text(encoding="utf-8"))
    except Exception:
        return None


def _pool_cache_escribir(clave: str, filas):
    import json as _json
    try:
        _POOL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        destino = _POOL_CACHE_DIR / f"{clave}.json"
        _escribir_atomico(destino, _json.dumps(filas, ensure_ascii=False))
    except OSError:
        pass


def _cached_get(key: str, url: str, auth, params=None, ttl_seconds: int = 600):
    now = _dt.datetime.now().timestamp()
    hit = _cache.get(key)
    if hit and now - hit[0] < ttl_seconds:
        return hit[1]
    response = _requests.get(url, auth=auth, params=params, timeout=60)
    response.raise_for_status()
    data = response.json()
    _cache[key] = (now, data)
    return data


def _age_from_birth(birth: str):
    try:
        born = _dt.date.fromisoformat(birth)
        today = _dt.date.today()
        return today.year - born.year - ((today.month, today.day) < (born.month, born.day))
    except Exception:
        return ""


_SB_POSITIONS = {
    "Goalkeeper": "GK",
    "Right Back": "RB", "Left Back": "LB",
    "Right Wing Back": "RWB", "Left Wing Back": "LWB",
    "Centre Back": "CB", "Right Centre Back": "RCB", "Left Centre Back": "LCB",
    "Centre Defensive Midfielder": "DMF", "Right Defensive Midfielder": "RDMF", "Left Defensive Midfielder": "LDMF",
    "Right Centre Midfielder": "RCMF", "Left Centre Midfielder": "LCMF",
    "Centre Attacking Midfielder": "AMF", "Right Attacking Midfielder": "RAMF", "Left Attacking Midfielder": "LAMF",
    "Right Wing": "RW", "Left Wing": "LW", "Right Midfielder": "RM", "Left Midfielder": "LM",
    "Centre Forward": "CF", "Right Centre Forward": "RCF", "Left Centre Forward": "LCF",
    # Por si StatsBomb devuelve estas dos: sin traducir llegan como texto en
    # inglés y la app las reconoce igual, pero así van en el mismo código que
    # el resto.
    "Centre Midfielder": "CMF", "Secondary Striker": "SS",
}

# columna normalizada → (campo StatsBomb, multiplicador)
# Set posicional definitivo (perfiles del director de scouting). Campos
# verificados contra la API v2 en vivo (CPL 2026, agosto 2026). Notas:
# - "Open Play Shots" no existe en v2 → se usa np_shots_90.
# - "Non-Penalty Goals" no existe en v2 → se usa goals_90.
# - "Received Passes" no existe en v2 → omitido.
_SB_METRICS = {
    "Carries (SB)": ("player_season_carries_90", 1),
    "Deep progressions (SB)": ("player_season_deep_progressions_90", 1),
    "Dribble carry OBV (SB)": ("player_season_obv_dribble_carry_90", 1),
    "Defensive action OBV (SB)": ("player_season_obv_defensive_action_90", 1),
    "Pass OBV (SB)": ("player_season_obv_pass_90", 1),
    "Ball recoveries (SB)": ("player_season_ball_recoveries_90", 1),
    "Counterpressures (SB)": ("player_season_counterpressures_90", 1),
    "Tackle dribbled past % (SB)": ("player_season_challenge_ratio", 100),
    "Deep completions (SB)": ("player_season_deep_completions_90", 1),
    "Tackles interceptions (SB)": ("player_season_tackles_and_interceptions_90", 1),
    "OP key passes (SB)": ("player_season_op_key_passes_90", 1),
    "OP passes into box (SB)": ("player_season_op_passes_into_box_90", 1),
    "OP xG assisted (SB)": ("player_season_op_xa_90", 1),
    "Passing % (SB)": ("player_season_passing_ratio", 100),
    "Long ball % (SB)": ("player_season_long_ball_ratio", 100),
    "Long balls (SB)": ("player_season_long_balls_90", 1),
    "Aerial win % (SB)": ("player_season_aerial_ratio", 100),
    "Aerial wins (SB)": ("player_season_aerial_wins_90", 1),
    "Tackles (SB)": ("player_season_tackles_90", 1),
    "Interceptions (SB)": ("player_season_interceptions_90", 1),
    "Blocks per shot (SB)": ("player_season_blocks_per_shot", 1),
    "Pressured pass % (SB)": ("player_season_pressured_passing_ratio", 100),
    "OP passes (SB)": ("player_season_op_passes_90", 1),
    "NP shots (SB)": ("player_season_np_shots_90", 1),
    "xG (SB)": ("player_season_np_xg_90", 1),
    "Through balls (SB)": ("player_season_through_balls_90", 1),
    "Successful dribbles (SB)": ("player_season_dribbles_90", 1),
    "Touches in box (SB)": ("player_season_touches_inside_box_90", 1),
    "Goal conversion % (SB)": ("player_season_conversion_ratio", 100),
    "Goals per 90 (SB)": ("player_season_goals_90", 1),
    "NP PSxG (SB)": ("player_season_np_psxg_90", 1),
    "Fouls won (SB)": ("player_season_fouls_won_90", 1),
    "Penalty wins (SB)": ("player_season_penalty_wins_90", 1),
    "Box cross % (SB)": ("player_season_box_cross_ratio", 100),
    "GK OBV (SB)": ("player_season_obv_gk_90", 1),
    "Shot stopping % (SB)": ("player_season_save_ratio", 100),
    "Opp NP PSxG faced (SB)": ("player_season_np_psxg_faced_90", 1),
    "GK aggressive distance (SB)": ("player_season_da_aggressive_distance", 1),
    "Pass length (SB)": ("player_season_pass_length", 1),
    # Para las familias compuestas de la ficha ampliada (página 2 del dossier).
    "OP F3 passes (SB)": ("player_season_op_f3_passes_90", 1),
    "OP xG buildup (SB)": ("player_season_op_xgbuildup_90", 1),
    "OP xG chain (SB)": ("player_season_op_xgchain_90", 1),
    "Forward pass % (SB)": ("player_season_forward_pass_proportion", 100),
    "SP key passes (SB)": ("player_season_sp_key_passes_90", 1),
    "SP xG assisted (SB)": ("player_season_sp_xa_90", 1),
    "SP passes into box (SB)": ("player_season_sp_passes_into_box_90", 1),
    "xG per shot (SB)": ("player_season_np_xg_per_shot", 1),
    "Shot OBV (SB)": ("player_season_obv_shot_90", 1),
    "Crosses (SB)": ("player_season_crosses_90", 1),
    "Cross completion % (SB)": ("player_season_crossing_ratio", 100),
    "Opp half pressures (SB)": ("player_season_fhalf_pressures_90", 1),
    "Opp half ball recoveries (SB)": ("player_season_fhalf_ball_recoveries_90", 1),
    "Opp half counterpressures (SB)": ("player_season_fhalf_counterpressures_90", 1),
    "PAdj tackles interceptions (SB)": ("player_season_padj_tackles_and_interceptions_90", 1),
    "Defensive action regains (SB)": ("player_season_defensive_action_regains_90", 1),
    "PAdj clearances (SB)": ("player_season_padj_clearances_90", 1),
    "Pressure regains (SB)": ("player_season_pressure_regains_90", 1),
    "Counterpressure regains (SB)": ("player_season_counterpressure_regains_90", 1),
    # Para los duelos de la pizarra (lib/duelos.ts): cuántos regates intenta y
    # completa, cuántas veces le regatean, y cuánto pierde el balón.
    "Dribble success % (SB)": ("player_season_dribble_ratio", 100),
    "Dribbled past (SB)": ("player_season_dribbled_past_90", 1),
    "Turnovers (SB)": ("player_season_turnovers_90", 1),
    "Dispossessed (SB)": ("player_season_dispossessions_90", 1),
}


@app.get("/api/sources/status")
def sources_status():
    payload = {
        "statsbomb": _statsbomb_auth() is not None,
        "skillcorner": _skillcorner_auth() is not None,
    }
    import json as _json
    return Response(_json.dumps(payload), media_type="application/json", headers=cors_headers())


def _sin_tildes(valor: str) -> str:
    import unicodedata

    return "".join(
        c for c in unicodedata.normalize("NFD", str(valor)) if unicodedata.category(c) != "Mn"
    ).strip().lower()


def _mismo_jugador(a, b) -> bool:
    """Si dos nombres son del mismo jugador.

    StatsBomb no siempre lo escribe igual en la temporada y en cada partido
    ("Oliver Isak Ferial Kass Kawo" en la temporada, "Oliver Isak Kass Kawo"
    en sus partidos). Vale el nombre exacto, o uno contenido en el otro en el
    mismo orden, con el mismo primer nombre y el mismo apellido final.

    También vale el principio del nombre, de dos palabras o más: con los
    nombres malayos el corto es el nombre propio y el largo le suma el del
    padre ("Wan Kuzain" en sus partidos, "Wan Kuzain Wan Kamal" en la
    temporada). La forma solo lo busca entre los de su equipo y exige un
    único jugador que case, así que dos con el mismo principio no se mezclan.
    """
    x, y = _sin_tildes(a or "").split(), _sin_tildes(b or "").split()
    if not x or not y:
        return False
    if x == y:
        return True
    corto, largo = (x, y) if len(x) <= len(y) else (y, x)
    if len(corto) >= 2 and largo[:len(corto)] == corto:
        return True
    if len(corto) < 2 or corto[0] != largo[0] or corto[-1] != largo[-1]:
        return False
    resto = iter(largo)
    return all(parte in resto for parte in corto)


def _es_femenina(comp: dict) -> bool:
    """Descarta competiciones femeninas.

    StatsBomb expone ``competition_gender`` ("male" / "female"); es el campo
    autoritativo. El nombre con "(W)" queda como red de seguridad para
    proveedores que no lo traen.
    """
    import re

    genero = str(comp.get("competition_gender") or "").strip().lower()
    if genero in {"female", "women", "womens", "w"}:
        return True
    if genero in {"male", "men", "mens", "m"}:
        return False
    nombre = str(comp.get("competition_name") or comp.get("name") or "")
    return bool(re.search(r"\((?:W|F)\)|\bWomen'?s?\b|\bFemenin", nombre, re.IGNORECASE))


@app.get("/api/transfermarkt")
def transfermarkt(url: str):
    """Trae una ficha de Transfermarkt desde esta máquina.

    Transfermarkt está detrás de un cortafuegos de AWS que bloquea las IPs de
    centros de datos, y eso incluye a todos los proxies CORS públicos que
    usaba la versión publicada: Jina devuelve 200 pero con el muro de
    verificación en vez de la página, y los otros dos ni conectan. Desde la
    IP de casa la misma petición devuelve la ficha entera, así que va por
    aquí, igual que StatsBomb y SkillCorner.

    Se devuelve el HTML tal cual y lo interpreta el navegador con el mismo
    analizador de siempre: el puente no necesita saber qué es una ficha.
    """
    import json as _json
    from urllib.parse import urlparse

    # Solo Transfermarkt. Sin esto, cualquier página abierta en el navegador
    # podría pedirle al puente que trajera una URL interna de la red local:
    # el puente vive en localhost pero atiende a quien le hable.
    anfitrion = (urlparse(url).hostname or "").lower()
    if not (anfitrion == "transfermarkt.com" or anfitrion.endswith(".transfermarkt.com")
            or anfitrion == "transfermarkt.es" or anfitrion.endswith(".transfermarkt.es")
            or anfitrion == "transfermarkt.us" or anfitrion.endswith(".transfermarkt.us")
            or anfitrion == "transfermarkt.de" or anfitrion.endswith(".transfermarkt.de")):
        return Response(_json.dumps({"error": "solo se aceptan URLs de Transfermarkt"}),
                        status_code=400, media_type="application/json", headers=cors_headers())

    try:
        respuesta = _requests.get(url, timeout=30, headers={
            "User-Agent": ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
                           "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"),
            "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
        })
        # Desde septiembre de 2026 Transfermarkt vive detrás del WAF de AWS con
        # verificación humana para TODO el sitio —la portada incluida— y
        # responde 405 con `x-amzn-waf-action: captcha` a cualquier cliente que
        # no sea un navegador con la prueba resuelta. No es algo que el puente
        # pueda sortear, así que se distingue del resto de fallos para que la
        # app diga qué pasa y ofrezca la salida manual.
        if respuesta.status_code == 405 or respuesta.headers.get("x-amzn-waf-action") == "captcha":
            # La web está cerrada, pero la API del propio Transfermarkt no: de
            # ahí sale la misma ficha en JSON. Si tampoco responde, se dice que
            # hay verificación humana y la app ofrece la salida manual.
            porApi = _ficha_por_api(url)
            if porApi:
                return Response(_json.dumps({"api": porApi}, ensure_ascii=False),
                                media_type="application/json", headers=cors_headers())
            return Response(_json.dumps({"motivo": "verificacion"}),
                            status_code=409, media_type="application/json", headers=cors_headers())
        respuesta.raise_for_status()
    except Exception as error:
        return Response(_json.dumps({"error": f"no se pudo leer la ficha: {error}"}),
                        status_code=502, media_type="application/json", headers=cors_headers())

    return Response(_json.dumps({"html": respuesta.text}),
                    media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/competitions")
def statsbomb_competitions():
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    data = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", auth, ttl_seconds=3600)
    comps = sorted(
        [
            {
                "competition_id": c.get("competition_id"),
                "season_id": c.get("season_id"),
                "name": c.get("competition_name"),
                "season": c.get("season_name"),
                "country": c.get("country_name"),
                # Si StatsBomb ha publicado partidos de esta temporada. Sin
                # esto la portada elegía la temporada por el año del
                # calendario y cargaba en vacío las que aún no han empezado:
                # la NCAA 2026 salía con cero jugadores sin decirlo.
                "hasMatches": bool(c.get("match_available")),
            }
            for c in data
            if not _es_femenina(c)
        ],
        key=lambda c: (str(c["name"]), str(c["season"])),
    )
    return Response(_json.dumps(comps), media_type="application/json", headers=cors_headers())



# ---------------------------------------------------------------------------
# Nacionalidad en StatsBomb.
#
# player-stats trae `country_id`, un número, y ninguna versión del endpoint
# —probadas la 2 y la 7— devuelve el nombre. Tampoco hay ruta de países. Pero
# los lineups sí: cada jugador llega con `country: {id, name}`.
#
# Así que la tabla id→nombre se deriva de los lineups y se guarda en disco.
# Los identificadores de país no cambian, de modo que la tabla sirve para
# todas las competiciones y se va completando sola con cada liga nueva.
# ---------------------------------------------------------------------------

_PAISES_FICHERO = Path.home() / ".fos-scouting" / "statsbomb-paises.json"
_paises_memoria: dict = {}


def _paises_cargar() -> dict:
    global _paises_memoria
    if _paises_memoria:
        return _paises_memoria
    import json as _json
    try:
        _paises_memoria = {int(k): v for k, v in _json.loads(_PAISES_FICHERO.read_text(encoding="utf-8")).items()}
    except Exception:
        _paises_memoria = {}
    return _paises_memoria


def _paises_guardar(tabla: dict):
    import json as _json
    try:
        _PAISES_FICHERO.parent.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(_PAISES_FICHERO, _json.dumps(tabla, ensure_ascii=False, indent=1))
    except OSError:
        pass


def _paises_completar(competition_id: int, season_id: int, auth, faltan: set, tope_partidos: int = 40):
    """Mira lineups hasta reconocer los países que falten, sin pasarse.

    La muestra se reparte por toda la temporada en vez de tomar los primeros
    partidos: las primeras jornadas repiten los mismos clubes, y un jugador de
    un equipo que aún no apareció se quedaba sin nombre. Con doce partidos
    seguidos faltaban cinco de doscientos cinco en la CPL, todos con country_id
    en origen. Se corta en cuanto no queda ninguno por reconocer, así que el
    tope rara vez se alcanza.
    """
    tabla = _paises_cargar()
    if not faltan:
        return tabla
    try:
        partidos = _cached_get(
            f"sb:matches:{competition_id}:{season_id}",
            f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches",
            auth, ttl_seconds=1800,
        )
    except Exception:
        return tabla
    jugados = [m for m in partidos if m.get("match_status") == "available"]
    # Repartidos por el calendario, no los primeros: así entran todos los
    # clubes cuanto antes.
    if len(jugados) > tope_partidos:
        paso = len(jugados) / tope_partidos
        jugados = [jugados[int(i * paso)] for i in range(tope_partidos)]
    nuevos = 0
    for partido in jugados:
        if not faltan:
            break
        try:
            equipos = _requests.get(
                f"https://data.statsbomb.com/api/v5/lineups/{partido['match_id']}",
                auth=auth, timeout=60,
            ).json()
        except Exception:
            continue
        for equipo in equipos:
            for jugador in equipo.get("lineup", []):
                pais = jugador.get("country") or {}
                pid, nombre = pais.get("id"), pais.get("name")
                if pid is None or not nombre:
                    continue
                if int(pid) not in tabla:
                    tabla[int(pid)] = nombre
                    nuevos += 1
                faltan.discard(int(pid))
    if nuevos:
        _paises_guardar(tabla)
    return tabla


def _temporada_cerrada_sb(competition_id: int, season_id: int, auth) -> bool:
    """¿Esta temporada ya no va a recibir más partidos?

    El criterio es que exista, en la misma competición, una temporada más
    nueva que YA tenga partidos publicados. Si la hay, esta quedó atrás y su
    base no va a cambiar nunca más.

    Se prefiere esto a mirar cuándo se actualizó por última vez: StatsBomb
    reprocesa temporadas viejas —la Eerste Divisie 2025/2026 acabó en mayo y
    la tocaron en agosto—, así que "lleva mucho sin moverse" no significa
    cerrada, y equivocarse en ese sentido es servir una base vieja. Con este
    criterio, el error posible es el inofensivo: dar por viva una temporada
    terminada y seguir guardándola solo un día.

    Los nombres se comparan como texto porque dentro de una competición todos
    llevan el mismo formato —"2025" y "2026", o "2025/2026" y "2026/2027"—, y
    en ambos casos el orden alfabético es el cronológico.
    """
    try:
        catalogo = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", auth, ttl_seconds=3600)
    except Exception:
        return False
    propia = None
    hermanas = []
    for c in catalogo:
        if c.get("competition_id") != competition_id:
            continue
        nombre = str(c.get("season_name") or "")
        if c.get("season_id") == season_id:
            propia = nombre
        elif c.get("match_available"):
            hermanas.append(nombre)
    if propia is None:
        return False
    return any(nombre > propia for nombre in hermanas)


def _temporada_cerrada_sc(edition_id: int, auth) -> bool:
    """Lo mismo para una edición de SkillCorner.

    SkillCorner no dice si una edición tiene partidos, así que no se puede
    aplicar el criterio directamente: su catálogo lista la temporada que viene
    igual que la que se juega. Se busca la competición hermana en StatsBomb
    —por nombre y temporada, que es lo único que comparten— y se hereda su
    veredicto. Sin hermana, se queda en un día.
    """
    try:
        editions = _cached_get("sc:comps", "https://skillcorner.com/api/competition_editions/", auth,
                               params={"user": "true", "limit": 300}, ttl_seconds=3600)
        editions = editions.get("results", editions if isinstance(editions, list) else [])
    except Exception:
        return False
    edicion = next((e for e in editions if e.get("id") == edition_id), None)
    if not edicion:
        return False
    nombre = _sin_tildes(((edicion.get("competition") or {}).get("name")) or edicion.get("name") or "")
    temporada = str(((edicion.get("season") or {}).get("name")) or "")
    sb_auth = _statsbomb_auth()
    if not sb_auth:
        return False
    try:
        catalogo = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", sb_auth, ttl_seconds=3600)
    except Exception:
        return False
    hermana = next(
        (c for c in catalogo
         if _sin_tildes(str(c.get("competition_name") or "")) == nombre
         and str(c.get("season_name") or "") == temporada),
        None,
    )
    if not hermana:
        return False
    return _temporada_cerrada_sb(hermana["competition_id"], hermana["season_id"], sb_auth)


@app.get("/api/statsbomb/team-stats")
def statsbomb_team_stats(competition_id: int, season_id: int):
    """Estadísticas de temporada por equipo, tal como las da StatsBomb.

    Son la base del estilo de juego: 181 campos por equipo, todos por partido.
    Se devuelven crudas —el cálculo vive en la app, en lib/estiloEquipo.ts—
    y se guardan en disco igual que las de jugadores.
    """
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    clave_disco = f"sbteam-{competition_id}-{season_id}"
    guardadas = _pool_cache_leer(
        clave_disco,
        _POOL_TTL_CERRADA if _temporada_cerrada_sb(competition_id, season_id, auth) else None,
    )
    if guardadas is not None:
        return Response(_json.dumps({"rows": guardadas, "cache": "disco"}), media_type="application/json", headers=cors_headers())
    url = f"https://data.statsbomb.com/api/v2/competitions/{competition_id}/seasons/{season_id}/team-stats"
    try:
        data = _cached_get(f"sbteam:{competition_id}:{season_id}", url, auth)
    except Exception as error:
        # StatsBomb responde a veces 200 sin cuerpo para competiciones sin
        # partidos procesados: se trata como "sin equipos", no como caída.
        return Response(_json.dumps({"rows": [], "error": str(error)}), media_type="application/json", headers=cors_headers())
    rows = [fila for fila in (data or []) if isinstance(fila, dict)]
    if rows:
        _pool_cache_escribir(clave_disco, rows)
    return Response(_json.dumps({"rows": rows}), media_type="application/json", headers=cors_headers())


_SB_EVENTS_CACHE_DIR = Path.home() / ".fos-scouting" / "sb-events-cache"
# Sube cuando cambia lo que se guarda de cada partido: los ficheros de una
# versión anterior se vuelven a bajar en vez de servir campos que faltan.
# 2: cada recepción lleva el pase que la origina (altura, tipo, quién la da).
# 3: cada evento lleva su posesión y su equipo, para los roles en la secuencia.
# 4: lo que hace falta para contar acciones ganadas: el resultado de las
#    intercepciones, si la recuperación falló, las faltas recibidas y los
#    duelos aéreos ganados en pases y remates.
_SB_COMPACTO_VERSION = 4

# Los eventos recortados de cada partido (m-*.json, medio mega cada uno) iban
# a disco sin tope y llegaron a 2,3 GB. Por encima del tope —3 GB por defecto,
# FOS_CACHE_EVENTOS_GB para cambiarlo— se borran los que hace más tiempo que
# nadie mira; leer uno lo marca como reciente. Los derivados (formaciones,
# alineaciones, flujo, PPDA) pesan poco y se quedan.
_TOPE_EVENTOS_BYTES = int(float(os.environ.get("FOS_CACHE_EVENTOS_GB", "3")) * 1024 ** 3)
_escrituras_desde_poda = 0


def _podar_cache_eventos(tope: int = None):
    tope = _TOPE_EVENTOS_BYTES if tope is None else tope
    try:
        archivos = [(ruta.stat().st_mtime, ruta.stat().st_size, ruta) for ruta in _SB_EVENTS_CACHE_DIR.glob("m-*.json")]
    except Exception:
        return 0
    total = sum(tamano for _, tamano, _ in archivos)
    if total <= tope:
        return 0
    borrados = 0
    # Hasta el 90 % del tope, para no podar en cada escritura.
    for _, tamano, ruta in sorted(archivos):
        if total <= tope * 0.9:
            break
        try:
            ruta.unlink()
            total -= tamano
            borrados += 1
        except Exception:
            pass
    return borrados


# Al arrancar, en segundo plano: no frena la primera petición.
import threading as _threading_poda
_threading_poda.Thread(target=_podar_cache_eventos, daemon=True).start()
# Lo que dibuja la ficha ampliada. Presiones y demás se quedan fuera: una
# temporada de un equipo son 30 partidos y así cada uno pesa ~250 KB, no 2,7 MB.
_SB_TIPOS_FICHA = {"Shot", "Pass", "Carry", "Dribble", "Duel", "Ball Recovery", "Interception", "Clearance", "Block", "Ball Receipt*", "Foul Won"}
# Las alineaciones escriben "Center" (inglés de EE. UU.) donde las
# estadísticas de temporada dicen "Centre": su propia tabla.
_SB_POS_ALINEACION = {
    "Goalkeeper": "GK", "Right Back": "RB", "Right Center Back": "RCB", "Center Back": "CB", "Left Center Back": "LCB",
    "Left Back": "LB", "Right Wing Back": "RWB", "Left Wing Back": "LWB",
    "Right Defensive Midfield": "RDMF", "Center Defensive Midfield": "DMF", "Left Defensive Midfield": "LDMF",
    "Right Midfield": "RM", "Right Center Midfield": "RCMF", "Center Midfield": "CMF", "Left Center Midfield": "LCMF", "Left Midfield": "LM",
    "Right Wing": "RW", "Right Attacking Midfield": "RAMF", "Center Attacking Midfield": "AMF", "Left Attacking Midfield": "LAMF", "Left Wing": "LW",
    "Right Center Forward": "RCF", "Striker": "CF", "Center Forward": "CF", "Left Center Forward": "LCF", "Secondary Striker": "SS",
}


def _reloj(valor) -> float | None:
    """'01:04:16.829' → 64,28 minutos de partido."""
    try:
        h, m, sgs = str(valor).split(":")
        return int(h) * 60 + int(m) + float(sgs) / 60
    except Exception:
        return None


def _sb_partido_compacto(match_id: int, auth):
    """Eventos y alineaciones de un partido, recortados y guardados en disco."""
    import json as _json
    _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    ruta = _SB_EVENTS_CACHE_DIR / f"m-{int(match_id)}.json"
    if ruta.exists():
        try:
            guardado = _json.loads(ruta.read_text(encoding="utf-8"))
            if guardado.get("v") == _SB_COMPACTO_VERSION:
                try:
                    os.utime(ruta, None)  # reciente: la poda borra primero lo que nadie mira
                except Exception:
                    pass
                return guardado
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v8/events/{int(match_id)}", auth=auth, timeout=120)
        if r.status_code != 200:
            return None
        eventos = r.json()
        rl = _requests.get(f"https://data.statsbomb.com/api/v4/lineups/{int(match_id)}", auth=auth, timeout=60)
        alineaciones = rl.json() if rl.status_code == 200 else []
    except Exception:
        return None
    # Ya bajados los eventos, las formaciones salen gratis: se guardan aparte
    # para Estilo de juego, que las pide sin necesitar el resto. Lo mismo los
    # tramos del flujo de posesión.
    _sb_guardar_formaciones(match_id, eventos)
    _sb_guardar_flujo(match_id, eventos)
    # Cada recepción apunta a su pase por `related_events` (en la prueba, 772
    # de 772): de ahí sale cómo le llega el balón.
    pases = {e.get("id"): e for e in eventos if (e.get("type") or {}).get("name") == "Pass"}
    fin, salida = 0.0, []
    for e in eventos:
        fin = max(fin, (e.get("minute") or 0) + (e.get("second") or 0) / 60)
        tipo = (e.get("type") or {}).get("name")
        jugador = (e.get("player") or {}).get("name")
        if tipo not in _SB_TIPOS_FICHA or not jugador:
            continue
        fila = {"t": tipo, "j": jugador, "l": e.get("location"), "pp": (e.get("play_pattern") or {}).get("name"),
                "po": e.get("possession"), "eq": (e.get("team") or {}).get("id"), "pq": (e.get("possession_team") or {}).get("id")}
        if tipo == "Shot":
            tiro = e.get("shot") or {}
            fila.update({"xg": tiro.get("statsbomb_xg"), "o": (tiro.get("outcome") or {}).get("name"), "st": (tiro.get("type") or {}).get("name"),
                         "aw": bool(tiro.get("aerial_won"))})
        elif tipo == "Pass":
            pase = e.get("pass") or {}
            fila.update({"e": pase.get("end_location"), "o": (pase.get("outcome") or {}).get("name"), "pt": (pase.get("type") or {}).get("name"),
                         "cr": bool(pase.get("cross")), "sa": bool(pase.get("shot_assist")), "ga": bool(pase.get("goal_assist")),
                         "aw": bool(pase.get("aerial_won"))})
        elif tipo == "Carry":
            fila["e"] = (e.get("carry") or {}).get("end_location")
        elif tipo == "Dribble":
            fila["o"] = ((e.get("dribble") or {}).get("outcome") or {}).get("name")
        elif tipo == "Duel":
            duelo = e.get("duel") or {}
            fila.update({"dt": (duelo.get("type") or {}).get("name"), "o": (duelo.get("outcome") or {}).get("name")})
        elif tipo == "Clearance":
            fila["aw"] = bool((e.get("clearance") or {}).get("aerial_won"))
        elif tipo == "Interception":
            fila["o"] = ((e.get("interception") or {}).get("outcome") or {}).get("name")
        elif tipo == "Ball Recovery":
            fila["rf"] = bool((e.get("ball_recovery") or {}).get("recovery_failure"))
        elif tipo == "Ball Receipt*":
            fila.update({"o": ((e.get("ball_receipt") or {}).get("outcome") or {}).get("name"), "up": bool(e.get("under_pressure"))})
            pase = next((pases[i] for i in e.get("related_events") or [] if i in pases), None)
            if pase:
                dp = pase.get("pass") or {}
                fila.update({
                    "de": pase.get("location"), "dj": (pase.get("player") or {}).get("name"),
                    "h": (dp.get("height") or {}).get("name"), "pt": (dp.get("type") or {}).get("name"),
                    "tq": (dp.get("technique") or {}).get("name"), "sw": bool(dp.get("switch")), "cr": bool(dp.get("cross")),
                })
        salida.append(fila)
    alineacion = {}
    for equipo in alineaciones if isinstance(alineaciones, list) else []:
        for j in equipo.get("lineup", []):
            alineacion[j.get("player_name")] = {"dorsal": j.get("jersey_number"), "equipo": equipo.get("team_name"), "pos": j.get("positions") or []}
    compacto = {"v": _SB_COMPACTO_VERSION, "fin": round(fin, 2), "eventos": salida, "alineacion": alineacion}
    try:
        _escribir_atomico(ruta, _json.dumps(compacto, ensure_ascii=False))
        global _escrituras_desde_poda
        _escrituras_desde_poda += 1
        if _escrituras_desde_poda >= 25:
            _escrituras_desde_poda = 0
            _podar_cache_eventos()
    except OSError:
        pass
    return compacto


def _sb_extraer_formaciones(eventos):
    """El dibujo de cada equipo a lo largo del partido: el once inicial y cada cambio táctico."""
    cambios, fin = [], 0.0
    for e in eventos:
        fin = max(fin, (e.get("minute") or 0) + (e.get("second") or 0) / 60)
        tipo = (e.get("type") or {}).get("name")
        if tipo not in ("Starting XI", "Tactical Shift"):
            continue
        formacion = (e.get("tactics") or {}).get("formation")
        if formacion is None:
            continue
        cambios.append({
            "equipo": (e.get("team") or {}).get("id"),
            "minuto": round((e.get("minute") or 0) + (e.get("second") or 0) / 60, 2),
            "formacion": str(formacion),
            "inicio": tipo == "Starting XI",
        })
    return {"fin": round(fin, 2), "cambios": cambios}


def _sb_guardar_formaciones(match_id: int, eventos):
    import json as _json
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(_SB_EVENTS_CACHE_DIR / f"f-{int(match_id)}.json", _json.dumps(_sb_extraer_formaciones(eventos)))
    except OSError:
        pass


def _sb_formaciones_partido(match_id: int, auth):
    """Las formaciones de un partido; si no están guardadas, se bajan sus eventos una vez."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"f-{int(match_id)}.json"
    if ruta.exists():
        try:
            return _json.loads(ruta.read_text(encoding="utf-8"))
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v8/events/{int(match_id)}", auth=auth, timeout=120)
        if r.status_code != 200:
            return None
        eventos = r.json()
    except Exception:
        return None
    _sb_guardar_formaciones(match_id, eventos)
    _sb_guardar_flujo(match_id, eventos)
    return _sb_extraer_formaciones(eventos)


def _sb_ppda_partido(match_id: int, auth):
    """El PPDA de cada equipo en un partido: {team_id: ppda}. Guardado en disco."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"ppda-{int(match_id)}.json"
    if ruta.exists():
        try:
            return {int(k): v for k, v in _json.loads(ruta.read_text(encoding="utf-8")).items()}
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v1/matches/{int(match_id)}/team-stats", auth=auth, timeout=60)
        if r.status_code != 200:
            return None
        filas = r.json()
    except Exception:
        return None
    ppda = {int(f["team_id"]): f.get("team_match_ppda") for f in filas if f.get("team_id") is not None}
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps(ppda))
    except OSError:
        pass
    return ppda


def _sb_alineacion_partido(match_id: int, auth):
    """Los puestos de cada equipo en un partido: {team_id: [[codigo, desde, hasta], ...]}.

    Solo la alineación (v4), no los eventos: es ligera. Guardada en disco. Un
    tramo sin final ("to" vacío) dura hasta el pitido, que se toma en 95'.
    """
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"lu-{int(match_id)}.json"
    if ruta.exists():
        try:
            return {int(k): v for k, v in _json.loads(ruta.read_text(encoding="utf-8")).items()}
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v4/lineups/{int(match_id)}", auth=auth, timeout=60)
        if r.status_code != 200:
            return None
        equipos = r.json()
    except Exception:
        return None
    salida = {}
    for equipo in equipos if isinstance(equipos, list) else []:
        tramos = []
        for jugador in equipo.get("lineup", []):
            for tramo in jugador.get("positions") or []:
                codigo = _SB_POS_ALINEACION.get(tramo.get("position"))
                if not codigo:
                    continue
                desde = _reloj(tramo.get("from")) or 0.0
                hasta = _reloj(tramo.get("to")) if tramo.get("to") else 95.0
                tramos.append([codigo, round(desde, 2), round(hasta or 95.0, 2)])
        salida[int(equipo.get("team_id"))] = tramos
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps(salida))
    except OSError:
        pass
    return salida


@app.get("/api/statsbomb/team-positions")
def statsbomb_team_positions(competition_id: int, season_id: int, team_id: int):
    """En qué puestos juega un equipo: partidos en que usa cada puesto (20' o más) y minutos.

    Para el encaje de un jugador: un carrilero sirve de poco a un equipo que
    casi nunca juega con carrileros.
    """
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                           f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
    suyos = [p for p in partidos
             if team_id in ((p.get("home_team") or {}).get("home_team_id"), (p.get("away_team") or {}).get("away_team_id"))
             and p.get("home_score") is not None]
    with ThreadPoolExecutor(max_workers=6) as pool:
        alineaciones = list(pool.map(lambda p: _sb_alineacion_partido(p["match_id"], auth), suyos))
    puestos, jugados, por_partido = {}, 0, []
    for alineacion in alineaciones:
        if not alineacion or team_id not in alineacion:
            continue
        jugados += 1
        por_puesto = {}
        for codigo, desde, hasta in alineacion[team_id]:
            por_puesto[codigo] = por_puesto.get(codigo, 0.0) + max(0.0, hasta - desde)
        for codigo, minutos in por_puesto.items():
            ficha = puestos.setdefault(codigo, {"partidos": 0, "minutos": 0.0})
            ficha["minutos"] = round(ficha["minutos"] + minutos, 1)
            if minutos >= 20:
                ficha["partidos"] += 1
        por_partido.append(sorted(c for c, m in por_puesto.items() if m >= 20))
    return Response(_json.dumps({"partidos": jugados, "puestos": puestos, "porPartido": por_partido}),
                    media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/team-extras")
def statsbomb_team_extras(competition_id: int, season_id: int, team_id: int):
    """Formaciones más usadas y PPDA a favor y en contra de un equipo en su temporada.

    El PPDA en contra no está en las estadísticas de temporada: sale de las de
    cada partido, donde vienen los dos equipos. Como no traen los conteos, los
    dos PPDA de aquí son la media por partido. Las formaciones, del once
    inicial y de cada cambio táctico, en minutos jugados con cada dibujo.
    """
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                           f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
    suyos = [p for p in partidos
             if team_id in ((p.get("home_team") or {}).get("home_team_id"), (p.get("away_team") or {}).get("away_team_id"))
             and p.get("home_score") is not None]
    with ThreadPoolExecutor(max_workers=6) as pool:
        ppdas = list(pool.map(lambda p: _sb_ppda_partido(p["match_id"], auth), suyos))
        formaciones = list(pool.map(lambda p: _sb_formaciones_partido(p["match_id"], auth), suyos))

    propios, contra = [], []
    for ppda in ppdas:
        if not ppda or team_id not in ppda:
            continue
        rival = next((v for k, v in ppda.items() if k != team_id), None)
        if isinstance(ppda[team_id], (int, float)):
            propios.append(ppda[team_id])
        if isinstance(rival, (int, float)):
            contra.append(rival)

    minutos, inicios, total = {}, {}, 0.0
    for partido in formaciones:
        if not partido:
            continue
        cambios = sorted((c for c in partido.get("cambios", []) if c.get("equipo") == team_id), key=lambda c: c["minuto"])
        for i, cambio in enumerate(cambios):
            hasta = cambios[i + 1]["minuto"] if i + 1 < len(cambios) else partido.get("fin", 90)
            duracion = max(0.0, hasta - cambio["minuto"])
            minutos[cambio["formacion"]] = minutos.get(cambio["formacion"], 0.0) + duracion
            total += duracion
            if cambio.get("inicio"):
                inicios[cambio["formacion"]] = inicios.get(cambio["formacion"], 0) + 1

    media = lambda xs: round(sum(xs) / len(xs), 2) if xs else None
    return Response(_json.dumps({
        "partidos": len(suyos),
        "conPpda": len(propios),
        "ppda": media(propios),
        "ppdaContra": media(contra),
        "minutosTotales": round(total, 1),
        "formaciones": [
            {"formacion": f, "minutos": round(m, 1), "inicios": inicios.get(f, 0)}
            for f, m in sorted(minutos.items(), key=lambda x: -x[1])
        ],
    }), media_type="application/json", headers=cors_headers())


def _sb_stats_partido(match_id: int, auth):
    """Las estadísticas de equipo de un partido (v1 team-stats), de los dos equipos.

    {team_id: {campo: valor}} con los campos numéricos team_match_* sin el
    prefijo. Guardado en disco; de paso deja el PPDA del partido, que es lo
    que guardaba _sb_ppda_partido, para no pedirlo dos veces.
    """
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"tsm-{int(match_id)}.json"
    if ruta.exists():
        try:
            return {int(k): v for k, v in _json.loads(ruta.read_text(encoding="utf-8")).items()}
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v1/matches/{int(match_id)}/team-stats", auth=auth, timeout=60)
        if r.status_code != 200:
            return None
        filas = r.json()
    except Exception:
        return None
    salida = {}
    for fila in filas if isinstance(filas, list) else []:
        if fila.get("team_id") is None:
            continue
        salida[int(fila["team_id"])] = {
            k[len("team_match_"):]: v for k, v in fila.items()
            if k.startswith("team_match_") and isinstance(v, (int, float)) and not isinstance(v, bool)
        }
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps(salida))
        ruta_ppda = _SB_EVENTS_CACHE_DIR / f"ppda-{int(match_id)}.json"
        if not ruta_ppda.exists():
            _escribir_atomico(ruta_ppda, _json.dumps({k: v.get("ppda") for k, v in salida.items()}))
    except OSError:
        pass
    return salida


def _sb_titulares_partido(match_id: int, auth):
    """El once inicial de cada equipo con nombres: {team_id: [[código, jugador], ...]}. Guardado en disco."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"tit-{int(match_id)}.json"
    if ruta.exists():
        try:
            return {int(k): v for k, v in _json.loads(ruta.read_text(encoding="utf-8")).items()}
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v4/lineups/{int(match_id)}", auth=auth, timeout=60)
        if r.status_code != 200:
            return None
        equipos = r.json()
    except Exception:
        return None
    salida = {}
    for equipo in equipos if isinstance(equipos, list) else []:
        once = []
        for jugador in equipo.get("lineup", []):
            for tramo in jugador.get("positions") or []:
                if (_reloj(tramo.get("from")) or 0.0) == 0.0 and tramo.get("start_reason") in (None, "Starting XI"):
                    codigo = _SB_POS_ALINEACION.get(tramo.get("position"))
                    if codigo:
                        once.append([codigo, jugador.get("player_name")])
                    break
        salida[int(equipo.get("team_id"))] = once
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps(salida, ensure_ascii=False))
    except OSError:
        pass
    return salida


# ---- La forma de cada equipo en un partido -----------------------------------------
# Con balón y sin él: dónde defiende, dónde presiona, cuánto mide su bloque a
# lo largo y a lo ancho, dónde recupera, por dónde ataca. Con StatsBomb 360
# (la posición de los jugadores visibles en cada evento) la forma del bloque
# es la real: la última línea y el largo y el ancho de sus diez de campo. Sin
# 360 se estima con dónde hace sus acciones defensivas y de presión, y el
# resultado lo dice ("fuente").
_FORMA_VERSION = 1
_YARDA = 0.9144
_DEFENSIVAS = {"Interception", "Ball Recovery", "Block", "Clearance", "Foul Committed"}
_SIN_JUEGO = {"Goal Kick", "Corner", "Free Kick", "Throw-in", "Kick Off"}


def _cuantil(xs, q):
    if not xs:
        return None
    xs = sorted(xs)
    i = (len(xs) - 1) * q
    a, b = int(i), min(int(i) + 1, len(xs) - 1)
    return xs[a] + (xs[b] - xs[a]) * (i - a)


def _forma_de_eventos(eventos, frames):
    import statistics
    datos = {}

    def de(team_id):
        return datos.setdefault(team_id, {"dx": [], "dy": [], "px": [], "py": [], "contrapresion": 0, "recup": [], "pases": 0,
                                          "largos": 0, "cambios": 0, "f3": 0, "px_pos": [], "recep": 0, "recep_banda": 0,
                                          "linea": {0: [], 1: [], 2: []}, "largo": {0: [], 1: [], 2: []}, "ancho": {0: [], 1: [], 2: []}})
    equipo_de_evento = {}
    for e in eventos:
        tipo = (e.get("type") or {}).get("name")
        equipo = (e.get("team") or {}).get("id")
        if equipo is None:
            continue
        equipo_de_evento[e.get("id")] = (equipo, e.get("location"))
        loc = e.get("location")
        if not loc or len(loc) < 2:
            continue
        x, y = loc[0], loc[1]
        d = de(equipo)
        if tipo == "Pressure":
            d["px"].append(x); d["py"].append(y)
            if e.get("counterpress"):
                d["contrapresion"] += 1
        elif tipo in _DEFENSIVAS or (tipo == "Duel" and ((e.get("duel") or {}).get("type") or {}).get("name") == "Tackle"):
            if tipo == "Ball Recovery" and (e.get("ball_recovery") or {}).get("recovery_failure"):
                continue
            d["dx"].append(x); d["dy"].append(y)
            if tipo in ("Ball Recovery", "Interception"):
                d["recup"].append(x)
        elif tipo == "Pass" and equipo == (e.get("possession_team") or {}).get("id"):
            pase = e.get("pass") or {}
            if (pase.get("type") or {}).get("name") in _SIN_JUEGO:
                continue
            d["pases"] += 1
            d["px_pos"].append(x)
            if (pase.get("length") or 0) >= 32:
                d["largos"] += 1
            if pase.get("switch"):
                d["cambios"] += 1
            if x >= 80:
                d["f3"] += 1
        elif tipo == "Ball Receipt*" and not (e.get("ball_receipt") or {}).get("outcome"):
            if x >= 60:
                d["recep"] += 1
                if y < 18 or y > 62:
                    d["recep_banda"] += 1

    # 360: por cada evento con su foto, la forma del equipo que NO lo hace (el que defiende).
    equipos = list(datos.keys())
    for frame in frames or []:
        dueno = equipo_de_evento.get(frame.get("event_uuid"))
        if not dueno or not dueno[1]:
            continue
        atacante, loc = dueno
        rival = next((t for t in equipos if t != atacante), None)
        if rival is None:
            continue
        defensores = [p.get("location") for p in frame.get("freeze_frame") or []
                      if not p.get("teammate") and not p.get("keeper") and p.get("location")]
        if len(defensores) < 9:
            continue
        # Del marco del atacante al del que defiende: su portería en x = 0.
        xs = [120 - p[0] for p in defensores]
        ys = [p[1] for p in defensores]
        zona = 0 if loc[0] < 40 else 1 if loc[0] < 80 else 2  # balón en la salida del rival, en el medio, cerca de su área
        d = datos[rival]
        d["linea"][zona].append(min(xs))
        d["largo"][zona].append(max(xs) - min(xs))
        d["ancho"][zona].append(max(ys) - min(ys))

    salida = {}
    for equipo, d in datos.items():
        todas_x = d["dx"] + d["px"]
        todas_y = d["dy"] + d["py"]
        m = lambda v: round(v * _YARDA, 1) if v is not None else None
        fila = {
            "alturaDefensa": m(statistics.fmean(d["dx"])) if d["dx"] else None,
            "alturaPresion": m(statistics.fmean(d["px"])) if d["px"] else None,
            "largoEstimado": m(_cuantil(todas_x, .75) - _cuantil(todas_x, .25)) if len(todas_x) >= 20 else None,
            "anchoEstimado": m(_cuantil(todas_y, .75) - _cuantil(todas_y, .25)) if len(todas_y) >= 20 else None,
            "recuperacionesAltas": round(sum(1 for x in d["recup"] if x >= 80) / len(d["recup"]), 3) if d["recup"] else None,
            "recuperacionesCampoRival": round(sum(1 for x in d["recup"] if x >= 60) / len(d["recup"]), 3) if d["recup"] else None,
            "contrapresiones": d["contrapresion"],
            "balonLargo": round(d["largos"] / d["pases"], 3) if d["pases"] else None,
            "cambiosDeOrientacion": d["cambios"],
            "alturaPosesion": m(statistics.fmean(d["px_pos"])) if d["px_pos"] else None,
            "amplitud": round(d["recep_banda"] / d["recep"], 3) if d["recep"] else None,
            "pasesUltimoTercio": d["f3"],
        }
        con360 = sum(len(v) for v in d["linea"].values())
        if con360 >= 30:
            todas = lambda clave: [v for z in (0, 1, 2) for v in d[clave][z]]
            med = lambda xs: m(statistics.median(xs)) if len(xs) >= 10 else None
            fila.update({
                "lineaReal": med(todas("linea")), "largoReal": med(todas("largo")), "anchoReal": med(todas("ancho")),
                "lineaPorZona": [med(d["linea"][z]) for z in (0, 1, 2)],
                "largoPorZona": [med(d["largo"][z]) for z in (0, 1, 2)],
                "anchoPorZona": [med(d["ancho"][z]) for z in (0, 1, 2)],
                "fotos360": con360,
            })
        salida[equipo] = fila
    return salida


def _sb_forma_partido(match_id: int, con_360: bool, auth):
    """La forma de los dos equipos en un partido: {team_id: {...}}. Baja eventos (y 360) una vez y guarda solo el resumen."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"forma-{int(match_id)}.json"
    if ruta.exists():
        try:
            guardado = _json.loads(ruta.read_text(encoding="utf-8"))
            # Si el partido tiene 360 y lo guardado se hizo sin él, se rehace.
            if guardado.get("v") == _FORMA_VERSION and (guardado.get("con360") or not con_360):
                return {int(k): v for k, v in guardado["equipos"].items()}
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v8/events/{int(match_id)}", auth=auth, timeout=120)
        if r.status_code != 200:
            return None
        eventos = r.json()
    except Exception:
        return None
    frames = None
    # Solo si el partido declara 360 (match_status_360 = available): la CPL no
    # lo tiene (StatsBomb no lo recoge); MLS Next Pro y USL, sí.
    if con_360:
        try:
            r3 = _requests.get(f"https://data.statsbomb.com/api/v2/360-frames/{int(match_id)}", auth=auth, timeout=120)
            if r3.status_code == 200:
                frames = r3.json()
        except Exception:
            frames = None
    # Ya con los eventos, lo que también sale de ellos se guarda de paso.
    _sb_guardar_formaciones(match_id, eventos)
    _sb_guardar_flujo(match_id, eventos)
    equipos = _forma_de_eventos(eventos, frames)
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps({"v": _FORMA_VERSION, "con360": bool(frames), "equipos": equipos}))
    except OSError:
        pass
    return equipos


# ---- Duelos y balón parado, partido a partido ------------------------------------------
# De los eventos de cada partido, dos cosas que las estadísticas de temporada
# no dan: los duelos con nombre y apellido (quién regateó a quién, quién ganó
# el aéreo a quién), para validar el modelo de duelos de la pizarra, y cada
# córner y falta al área (lanzador, banda, rosca, zona, primer contacto, si
# acaba en remate) para el balón parado de El partido. Se guarda solo el
# resumen de cada partido.
_RESUMEN_VERSION = 1
_AEREO_GANADO = ("pass", "shot", "clearance", "miscontrol")


def _zona_de_balon_parado(fin, lado_izquierdo: bool):
    """Dónde cae un balón parado, desde el que ataca: corto, borde, primer palo, centro o segundo palo."""
    if not fin or len(fin) < 2:
        return "desconocida"
    x, y = fin[0], fin[1]
    if x < 102 or y < 18 or y > 62:
        return "corto" if x >= 90 else "fuera"
    if x < 108:
        return "borde"
    # Primer palo: el tercio del área más cercano a la banda desde la que se saca.
    cerca = y < 32.67 if lado_izquierdo else y > 47.33
    lejos = y > 47.33 if lado_izquierdo else y < 32.67
    return "primer_palo" if cerca else "segundo_palo" if lejos else "centro"


def _resumen_de_eventos(eventos):
    por_id = {e.get("id"): e for e in eventos}
    nombre = lambda e: (e.get("player") or {}).get("name")
    equipo = lambda e: (e.get("team") or {}).get("id")
    duelos, balon_parado = [], []
    for i, e in enumerate(eventos):
        tipo = (e.get("type") or {}).get("name")
        if tipo == "Dribble":
            completo = ((e.get("dribble") or {}).get("outcome") or {}).get("name") == "Complete"
            defensor = None
            for rid in e.get("related_events") or []:
                otro = por_id.get(rid)
                if not otro or equipo(otro) == equipo(e):
                    continue
                ot = (otro.get("type") or {}).get("name")
                if ot == "Dribbled Past" or (ot == "Duel" and ((otro.get("duel") or {}).get("type") or {}).get("name") == "Tackle"):
                    defensor = otro
                    break
            if defensor and nombre(e) and nombre(defensor):
                duelos.append({"t": "regate", "a": nombre(e), "ea": equipo(e), "d": nombre(defensor), "ed": equipo(defensor), "gana": bool(completo)})
        elif tipo == "Duel" and ((e.get("duel") or {}).get("type") or {}).get("name") == "Aerial Lost":
            ganador = None
            for rid in e.get("related_events") or []:
                otro = por_id.get(rid)
                if not otro or equipo(otro) == equipo(e):
                    continue
                if any((otro.get(k) or {}).get("aerial_won") for k in _AEREO_GANADO):
                    ganador = otro
                    break
            if ganador and nombre(e) and nombre(ganador):
                duelos.append({"t": "aereo", "a": nombre(ganador), "ea": equipo(ganador), "d": nombre(e), "ed": equipo(e), "gana": True})
        elif tipo == "Pass":
            pase = e.get("pass") or {}
            clase = (pase.get("type") or {}).get("name")
            inicio, fin = e.get("location"), pase.get("end_location")
            al_area = fin and len(fin) >= 2 and fin[0] >= 102 and 18 <= fin[1] <= 62
            if clase != "Corner" and not (clase == "Free Kick" and inicio and inicio[0] >= 60 and al_area):
                continue
            lado_izquierdo = bool(inicio and inicio[1] < 40)
            completo = not pase.get("outcome")
            # Primer contacto: el receptor si el pase llega; si no, el primero que la toca después.
            if completo and pase.get("recipient"):
                contacto, quien = "ataque", (pase.get("recipient") or {}).get("name")
            else:
                contacto, quien = "nadie", None
                for otro in eventos[i + 1:i + 8]:
                    ot = (otro.get("type") or {}).get("name")
                    if ot in ("Clearance", "Goal Keeper", "Interception", "Shot", "Pass", "Ball Recovery", "Duel", "Miscontrol", "Block"):
                        contacto, quien = ("ataque" if equipo(otro) == equipo(e) else "defensa"), nombre(otro)
                        break
            # Si acaba en remate: los tiros del que saca en la misma posesión, a balón parado.
            remates = [o for o in eventos[i + 1:i + 25]
                       if (o.get("type") or {}).get("name") == "Shot" and equipo(o) == equipo(e) and o.get("possession") == e.get("possession")]
            balon_parado.append({
                "clase": "corner" if clase == "Corner" else "falta",
                "equipo": equipo(e), "lanzador": nombre(e),
                "lado": "izquierda" if lado_izquierdo else "derecha",
                "rosca": ((pase.get("technique") or {}).get("name") or "").lower() or None,
                "corto": bool(pase.get("length") is not None and pase.get("length") < 18),
                "zona": _zona_de_balon_parado(fin, lado_izquierdo),
                "contacto": contacto, "quien": quien,
                "remate": bool(remates), "rematador": nombre(remates[0]) if remates else None,
                "xg": round(sum(((o.get("shot") or {}).get("statsbomb_xg") or 0) for o in remates), 3),
                "gol": any(((o.get("shot") or {}).get("outcome") or {}).get("name") == "Goal" for o in remates),
            })
    return {"duelos": duelos, "balonParado": balon_parado}


def _sb_resumen_partido(match_id: int, auth):
    """Duelos y balón parado de un partido; si no están guardados, se bajan sus eventos una vez."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"res-{int(match_id)}.json"
    if ruta.exists():
        try:
            guardado = _json.loads(ruta.read_text(encoding="utf-8"))
            if guardado.get("v") == _RESUMEN_VERSION:
                return guardado
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v8/events/{int(match_id)}", auth=auth, timeout=120)
        if r.status_code != 200:
            return None
        eventos = r.json()
    except Exception:
        return None
    # Ya con los eventos, lo que también sale de ellos se guarda si faltaba.
    if not (_SB_EVENTS_CACHE_DIR / f"f-{int(match_id)}.json").exists():
        _sb_guardar_formaciones(match_id, eventos)
    resumen = {"v": _RESUMEN_VERSION, **_resumen_de_eventos(eventos)}
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps(resumen, ensure_ascii=False))
    except OSError:
        pass
    return resumen


def _resumenes_de_liga(competition_id: int, season_id: int, auth):
    from concurrent.futures import ThreadPoolExecutor
    partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                           f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
    jugados = [p for p in partidos if p.get("home_score") is not None and p.get("away_score") is not None]
    with ThreadPoolExecutor(max_workers=6) as pool:
        resumenes = list(pool.map(lambda p: _sb_resumen_partido(p["match_id"], auth), jugados))
    return jugados, resumenes


@app.get("/api/statsbomb/duel-pairs")
def statsbomb_duel_pairs(competition_id: int, season_id: int):
    """Los duelos de cada partido con sus dos jugadores: regates (quién regatea a quién y si lo completa) y aéreos (quién gana a quién)."""
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    jugados, resumenes = _resumenes_de_liga(competition_id, season_id, auth)
    salida = [{"partido": p.get("match_id"), "fecha": p.get("match_date"), "duelos": r["duelos"]} for p, r in zip(jugados, resumenes) if r]
    return Response(_json.dumps({"partidos": salida, "fallidos": sum(1 for r in resumenes if not r)}, ensure_ascii=False),
                    media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/set-pieces")
def statsbomb_set_pieces(competition_id: int, season_id: int):
    """Cada córner y falta al área de cada partido: quién, desde dónde, cómo, a qué zona, quién toca primero y si acaba en remate."""
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    jugados, resumenes = _resumenes_de_liga(competition_id, season_id, auth)
    salida = []
    for p, r in zip(jugados, resumenes):
        if not r:
            continue
        salida.append({
            "partido": p.get("match_id"), "fecha": p.get("match_date"),
            "local": (p.get("home_team") or {}).get("home_team_id"), "visita": (p.get("away_team") or {}).get("away_team_id"),
            "acciones": r["balonParado"],
        })
    return Response(_json.dumps({"partidos": salida, "fallidos": sum(1 for r in resumenes if not r)}, ensure_ascii=False),
                    media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/team-shape")
def statsbomb_team_shape(competition_id: int, season_id: int):
    """La forma de cada equipo en cada partido jugado de una liga y temporada.

    {"partidos": [{"partido": id, "equipos": {team_id: {...}}}], "con360": n, "fallidos": n}.
    La primera vez baja los eventos (y el 360 si la suscripción lo trae) de
    todos los partidos: varios minutos en una liga entera. Se guarda solo el
    resumen de cada partido, unos cientos de bytes.
    """
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                           f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
    jugados = [p for p in partidos if p.get("home_score") is not None and p.get("away_score") is not None]
    with ThreadPoolExecutor(max_workers=6) as pool:
        formas = list(pool.map(lambda p: _sb_forma_partido(p["match_id"], str(p.get("match_status_360")) == "available", auth), jugados))
    salida, fallidos, con360 = [], 0, 0
    for p, forma in zip(jugados, formas):
        if not forma:
            fallidos += 1
            continue
        if any("lineaReal" in v for v in forma.values()):
            con360 += 1
        salida.append({"partido": p.get("match_id"), "fecha": p.get("match_date"), "equipos": forma})
    return Response(_json.dumps({"partidos": salida, "con360": con360, "fallidos": fallidos}), media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/team-matches")
def statsbomb_team_matches(competition_id: int, season_id: int):
    """Todos los partidos jugados de una liga y temporada, de los dos lados.

    Para cada partido: fecha, jornada, marcador y, por equipo, la formación
    del once inicial, los puestos con que salió (de la alineación) y sus
    estadísticas del partido. Es lo que necesita "El partido" en Estilo de
    juego: cómo sale cada equipo, contra qué dibujo, y qué pasa en sus
    partidos. La primera vez baja las formaciones de los eventos (minutos en
    una liga entera); después todo sale del disco.
    """
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                           f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
    jugados = [p for p in partidos if p.get("home_score") is not None and p.get("away_score") is not None]
    with ThreadPoolExecutor(max_workers=6) as pool:
        stats = list(pool.map(lambda p: _sb_stats_partido(p["match_id"], auth), jugados))
        formaciones = list(pool.map(lambda p: _sb_formaciones_partido(p["match_id"], auth), jugados))
        alineaciones = list(pool.map(lambda p: _sb_alineacion_partido(p["match_id"], auth), jugados))
        titulares = list(pool.map(lambda p: _sb_titulares_partido(p["match_id"], auth), jugados))

    def lado(p, campo, st, fo, al, ti):
        equipo = p.get(f"{campo}_team") or {}
        team_id = equipo.get(f"{campo}_team_id")
        inicio = next((c["formacion"] for c in (fo or {}).get("cambios", []) if c.get("equipo") == team_id and c.get("inicio")), None)
        once = sorted(codigo for codigo, desde, _ in (al or {}).get(team_id, []) if desde == 0)
        return {
            "equipo": team_id,
            "nombre": equipo.get(f"{campo}_team_name"),
            "goles": p.get(f"{campo}_score"),
            "formacion": inicio,
            "cambios": sum(1 for c in (fo or {}).get("cambios", []) if c.get("equipo") == team_id and not c.get("inicio")),
            "once": once,
            "titulares": (ti or {}).get(team_id) or [],
            "stats": (st or {}).get(team_id) or {},
        }

    salida, fallidos = [], 0
    for p, st, fo, al, ti in zip(jugados, stats, formaciones, alineaciones, titulares):
        if not st:
            fallidos += 1
        salida.append({
            "partido": p.get("match_id"),
            "fecha": p.get("match_date"),
            "jornada": p.get("match_week"),
            "local": lado(p, "home", st, fo, al, ti),
            "visita": lado(p, "away", st, fo, al, ti),
        })
    salida.sort(key=lambda x: str(x.get("fecha") or ""))
    # Los que faltan por jugar, para saber quién es el próximo rival.
    pendientes = [{
        "fecha": p.get("match_date"),
        "local": {"equipo": (p.get("home_team") or {}).get("home_team_id"), "nombre": (p.get("home_team") or {}).get("home_team_name")},
        "visita": {"equipo": (p.get("away_team") or {}).get("away_team_id"), "nombre": (p.get("away_team") or {}).get("away_team_name")},
    } for p in partidos if p.get("home_score") is None or p.get("away_score") is None]
    pendientes.sort(key=lambda x: str(x.get("fecha") or ""))
    return Response(_json.dumps({"partidos": salida, "fallidos": fallidos, "pendientes": pendientes}),
                    media_type="application/json", headers=cors_headers())


# ---- Roles en la secuencia ---------------------------------------------------
# Cada vez que un jugador toca el balón dentro de una secuencia de su equipo en
# juego abierto es una intervención, y se le da un solo rol, el primero que
# cumple por este orden. Es una estimación a partir de los eventos: StatsBomb
# no etiqueta roles, así que las reglas están escritas aquí y en la leyenda.
_ROLES_SECUENCIA = ("remate", "iniciador", "vertical", "progresor", "conductor", "apoyo", "enlace", "control")
_JUEGO_ABIERTO = {"Regular Play", "From Counter", "From Keeper"}
_CON_BALON = {"Ball Receipt*", "Carry", "Dribble", "Pass", "Shot", "Ball Recovery", "Interception"}
_ROLES_VERSION = 2


def _a_porteria(p):
    return ((120 - p[0]) ** 2 + (40 - p[1]) ** 2) ** 0.5


def _en_area(p):
    return p[0] >= 102 and 18 <= p[1] <= 62


def _punto(p):
    """Una coordenada usable: dos números, o None.

    StatsBomb trae a veces una coordenada a medias —[None, 40.0]— y restarla
    tumbaba el partido entero con un TypeError: la liga se quedaba sin roles
    en la ficha ampliada. Ahora el evento sin coordenada se ignora y el resto
    del partido cuenta.
    """
    if isinstance(p, (list, tuple)) and len(p) >= 2 and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in p[:2]):
        return (float(p[0]), float(p[1]))
    return None


def _rol_de_intervencion(eventos, primera: bool):
    """El rol de una intervención: los eventos seguidos de un jugador en una secuencia.

    Remate (tira o recibe en el área) > iniciador (arranca la secuencia) >
    vertical (pase largo hacia delante) > progresor (pase completado que
    acerca un 25 % a la portería) > conductor (conducción que gana campo o
    regate completado) > apoyo (recibe un pase que le llega de lado o de
    atrás) > enlace (juega hacia delante) > control (la juega de lado o
    atrás). Si recibe y la pierde sin hacer nada, no cuenta: None.
    """
    recibe = next((e for e in eventos if e["t"] == "Ball Receipt*" and _punto(e.get("l"))), None)
    donde_recibe = _punto(recibe["l"]) if recibe else None
    if any(e["t"] == "Shot" for e in eventos) or (donde_recibe and _en_area(donde_recibe)):
        return "remate"
    if primera:
        return "iniciador"
    pase = next((e for e in reversed(eventos) if e["t"] == "Pass" and _punto(e.get("l")) and _punto(e.get("e"))), None)
    if pase:
        desde, hasta = _punto(pase["l"]), _punto(pase["e"])
        dx = hasta[0] - desde[0]
        largo = ((hasta[0] - desde[0]) ** 2 + (hasta[1] - desde[1]) ** 2) ** 0.5
        if largo >= 30 and dx >= 20:
            return "vertical"
        if not pase.get("o") and dx >= 8 and _a_porteria(hasta) <= 0.75 * _a_porteria(desde):
            return "progresor"
    for e in eventos:
        inicio, fin = _punto(e.get("l")), _punto(e.get("e"))
        if e["t"] == "Carry" and inicio and fin:
            if fin[0] - inicio[0] >= 10 and _a_porteria(fin) <= 0.75 * _a_porteria(inicio):
                return "conductor"
        if e["t"] == "Dribble" and e.get("o") == "Complete":
            return "conductor"
    if not pase:
        return None
    de_donde = _punto(recibe.get("de")) if recibe else None
    if donde_recibe and de_donde and donde_recibe[0] - de_donde[0] <= 2:
        return "apoyo"
    if _punto(pase["e"])[0] - _punto(pase["l"])[0] > 2:
        return "enlace"
    return "control"


def _roles_de_partido(compacto):
    """{jugador: {"equipo": id, "roles": {rol: n}}} de un partido."""
    salida = {}
    secuencia, clave = [], None

    def cerrar():
        intervenciones = []
        for e in secuencia:
            if intervenciones and intervenciones[-1][0] == e["j"]:
                intervenciones[-1][1].append(e)
            else:
                intervenciones.append((e["j"], [e]))
        for i, (jugador, eventos) in enumerate(intervenciones):
            rol = _rol_de_intervencion(eventos, i == 0)
            if rol is None:
                continue
            ficha = salida.setdefault(jugador, {"equipo": eventos[0].get("eq"), "roles": {}})
            ficha["roles"][rol] = ficha["roles"].get(rol, 0) + 1

    for e in compacto.get("eventos", []):
        if e.get("t") not in _CON_BALON or e.get("eq") is None or e.get("eq") != e.get("pq"):
            continue
        if e.get("pp") not in _JUEGO_ABIERTO:
            continue
        actual = (e.get("po"), e.get("pq"))
        if actual != clave:
            if secuencia:
                cerrar()
            secuencia, clave = [], actual
        secuencia.append(e)
    if secuencia:
        cerrar()
    return salida


@app.get("/api/statsbomb/sequence-roles")
def statsbomb_sequence_roles(liga: str, temporada: str):
    """Los roles en la secuencia de todos los jugadores de una liga y temporada.

    Necesita los eventos de todos sus partidos: la primera vez son unos
    minutos; el resultado se guarda un día (tres si la temporada está cerrada).
    """
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    catalogo = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", auth, ttl_seconds=3600)
    comp = next((c for c in catalogo if _sin_tildes(str(c.get("competition_name") or "")) == _sin_tildes(liga)
                 and str(c.get("season_name") or "") == temporada), None)
    if not comp:
        return Response(_json.dumps({"error": f"no encuentro {liga} {temporada} en StatsBomb"}), status_code=404,
                        media_type="application/json", headers=cors_headers())
    cid, sid = comp["competition_id"], comp["season_id"]
    clave_disco = f"roles{_ROLES_VERSION}-{cid}-{sid}"
    guardado = _pool_cache_leer(clave_disco, _POOL_TTL_CERRADA if _temporada_cerrada_sb(cid, sid, auth) else None)
    if guardado is not None:
        return Response(_json.dumps(guardado, ensure_ascii=False), media_type="application/json", headers=cors_headers())

    partidos = _cached_get(f"sb:matches6:{cid}:{sid}", f"https://data.statsbomb.com/api/v6/competitions/{cid}/seasons/{sid}/matches", auth, ttl_seconds=1800)
    jugados = [p for p in partidos if p.get("home_score") is not None]
    with ThreadPoolExecutor(max_workers=6) as pool:
        compactos = list(pool.map(lambda p: _sb_partido_compacto(p["match_id"], auth), jugados))

    total = {}
    for compacto in compactos:
        if not compacto:
            continue
        for jugador, ficha in _roles_de_partido(compacto).items():
            acumulado = total.setdefault(jugador, {"jugador": jugador, "equipo": ficha["equipo"], "roles": {}})
            for rol, n in ficha["roles"].items():
                acumulado["roles"][rol] = acumulado["roles"].get(rol, 0) + n
    equipos = {}
    for p in jugados:
        for lado in ("home_team", "away_team"):
            t = p.get(lado) or {}
            equipos[t.get(f"{lado}_id")] = t.get(f"{lado}_name")
    resultado = {
        "liga": liga, "temporada": temporada, "partidos": len(jugados), "roles": list(_ROLES_SECUENCIA),
        "jugadores": [
            {**ficha, "equipo": equipos.get(ficha["equipo"], ""), "intervenciones": sum(ficha["roles"].values())}
            for ficha in total.values()
        ],
    }
    _pool_cache_escribir(clave_disco, resultado)
    return Response(_json.dumps(resultado, ensure_ascii=False), media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/player-events")
def statsbomb_player_events(liga: str, temporada: str, equipo: str, jugador: str):
    """Los eventos de un jugador en su temporada, y cuántos minutos jugó en cada puesto.

    Recorre los partidos de su equipo; cada partido se baja una vez y se guarda
    recortado en ~/.fos-scouting/sb-events-cache. La primera vez de un equipo
    son un par de minutos; después, un instante.
    """
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    catalogo = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", auth, ttl_seconds=3600)
    comp = next((c for c in catalogo if _sin_tildes(str(c.get("competition_name") or "")) == _sin_tildes(liga)
                 and str(c.get("season_name") or "") == temporada), None)
    if not comp:
        return Response(_json.dumps({"error": f"no encuentro {liga} {temporada} en StatsBomb"}), status_code=404,
                        media_type="application/json", headers=cors_headers())
    cid, sid = comp["competition_id"], comp["season_id"]
    partidos = _cached_get(f"sb:matches6:{cid}:{sid}", f"https://data.statsbomb.com/api/v6/competitions/{cid}/seasons/{sid}/matches", auth, ttl_seconds=1800)
    buscado = _sin_tildes(equipo)
    def es_suyo(nombre):
        n = _sin_tildes(str(nombre or ""))
        return n == buscado or (len(buscado) > 3 and (buscado in n or n in buscado))
    suyos = [p for p in partidos
             if (es_suyo((p.get("home_team") or {}).get("home_team_name")) or es_suyo((p.get("away_team") or {}).get("away_team_name")))
             and p.get("home_score") is not None]
    suyos.sort(key=lambda p: str(p.get("match_date") or ""))

    objetivo = _sin_tildes(jugador)
    apellido = objetivo.split(" ")[-1] if objetivo else ""
    def es_el(nombre):
        n = _sin_tildes(str(nombre or ""))
        return n == objetivo
    def parecido(nombre):
        # Si la base trae el nombre abreviado ("T. Warschewski"), por apellido e inicial.
        n = _sin_tildes(str(nombre or ""))
        return bool(apellido) and n.split(" ")[-1] == apellido and n[:1] == objetivo[:1]

    # StatsBomb tarda entre 2,5 y 16 segundos por partido: uno detrás de otro,
    # los ~30 de una temporada pasaban de cinco minutos. Seis a la vez.
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=6) as pool:
        compactos = list(pool.map(lambda partido: _sb_partido_compacto(partido["match_id"], auth), suyos))

    eventos, posiciones, jugados, dorsal, nombre_sb = [], {}, 0, None, None
    for compacto in compactos:
        if not compacto:
            continue
        alineacion = compacto.get("alineacion", {})
        nombre = next((n for n in alineacion if es_el(n)), None) or next((n for n in alineacion if parecido(n)), None)
        if not nombre:
            continue
        ficha = alineacion[nombre]
        if not es_suyo(ficha.get("equipo")):
            continue
        minutos_partido = 0.0
        for tramo in ficha.get("pos") or []:
            desde = _reloj(tramo.get("from")) or 0.0
            hasta = _reloj(tramo.get("to")) if tramo.get("to") else compacto.get("fin", 90)
            minutos = max(0.0, (hasta or 0) - desde)
            codigo = _SB_POS_ALINEACION.get(tramo.get("position"), tramo.get("position") or "")
            posiciones[codigo] = posiciones.get(codigo, 0) + minutos
            minutos_partido += minutos
        if minutos_partido <= 0:
            continue
        jugados += 1
        dorsal = dorsal or ficha.get("dorsal")
        nombre_sb = nombre_sb or nombre
        eventos.extend(e for e in compacto.get("eventos", []) if e.get("j") == nombre)

    return Response(_json.dumps({
        "jugador": nombre_sb or jugador,
        "partidos": jugados,
        "partidosEquipo": len(suyos),
        "dorsal": dorsal,
        "posiciones": {codigo: round(minutos, 1) for codigo, minutos in sorted(posiciones.items(), key=lambda x: -x[1])},
        "eventos": eventos,
    }, ensure_ascii=False), media_type="application/json", headers=cors_headers())


# ---- Flujo de posesión --------------------------------------------------------
# Las rutas habituales de cada equipo, dibujadas como un mapa de viento (la
# idea es el blueprint "possession flow" de opengoalapp/football-blueprints).
# Cada pase y cada conducción del equipo con el balón se reparte por una
# rejilla de la cancha, celda a celda y por dirección; en cada celda se guarda
# además cuánto recorrió el balón y en cuánto tiempo. Con eso la página
# construye las corrientes y su velocidad (lib/flujoPosesion.ts).
# 1: tramos [equipo, x, y, xf, yf, segundos] de pases y conducciones.
_FLUJO_VERSION = 1
_FLUJO_CELDA = 2.0  # en unidades de StatsBomb: 120 × 80 → 60 × 40 celdas
_FLUJO_COLS, _FLUJO_FILAS = 60, 40
_FLUJO_DIRECCIONES = 16
# Cada cuánto se mide el balón a lo largo de su recorrido: la mitad de una
# celda, para que ninguna que cruce quede sin contar.
_FLUJO_PASO = 1.0
# Los saques de esquina y de centro salen siempre del mismo sitio y hacia
# donde manda el reglamento: dibujarían corrientes que el equipo no elige.
_FLUJO_SIN_PASE = {"Corner", "Kick Off"}


def _flujo_extraer(eventos):
    """Pases y conducciones del equipo que tiene el balón: [[equipo, x, y, xf, yf, segundos], ...].

    Las coordenadas de StatsBomb ya vienen con cada equipo atacando hacia
    x = 120, así que todos los equipos se dibujan de izquierda a derecha sin
    voltear nada.
    """
    tramos = []
    for e in eventos:
        tipo = (e.get("type") or {}).get("name")
        if tipo not in ("Pass", "Carry"):
            continue
        equipo = (e.get("team") or {}).get("id")
        if equipo is None or equipo != (e.get("possession_team") or {}).get("id"):
            continue
        if tipo == "Pass":
            pase = e.get("pass") or {}
            if (pase.get("type") or {}).get("name") in _FLUJO_SIN_PASE:
                continue
            fin = pase.get("end_location")
        else:
            fin = (e.get("carry") or {}).get("end_location")
        inicio = e.get("location")
        if not inicio or not fin or len(inicio) < 2 or len(fin) < 2:
            continue
        duracion = e.get("duration")
        tramos.append([equipo, round(inicio[0], 1), round(inicio[1], 1), round(fin[0], 1), round(fin[1], 1),
                       round(duracion, 2) if isinstance(duracion, (int, float)) else None])
    return tramos


def _sb_guardar_flujo(match_id: int, eventos):
    import json as _json
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(_SB_EVENTS_CACHE_DIR / f"pf-{int(match_id)}.json",
                          _json.dumps({"v": _FLUJO_VERSION, "tramos": _flujo_extraer(eventos)}))
    except OSError:
        pass


def _sb_flujo_partido(match_id: int, auth):
    """Los tramos de un partido; si no están guardados, se bajan sus eventos una vez."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"pf-{int(match_id)}.json"
    if ruta.exists():
        try:
            guardado = _json.loads(ruta.read_text(encoding="utf-8"))
            if guardado.get("v") == _FLUJO_VERSION:
                return guardado.get("tramos") or []
        except Exception:
            pass
    try:
        r = _requests.get(f"https://data.statsbomb.com/api/v8/events/{int(match_id)}", auth=auth, timeout=120)
        if r.status_code != 200:
            return None
        eventos = r.json()
    except Exception:
        return None
    _sb_guardar_formaciones(match_id, eventos)
    _sb_guardar_flujo(match_id, eventos)
    return _flujo_extraer(eventos)


def _flujo_rasterizar(tramos):
    """Una temporada de un equipo, repartida por la rejilla.

    flujo: por celda y dirección, cuánto recorrió el balón por ella. Se mide a
    lo largo del recorrido —un pase largo suma un poco en cada celda que
    cruza, no todo en la de salida—, que es lo que dice por dónde pasa de
    verdad el balón y evita que un envío largo inunde una zona por ser largo.

    recorrido y tiempo: por celda, distancia y segundos del balón en ella, de
    los tramos con duración. La velocidad de la zona es su cociente. Una
    conducción casi parada suma segundos y ninguna distancia: la zona donde el
    equipo pausa la jugada sale lenta, que es lo que tiene que decir.
    """
    import math as _math
    cols, filas, dirs = _FLUJO_COLS, _FLUJO_FILAS, _FLUJO_DIRECCIONES
    flujo = [0.0] * (cols * filas * dirs)
    recorrido = [0.0] * (cols * filas)
    tiempo = [0.0] * (cols * filas)
    sector = 2 * _math.pi / dirs

    def celda(x, y):
        c = min(cols - 1, max(0, int(x / _FLUJO_CELDA)))
        f = min(filas - 1, max(0, int(y / _FLUJO_CELDA)))
        return f * cols + c

    for _, x, y, xf, yf, segundos in tramos:
        dx, dy = xf - x, yf - y
        largo = _math.hypot(dx, dy)
        # Una duración absurda —cero, más de 20 s, o un balón a más de 45
        # unidades por segundo— no entra en la velocidad, pero el tramo sí
        # cuenta como ruta.
        con_tiempo = isinstance(segundos, (int, float)) and 0 < segundos <= 20 and largo / segundos <= 45
        if largo < 0.5:
            if con_tiempo:
                tiempo[celda(x, y)] += segundos
            continue
        d = int(round(_math.atan2(dy, dx) / sector)) % dirs
        n = max(1, _math.ceil(largo / _FLUJO_PASO))
        paso = largo / n
        dt = segundos / n if con_tiempo else 0.0
        for k in range(n):
            avance = (k + 0.5) / n
            c = celda(x + dx * avance, y + dy * avance)
            flujo[c * dirs + d] += paso
            if con_tiempo:
                recorrido[c] += paso
                tiempo[c] += dt
    # Con un decimal: redondear a enteros inflaba el total ~1 %, porque la
    # mayoría de casillas suman fracciones de unidad. Los ceros van sin
    # decimales para que el JSON no crezca por nada.
    def compacto(v):
        r = round(v, 1)
        return int(r) if r == int(r) else r

    return {
        "flujo": [compacto(v) for v in flujo],
        "recorrido": [compacto(v) for v in recorrido],
        "tiempo": [compacto(v) for v in tiempo],
    }


def _flujo_de_liga(jugados, por_partido):
    """Los equipos de la liga con su rejilla, a partir de los partidos y sus tramos."""
    nombres, tramos, partidos = {}, {}, {}
    for partido, lista in zip(jugados, por_partido):
        if lista is None:
            continue
        for lado in ("home_team", "away_team"):
            equipo = partido.get(lado) or {}
            ident = equipo.get(f"{lado}_id")
            if ident is None:
                continue
            nombres[ident] = equipo.get(f"{lado}_name") or str(ident)
            partidos[ident] = partidos.get(ident, 0) + 1
        for tramo in lista:
            tramos.setdefault(tramo[0], []).append(tramo)
    equipos = [
        {"equipo": ident, "nombre": nombres.get(ident, str(ident)), "partidos": partidos[ident],
         "tramos": len(tramos.get(ident, [])), **_flujo_rasterizar(tramos.get(ident, []))}
        for ident in partidos
    ]
    return sorted(equipos, key=lambda e: _sin_tildes(e["nombre"]))


import threading as _threading_flujo  # noqa: E402
import time as _time_flujo  # noqa: E402

# Lo que se está calculando, por liga y temporada. La primera vez una liga
# tarda minutos —en la MLS, unos quinientos partidos de eventos—, más de lo
# que conviene tener una petición abierta: el navegador puede cortarla y el
# usuario no ve nada. Se calcula en un hilo y la página pregunta cada pocos
# segundos cuánto falta. Si cierra la pestaña, el cálculo sigue y queda en el
# disco para la próxima vez.
_FLUJO_TRABAJOS: dict = {}
_FLUJO_CANDADO = _threading_flujo.Lock()
# Un resultado con partidos que no bajaron no se guarda en el disco; se
# queda aquí un rato para que lo reciba quien lo esperaba.
_FLUJO_RESULTADO_VIGENCIA = 600


def _flujo_calcular(trabajo, competition_id: int, season_id: int, auth):
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    try:
        try:
            partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                                   f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
        except Exception as error:
            raise RuntimeError(f"StatsBomb no devolvió los partidos de esta temporada ({error}).") from error
        jugados = [p for p in partidos if p.get("home_score") is not None]
        trabajo["total"] = len(jugados)

        def uno(partido):
            tramos = _sb_flujo_partido(partido["match_id"], auth)
            with _FLUJO_CANDADO:
                trabajo["hechos"] += 1
            return tramos

        with ThreadPoolExecutor(max_workers=6) as pool:
            por_partido = list(pool.map(uno, jugados))

        liga, temporada = "", ""
        try:
            catalogo = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", auth, ttl_seconds=3600)
            comp = next((c for c in catalogo if c.get("competition_id") == competition_id and c.get("season_id") == season_id), {})
            liga, temporada = str(comp.get("competition_name") or ""), str(comp.get("season_name") or "")
        except Exception:
            pass
        fallidos = sum(1 for lista in por_partido if lista is None)
        resultado = {
            "liga": liga, "temporada": temporada,
            "partidos": len(jugados) - fallidos, "fallidos": fallidos,
            "celda": _FLUJO_CELDA, "cols": _FLUJO_COLS, "filas": _FLUJO_FILAS, "direcciones": _FLUJO_DIRECCIONES,
            "equipos": _flujo_de_liga(jugados, por_partido),
        }
        # Con partidos que no bajaron no se guarda: mañana saldría igual de cojo.
        if resultado["equipos"] and not fallidos:
            _pool_cache_escribir(trabajo["clave"], resultado)
        trabajo["resultado"] = _json.dumps(resultado, ensure_ascii=False)
    except Exception as error:
        trabajo["error"] = str(error) if isinstance(error, RuntimeError) else f"No se pudo calcular el flujo ({error})."
    finally:
        trabajo["fin"] = _time_flujo.time()
        trabajo["listo"].set()


@app.get("/api/statsbomb/possession-flow")
def statsbomb_possession_flow(competition_id: int, season_id: int, avance: int = 0):
    """El flujo de posesión de todos los equipos de una liga y temporada.

    Van todos juntos porque la escala es de la liga: qué cuenta como ruta
    concurrida se decide contra todos los equipos, y así una línea gruesa
    significa lo mismo en las dos canchas. La primera vez hay que bajar los
    eventos de cada partido (unos minutos); después salen del disco, y el
    resultado se guarda un día (tres si la temporada está cerrada).

    Con avance=1, si no está guardado responde 202 con el avance —{"hechos",
    "total"}— y lo calcula aparte; la página vuelve a preguntar hasta recibir
    el 200. Sin él espera al resultado, como hacía antes: así una página
    publicada anterior al 202 no recibe algo que no entiende.
    """
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    clave_disco = f"flujo{_FLUJO_VERSION}-{competition_id}-{season_id}"
    guardado = _pool_cache_leer(clave_disco, _POOL_TTL_CERRADA if _temporada_cerrada_sb(competition_id, season_id, auth) else None)
    if guardado is not None:
        return Response(_json.dumps(guardado, ensure_ascii=False), media_type="application/json", headers=cors_headers())

    with _FLUJO_CANDADO:
        trabajo = _FLUJO_TRABAJOS.get(clave_disco)
        if trabajo and trabajo.get("fin") and _time_flujo.time() - trabajo["fin"] > _FLUJO_RESULTADO_VIGENCIA:
            trabajo = None
        if trabajo is None:
            trabajo = {"clave": clave_disco, "hechos": 0, "total": None, "inicio": _time_flujo.time(), "listo": _threading_flujo.Event()}
            _FLUJO_TRABAJOS[clave_disco] = trabajo
            _threading_flujo.Thread(target=_flujo_calcular, args=(trabajo, competition_id, season_id, auth),
                             name=f"flujo-{competition_id}-{season_id}", daemon=True).start()
        hechos, total = trabajo["hechos"], trabajo["total"]

    if not avance:
        trabajo["listo"].wait()
    if trabajo.get("resultado"):
        return Response(trabajo["resultado"], media_type="application/json", headers=cors_headers())
    if trabajo.get("error"):
        # Se entrega una vez; el siguiente intento empieza de nuevo.
        with _FLUJO_CANDADO:
            if _FLUJO_TRABAJOS.get(clave_disco) is trabajo:
                del _FLUJO_TRABAJOS[clave_disco]
        return Response(_json.dumps({"error": trabajo["error"]}, ensure_ascii=False),
                        status_code=502, media_type="application/json", headers=cors_headers())
    return Response(_json.dumps({"hechos": hechos, "total": total, "segundos": round(_time_flujo.time() - trabajo["inicio"])}),
                    status_code=202, media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/player-match-stats")
def statsbomb_player_match_stats(match_id: int):
    """Las estadísticas de cada jugador en un partido (StatsBomb v4), en bruto."""
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    try:
        data = _cached_get(f"sb:pms4:{int(match_id)}", f"https://data.statsbomb.com/api/v4/matches/{int(match_id)}/player-stats", auth, ttl_seconds=86400)
    except Exception as error:
        return Response(_json.dumps({"error": str(error)[:300]}), status_code=502, media_type="application/json", headers=cors_headers())
    return Response(_json.dumps(data), media_type="application/json", headers=cors_headers())


def _sb_jugadores_partido(match_id: int, auth):
    """Las estadísticas de los jugadores de un partido (v4), del disco si ya se bajaron."""
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"pms-{int(match_id)}.json"
    if ruta.exists():
        try:
            return _json.loads(ruta.read_text(encoding="utf-8"))
        except Exception:
            pass
    r = _requests.get(f"https://data.statsbomb.com/api/v4/matches/{int(match_id)}/player-stats", auth=auth, timeout=60)
    r.raise_for_status()
    datos = r.json()
    _escribir_atomico(ruta, _json.dumps(datos))
    return datos


# Las razones de la temporada que se rehacen sumando sus partes partido a
# partido (y no promediando la razón de cada partido, que pesaría igual un
# partido de 10 minutos que uno de 90).
_SB_RAZONES = {
    "player_season_passing_ratio": ("player_match_successful_passes", "player_match_passes"),
    "player_season_aerial_ratio": ("player_match_successful_aerials", "player_match_aerials"),
    "player_season_crossing_ratio": ("player_match_successful_crosses", "player_match_crosses"),
    "player_season_long_ball_ratio": ("player_match_successful_long_balls", "player_match_long_balls"),
    "player_season_np_xg_per_shot": ("player_match_np_xg", "player_match_np_shots"),
    "player_season_conversion_ratio": ("player_match_np_goals", "player_match_np_shots"),
}
# Lo que en la temporada es por 90 y en el partido se escribe distinto.
_SB_SUMAS = {
    "player_season_tackles_and_interceptions_90": ("player_match_tackles", "player_match_interceptions"),
}


def _sb_tramos(posiciones):
    """Los tramos de una alineación v4: [[código, desde, hasta|None], ...] en minutos de partido."""
    tramos = []
    for tramo in posiciones or []:
        nombre = tramo.get("position")
        if not nombre:
            continue
        desde = _reloj(tramo.get("from")) or 0.0
        hasta = _reloj(tramo.get("to")) if tramo.get("to") else None
        tramos.append([_SB_POS_ALINEACION.get(nombre, nombre), round(desde, 2), None if hasta is None else round(hasta, 2)])
    return tramos


def _sb_puestos_partido(match_id: int, auth):
    """Los puestos de cada jugador en un partido: {nombre: tramos}, del disco si están.

    Sale de las alineaciones v4. Si el partido ya se bajó para la Ficha
    ampliada (m-{id}.json), se usa su alineación y no se pide nada.
    """
    import json as _json
    ruta = _SB_EVENTS_CACHE_DIR / f"lp-{int(match_id)}.json"
    if ruta.exists():
        try:
            return _json.loads(ruta.read_text(encoding="utf-8"))
        except Exception:
            pass
    salida = {}
    compacto = _SB_EVENTS_CACHE_DIR / f"m-{int(match_id)}.json"
    if compacto.exists():
        try:
            alineacion = _json.loads(compacto.read_text(encoding="utf-8")).get("alineacion") or {}
            salida = {nombre: _sb_tramos(j.get("pos")) for nombre, j in alineacion.items()}
        except Exception:
            salida = {}
    if not salida:
        r = _requests.get(f"https://data.statsbomb.com/api/v4/lineups/{int(match_id)}", auth=auth, timeout=60)
        r.raise_for_status()
        for equipo in r.json() if isinstance(r.json(), list) else []:
            for j in equipo.get("lineup", []):
                if j.get("positions"):
                    salida[j.get("player_name")] = _sb_tramos(j.get("positions"))
    try:
        _SB_EVENTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(ruta, _json.dumps(salida))
    except OSError:
        pass
    return salida


def _sb_puestos_con_minutos(tramos, minutos: float):
    """Cada puesto que ocupó en el partido, con sus minutos, de más a menos.

    El último tramo no trae final: dura hasta completar sus minutos. Los
    minutos de cada tramo se escalan a los de StatsBomb para que sumen igual.
    """
    if not tramos or minutos <= 0:
        return []
    inicio = min(t[1] for t in tramos)
    por_puesto = {}
    for codigo, desde, hasta in tramos:
        final = hasta if hasta is not None else max(desde, inicio + minutos)
        por_puesto[codigo] = por_puesto.get(codigo, 0.0) + max(0.0, final - desde)
    total = sum(por_puesto.values())
    if total <= 0:
        return [{"puesto": tramos[0][0], "minutos": round(minutos)}]
    lista = [{"puesto": codigo, "minutos": round(dur / total * minutos)} for codigo, dur in por_puesto.items()]
    return sorted([p for p in lista if p["minutos"] > 0] or lista[:1], key=lambda p: -p["minutos"])


def _sb_forma_fila(partidos):
    """Las columnas de la base (las de _SB_METRICS) con lo de unos partidos.

    Por 90: suma de los partidos / minutos * 90. Razones: suma de partes. Lo
    que no tiene equivalente por partido (los ajustados por posesión, algunas
    proporciones) se queda fuera: mejor un hueco que un número inventado.
    """
    minutos = sum(float(p.get("player_match_minutes") or 0) for p in partidos)
    if minutos <= 0:
        return {}, 0
    suma = lambda campo: sum(float(p.get(campo) or 0) for p in partidos)
    tiene = lambda campo: any(campo in p for p in partidos)
    fila = {}
    for columna, (campo, factor) in _SB_METRICS.items():
        valor = None
        if campo in _SB_RAZONES:
            arriba, abajo = _SB_RAZONES[campo]
            if tiene(arriba) and tiene(abajo) and suma(abajo) > 0:
                valor = suma(arriba) / suma(abajo)
        elif campo in _SB_SUMAS:
            partes = _SB_SUMAS[campo]
            if all(tiene(parte) for parte in partes):
                valor = sum(suma(parte) for parte in partes) / minutos * 90
        elif campo.endswith("_90"):
            del_partido = "player_match_" + campo[len("player_season_"):-3]
            if tiene(del_partido):
                valor = suma(del_partido) / minutos * 90
        if valor is not None:
            fila[columna] = round(valor * factor, 4)
    return fila, minutos


@app.get("/api/statsbomb/forma")
def statsbomb_forma(competition_id: int, season_id: int, equipo: str, jugador: str, n: int = 5):
    """La forma de un jugador: sus últimos `n` partidos jugados con su club.

    Recorre los partidos de su equipo del más reciente hacia atrás, y se
    queda con los `n` en que jugó. Devuelve esos partidos y su fila con las
    columnas de la base, para medirla contra su cohorte de la temporada.
    """
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    n = max(1, min(int(n), 15))
    norm = lambda texto: _sin_tildes(str(texto or "")).lower().strip()
    partidos = _cached_get(f"sb:matches6:{competition_id}:{season_id}",
                           f"https://data.statsbomb.com/api/v6/competitions/{competition_id}/seasons/{season_id}/matches", auth, ttl_seconds=1800)
    suyos = []
    for p in partidos:
        if p.get("home_score") is None or p.get("away_score") is None:
            continue
        local = (p.get("home_team") or {}).get("home_team_name")
        visita = (p.get("away_team") or {}).get("away_team_name")
        if norm(equipo) in (norm(local), norm(visita)):
            suyos.append((str(p.get("match_date") or ""), p, local if norm(visita) == norm(equipo) else visita))
    # El marcador desde su equipo: goles a favor y en contra.
    def marcador(p):
        en_casa = norm((p.get("home_team") or {}).get("home_team_name")) == norm(equipo)
        casa, fuera = int(p.get("home_score") or 0), int(p.get("away_score") or 0)
        return (casa, fuera) if en_casa else (fuera, casa)
    suyos.sort(key=lambda x: x[0], reverse=True)
    jugados, lista = [], []
    # Se le reconoce por su id en cuanto aparece una vez: por nombre exacto o,
    # si en sus partidos lo escriben distinto, por uno que case en su equipo.
    id_jugador = None
    for fecha, p, rival in suyos:
        try:
            filas = _sb_jugadores_partido(p["match_id"], auth)
        except Exception:
            continue
        if id_jugador is None:
            candidatos = [f for f in filas if norm(f.get("player_name")) == norm(jugador)] or [
                f for f in filas if norm(f.get("team_name")) == norm(equipo) and _mismo_jugador(f.get("player_name"), jugador)]
            ids = {f.get("player_id") for f in candidatos}
            if len(ids) == 1 and None not in ids:
                id_jugador = ids.pop()
        es_el = (lambda f: f.get("player_id") == id_jugador) if id_jugador is not None else (lambda f: norm(f.get("player_name")) == norm(jugador))
        suya = next((f for f in filas if es_el(f) and float(f.get("player_match_minutes") or 0) > 0), None)
        if not suya:
            continue
        jugados.append(suya)
        minutos_partido = float(suya.get("player_match_minutes") or 0)
        try:
            puestos_partido = _sb_puestos_partido(p["match_id"], auth)
            tramos = puestos_partido.get(suya.get("player_name")) or next(
                (t for nombre, t in puestos_partido.items() if _mismo_jugador(nombre, suya.get("player_name")) or _mismo_jugador(nombre, jugador)), [])
            puestos = _sb_puestos_con_minutos(tramos, minutos_partido)
        except Exception:
            puestos = []
        favor, contra = marcador(p)
        # Su fila con solo ese partido: la ficha mide con ella el índice de cada partido.
        lista.append({"partido": p["match_id"], "fecha": fecha, "rival": rival, "minutos": round(minutos_partido), "puestos": puestos,
                      "gf": favor, "gc": contra, "fila": _sb_forma_fila([suya])[0]})
        if len(jugados) >= n:
            break
    fila, minutos = _sb_forma_fila(jugados)
    return Response(_json.dumps({"partidos": lista, "minutos": round(minutos), "fila": fila, "del_equipo": len(suyos)}),
                    media_type="application/json", headers=cors_headers())


@app.get("/api/statsbomb/player-stats")
def statsbomb_player_stats(competition_id: int, season_id: int):
    import json as _json
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    rows, del_disco = _sb_filas_de_jugadores(competition_id, season_id, auth)
    cuerpo = {"rows": rows, "provider": "statsbomb", **({"cache": "disco"} if del_disco else {})}
    return Response(_json.dumps(cuerpo), media_type="application/json", headers=cors_headers())


def _sb_filas_de_jugadores(competition_id: int, season_id: int, auth):
    """Las filas de jugadores de una liga y temporada, con las columnas de la base. Del disco si están."""
    clave_disco = f"sb3-{competition_id}-{season_id}"
    guardadas = _pool_cache_leer(
        clave_disco,
        _POOL_TTL_CERRADA if _temporada_cerrada_sb(competition_id, season_id, auth) else None,
    )
    if guardadas is not None:
        return guardadas, True
    url = f"https://data.statsbomb.com/api/v2/competitions/{competition_id}/seasons/{season_id}/player-stats"
    data = _cached_get(f"sb:{competition_id}:{season_id}", url, auth)
    # La nacionalidad llega como número; el nombre sale de los lineups.
    vistos = {int(p["country_id"]) for p in data if isinstance(p.get("country_id"), int)}
    paises = _paises_cargar()
    paises = _paises_completar(competition_id, season_id, auth, vistos - set(paises))
    rows = []
    for p in data:
        row = {
            "Player": p.get("player_name", ""),
            "Team": p.get("team_name", ""),
            "Position": _SB_POSITIONS.get(p.get("primary_position") or "", p.get("primary_position") or ""),
            "Age": _age_from_birth(p.get("birth_date") or ""),
            "Birth date": p.get("birth_date") or "",
            "Minutes played": round(p.get("player_season_minutes") or 0),
            "Matches played": p.get("player_season_appearances") or 0,
            # Mismo nombre de columna que usa Wyscout, para que el filtro de
            # pasaporte funcione igual venga de donde venga la base.
            "Passport country": paises.get(int(p["country_id"]), "") if isinstance(p.get("country_id"), int) else "",
        }
        # StatsBomb entrega tasas por 90; los contadores de la tarjeta usan
        # totales, así que se reconstruyen desde minutos jugados.
        minutes = p.get("player_season_minutes") or 0
        for total_col, rate_field in (("Goals", "player_season_goals_90"), ("Assists", "player_season_assists_90")):
            rate = p.get(rate_field)
            row[total_col] = round(rate * minutes / 90) if isinstance(rate, (int, float)) else ""
        for column, (field, factor) in _SB_METRICS.items():
            value = p.get(field)
            row[column] = round(value * factor, 4) if isinstance(value, (int, float)) else ""
        rows.append(row)
    _pool_cache_escribir(clave_disco, rows)
    return rows, False


# Por competición y temporada: (nombre normalizado, nacimiento, club, minutos, partidos) de cada jugador.
_DONDE_INDICE: dict = {}


@app.get("/api/statsbomb/donde-aparece")
def statsbomb_donde_aparece(jugador: str, nacimiento: str = ""):
    """En qué competiciones y temporadas del catálogo aparece un jugador.

    Mira TODO el catálogo de la suscripción, no solo lo cargado: así, al
    elegir a alguien, se sabe qué ligas suyas faltan por cargar. La primera
    vez baja las que no estén en disco (de cuatro en cuatro); después cada
    liga queda en memoria y la respuesta es inmediata.
    """
    import json as _json
    from concurrent.futures import ThreadPoolExecutor
    auth = _statsbomb_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    norm = lambda texto: _sin_tildes(str(texto or "")).lower().strip()
    catalogo = _cached_get("sb:comps", "https://data.statsbomb.com/api/v4/competitions", auth, ttl_seconds=3600)
    comps = [c for c in catalogo if c.get("match_available") and not _es_femenina(c)]

    def indice(c):
        clave = f"{c.get('competition_id')}-{c.get('season_id')}"
        if clave not in _DONDE_INDICE:
            try:
                filas, _ = _sb_filas_de_jugadores(int(c["competition_id"]), int(c["season_id"]), auth)
            except Exception:
                return c, []
            _DONDE_INDICE[clave] = [(norm(f.get("Player")), str(f.get("Birth date") or ""), f.get("Team") or "", f.get("Minutes played") or 0, f.get("Matches played") or 0) for f in filas]
        return c, _DONDE_INDICE[clave]

    with ThreadPoolExecutor(max_workers=4) as pool:
        todas = list(pool.map(indice, comps))
    buscado = norm(jugador)
    salida = []
    for c, filas in todas:
        for nombre, nacido, equipo, minutos, partidos in filas:
            if nombre != buscado or (nacimiento and nacido and nacido != nacimiento):
                continue
            salida.append({
                "competition_id": c.get("competition_id"), "season_id": c.get("season_id"),
                "name": c.get("competition_name"), "season": c.get("season_name"), "country": c.get("country_name"),
                "equipo": equipo, "minutos": minutos, "partidos": partidos,
            })
    salida.sort(key=lambda x: (str(x["season"]), str(x["name"])), reverse=True)
    return Response(_json.dumps({"apariciones": salida, "revisadas": len(comps)}), media_type="application/json", headers=cors_headers())


# --- Perfiles SkillCorner (cheat sheet del director de scouting) ---
# Físico: claves candidatas contra /api/physical/ (group_by=player,team,season,
# average_per=p90, data_version=3; agosto 2026).
_SC_METRICS = {
    "PSV-99 (SC)": ["psv99", "psv_99"],
    "HSR distance (SC)": ["hsr_distance_full_all_p90", "hsr_distance_full_all"],
    "Meters per minute (SC)": ["total_metersperminute_full_all", "total_metersperminute_full_all_p90"],
    "Time to sprint post COD (SC)": ["timetosprintpostcod_top3", "timetosprintpostcod"],
    # El arquetipo de central físico se sostiene en cuánto tarda en alcanzar
    # el sprint y en cuántas aceleraciones explosivas hace: no basta la
    # velocidad punta, que un central rara vez llega a usar entera.
    "Time to sprint (SC)": ["timetosprint_top3", "timetosprint"],
    "Explosive accels to sprint (SC)": ["explacceltosprint_count_full_all_p90", "explacceltosprint_count_full_all"],
    "Sprints (SC)": ["sprint_count_full_all_p90", "sprint_count_full_all"],
    "Changes of direction (SC)": ["cod_count_full_all_p90", "cod_count_full_all"],
    "High decelerations (SC)": ["highdecel_count_full_all_p90", "highdecel_count_full_all"],
}

# Game intelligence: columna → (ruta, campos que se suman, modo).
# modo "raw" deja el valor tal cual (porcentajes, promedios); modo "p30"
# normaliza volúmenes a 30 minutos de posesión efectiva: campo/minutes_tip*30.
_SC_GI_ROUTES = {
    "passes": "in_possession/passes",
    "passing_options": "in_possession/passing_options",
    "player_possessions": "in_possession/player_possessions",
    "on_ball_engagements": "out_of_possession/on_ball_engagements",
    "off_ball_runs": "in_possession/off_ball_runs",
}
_SC_GI = {
    "Pass completion % (SC)": ("passes", ["pass_pct_completed"], "raw"),
    "Linebreak passes P30 (SC)": ("passes", ["pass_count_linebreak_completed"], "p30"),
    "Avg xPass attempted (SC)": ("passes", ["pass_avgxpass_attempted"], "raw"),
    "Passes to runs P30 (SC)": ("passes", ["pass_count_torun_completed"], "p30"),
    "Wide options P30 (SC)": ("passing_options", ["optionoffered_count_wide"], "p30"),
    "Linebreak options P30 (SC)": ("passing_options", ["optionoffered_count_linebreak"], "p30"),
    "Box options P30 (SC)": ("passing_options", ["optionoffered_count_penaltyarea"], "p30"),
    "Retention under pressure % (SC)": ("player_possessions", ["reception_pct_intensepressure_tightspace_retained"], "raw"),
    "Forward long carries P30 (SC)": ("player_possessions", ["longcarry_count_forwardtrajectory"], "p30"),
    "Direct regain % (SC)": ("on_ball_engagements", ["onballengagement_pct_directregain"], "raw"),
    "Beaten in duel % (SC)": ("on_ball_engagements", ["onballengagement_pct_beatenbymovement", "onballengagement_pct_beatenbypossession"], "raw"),
    "Overlap underlap runs P30 (SC)": ("off_ball_runs", ["overlaprun_count", "underlaprun_count"], "p30"),
    "Off ball runs P30 (SC)": ("off_ball_runs", ["offballrun_count"], "p30"),
    "Pulling wide runs P30 (SC)": ("off_ball_runs", ["pullingwiderun_count"], "p30"),
    "Runs in behind P30 (SC)": ("off_ball_runs", ["behindrun_count"], "p30"),
    "Dangerous runs behind P30 (SC)": ("off_ball_runs", ["behindrun_count_dangerous"], "p30"),
    "Runs received P30 (SC)": ("off_ball_runs", ["offballrun_count_received"], "p30"),
    # Embudo de la ruptura a la espalda: hechas → peligrosas → buscadas →
    # recibidas → remate. Separa lo que hace el jugador de lo que hace su
    # equipo con él, que es la lectura de contexto que pide el scouting.
    "Behind targeted P30 (SC)": ("off_ball_runs", ["behindrun_count_targeted"], "p30"),
    "Behind received P30 (SC)": ("off_ball_runs", ["behindrun_count_received"], "p30"),
    "Behind shot within 10s P30 (SC)": ("off_ball_runs", ["behindrun_count_shotwithin10s"], "p30"),
    # Familia de presión: es el eje de cinco de los "metric explainer" de
    # SkillCorner —atraer presión, escaparla, progresar bajo ella, crear
    # peligro bajo ella y retener en espacio reducido—. Nombres verificados
    # contra la API, no inferidos.
    "Drawing pressure P30 (SC)": ("player_possessions", ["possession_count_drawnpressure"], "p30"),
    "Drawing pressure retained % (SC)": ("player_possessions", ["possession_pct_drawnpressure_retained"], "raw"),
    "Escaped pressure P30 (SC)": ("player_possessions", ["possession_count_escapedpressure"], "p30"),
    "Progressive under pressure P30 (SC)": ("player_possessions", ["possession_count_intensepressure_progressed"], "p30"),
    "Dangerous under pressure P30 (SC)": ("player_possessions", ["possession_count_intensepressure_dangercreated"], "p30"),
    "Receptions under pressure P30 (SC)": ("player_possessions", ["reception_count_intensepressure"], "p30"),
    "Tight space retained P30 (SC)": ("player_possessions", ["reception_count_intensepressure_tightspace_retained"], "p30"),
    "Options inside shape P30 (SC)": ("passing_options", ["optionoffered_count_insidedefensiveshape"], "p30"),
    "Options outside shape P30 (SC)": ("passing_options", ["optionoffered_count_outsidedefensiveshape"], "p30"),
    # ---- Duelo defensivo -------------------------------------------------
    # Treinta y siete métricas de on_ball_engagements estaban sin leer, y son
    # las que sostienen los perfiles de central y lateral: sin ellas, un
    # defensor solo se describía por lo que hace con el balón.
    "Danger mitigated % (SC)": ("on_ball_engagements", ["onballengagement_pct_dangermitigated"], "raw"),
    "Forced backward % (SC)": ("on_ball_engagements", ["onballengagement_pct_forcedbackward"], "raw"),
    "Direct disruption % (SC)": ("on_ball_engagements", ["onballengagement_pct_directdisruption"], "raw"),
    "Linebreak affected % (SC)": ("on_ball_engagements", ["onballengagement_pct_linebreakaffected"], "raw"),
    "Defensive duels P30 (SC)": ("on_ball_engagements", ["onballengagement_count"], "p30"),
    "Intense duels P30 (SC)": ("on_ball_engagements", ["onballengagement_count_abovehsr"], "p30"),
    "Pressing chain P30 (SC)": ("on_ball_engagements", ["onballengagement_count_pressingchain"], "p30"),
    "Dangerous situations P30 (SC)": ("on_ball_engagements", ["onballengagement_count_dangeroussituation"], "p30"),
    # ---- Conducción y decisión ------------------------------------------
    "Long carries P30 (SC)": ("player_possessions", ["longcarry_count"], "p30"),
    "Long carry retention % (SC)": ("player_possessions", ["longcarry_pct_retained"], "raw"),
    "Forward momentum P30 (SC)": ("player_possessions", ["possession_count_forwardmomentum"], "p30"),
    "Give and go P30 (SC)": ("player_possessions", ["giveandgo_count"], "p30"),
    "Receptions in space P30 (SC)": ("player_possessions", ["reception_count_inspace"], "p30"),
    # Oportunidades de pase que tuvo contra las que ejecutó: es lo más cerca
    # que llega el dato a medir la decisión, no la ejecución.
    "Linebreak pass opportunities P30 (SC)": ("passes", ["passopportunity_count_linebreak"], "p30"),
    "Dangerous pass opportunities P30 (SC)": ("passes", ["passopportunity_count_dangerous"], "p30"),
    "Passes to shot within 10s P30 (SC)": ("passes", ["pass_count_shotwithin10s"], "p30"),
    "Dangerous passes P30 (SC)": ("passes", ["pass_count_dangerous_completed"], "p30"),
    # ---- Carreras que faltaban para laterales y extremos -----------------
    "Cross receiver runs P30 (SC)": ("off_ball_runs", ["crossreceiverrun_count"], "p30"),
    "Support runs P30 (SC)": ("off_ball_runs", ["supportrun_count"], "p30"),
    "Dropping off runs P30 (SC)": ("off_ball_runs", ["droppingoffrun_count"], "p30"),
    "Ahead of ball runs P30 (SC)": ("off_ball_runs", ["aheadoftheballrun_count"], "p30"),
    "Half-space runs P30 (SC)": ("off_ball_runs", ["pullinghalfspacerun_count"], "p30"),
    "High intensity runs P30 (SC)": ("off_ball_runs", ["offballrun_count_abovehsr"], "p30"),
}


def _sc_gi_ruta(edition: int, auth, route_key: str, path: str):
    """Una ruta de game intelligence, con sus páginas."""
    # Estas rutas no aceptan page_size (solo limit/offset); con limit=1000 una
    # liga entra en una página y "next" cubre el resto por si acaso.
    params = {"competition_edition": edition, "group_by": "player,team", "limit": 1000}
    if route_key == "off_ball_runs":
        params["variants"] = "obr_type"
    data = _cached_get(
        f"sc:{edition}:gi:{route_key}",
        f"https://skillcorner.com/api/metrics/game_intelligence/{path}",
        auth,
        params=params,
        ttl_seconds=1800,
    )
    results = list(data.get("results", []))
    next_url = data.get("next")
    pages = 0
    while next_url and pages < 10:
        data = _cached_get(f"sc:gi:next:{next_url}", next_url, auth, ttl_seconds=1800)
        results.extend(data.get("results", []))
        next_url = data.get("next")
        pages += 1
    return results


def _sc_gi_data(edition: int, auth):
    """Trae las 5 rutas de game intelligence indexadas por player_id.

    Las cinco van en paralelo. Son peticiones independientes contra la misma
    competición y encadenadas sumaban casi todo lo que tarda una liga de
    SkillCorner: el mismo número de llamadas, pero esperando una sola vez en
    vez de cinco. El índice se arma después, en el hilo principal, para no
    tener que razonar sobre escrituras concurrentes.
    """
    from concurrent.futures import ThreadPoolExecutor

    rutas = list(_SC_GI_ROUTES.items())
    por_ruta: dict = {}
    with ThreadPoolExecutor(max_workers=len(rutas)) as pool:
        futuros = {
            pool.submit(_sc_gi_ruta, edition, auth, route_key, path): route_key
            for route_key, path in rutas
        }
        for futuro, route_key in futuros.items():
            try:
                por_ruta[route_key] = futuro.result()
            except Exception:
                # Que falle una ruta no invalida las otras cuatro.
                continue

    indexed: dict = {}
    # Se recorre en el orden del catálogo, no en el de llegada: así el
    # resultado no depende de cuál conteste antes.
    for route_key, _ in rutas:
        for entry in por_ruta.get(route_key, []):
            pid = entry.get("player_id")
            if pid is None:
                continue
            indexed.setdefault(pid, {})[route_key] = entry
    return indexed


@app.get("/api/skillcorner/competitions")
def skillcorner_competitions():
    import json as _json
    auth = _skillcorner_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    data = _cached_get("sc:comps", "https://skillcorner.com/api/competition_editions/", auth, params={"user": "true", "limit": 300}, ttl_seconds=3600)
    editions = data.get("results", data if isinstance(data, list) else [])
    comps = sorted(
        [
            {
                "id": e.get("id"),
                "name": (e.get("competition") or {}).get("name") or e.get("name"),
                "season": (e.get("season") or {}).get("name") or "",
            }
            for e in editions
            if not _es_femenina(
                {
                    "competition_gender": ((e.get("competition") or {}).get("gender")),
                    "competition_name": ((e.get("competition") or {}).get("name") or e.get("name")),
                }
            )
        ],
        # Mismo orden que StatsBomb: liga alfabética y, dentro, año ascendente.
        key=lambda c: (str(c["name"]).lower(), str(c["season"])),
    )
    return Response(_json.dumps(comps), media_type="application/json", headers=cors_headers())


@app.get("/api/skillcorner/team-stats")
def skillcorner_team_stats(competition_edition_id: int):
    """Game intelligence de SkillCorner agrupado por equipo.

    Las cinco rutas (carreras sin balón, pases, opciones de pase, posesiones y
    presiones sin balón) aceptan group_by=team; el físico no (responde 400).
    Ojo con lo que devuelven: no son totales del equipo sino el promedio por
    jugador y partido —minutes ronda los 71—, así que la app normaliza por
    cada 30 minutos con o sin balón, que es como lo hace SkillCorner.
    """
    import json as _json
    auth = _skillcorner_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    clave_disco = f"scteam-{competition_edition_id}"
    guardadas = _pool_cache_leer(clave_disco)
    if guardadas is not None:
        return Response(_json.dumps({"rows": guardadas, "cache": "disco"}), media_type="application/json", headers=cors_headers())
    def pedir(ruta_clave: str, ruta: str):
        params = {"competition_edition": competition_edition_id, "group_by": "team", "limit": 100}
        if ruta_clave == "off_ball_runs":
            params["variants"] = "obr_type"
        try:
            return _cached_get(f"scteam:{competition_edition_id}:{ruta_clave}",
                               f"https://skillcorner.com/api/metrics/game_intelligence/{ruta}", auth, params=params, ttl_seconds=1800)
        except Exception:
            return {}

    # Las cinco rutas a la vez: una detrás de otra eran ~30 s por edición.
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=5) as pool:
        respuestas = list(pool.map(lambda par: pedir(*par), _SC_GI_ROUTES.items()))

    equipos: dict = {}
    for data in respuestas:
        for fila in data.get("results", []) if isinstance(data, dict) else []:
            equipo = fila.get("team_id")
            if equipo is None:
                continue
            destino = equipos.setdefault(equipo, {"team_id": equipo, "team_name": fila.get("team_name") or ""})
            for campo, valor in fila.items():
                if isinstance(valor, (int, float)) and not isinstance(valor, bool):
                    destino[campo] = valor
    filas = list(equipos.values())
    # También las vacías: cinco ligas tienen edición pero ningún equipo con
    # datos de juego, y sin recordarlo se volvían a preguntar las cinco rutas
    # de cada una en cada carga.
    _pool_cache_escribir(clave_disco, filas)
    return Response(_json.dumps({"rows": filas}), media_type="application/json", headers=cors_headers())


@app.get("/api/skillcorner/player-stats")
def skillcorner_player_stats(competition_edition_id: int):
    import json as _json
    auth = _skillcorner_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503, media_type="application/json", headers=cors_headers())
    # Montar una competición son siete peticiones —dos de físico y cinco de
    # game intelligence—, y la portada carga ahora dieciocho de golpe. Sin
    # esto, cada arranque repetía todo el viaje.
    clave_disco = f"sc-{competition_edition_id}"
    guardadas = _pool_cache_leer(
        clave_disco,
        _POOL_TTL_CERRADA if _temporada_cerrada_sc(competition_edition_id, auth) else None,
    )
    if guardadas is not None:
        return Response(_json.dumps({"rows": guardadas, "provider": "skillcorner", "cache": "disco"}),
                        media_type="application/json", headers=cors_headers())
    base_params = {
        "competition_edition": competition_edition_id,
        "possession": "all",
        "playing_time__gte": 60,
        "data_version": "3",
        "page_size": 2000,
        "average_per": "p90",
    }
    data = _cached_get(
        f"sc:{competition_edition_id}",
        "https://skillcorner.com/api/physical/",
        auth,
        params={**base_params, "group_by": "player,team,season"},
    )
    # Agrupar por posición parte a cada jugador en varias filas, así que la
    # posición principal (más minutos totales) sale de una segunda consulta.
    by_position = _cached_get(
        f"sc:{competition_edition_id}:pos",
        "https://skillcorner.com/api/physical/",
        auth,
        params={**base_params, "group_by": "player,team,season,position"},
    )
    primary_position = {}
    for p in by_position.get("results", []):
        pid = p.get("player_id")
        total = (p.get("minutes_full_all") or 0) * (p.get("count_match") or 0)
        if pid is not None and total >= primary_position.get(pid, (0, ""))[0]:
            primary_position[pid] = (total, p.get("position") or p.get("position_group") or "")
    results = data.get("results", data if isinstance(data, list) else [])
    gi = _sc_gi_data(competition_edition_id, auth)

    def gi_columns(pid) -> dict:
        columns: dict = {}
        per_route = gi.get(pid, {})
        for column, (route_key, fields, mode) in _SC_GI.items():
            entry = per_route.get(route_key)
            if not entry:
                columns[column] = ""
                continue
            values = [entry.get(f) for f in fields]
            if not all(isinstance(v, (int, float)) for v in values):
                columns[column] = ""
                continue
            total = sum(values)
            if mode == "p30":
                tip = entry.get("minutes_tip")
                total = total / tip * 30 if isinstance(tip, (int, float)) and tip > 0 else None
            columns[column] = round(total, 4) if isinstance(total, (int, float)) else ""
        return columns

    rows = []
    seen_ids = set()
    for p in results:
        # En el agregado por temporada, minutes_full_all es el promedio por
        # partido; el total se reconstruye con el número de partidos.
        matches = p.get("count_match") or 0
        pid = p.get("player_id")
        seen_ids.add(pid)
        row = {
            "Player": p.get("player_name") or p.get("player_short_name") or "",
            "Team": p.get("team_name") or "",
            "Position": primary_position.get(pid, (0, ""))[1],
            "Age": _age_from_birth(p.get("player_birthdate") or ""),
            "Birth date": p.get("player_birthdate") or "",
            "Minutes played": round((p.get("minutes_full_all") or 0) * matches),
            "Matches played": matches,
        }
        for column, fields in _SC_METRICS.items():
            value = next((p.get(f) for f in fields if isinstance(p.get(f), (int, float))), "")
            row[column] = round(value, 4) if isinstance(value, (int, float)) else ""
        row.update(gi_columns(pid))
        rows.append(row)

    # Jugadores con game intelligence pero sin registro físico (lesiones
    # largas, porteros sin tracking físico…) también entran a la base.
    for pid, per_route in gi.items():
        if pid in seen_ids:
            continue
        sample = next(iter(per_route.values()))
        minutes = sample.get("minutes")
        row = {
            "Player": sample.get("player_name") or sample.get("player_short_name") or "",
            "Team": sample.get("team_name") or "",
            "Position": sample.get("position") or sample.get("position_group") or "",
            "Age": _age_from_birth(sample.get("player_birthdate") or ""),
            "Birth date": sample.get("player_birthdate") or "",
            "Minutes played": round(minutes) if isinstance(minutes, (int, float)) else "",
            "Matches played": sample.get("performance_included_count") or "",
        }
        for column in _SC_METRICS:
            row[column] = ""
        row.update(gi_columns(pid))
        if row["Player"]:
            rows.append(row)
    _pool_cache_escribir(clave_disco, rows)
    return Response(_json.dumps({"rows": rows, "provider": "skillcorner"}), media_type="application/json", headers=cors_headers())


# ---- Lecturas de scouting escritas por Claude ----
# La clave de Anthropic vive solo en esta máquina (entorno o Llavero) y nunca
# viaja al bundle publicado: el navegador pide el texto a este servidor.

def _keychain_secret(account: str):
    """Valor crudo del Llavero: las llaves de API son un token único, no
    el par usuario:contraseña que guardan las plataformas de datos.

    Fuera del Mac no hay Llavero: la llave se lee de
    ~/.fos-scouting/credentials.json ({"anthropic": "sk-ant-..."}), el mismo
    archivo de las credenciales de StatsBomb y SkillCorner.
    """
    if sys.platform != "darwin":
        valor = _file_credentials(account)
        return valor.strip() if isinstance(valor, str) else ""
    try:
        import subprocess as _sp
        out = _sp.run(
            ["/usr/bin/security", "find-generic-password", "-s", "fos-scouting", "-a", account, "-w"],
            capture_output=True, text=True, timeout=5,
        )
        return out.stdout.strip() if out.returncode == 0 else ""
    except Exception:
        return ""


def _anthropic_key():
    return os.environ.get("ANTHROPIC_API_KEY") or _keychain_secret("anthropic") or None


# Con la API (FOS_AI_PROVEEDOR=api; por defecto se usa el plan, más abajo).
# La lectura rápida va a Opus 5.5 y piensa antes de escribir: recibe al
# jugador entero (familias, todas sus métricas, liga) y tiene que decidir qué
# lo define, que es lo difícil; escribir 300 caracteres es lo fácil. Los
# largos y la comparación van a Opus, donde la prosa manda.
_AI_MODELS = {
    "quick": os.environ.get("FOS_AI_MODEL_QUICK", "claude-opus-5-5"),
    "extended": os.environ.get("FOS_AI_MODEL_LONG", "claude-opus-5"),
    "comparison": os.environ.get("FOS_AI_MODEL_LONG", "claude-opus-5"),
}
_AI_MAX_TOKENS = {"quick": 300, "extended": 900, "comparison": 600}
# Cuánto puede pensar antes de escribir (tokens de razonamiento, que no salen en el texto).
_AI_PENSAR = {"quick": 3000}
# Si el modelo de la lectura no responde (nombre retirado, sin acceso), este.
_AI_MODELO_RESPALDO = "claude-sonnet-5"
# La lectura rápida cabe en su caja de la ficha: el mismo largo que tenía.
_LECTURA_MIN, _LECTURA_MAX = 290, 360

_AI_VOICE = {
    "es": (
        "Escribes como el director de scouting de un club de la Premier League: "
        "lenguaje de scout, directo, sin adornos ni jerga de marketing. Español neutro."
    ),
    "en": (
        "You write as the head of scouting at a Premier League club: scout language, "
        "direct, no filler, no marketing tone. Simple, clear English."
    ),
}

_AI_RULES = {
    "es": (
        "Reglas estrictas:\n"
        "- Usa SOLO los números entregados. No inventes datos, cifras ni contexto de partidos.\n"
        "- Los percentiles comparan al jugador con futbolistas de su misma posición en la base cargada.\n"
        "- Nunca escribas la palabra 'cohorte'. Di 'jugadores de su posición'.\n"
        "- No menciones ver vídeo, imágenes ni seguimiento en directo.\n"
        "- No menciones que se revisaron otros jugadores.\n"
        "- No afirmes pierna hábil, altura, nacionalidad ni nada que no esté en los datos. El código "
        "de posición (RCB, LW) dice el lado en que juega, no su pierna.\n"
        "- No uses viñetas ni títulos salvo que se pidan. No repitas el nombre en cada frase.\n"
        "- Nombra las métricas por su nombre, sin el sufijo (SB) ni (SC) ni el percentil entre paréntesis.\n"
    ),
    "en": (
        "Strict rules:\n"
        "- Use ONLY the numbers provided. Never invent data, figures or match context.\n"
        "- Percentiles compare the player against footballers in the same position within the loaded database.\n"
        "- Never write the word 'cohort'. Say 'players in his position'.\n"
        "- Do not mention watching video, clips or live scouting.\n"
        "- Do not mention that other players were reviewed.\n"
        "- Do not state preferred foot, height, nationality or anything not in the data. The position "
        "code (RCB, LW) is the side he plays on, not his foot.\n"
        "- No bullet points or headings unless asked. Do not repeat the name in every sentence.\n"
        "- Name metrics plainly, without the (SB)/(SC) suffix or the percentile in brackets.\n"
    ),
}

_AI_TASKS = {
    ("quick", "es"): (
        "Escribe la LECTURA RÁPIDA de la ficha: entre 290 y 360 caracteres con espacios, un solo "
        "párrafo de 2 o 3 frases, sin títulos.\n\n"
        "Antes de escribir, piensa el perfil completo: qué dibujan juntas las familias, qué rasgo "
        "manda y qué otras métricas lo confirman o lo matizan, qué le limita en su posición, si la "
        "muestra de minutos es corta (menos de 900) y qué pesa la edad y la liga. Antes de afirmar "
        "una virtud o una carencia, comprueba que ninguna otra métrica o familia la contradiga (una "
        "carencia no puede tener una métrica relacionada por encima del percentil 60, ni una virtud "
        "una por debajo del 40); si el dato está repartido, matízalo o elige otro rasgo. Escribe solo "
        "la conclusión, no el razonamiento.\n\n"
        "Escríbelo como lo diría un scout a su director deportivo al salir del estadio: traduce los "
        "números a lo que hace en el campo ('ataca el espacio a la espalda del lateral', 'da la "
        "primera salida bajo presión', 'llega tarde al duelo'), no los recites. Como mucho una "
        "cifra, y solo si es decisiva. Frases de largo distinto, con sujeto y verbo concretos.\n"
        "Orden: qué tipo de jugador es y en qué se sostiene; el punto a vigilar y qué supondría; "
        "el rol o el contexto en el que rinde. Ese rol tiene que proteger su carencia, no exponerla "
        "(a un central sin velocidad no lo pongas en una línea adelantada).\n"
        "Evita las fórmulas de informe genérico: 'destaca por', 'cabe destacar', 'en resumen', "
        "'sin duda', 'notable', 'sólido', 'versátil', 'perfil interesante', 'aporta', 'a nivel de', "
        "guiones largos y exclamaciones."
    ),
    ("quick", "en"): (
        "Write the QUICK READ for the player card: between 290 and 360 characters including spaces, "
        "one paragraph of 2 or 3 sentences, no headings.\n\n"
        "Before writing, think through the whole profile: what the families add up to, which trait "
        "leads and which other metrics confirm or qualify it, what limits him in his position, "
        "whether the minutes sample is short (under 900), and how age and league weigh in. Before "
        "stating a strength or a weakness, check that no other metric or family contradicts it (a "
        "weakness cannot have a related metric above the 60th percentile, nor a strength one below "
        "the 40th); if the evidence is split, qualify it or pick another trait. Write only the "
        "conclusion, not the reasoning.\n\n"
        "Write it the way a scout would tell the sporting director walking out of the stadium: turn "
        "numbers into what he does on the pitch ('attacks the space behind the full-back', 'gives "
        "the first pass out under pressure', 'arrives late to the duel'), do not recite them. At most "
        "one figure, and only if it is decisive. Vary sentence length; concrete subjects and verbs.\n"
        "Order: what type of player he is and what it rests on; the area to watch and what it would "
        "mean; the role or setting where he performs. That role must shield the weakness, not expose "
        "it (do not put a centre-back without pace in a high line).\n"
        "Avoid stock report phrases: 'stands out', 'it is worth noting', 'in summary', 'undoubtedly', "
        "'notable', 'solid', 'versatile', 'interesting profile', 'brings', em dashes and exclamations."
    ),
    ("extended", "es"): (
        "Escribe un informe de scouting de unas 200 palabras, en tres bloques separados por un salto "
        "de línea y encabezados en una línea propia: 'PERFIL', 'FORTALEZAS', 'A REVISAR'. "
        "PERFIL: dos frases con la posición, el contexto competitivo y el volumen de minutos. "
        "FORTALEZAS: lo que sostiene su rendimiento, apoyado en las métricas más altas. "
        "A REVISAR: lo más débil y qué implicaría para el club. Termina con una frase sobre el rol "
        "en el que rinde y el tipo de equipo que le encaja."
    ),
    ("extended", "en"): (
        "Write a scouting report of about 200 words in three blocks separated by a line break, with "
        "headings on their own line: 'PROFILE', 'STRENGTHS', 'TO REVIEW'. "
        "PROFILE: two sentences on position, competitive context and minutes played. "
        "STRENGTHS: what his performance is built on, backed by the strongest metrics. "
        "TO REVIEW: the weakest area and what it would mean for the club. Close with one sentence on "
        "the role where he fits and the kind of side that suits him."
    ),
    ("comparison", "es"): (
        "Escribe tu lectura de la comparación en unas 110 palabras, un solo párrafo, sin títulos. "
        "Céntrate en el jugador objetivo: en qué le gana al otro, en qué se queda corto, y qué tipo de "
        "perfil es cada uno. Cierra con una recomendación clara sobre a cuál ficharías y por qué, "
        "según el rol que se busque."
    ),
    ("comparison", "en"): (
        "Write your read of the comparison in about 110 words, one paragraph, no headings. "
        "Focus on the target player: where he beats the other, where he falls short, and what type of "
        "profile each one is. Close with a clear recommendation on which one you would sign and why, "
        "depending on the role being filled."
    ),
}


def _ai_metric_lines(metrics, limit=40):
    lines = []
    for m in (metrics or [])[:limit]:
        label = str(m.get("label", "")).strip()
        if not label:
            continue
        percentile = m.get("percentile")
        value = m.get("value")
        note = " (menos es mejor)" if m.get("inverse") else ""
        lines.append(f"- {label}: {value} · percentil {percentile}{note}")
    return "\n".join(lines)


def _ai_player_block(player, metrics, families=None, extra=None):
    liga = " · ".join(x for x in [str(player.get("league") or ""), str(player.get("season") or "")] if x)
    facts = [
        f"Jugador: {player.get('name', '')}",
        f"Equipo: {player.get('team', '')}",
        f"Liga: {liga}",
        f"Posición: {player.get('position', '')}",
        f"Perfil evaluado: {player.get('cohortLabel', '')}",
        f"Edad: {player.get('age', '')}",
        f"Minutos: {player.get('minutes', '')} en {player.get('matches', '')} partidos",
        f"Comparado con {player.get('cohortSize', '')} jugadores de su posición en la base",
        f"Fuentes de datos: {player.get('sources', '')}",
    ]
    bloque = "\n".join(f for f in facts if not f.endswith(": ")) + "\n\nMétricas de la ficha:\n" + _ai_metric_lines(metrics)
    if families:
        bloque += ("\n\nFamilias (rasgos que juntan varias métricas; percentil frente a su posición):\n"
                   + "\n".join(f"- {f.get('familia', '')}: percentil {f.get('percentil', '')}" for f in families if f.get("familia")))
    if extra:
        bloque += "\n\nOtras métricas de su posición:\n" + _ai_metric_lines(extra, limit=70)
    return bloque


def _anthropic_texto(key, model, system, content, max_tokens, pensar=0):
    """Una llamada a la API de mensajes. Devuelve (texto, error)."""
    cuerpo = {"model": model, "max_tokens": max_tokens + pensar, "system": system,
              "messages": [{"role": "user", "content": content}]}
    if pensar:
        cuerpo["thinking"] = {"type": "enabled", "budget_tokens": pensar}
    try:
        r = _requests.post("https://api.anthropic.com/v1/messages", timeout=150, json=cuerpo, headers={
            "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    except Exception as error:
        return None, str(error)[:300]
    if r.status_code != 200:
        return None, f"Anthropic respondió {r.status_code}: " + r.text[:300].replace('"', "'")
    texto = "".join(p.get("text", "") for p in r.json().get("content", []) if p.get("type") == "text").strip()
    return (texto, None) if texto else (None, "respuesta vacía")


def _lectura_rapida(key, lang, system, content):
    """La lectura rápida: Opus pensando; si el modelo o el razonamiento no
    están disponibles, se baja un escalón. Y si se pasa de largo, se ajusta."""
    modelo = _AI_MODELS["quick"]
    texto, error = _anthropic_texto(key, modelo, system, content, _AI_MAX_TOKENS["quick"], _AI_PENSAR["quick"])
    if error and "thinking" in error.lower():
        texto, error = _anthropic_texto(key, modelo, system, content, _AI_MAX_TOKENS["quick"])
    if error and ("404" in error or "model" in error.lower()) and modelo != _AI_MODELO_RESPALDO:
        modelo = _AI_MODELO_RESPALDO
        texto, error = _anthropic_texto(key, modelo, system, content, _AI_MAX_TOKENS["quick"])
    if error:
        return None, error, modelo
    if len(texto) > _LECTURA_MAX + 20:
        corto, _ = _anthropic_texto(key, _AI_MODELO_RESPALDO, _AI_VOICE[lang], _pedido_de_recorte(lang, texto), _AI_MAX_TOKENS["quick"])
        if corto and len(corto) < len(texto):
            texto = corto
    return texto, None, modelo


def _pedido_de_recorte(lang, texto):
    return (f"Deja este texto en {_LECTURA_MIN}–{_LECTURA_MAX} caracteres sin perder la idea ni el tono. "
            "Devuelve solo el texto.\n\n" if lang == "es" else
            f"Cut this text to {_LECTURA_MIN}–{_LECTURA_MAX} characters, keeping the idea and tone. "
            "Return only the text.\n\n") + texto


# ---- Con qué se escriben: el plan de Claude o la API -------------------------
# "plan": Claude Code en modo no interactivo, con la sesión de la cuenta de
# Claude del usuario. Entra en su suscripción: no gasta créditos de API.
# "api": la API de Anthropic con clave, que cobra por uso. Por defecto el
# plan; los créditos solo si se piden con FOS_AI_PROVEEDOR=api.
_AI_PROVEEDOR = os.environ.get("FOS_AI_PROVEEDOR", "plan")
_AI_PLAN_MODELO = {"quick": "opus", "extended": "opus", "comparison": "opus"}
# La lectura rápida piensa más: decidir qué define al jugador es lo difícil.
_AI_PLAN_ESFUERZO = {"quick": "high", "extended": "medium", "comparison": "medium"}
# Una carpeta vacía para que Claude Code no cargue el CLAUDE.md ni la memoria de ningún proyecto.
_AI_PLAN_CARPETA = Path.home() / ".fos-scouting" / "ia"


def _claude_cli():
    import shutil
    encontrado = shutil.which("claude")
    if encontrado:
        return encontrado
    for candidato in (Path.home() / ".local" / "bin" / "claude", Path.home() / ".claude" / "local" / "claude"):
        if candidato.exists():
            return str(candidato)
    return None


def _plan_texto(system, content, modelo, esfuerzo):
    """Un texto con Claude Code y la cuenta de Claude del usuario. Devuelve (texto, error)."""
    import json as _json
    import subprocess as _sp
    cli = _claude_cli()
    if not cli:
        return None, "sin-claude-code"
    _AI_PLAN_CARPETA.mkdir(parents=True, exist_ok=True)
    # Fuera la clave de API (Claude Code la preferiría y cobraría créditos) y
    # las variables de la sesión de Claude Code desde la que se arrancó el
    # puente, si la hay: el hijo tiene que ser una sesión nueva y limpia.
    entorno = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY" and not k.startswith("CLAUDE")}
    orden = [cli, "-p", "--model", modelo, "--effort", esfuerzo, "--system-prompt", system,
             "--output-format", "json", "--no-session-persistence", "--tools", ""]
    try:
        r = _sp.run(orden, input=content, capture_output=True, text=True, timeout=240,
                    cwd=str(_AI_PLAN_CARPETA), env=entorno)
    except _sp.TimeoutExpired:
        return None, "Claude Code tardó más de 4 minutos"
    except Exception as error:
        return None, str(error)[:300]
    try:
        salida = _json.loads(r.stdout or "{}")
    except ValueError:
        salida = {}
    texto = str(salida.get("result") or "").strip()
    if r.returncode != 0 or salida.get("is_error") or not texto:
        return None, "Claude Code: " + (texto or r.stderr or r.stdout or "sin respuesta").strip()[:300]
    return texto, None


def _generar(kind, lang, system, content):
    """(texto, error, modelo) con el proveedor configurado."""
    if _AI_PROVEEDOR == "api":
        key = _anthropic_key()
        if not key:
            return None, "sin clave de Anthropic", None
        if kind == "quick":
            return _lectura_rapida(key, lang, system, content)
        texto, error = _anthropic_texto(key, _AI_MODELS[kind], system, content, _AI_MAX_TOKENS[kind])
        return texto, error, _AI_MODELS[kind]
    modelo = _AI_PLAN_MODELO[kind]
    texto, error = _plan_texto(system, content, modelo, _AI_PLAN_ESFUERZO[kind])
    if not error and kind == "quick" and len(texto) > _LECTURA_MAX + 20:
        corto, _ = _plan_texto(_AI_VOICE[lang], _pedido_de_recorte(lang, texto), "sonnet", "low")
        if corto and len(corto) < len(texto):
            texto = corto
    return texto, error, f"Claude Code · {modelo}"


@app.post("/api/ai/summary")
async def ai_summary(request: Request):
    import json as _json
    from starlette.concurrency import run_in_threadpool
    body = await request.json()
    kind = body.get("kind", "quick")
    lang = "en" if body.get("lang") == "en" else "es"
    if kind not in _AI_MODELS:
        return Response('{"error": "tipo desconocido"}', status_code=400, media_type="application/json", headers=cors_headers())

    if kind == "comparison":
        content = (
            "JUGADOR OBJETIVO\n" + _ai_player_block(body.get("player", {}), body.get("metrics", []))
            + "\n\nJUGADOR COMPARADO\n" + _ai_player_block(body.get("candidate", {}), body.get("candidateMetrics", []))
            + f"\n\nSimilitud calculada: {body.get('similarity', '')}%"
        )
    else:
        content = _ai_player_block(body.get("player", {}), body.get("metrics", []),
                                   body.get("families"), body.get("extraMetrics"))

    system = f"{_AI_VOICE[lang]}\n\n{_AI_RULES[lang]}\n\n{_AI_TASKS[(kind, lang)]}"
    # Fuera del bucle del servidor: Claude Code tarda sus segundos y el resto
    # de rutas (escudos, partidos) tienen que seguir contestando mientras.
    texto, error, modelo = await run_in_threadpool(_generar, kind, lang, system, content)
    if error:
        return Response(_json.dumps({"error": error}), status_code=502, media_type="application/json", headers=cors_headers())
    return Response(_json.dumps({"text": texto, "model": modelo}), media_type="application/json", headers=cors_headers())


# ============================================================================
# Fotos mensuales de la mesa de detección (Maldonado).
#
# Se guardan SOLO en esta máquina, en ~/.fos-scouting/snapshots/. El
# repositorio es público y los datos vienen de Wyscout, bajo licencia: no
# pueden viajar al repo. El JSON es autosuficiente a propósito (mes, liga y
# todo lo que identifica al jugador) para poder mudarlo mañana a un repo
# privado sin depender de la base que lo generó.
# ============================================================================

import re as _re

_SNAPSHOTS_DIR = Path.home() / ".fos-scouting" / "snapshots"
_MES_RE = _re.compile(r"^\d{4}-\d{2}$")


def _slug(valor: str) -> str:
    """Trozo de nombre de archivo seguro: sin separadores de ruta ni sorpresas.

    El navegador manda la liga y el mes; si se escribieran tal cual en la
    ruta, un valor como "../../.ssh/config" saldría del directorio de fotos.
    """
    limpio = "".join(c if (c.isalnum() or c in "-_") else "-" for c in str(valor or "").strip().lower())
    return limpio.strip("-")[:60]


def _snapshot_path(liga: str, mes: str) -> Path:
    return _SNAPSHOTS_DIR / f"{_slug(liga)}__{_slug(mes)}.json"


def _snapshot_resumen(ruta: Path) -> dict:
    import json as _json
    try:
        datos = _json.loads(ruta.read_text(encoding="utf-8"))
    except Exception:
        return {}
    return {
        "archivo": ruta.name,
        "liga": datos.get("liga", ""),
        "ligaNombre": datos.get("ligaNombre", ""),
        "mes": datos.get("mes", ""),
        "generado": datos.get("generado", ""),
        "minutosMin": datos.get("minutosMin", 0),
        "jugadores": len(datos.get("jugadores", []) or []),
    }


@app.post("/api/snapshots/save")
async def snapshots_save(request: Request):
    import json as _json
    try:
        cuerpo = await request.json()
    except Exception:
        return Response('{"error": "cuerpo JSON invalido"}', status_code=400,
                        media_type="application/json", headers=cors_headers())

    liga = _slug(cuerpo.get("liga", ""))
    mes = str(cuerpo.get("mes", "")).strip()
    jugadores = cuerpo.get("jugadores")
    if not liga or not _MES_RE.match(mes):
        return Response('{"error": "hacen falta liga y mes (AAAA-MM)"}', status_code=400,
                        media_type="application/json", headers=cors_headers())
    if not isinstance(jugadores, list) or not jugadores:
        return Response('{"error": "la foto no trae jugadores"}', status_code=400,
                        media_type="application/json", headers=cors_headers())

    cuerpo.setdefault("version", 1)
    cuerpo["liga"] = liga
    cuerpo["mes"] = mes
    # El sello lo pone el servidor: es la hora real de guardado, no la del
    # navegador, que puede tener otra zona horaria o el reloj corrido.
    cuerpo["guardado"] = _dt.datetime.now().isoformat(timespec="seconds")

    _SNAPSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    destino = _snapshot_path(liga, mes)
    destino.write_text(_json.dumps(cuerpo, ensure_ascii=False, indent=1), encoding="utf-8")
    # 0600: la foto lleva datos bajo licencia y vive en el equipo personal.
    try:
        os.chmod(destino, 0o600)
    except OSError:
        pass
    return Response(
        _json.dumps({"ok": True, "archivo": destino.name, "ruta": str(destino), "jugadores": len(jugadores)}),
        media_type="application/json", headers=cors_headers(),
    )


@app.get("/api/snapshots/list")
def snapshots_list(liga: str = ""):
    import json as _json
    if not _SNAPSHOTS_DIR.exists():
        return Response("[]", media_type="application/json", headers=cors_headers())
    filtro = _slug(liga)
    fotos = [_snapshot_resumen(ruta) for ruta in sorted(_SNAPSHOTS_DIR.glob("*.json"))]
    fotos = [foto for foto in fotos if foto and (not filtro or foto.get("liga") == filtro)]
    # Más reciente primero: la comparación siempre quiere el mes anterior.
    fotos.sort(key=lambda foto: str(foto.get("mes", "")), reverse=True)
    return Response(_json.dumps(fotos, ensure_ascii=False), media_type="application/json", headers=cors_headers())


@app.get("/api/snapshots/get")
def snapshots_get(liga: str, mes: str):
    if not _MES_RE.match(str(mes).strip()):
        return Response('{"error": "mes invalido (AAAA-MM)"}', status_code=400,
                        media_type="application/json", headers=cors_headers())
    ruta = _snapshot_path(liga, mes)
    if not ruta.exists():
        return Response('{"error": "no hay foto de esa liga y mes"}', status_code=404,
                        media_type="application/json", headers=cors_headers())
    return Response(ruta.read_text(encoding="utf-8"), media_type="application/json", headers=cors_headers())


# ============================================================================
# Carreras sin balón, evento a evento (SkillCorner Dynamic Events).
#
# A diferencia del resto de métricas de SkillCorner —que llegan agregadas por
# temporada—, aquí cada carrera es una fila con sus coordenadas de inicio y
# fin. Es lo que permite dibujar el mapa de carreras del artículo "Open Data
# #4" en vez de un número suelto.
#
# El endpoint de SkillCorner es por partido y devuelve CSV, así que una
# temporada son decenas de llamadas de ~300 KB. Se cachea en disco: la
# temporada pasada no cambia nunca y la actual solo suma partidos nuevos.
# ============================================================================

_RUNS_CACHE_DIR = Path.home() / ".fos-scouting" / "runs-cache"
# Campos que sobreviven al recorte: los que dibujan la flecha, la colorean y
# permiten filtrar. El CSV trae 118 columnas y casi ninguna se usa en el mapa.
_RUN_FIELDS = (
    "player_name", "team_shortname", "event_subtype", "period",
    "x_start", "y_start", "x_end", "y_end",
    "speed_avg", "speed_avg_band", "distance_covered",
    "dangerous", "received", "targeted", "xthreat",
    "break_defensive_line", "lead_to_shot", "lead_to_goal",
)
_RUN_BOOLS = ("dangerous", "received", "targeted", "break_defensive_line", "lead_to_shot", "lead_to_goal")
_RUN_NUMS = ("x_start", "y_start", "x_end", "y_end", "speed_avg", "distance_covered", "xthreat")


def _run_row(raw: dict) -> dict:
    """Una fila de CSV recortada a lo que el mapa necesita, ya tipada."""
    out = {}
    for field in _RUN_FIELDS:
        value = raw.get(field, "")
        if field in _RUN_BOOLS:
            out[field] = str(value).strip().lower() == "true"
        elif field in _RUN_NUMS:
            try:
                out[field] = round(float(value), 3)
            except (TypeError, ValueError):
                out[field] = None
        else:
            out[field] = value
    return out


def _reparar_texto(valor):
    """Deshace un nombre decodificado como Latin-1 cuando era UTF-8.

    Las carreras llegan en CSV y durante meses se leyeron con response.text.
    Sin charset en la cabecera, requests decodifica el texto como ISO-8859-1,
    así que "Gutiérrez" se guardaba como "GutiÃ©rrez". Medido en la caché:
    1.987 nombres así en 126 partidos. Además de verse mal, rompía el cruce con
    la base, porque un nombre roto no casa con el suyo.

    La vuelta es segura: se recodifica como Latin-1 y se lee como UTF-8. Un
    nombre bien escrito no pasa ese viaje —"é" suelta no es UTF-8 válido, y
    "ł" no cabe en Latin-1— y se devuelve tal cual.
    """
    if not isinstance(valor, str) or not valor:
        return valor
    try:
        return valor.encode("latin-1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return valor


def _reparar_fila(fila: dict) -> dict:
    return {clave: _reparar_texto(valor) for clave, valor in fila.items()}


def _match_runs(match_id: int, auth, data_version: int = 3):
    """Carreras de un partido, del disco si ya se pidieron alguna vez.

    Devuelve (filas, estado). Un partido sin datos se cachea igual con su
    motivo: SkillCorner no repara la calidad de un partido ya cerrado, así
    que reintentarlo en cada carga sería pagar el timeout para nada.
    """
    import json as _json
    _RUNS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache = _RUNS_CACHE_DIR / f"obr-v{data_version}-{int(match_id)}.json"
    if cache.exists():
        try:
            guardado = _json.loads(cache.read_text(encoding="utf-8"))
            # Se repara al leer y no se reescribe el disco: la caché guardada
            # antes del arreglo se sirve bien sin volver a bajar nada.
            return [_reparar_fila(fila) for fila in guardado.get("runs", [])], guardado.get("estado", "ok")
        except Exception:
            pass

    try:
        response = _requests.get(
            f"https://skillcorner.com/api/match/{int(match_id)}/dynamic_events/off_ball_runs/",
            auth=auth, params={"data_version": data_version}, timeout=60,
        )
    except Exception:
        # Un fallo de red sí puede resolverse solo: no se cachea.
        return [], "red"

    if response.status_code == 200:
        import csv as _csv, io as _io
        # No response.text: sin charset en la cabecera, requests decodifica el
        # CSV como ISO-8859-1. Se decodifican los bytes a mano como UTF-8, con
        # el BOM fuera si lo trae.
        texto = response.content.decode("utf-8-sig", errors="replace")
        filas = [_run_row(fila) for fila in _csv.DictReader(_io.StringIO(texto))]
        estado = "ok"
    elif response.status_code == 400:
        filas, estado = [], "calidad"
    elif response.status_code == 404:
        filas, estado = [], "sin_procesar"
    elif response.status_code == 403:
        filas, estado = [], "sin_licencia"
    else:
        return [], f"http_{response.status_code}"

    try:
        _escribir_atomico(cache, _json.dumps({"runs": filas, "estado": estado}, ensure_ascii=False))
    except OSError:
        pass
    return filas, estado


@app.get("/api/skillcorner/off-ball-runs")
def skillcorner_off_ball_runs(competition_edition_id: int, team: str = "", limit_matches: int = 0):
    """Carreras sin balón de una temporada, opcionalmente de un solo equipo.

    `team` filtra por los partidos de ese club Y por sus propias carreras: sin
    él se devolverían también las del rival, que en un mapa de equipo sobran.
    """
    import json as _json
    auth = _skillcorner_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503,
                        media_type="application/json", headers=cors_headers())

    try:
        partidos = []
        url = "https://skillcorner.com/api/matches/"
        params = {"competition_edition": competition_edition_id, "limit": 100}
        while url and len(partidos) < 400:
            data = _cached_get(f"sc:matches:{competition_edition_id}:{url}", url, auth, params=params, ttl_seconds=1800)
            partidos.extend(data.get("results", []))
            url = data.get("next")
            params = None
    except Exception as error:
        return Response(_json.dumps({"error": f"no se pudo listar partidos: {error}"}), status_code=502,
                        media_type="application/json", headers=cors_headers())

    def nombre(lado):
        return str((lado or {}).get("short_name") or "")

    buscado = team.strip().lower()
    if buscado:
        partidos = [p for p in partidos
                    if buscado in nombre(p.get("home_team")).lower() or buscado in nombre(p.get("away_team")).lower()]
    # Solo los ya jugados: un partido futuro existe pero no tiene eventos.
    partidos = [p for p in partidos if str(p.get("status", "")).lower() in ("closed", "postmatch")]
    partidos.sort(key=lambda p: str(p.get("date_time", "")), reverse=True)
    if limit_matches > 0:
        partidos = partidos[:limit_matches]

    def goles(valor):
        # SkillCorner no siempre trae el marcador en el listado: sin él, nulo,
        # y la página lo omite en vez de inventar un 0-0.
        return valor if isinstance(valor, int) and not isinstance(valor, bool) else None

    runs, estados, con_datos, lista_partidos = [], {}, 0, []
    for partido in partidos:
        filas, estado = _match_runs(partido.get("id"), auth)
        estados[estado] = estados.get(estado, 0) + 1
        # La lista va entera, también los partidos sin datos: la página los
        # enseña apagados para que se vea que existen y por qué no se pueden
        # mirar, en vez de que falten sin explicación.
        lista_partidos.append({
            "id": partido.get("id"),
            "fecha": str(partido.get("date_time") or ""),
            "local": nombre(partido.get("home_team")),
            "visitante": nombre(partido.get("away_team")),
            "golesLocal": goles(partido.get("home_team_score")),
            "golesVisitante": goles(partido.get("away_team_score")),
            "conDatos": bool(filas),
        })
        if not filas:
            continue
        con_datos += 1
        for fila in filas:
            if buscado and buscado not in str(fila.get("team_shortname", "")).lower():
                continue
            # Cada carrera lleva su partido: así la página filtra uno solo con
            # lo que ya tiene cargado, sin volver a llamar a SkillCorner. Se
            # añade al responder y no en la caché, que sigue valiendo tal cual.
            runs.append({**fila, "match_id": partido.get("id")})

    jugadores = sorted({str(r.get("player_name") or "") for r in runs} - {""})
    return Response(
        _json.dumps({
            "runs": runs,
            "jugadores": jugadores,
            "partidos": len(partidos),
            "partidosConDatos": con_datos,
            "estados": estados,
            "listaPartidos": lista_partidos,
        }, ensure_ascii=False),
        media_type="application/json", headers=cors_headers(),
    )


@app.get("/api/skillcorner/teams")
def skillcorner_teams(competition_edition_id: int):
    """Los clubes de una edición, para que el nombre se elija y no se teclee.

    Salen de los propios partidos: escribir "Cavalry" a mano funcionaba por
    casualidad —el filtro es por subcadena— y fallaba callado en cuanto el
    club tenía acentos, artículo o abreviatura ("Atlético", "FC Supra du
    Québec"), devolviendo cero carreras sin decir por qué.
    """
    import json as _json
    auth = _skillcorner_auth()
    if not auth:
        return Response('{"error": "sin credenciales"}', status_code=503,
                        media_type="application/json", headers=cors_headers())

    nombres: set = set()
    url = "https://skillcorner.com/api/matches/"
    params = {"competition_edition": competition_edition_id, "limit": 100}
    try:
        while url:
            data = _cached_get(f"sc:matches:{competition_edition_id}:{url}", url, auth,
                               params=params, ttl_seconds=1800)
            for partido in data.get("results", []):
                for lado in ("home_team", "away_team"):
                    nombre = (partido.get(lado) or {}).get("short_name")
                    if nombre:
                        nombres.add(str(nombre).strip())
            url = data.get("next")
            params = None
    except Exception as error:
        return Response(_json.dumps({"error": f"no se pudieron listar los equipos: {error}"}),
                        status_code=502, media_type="application/json", headers=cors_headers())

    return Response(_json.dumps(sorted(nombres), ensure_ascii=False),
                    media_type="application/json", headers=cors_headers())


# ---- Escudos: API-Football ---------------------------------------------------
# Ni StatsBomb ni SkillCorner traen escudos. API-Football sí, y sus imágenes
# (media.api-sports.io) se sirven sin clave; lo que pide clave es saber qué id
# tiene cada equipo. Se casa por liga —una petición trae sus ~20 equipos con
# el escudo— y, si un equipo no aparece, por búsqueda de nombre. Todo queda en
# disco para siempre: un escudo no cambia. El plan gratuito da 100 peticiones
# al día; el puente se para en 90.
_LOGOS_FICHERO = Path.home() / ".fos-scouting" / "logos.json"
_AF_BASE = "https://v3.football.api-sports.io"
_AF_TOPE_DIARIO = 90
# Competición de StatsBomb (sin tildes, minúscula) → liga de API-Football.
_AF_LIGAS = {
    "canadian premier league": 479, "mls": 253, "mls next pro": 909,
    "usl championship": 255, "usl league one": 489,
    "allsvenskan": 113, "superettan": 114, "obos-ligaen": 104, "veikkausliiga": 244,
    "eerste divisie": 89, "ligue 3": 63, "national league": 43, "premier division": 357,
}
_TOKENS_GENERICOS = {"fc", "cf", "sc", "afc", "club", "cd", "fk", "if", "bk", "ik", "ac", "sk", "sv", "vv",
                     "the", "de", "del", "du", "la", "le", "el", "football", "futbol", "soccer", "calcio",
                     "ff", "is", "bois"}
# Clubes que se llaman distinto en StatsBomb y en API-Football: un cambio
# de nombre que uno de los dos aún no ha hecho (Inter Toronto era York
# United; LA Galaxy II juega como Ventura County). Clave: las palabras
# significativas del nombre de StatsBomb, ordenadas.
_AF_RENOMBRADOS = {"inter toronto": "York United", "2 galaxy": "Ventura County", "supra": "Supra du Quebec"}

import threading as _threading_logos
_LOGOS_LOCK = _threading_logos.Lock()


# Para quien no puede pegar en el aviso oculto de `security`: se pega la clave
# en este archivo del Escritorio, el puente la pasa al Llavero y deja en su
# lugar solo un aviso. La clave no se queda en texto plano.
_AF_FICHERO_CLAVE = Path.home() / "Desktop" / "api-football-clave.txt"
_AF_AVISO_GUARDADA = "Clave guardada en el Llavero de macOS (fos-scouting / api-football). Ya puedes borrar este archivo.\n"


def _af_importar_de_fichero():
    # El paso al Llavero solo existe en el Mac; en Windows la clave va en credentials.json.
    if sys.platform != "darwin":
        return
    try:
        texto = _AF_FICHERO_CLAVE.read_text(encoding="utf-8").strip()
    except OSError:
        return
    clave = texto.split()[0] if texto else ""
    if not _re.fullmatch(r"[0-9A-Za-z]{20,64}", clave):
        return
    import subprocess as _sp
    # Por la entrada de `security -i` y no como argumento: así no asoma en la lista de procesos.
    _sp.run(["/usr/bin/security", "-i"], input=f"add-generic-password -U -s fos-scouting -a api-football -w {clave}\n",
            capture_output=True, text=True, timeout=10)
    if _keychain_secret("api-football") == clave:
        _AF_FICHERO_CLAVE.write_text(_AF_AVISO_GUARDADA, encoding="utf-8")


def _af_clave():
    if os.environ.get("API_FOOTBALL_KEY"):
        return os.environ["API_FOOTBALL_KEY"]
    _af_importar_de_fichero()
    return _keychain_secret("api-football") or None


# Sube cuando cambia la regla de casar nombres: lo guardado con la anterior se revisa.
_LOGOS_REGLA = 2


def _logos_leer():
    import json as _json
    try:
        datos = _json.loads(_LOGOS_FICHERO.read_text(encoding="utf-8"))
    except Exception:
        datos = {}
    datos.setdefault("equipos", {})
    datos.setdefault("ligas", {})
    datos.setdefault("cuota", {"dia": "", "usadas": 0})
    if datos.get("regla", 1) < _LOGOS_REGLA:
        # Fuera lo que la regla nueva no daría por bueno: se volverá a pedir.
        # La clave ya son nuestras palabras; el nombre guardado, las suyas.
        for clave, guardado in list(datos["equipos"].items()):
            nombre = (guardado or {}).get("nombre")
            nuestras = _tokens_equipo(_AF_RENOMBRADOS[clave]) if clave in _AF_RENOMBRADOS else frozenset(clave.split())
            if nombre and _parecido_tokens(nuestras, _tokens_equipo(nombre)) < 0.5:
                del datos["equipos"][clave]
        datos["regla"] = _LOGOS_REGLA
    return datos


def _logos_guardar(datos):
    import json as _json
    try:
        _LOGOS_FICHERO.parent.mkdir(parents=True, exist_ok=True)
        _escribir_atomico(_LOGOS_FICHERO, _json.dumps(datos, ensure_ascii=False))
    except OSError:
        pass


_AF_POR_MINUTO = 9
_af_recientes: list = []


def _af_esperar_turno():
    """El plan gratis admite 10 peticiones por minuto; se deja una de margen."""
    import time as _time
    ahora = _time.monotonic()
    _af_recientes[:] = [t for t in _af_recientes if ahora - t < 60]
    if len(_af_recientes) >= _AF_POR_MINUTO:
        _time.sleep(max(0.0, 60.5 - (ahora - _af_recientes[0])))
    _af_recientes.append(_time.monotonic())


def _af_get(ruta: str, params: dict, datos):
    """Una petición a API-Football, contando la cuota del día. Devuelve (json, error)."""
    hoy = _dt.date.today().isoformat()
    if datos["cuota"].get("dia") != hoy:
        datos["cuota"] = {"dia": hoy, "usadas": 0}
    if datos["cuota"]["usadas"] >= _AF_TOPE_DIARIO:
        return None, "cuota"
    _af_esperar_turno()
    try:
        r = _requests.get(_AF_BASE + ruta, headers={"x-apisports-key": _af_clave() or ""}, params=params, timeout=20)
        cuerpo = r.json()
    except Exception as error:
        return None, f"red: {error}"
    errores = cuerpo.get("errors")
    # Con la clave mala la API contesta {"errors": {"token": ...}} y no gasta cuota.
    if isinstance(errores, dict) and "token" in errores:
        return None, "clave"
    datos["cuota"]["usadas"] += 1
    if isinstance(errores, dict) and "requests" in errores:
        return None, "cuota"
    if isinstance(errores, dict) and "rateLimit" in errores:
        return None, "ritmo"
    if errores:
        return None, str(errores)
    return cuerpo, None


def _tokens_equipo(nombre: str):
    import re as _re
    limpio = _re.sub(r"[^a-z0-9 ]", " ", _sin_tildes(nombre or "").lower())
    todas = [t for t in limpio.split() if t]
    # "Öster" y "Osters IF" son el mismo club: la -s final (genitivo sueco,
    # plural inglés) no distingue. Si solo quedan genéricas ("AIK"), valen esas.
    significativas = [t for t in todas if t not in _TOKENS_GENERICOS] or todas
    # Los filiales: "LA Galaxy II" y "LA Galaxy 2" son el mismo.
    romanos = {"ii": "2", "iii": "3"}
    return frozenset(romanos.get(t, t[:-1] if len(t) > 4 and t.endswith("s") else t) for t in significativas)


def _parecido_tokens(ta, tb, estricto: bool = False) -> float:
    """El parecido de `_parecido_equipo` con las palabras ya sacadas: `ta` las nuestras, `tb` las del candidato."""
    if not ta or not tb:
        return 0.0
    base = len(ta & tb) / len(ta | tb)
    # La contención solo vale en un sentido: que NUESTRO nombre esté dentro del
    # suyo ("FC Supra" en "Supra du Québec"). Al revés no: si el nuestro tiene
    # palabras propias que el suyo no ("Vancouver Whitecaps II" frente a
    # "Vancouver FC"), es otro club. Pedido con la liga equivocada —la primera
    # de un jugador que pasó por la CPL—, el filial de los Whitecaps se quedaba
    # con el escudo de Vancouver FC, y para siempre, porque se guarda.
    if ta <= tb and (not estricto or len(ta) >= 2 or ta == tb):
        return max(base, 0.8)
    return base


def _parecido_equipo(a: str, b: str, estricto: bool = False) -> float:
    """Parecido entre dos nombres de club por palabras significativas: `a` el nuestro, `b` el candidato.

    Que el nuestro esté dentro del suyo basta dentro de una liga, donde no hay
    dos equipos así. En una búsqueda abierta no: "Toronto" está dentro de
    "Inter Toronto" y es otro club. Ahí (`estricto`) la contención solo cuenta
    si el nuestro tiene al menos dos palabras.
    """
    return _parecido_tokens(_tokens_equipo(a), _tokens_equipo(b), estricto)


def _equipos_de_liga(liga: str, datos):
    """Los equipos de una liga en API-Football, con escudo. Una petición por liga, para siempre."""
    id_liga = _AF_LIGAS.get(_sin_tildes(liga or "").lower().strip())
    if not id_liga:
        return None, None
    guardada = datos["ligas"].get(str(id_liga))
    if guardada and guardada.get("equipos"):
        return guardada["equipos"], None
    # La temporada: la más reciente que deje ver el plan. Las gratuitas no ven
    # todas; la que funcionó se recuerda para no gastar intentos en la
    # siguiente liga.
    ano = _dt.date.today().year
    desde = int(datos.get("temporadaQueFunciona") or ano)
    for temporada in range(desde, 2019, -1):
        cuerpo, error = _af_get("/teams", {"league": id_liga, "season": temporada}, datos)
        if error in ("cuota", "clave", "ritmo"):
            return None, error
        if error or not cuerpo or not cuerpo.get("response"):
            continue
        equipos = [{"id": e["team"]["id"], "nombre": e["team"]["name"], "logo": e["team"]["logo"]} for e in cuerpo["response"]]
        datos["ligas"][str(id_liga)] = {"temporada": temporada, "equipos": equipos}
        datos["temporadaQueFunciona"] = temporada
        return equipos, None
    return None, None


@app.get("/api/logos")
def logos_equipo(equipo: str, liga: str = ""):
    """El escudo de un equipo: {"logo": url | null, "estado": ...}. Sin clave, null."""
    import json as _json
    clave_equipo = " ".join(sorted(_tokens_equipo(equipo))) or _sin_tildes(equipo).lower()
    with _LOGOS_LOCK:
        datos = _logos_leer()
        guardado = datos["equipos"].get(clave_equipo)
        if guardado is not None:
            return Response(_json.dumps(guardado), media_type="application/json", headers=cors_headers())
        if not _af_clave():
            return Response('{"logo": null, "estado": "sin-clave"}', media_type="application/json", headers=cors_headers())
        equipo = _AF_RENOMBRADOS.get(clave_equipo, equipo)
        mejor, puntos = None, 0.0
        # Un jugador que pasó por dos ligas llega con las dos ("Canadian Premier
        # League|MLS Next Pro"): no sabemos en cuál juega su equipo, así que se
        # mira en todas y gana el nombre que mejor case.
        de_liga, fallo = [], None
        for una in [l for l in (liga or "").split("|") if l.strip()]:
            equipos_de_una, fallo_de_una = _equipos_de_liga(una, datos)
            de_liga += equipos_de_una or []
            fallo = fallo or fallo_de_una
            if fallo_de_una in ("clave", "cuota", "ritmo"):
                break
        if fallo == "clave":
            _logos_guardar(datos)
            return Response('{"logo": null, "estado": "clave-invalida"}', media_type="application/json", headers=cors_headers())
        for candidato in de_liga or []:
            p = _parecido_equipo(equipo, candidato["nombre"])
            if p > puntos:
                mejor, puntos = candidato, p
        error, vistos = None, {}
        if puntos < 0.5 and fallo not in ("cuota", "ritmo"):
            # Fuera de su liga (o liga sin mapa): búsqueda por nombre.
            # La búsqueda de la API casa el texto seguido dentro del nombre:
            # "quebec supra" no encuentra "Supra du Québec". Se busca palabra a
            # palabra, la más larga primero, y como mucho dos intentos.
            palabras = [t for t in sorted(_tokens_equipo(equipo), key=len, reverse=True) if len(t) >= 3][:2] \
                or [_sin_tildes(equipo)[:40]]
            mejor, puntos = None, 0.0
            for texto in palabras:
                cuerpo, error = _af_get("/teams", {"search": texto}, datos)
                if error == "clave":
                    _logos_guardar(datos)
                    return Response('{"logo": null, "estado": "clave-invalida"}', media_type="application/json", headers=cors_headers())
                for e in (cuerpo or {}).get("response", []):
                    candidato = {"id": e["team"]["id"], "nombre": e["team"]["name"], "logo": e["team"]["logo"]}
                    p = _parecido_equipo(equipo, candidato["nombre"], estricto=True)
                    vistos[candidato["nombre"]] = p
                    if p > puntos:
                        mejor, puntos = candidato, p
                if error or puntos >= 0.6:
                    break
            if puntos < 0.6:
                mejor = None
        encontrado = bool(mejor and puntos >= 0.5)
        agotada = "cuota" in (fallo, error)
        corte = fallo if fallo in ("cuota", "ritmo") else error
        resultado = ({"logo": mejor["logo"], "id": mejor["id"], "nombre": mejor["nombre"]}
                     if encontrado else {"logo": None, "estado": "cuota" if agotada else "sin-coincidencia" if not corte else "error"})
        if not encontrado and vistos:
            # Para entender una falta sin gastar otra petición.
            resultado["cerca"] = sorted(vistos, key=vistos.get, reverse=True)[:4]
        # Una falta solo se guarda si la búsqueda por nombre contestó de verdad:
        # por cuota, ritmo o un fallo de red, se vuelve a intentar más tarde.
        if encontrado or not corte:
            datos["equipos"][clave_equipo] = resultado
        _logos_guardar(datos)
    return Response(_json.dumps(resultado), media_type="application/json", headers=cors_headers())


@app.get("/api/logos/estado")
def logos_estado():
    """Si hay clave y cuánta cuota queda hoy: para el aviso de la app."""
    import json as _json
    with _LOGOS_LOCK:
        datos = _logos_leer()
    hoy = _dt.date.today().isoformat()
    usadas = datos["cuota"]["usadas"] if datos["cuota"].get("dia") == hoy else 0
    valida, plan = None, None
    if _af_clave():
        try:
            cuerpo = _requests.get(_AF_BASE + "/status", headers={"x-apisports-key": _af_clave()}, timeout=15).json()
            errores = cuerpo.get("errors")
            valida = not (isinstance(errores, dict) and "token" in errores)
            respuesta = cuerpo.get("response") or {}
            if valida and isinstance(respuesta, dict):
                plan = (respuesta.get("subscription") or {}).get("plan")
                usadas = max(usadas, int((respuesta.get("requests") or {}).get("current") or 0))
        except Exception:
            valida = None
    return Response(_json.dumps({"clave": bool(_af_clave()), "valida": valida, "plan": plan, "usadasHoy": usadas,
                                 "tope": _AF_TOPE_DIARIO, "equipos": len(datos["equipos"])}),
                    media_type="application/json", headers=cors_headers())


# ---- La app servida desde el puente -----------------------------------------
_ESPEJO_BASE = "https://felipeorma.github.io/fos-scout-lab/"
# ruta → (momento, contenido, tipo). Los bundles de Next llevan su hash en el
# nombre, así que se pueden guardar mucho rato; la página, poco.
_espejo_cache = _CacheAcotada(300)


def _espejo_ttl(ruta: str) -> int:
    return 86400 if "/_next/static/" in ruta else 60


@app.get("/")
def espejo_raiz():
    """La app, abierta desde aquí.

    Chrome dejó de permitir que una web pública —la copia de GitHub Pages—
    hable con un servidor de esta máquina sin un permiso explícito, y todos
    los proxies CORS públicos están bloqueados por Transfermarkt o piden
    clave. Sirviendo la misma app publicada desde el puente, la página y las
    APIs comparten origen: no hace falta proxy, ni permiso de red local, ni
    saltarse el contenido mixto. Lo que se sirve es exactamente lo desplegado,
    así que no hay una segunda versión que mantener.
    """
    from fastapi.responses import RedirectResponse

    return RedirectResponse("/fos-scout-lab/")


@app.get("/fos-scout-lab")
@app.get("/fos-scout-lab/{ruta:path}")
def espejo_app(ruta: str = ""):
    import time as _time

    if ".." in ruta:
        return Response("ruta no válida", status_code=400, media_type="text/plain")
    destino = _ESPEJO_BASE + ruta
    if destino.endswith("/") or "." not in ruta.rsplit("/", 1)[-1]:
        destino = destino.rstrip("/") + "/index.html"

    guardado = _espejo_cache.get(ruta)
    if guardado and _time.time() - guardado[0] < _espejo_ttl(ruta):
        return Response(guardado[1], media_type=guardado[2], headers=cors_headers())

    try:
        respuesta = _requests.get(destino, timeout=30)
    except Exception as error:
        return Response(f"no se pudo leer la versión publicada: {error}", status_code=502, media_type="text/plain")
    if respuesta.status_code != 200:
        return Response(f"la versión publicada respondió {respuesta.status_code}", status_code=respuesta.status_code, media_type="text/plain")

    tipo = respuesta.headers.get("content-type", "application/octet-stream")
    _espejo_cache[ruta] = (_time.time(), respuesta.content, tipo)
    return Response(respuesta.content, media_type=tipo, headers=cors_headers())


# ---- La ficha por la API de Transfermarkt ------------------------------------
# La web pide verificación humana desde septiembre de 2026, pero la API que
# alimenta a la propia web sigue abierta y trae lo mismo en JSON: nacimiento,
# lugar, altura, pie, posición, contrato, agencia, valor de mercado y el
# retrato. La nacionalidad sale de la selección, que en esta API es un club con
# `isNationalTeam`. No manda cabeceras CORS, así que tiene que pasar por aquí.
_TMAPI = "https://tmapi-alpha.transfermarkt.technology"
_tmapi_cache = _CacheAcotada(1000)


def _tmapi(ruta: str):
    import time as _time

    guardado = _tmapi_cache.get(ruta)
    if guardado and _time.time() - guardado[0] < 3600:
        return guardado[1]
    try:
        # La API responde 406 si no se pide JSON explícitamente.
        respuesta = _requests.get(f"{_TMAPI}{ruta}", timeout=20, headers={"Accept": "application/json"})
        if respuesta.status_code != 200:
            return None
        cuerpo = respuesta.json()
    except Exception:
        return None
    datos = cuerpo.get("data") if isinstance(cuerpo, dict) else None
    if datos is not None:
        _tmapi_cache[ruta] = (_time.time(), datos)
    return datos


def _ficha_por_api(url: str):
    """Jugador, club, competición y selección, con una llamada por pieza."""
    encontrado = _re.search(r"/spieler/(\d+)", url)
    if not encontrado:
        return None
    jugador = _tmapi(f"/player/{encontrado.group(1)}")
    if not jugador:
        return None

    asignaciones = jugador.get("clubAssignments") or []
    actual = next((a for a in asignaciones if a.get("type") == "current"), None)
    seleccion = next((a for a in asignaciones if a.get("type") == "nationalTeam"), None)

    club = _tmapi(f"/club/{actual['clubId']}") if actual and actual.get("clubId") else None
    competicion_id = ((club or {}).get("baseDetails") or {}).get("primaryCompetitionId")
    competicion = _tmapi(f"/competition/{competicion_id}") if competicion_id else None
    nacional = _tmapi(f"/club/{seleccion['clubId']}") if seleccion and seleccion.get("clubId") else None
    # La agencia ya no viene dentro del jugador, solo su id: el nombre está en /agency.
    agencia_id = (jugador.get("attributes") or {}).get("consultantAgencyId")
    agencia = _tmapi(f"/agency/{agencia_id}") if agencia_id else None

    return {
        "player": jugador,
        "club": club,
        "competition": competicion,
        "nationalTeam": nacional,
        "agency": agencia,
        "shirtNumber": (actual or {}).get("shirtNumber"),
        "joined": (actual or {}).get("start") or (actual or {}).get("debut"),
    }


# ---- Valor de mercado y contrato de toda una liga (Transfermarkt) -------------
# Para filtrar un ranking por valor o por fin de contrato hace falta el dato
# de todos, no de uno. La misma API da la liga entera en bloque: la tabla trae
# los clubes, cada club su plantilla, y los jugadores se piden por lotes con
# valor, fin de contrato y fecha de nacimiento (con la que la app los empareja
# con los de StatsBomb). Una liga son 1 + 2 por club llamadas; se guarda una
# semana, porque el valor se revisa un par de veces al año y el contrato menos.
_TM_LIGAS = {
    "canadian premier league": "CDN1", "mls": "MLS1", "major league soccer": "MLS1",
    "mls next pro": "MNP3", "usl championship": "USL",
    "allsvenskan": "SE1", "superettan": "SE2", "obos-ligaen": "NO2", "veikkausliiga": "FI1",
    "eerste divisie": "NL2", "ligue 3": "FR3", "national league": "CNAT", "premier division": "IR1",
}
_TM_LIGA_TTL = 7 * 24 * 3600
_TM_LOTE = 40


def _tm_jugadores_de_liga(codigo: str):
    """(jugadores, clubes que fallaron). None si ni la tabla responde."""
    import time as _time

    tabla = _tmapi(f"/competition/{codigo}/table")
    if not tabla:
        return None, 0
    clubes = list(dict.fromkeys(
        str(c.get("clubId")) for t in tabla.get("tables") or [] for c in t.get("clubs") or [] if c.get("clubId")))
    nombres = {}
    for i in range(0, len(clubes), _TM_LOTE):
        lote = _tmapi("/clubs?" + "&".join(f"ids[]={c}" for c in clubes[i:i + _TM_LOTE])) or []
        nombres.update({str(c.get("id")): c.get("name") for c in lote})
        _time.sleep(0.1)

    jugadores, fallidos = [], 0
    for club in clubes:
        plantilla = _tmapi(f"/club/{club}/squad")
        _time.sleep(0.1)
        ids = [str(p.get("playerId")) for p in (plantilla or {}).get("squad") or [] if p.get("playerId")]
        if plantilla is None:
            fallidos += 1
            continue
        for i in range(0, len(ids), _TM_LOTE):
            lote = _tmapi("/players?" + "&".join(f"ids[]={j}" for j in ids[i:i + _TM_LOTE]))
            _time.sleep(0.1)
            if lote is None:
                fallidos += 1
                continue
            for j in lote:
                valor = ((j.get("marketValueDetails") or {}).get("current") or {}).get("value")
                vida = j.get("lifeDates") or {}
                jugadores.append({
                    "id": str(j.get("id")),
                    "nombre": j.get("name") or "",
                    "nacimiento": None if vida.get("isDateOfBirthUnknown") else vida.get("dateOfBirth"),
                    "club": nombres.get(club) or "",
                    # 0 en la API es "sin valor publicado", no gratis.
                    "valor": valor if isinstance(valor, (int, float)) and valor > 0 else None,
                    "contrato": (j.get("attributes") or {}).get("contractUntil") or None,
                })
    return jugadores, fallidos


@app.get("/api/transfermarkt/liga")
def transfermarkt_liga(liga: str):
    """Los jugadores de una liga con su valor de mercado y su fin de contrato."""
    import json as _json

    codigo = _TM_LIGAS.get(_sin_tildes(liga or "").lower().strip())
    if not codigo:
        # La NCAA, o una liga de Wyscout sin código aquí: no hay de dónde sacarlo.
        return Response(_json.dumps({"jugadores": [], "estado": "sin-cobertura"}), media_type="application/json", headers=cors_headers())
    clave = f"tm-{codigo}"
    guardados = _pool_cache_leer(clave, _TM_LIGA_TTL)
    if guardados is not None:
        return Response(_json.dumps({"jugadores": guardados, "cache": "disco"}), media_type="application/json", headers=cors_headers())
    jugadores, fallidos = _tm_jugadores_de_liga(codigo)
    if jugadores is None:
        return Response('{"error": "Transfermarkt no respondió"}', status_code=502, media_type="application/json", headers=cors_headers())
    # Una liga a medias no se guarda: mañana se vuelve a pedir entera.
    if jugadores and not fallidos:
        _pool_cache_escribir(clave, jugadores)
    return Response(_json.dumps({"jugadores": jugadores, "incompleta": bool(fallidos)}), media_type="application/json", headers=cors_headers())


# Los que ya no están en la plantilla de su club (traspasados o cedidos a mitad
# de temporada, retirados) no salen en la liga: se buscan por nombre y se
# aceptan solo si la fecha de nacimiento coincide. Se guarda también el "no
# está", para no repetir la búsqueda en cada visita.
_TM_BUSQUEDA_FICHERO = "tm-busqueda"
_TM_BUSQUEDA_MAX = 40


def _tm_buscar_uno(nombre: str, nacimiento: str):
    import time as _time
    from urllib.parse import quote

    partes = [p for p in _re.split(r"\s+", nombre.strip()) if p]
    # El nombre completo y, si no da, nombre + apellido: StatsBomb trae los
    # segundos nombres ("Jay Joshua Herdman") y a veces estorban.
    terminos = list(dict.fromkeys([nombre.strip()] + ([f"{partes[0]} {partes[-1]}"] if len(partes) > 2 else [])))
    for termino in terminos:
        hallado = _tmapi(f"/quick-search?term={quote(termino)}")
        _time.sleep(0.1)
        ids = ((hallado or {}).get("result") or {}).get("playerIds") or []
        if not ids:
            continue
        lote = _tmapi("/players?" + "&".join(f"ids[]={i}" for i in ids[:12])) or []
        _time.sleep(0.1)
        for j in lote:
            if (j.get("lifeDates") or {}).get("dateOfBirth") != nacimiento:
                continue
            valor = ((j.get("marketValueDetails") or {}).get("current") or {}).get("value")
            actual = next((a for a in j.get("clubAssignments") or [] if a.get("type") == "current"), None)
            club = _tmapi(f"/club/{actual['clubId']}") if actual and actual.get("clubId") else None
            return {
                "id": str(j.get("id")), "nombre": j.get("name") or "", "nacimiento": nacimiento,
                "club": (club or {}).get("name") or "",
                "valor": valor if isinstance(valor, (int, float)) and valor > 0 else None,
                "contrato": (j.get("attributes") or {}).get("contractUntil") or None,
            }
    return None


@app.post("/api/transfermarkt/buscar")
async def transfermarkt_buscar(request: Request):
    """Resuelve una tanda de jugadores (nombre + nacimiento) que no salieron en su liga."""
    import json as _json
    import time as _time
    from starlette.concurrency import run_in_threadpool

    cuerpo = await request.json()
    pedidos = [p for p in (cuerpo.get("jugadores") or []) if p.get("nombre") and _re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(p.get("nacimiento") or ""))]
    pedidos = pedidos[:_TM_BUSQUEDA_MAX]

    def resolver():
        guardado = _pool_cache_leer(_TM_BUSQUEDA_FICHERO, 10 * 365 * 24 * 3600) or {}
        ahora = _time.time()
        salida, cambios = {}, False
        for p in pedidos:
            clave = f"{_sin_tildes(p['nombre']).lower().strip()}|{p['nacimiento']}"
            previo = guardado.get(clave)
            if previo and ahora - previo.get("t", 0) < _TM_LIGA_TTL:
                salida[clave] = previo.get("j")
                continue
            hallado = _tm_buscar_uno(p["nombre"], p["nacimiento"])
            guardado[clave] = {"t": ahora, "j": hallado}
            salida[clave] = hallado
            cambios = True
        if cambios:
            _pool_cache_escribir(_TM_BUSQUEDA_FICHERO, guardado)
        return salida

    salida = await run_in_threadpool(resolver)
    return Response(_json.dumps({"jugadores": salida}), media_type="application/json", headers=cors_headers())


# ---------------------------------------------------------------------------
# Listas de seguimiento compartidas entre computadores.
#
# La app las guarda en el navegador; el puente las deja además en un archivo
# dentro de iCloud Drive ("FOS Scout Lab/seguimiento.json"), y iCloud lo lleva
# a los otros Mac de la misma cuenta. La mezcla la hace la app
# (lib/seguimiento.ts, sincronizar): el puente solo lee y escribe, y si el
# archivo cambió desde que la app lo leyó (otro computador escribió entre
# medio) devuelve 409 con lo nuevo para que la app vuelva a juntar.
#
# Otra carpeta (Google Drive, Dropbox): FOS_SEGUIMIENTO_DIR en el plist. Sin
# iCloud Drive, el archivo queda en ~/.fos-scouting y lo dice ("compartida":
# false): sirve de respaldo, pero no viaja.
# ---------------------------------------------------------------------------
_ICLOUD_DRIVE = Path.home() / "Library" / "Mobile Documents" / "com~apple~CloudDocs"
_SEGUIMIENTO_MAX_BYTES = 4 * 1024 * 1024


def _seguimiento_ruta():
    """(ruta del archivo, si se comparte, dónde dicho para la pantalla)."""
    propia = os.environ.get("FOS_SEGUIMIENTO_DIR", "").strip()
    if propia:
        carpeta = Path(propia).expanduser()
        return carpeta / "seguimiento.json", True, str(carpeta).replace(str(Path.home()), "~")
    if _ICLOUD_DRIVE.is_dir():
        return _ICLOUD_DRIVE / "FOS Scout Lab" / "seguimiento.json", True, "iCloud Drive › FOS Scout Lab"
    return Path.home() / ".fos-scouting" / "seguimiento.json", False, "~/.fos-scouting"


def _seguimiento_leer(ruta: Path):
    """(texto | None). Si iCloud dejó el archivo solo en la nube, lo baja primero."""
    import subprocess as _subprocess
    import time as _t
    if not ruta.exists():
        marcador = ruta.with_name(f".{ruta.name}.icloud")
        if not marcador.exists():
            return None
        try:
            _subprocess.run(["brctl", "download", str(ruta)], timeout=10, check=False, capture_output=True)
        except Exception:
            pass
        for _ in range(20):
            if ruta.exists():
                break
            _t.sleep(0.25)
        if not ruta.exists():
            return None
    return ruta.read_text(encoding="utf-8")


def _seguimiento_version(texto):
    import hashlib as _hashlib
    return _hashlib.sha1(texto.encode("utf-8")).hexdigest() if texto else ""


@app.get("/api/seguimiento")
def seguimiento_leer():
    import json as _json
    ruta, compartida, donde = _seguimiento_ruta()
    try:
        texto = _seguimiento_leer(ruta)
        estado = _json.loads(texto) if texto else None
    except Exception as error:
        return Response(_json.dumps({"error": f"no se pudo leer {donde}: {error}"}), status_code=500,
                        media_type="application/json", headers=cors_headers())
    return Response(_json.dumps({"estado": estado, "version": _seguimiento_version(texto), "compartida": compartida, "donde": donde}),
                    media_type="application/json", headers=cors_headers())


@app.post("/api/seguimiento")
async def seguimiento_guardar(request: Request):
    import json as _json
    cuerpo_crudo = await request.body()
    if len(cuerpo_crudo) > _SEGUIMIENTO_MAX_BYTES:
        return Response('{"error": "demasiado grande"}', status_code=413, media_type="application/json", headers=cors_headers())
    try:
        cuerpo = _json.loads(cuerpo_crudo)
    except Exception:
        return Response('{"error": "cuerpo JSON invalido"}', status_code=400, media_type="application/json", headers=cors_headers())
    estado = cuerpo.get("estado") if isinstance(cuerpo, dict) else None
    if not isinstance(estado, dict) or not isinstance(estado.get("entradas"), list) or not isinstance(estado.get("listas"), list):
        return Response('{"error": "no es un estado de seguimiento"}', status_code=400, media_type="application/json", headers=cors_headers())
    from starlette.concurrency import run_in_threadpool
    ruta, compartida, donde = _seguimiento_ruta()

    def escribir():
        actual = _seguimiento_leer(ruta)
        # Otro computador escribió desde que la app leyó: que junte otra vez.
        if actual and _seguimiento_version(actual) != str(cuerpo.get("version") or ""):
            return 409, {"error": "cambiado", "estado": _json.loads(actual), "version": _seguimiento_version(actual)}
        ruta.parent.mkdir(parents=True, exist_ok=True)
        texto = _json.dumps(estado, ensure_ascii=False, indent=1)
        _escribir_atomico(ruta, texto)
        return 200, {"version": _seguimiento_version(texto), "compartida": compartida, "donde": donde}

    try:
        codigo, salida = await run_in_threadpool(escribir)
    except Exception as error:
        return Response(_json.dumps({"error": f"no se pudo guardar en {donde}: {error}"}), status_code=500,
                        media_type="application/json", headers=cors_headers())
    return Response(_json.dumps(salida, ensure_ascii=False), status_code=codigo, media_type="application/json", headers=cors_headers())
