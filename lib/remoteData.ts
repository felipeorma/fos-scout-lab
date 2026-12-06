import type { LigaDeParado } from "./balonParado";
import {
  isTransfermarktUrl,
  parseTransfermarktProfile,
  profileFromTmApi,
  type TmApiPayload,
  type TransfermarktProfile,
} from "./transfermarkt";
import { activeLang, t, tf } from "./i18n";
import type { Alineaciones } from "./encaje";
import type { JugadorDeMercado } from "./mercado";
import type { LigaFlujo } from "./flujoPosesion";

/**
 * En GitHub Pages no hay servidor: las rutas /api/* no existen. Este flag se
 * fija en tiempo de build (npm run build:pages) y activa los reemplazos
 * estáticos: proxy público de imágenes y lectura de Transfermarkt vía proxy
 * CORS con parseo en el navegador.
 */
export const IS_STATIC_DEPLOYMENT = process.env.NEXT_PUBLIC_GITHUB_PAGES === "true";

// En GitHub Pages la app vive bajo /fos-scout-lab; los assets de /public
// deben llevar ese prefijo (Next solo lo agrega a sus propios bundles).
export function assetPath(path: string) {
  return IS_STATIC_DEPLOYMENT ? `/fos-scout-lab${path}` : path;
}

/**
 * Candidatos para cargar una imagen en canvas, en orden de fiabilidad. Los
 * CDNs que envían CORS (escudos de Transfermarkt) van directo; el resto pasa
 * por weserv y su espejo, con el original como último intento.
 */
export function canvasImageCandidates(src: string): string[] {
  const value = src.trim();
  if (!value) return [];
  if (value.startsWith("data:image/") || value.startsWith("blob:") || value.startsWith("/")) return [value];
  const bare = value.replace(/^https?:\/\//i, "");
  const candidates: string[] = [];
  try {
    const host = new URL(value).hostname;
    if (/akamaized\.net$|githubusercontent\.com$|wikimedia\.org$/i.test(host)) candidates.push(value);
  } catch { return []; }
  if (!IS_STATIC_DEPLOYMENT) candidates.push(`/api/image?url=${encodeURIComponent(value)}`);
  candidates.push(`https://images.weserv.nl/?url=${encodeURIComponent(bare)}`);
  candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(bare)}`);
  if (!candidates.includes(value)) candidates.push(value);
  return candidates;
}

export function proxiedImageUrl(src: string) {
  if (IS_STATIC_DEPLOYMENT) {
    return `https://images.weserv.nl/?url=${encodeURIComponent(src.replace(/^https?:\/\//i, ""))}`;
  }
  return `/api/image?url=${encodeURIComponent(src)}`;
}

export async function fetchTransfermarktProfile(url: string): Promise<Partial<TransfermarktProfile>> {
  if (!isTransfermarktUrl(url.trim())) {
    throw new Error(t("Usa una URL válida de un perfil de Transfermarkt."));
  }
  // Se acepta el link de cualquier dominio (transfermarkt.es, .us, .com, .de…)
  // y se consulta la versión que coincide con el idioma activo del reporte,
  // para que posición, pie y nacionalidad lleguen en ese idioma.
  const target = new URL(url.trim());
  target.hostname = activeLang() === "es" ? "www.transfermarkt.es" : "www.transfermarkt.com";

  if (!IS_STATIC_DEPLOYMENT) {
    const response = await fetch("/api/transfermarkt", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: target.href }),
    });
    const result = await response.json() as Partial<TransfermarktProfile> & { error?: string };
    if (!response.ok) throw new Error(result.error || t("No se pudo leer el perfil."));
    return result;
  }

  /*
   * El puente local primero.
   *
   * Transfermarkt está detrás de un cortafuegos de AWS que bloquea las IPs de
   * centros de datos, y eso incluye a TODOS los proxies CORS públicos de
   * abajo: Jina responde 200 pero devuelve el muro de verificación en vez de
   * la ficha, y los otros dos ni llegan a conectar. Desde la IP de casa la
   * misma petición trae la página entera, así que se intenta por el puente
   * —que ya corre para StatsBomb y SkillCorner— antes de recurrir a ellos.
   *
   * Los proxies se quedan como respaldo para quien abra el sitio sin el
   * puente levantado: hoy no funcionan, pero esto cambia según lo que
   * Transfermarkt bloquee cada temporada, y no cuesta nada dejarlos.
   */
  const delPuente = await fetchFichaDelPuente(target.href);
  // Con la web cerrada, el puente devuelve la ficha de la API en JSON; si
  // llegara el HTML —porque la verificación se levante— se analiza como antes.
  const profile = delPuente?.api
    ? profileFromTmApi(delPuente.api, target.href)
    : parseTransfermarktProfile(delPuente?.html ?? await fetchHtmlThroughCorsProxy(target.href), target.href);
  if (!profile.name) {
    throw new Error(t("No pudimos reconocer el perfil. Revisa que sea la página principal del jugador."));
  }
  return profile;
}

async function fetchFichaDelPuente(url: string): Promise<{ html?: string; api?: TmApiPayload } | null> {
  try {
    const respuesta = await fetch(`${LOCAL_BRIDGE}/api/transfermarkt?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(35_000),
    });
    const datos = await respuesta.json() as { html?: string; motivo?: string; api?: TmApiPayload };
    // El muro de verificación no es un puente caído: hay que decirlo, porque
    // la salida es otra —abrir la ficha en el navegador y pegar el link—.
    if (datos.motivo === "verificacion") throw new Error(t("Transfermarkt pide verificación humana y bloquea la lectura automática. Abre la ficha en tu navegador, copia el link de la foto y pégalo en «Reemplazar imágenes»."));
    if (!respuesta.ok) return null;
    if (datos.api) return { api: datos.api };
    return datos.html?.trim() ? { html: datos.html } : null;
  } catch (error) {
    // El muro de verificación se propaga; un puente apagado, no: ahí se sigue
    // por los proxies, que es lo único que puede salvar a quien no lo tenga.
    if (error instanceof Error && error.message.includes("verificación")) throw error;
    return null;
  }
}

// Transfermarkt bloquea las IPs de la mayoría de proxies CORS públicos; el
// lector de Jina sí llega a la página real, así que va primero. Los demás
// quedan como respaldo por si Jina limita el número de peticiones.
const CORS_PROXIES: Array<{ nombre: string; url: (target: string) => string; headers?: Record<string, string>; timeoutMs: number }> = [
  { nombre: "jina", url: (target) => `https://r.jina.ai/${target}`, headers: { "x-return-format": "html" }, timeoutMs: 60_000 },
  { nombre: "allorigins", url: (target) => `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`, timeoutMs: 20_000 },
  { nombre: "codetabs", url: (target) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(target)}`, timeoutMs: 20_000 },
];

async function fetchHtmlThroughCorsProxy(url: string) {
  // Qué hizo cada uno, para que el aviso diga la causa y no el último error:
  // antes se veía "el proxy respondió 401" —el de corsproxy.io, que ahora pide
  // clave— aunque el problema fuera que Transfermarkt bloquea a todos.
  const intentos: string[] = [];
  for (const proxy of CORS_PROXIES) {
    try {
      const response = await fetch(proxy.url(url), {
        headers: proxy.headers,
        signal: AbortSignal.timeout(proxy.timeoutMs),
      });
      if (!response.ok) throw new Error(tf("El proxy respondió {code}.", { code: response.status }));
      const html = await response.text();
      if (html.length < 1_000) throw new Error(t("El proxy devolvió una respuesta vacía."));
      // Una página de bloqueo también puede llegar con estado 200: se valida
      // que el HTML contenga el encabezado real del perfil antes de aceptarlo.
      if (!html.includes("data-header")) throw new Error(t("El proxy devolvió una respuesta vacía."));
      return html;
    } catch (error) {
      intentos.push(`${proxy.nombre}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(
    `${t("No se pudo leer Transfermarkt desde la versión publicada.")} ${t("Abre la app desde el puente local, en http://127.0.0.1:7001, y funcionará sin proxies.")} (${intentos.join(" · ")})`,
  );
}

// ---- Puente local de plataformas (StatsBomb / SkillCorner) ----
// El mismo servidor local del recorte de fondos expone los datos de las APIs
// con las credenciales guardadas SOLO en esta máquina.
import { extractSeason, type DataRow, type SourceDataset } from "./scouting";
import { OPTA_URL, type FotoMensual, type OptaLiga } from "./maldonado";
import type { FilaEquipo } from "./estiloEquipo";
import type { LigaPartidos } from "./partido";
import type { LigaForma } from "./fases";
import type { EventosJugador } from "./snapshot";

const LOCAL_BRIDGE = "http://127.0.0.1:7001";

export { temporadasUtiles } from "./temporadas.ts";

export type SourcesStatus = { statsbomb: boolean; skillcorner: boolean };

export type ApiCompetition = {
  competition_id?: number;
  season_id?: number;
  id?: number;
  name: string;
  season: string;
  country?: string;
  /** Si el proveedor ya publicó partidos de esta temporada. Solo StatsBomb lo
   *  informa; en SkillCorner viene indefinido y se asume que sí. */
  hasMatches?: boolean;
};


async function bridgeJson<T>(path: string, timeoutMs = 60_000): Promise<T> {
  return (await bridgeFetch(path, timeoutMs)).json() as Promise<T>;
}

/** La respuesta del puente, ya comprobada: un error sale como excepción con su motivo. */
async function bridgeFetch(path: string, timeoutMs: number): Promise<Response> {
  const response = await fetch(`${LOCAL_BRIDGE}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    const cuerpo = await response.json().catch(() => null) as { error?: string; detail?: string } | null;
    // Una ruta que el puente no conoce —404, o 405 porque solo la atiende el
    // preflight— y sin error propio: el puente está sin actualizar.
    if ((response.status === 404 || response.status === 405) && (!cuerpo?.error || /^(Not Found|Method Not Allowed)$/.test(cuerpo.error))) {
      throw new Error(PUENTE_DESACTUALIZADO());
    }
    throw new Error([tf("El servidor local respondió {code}.", { code: response.status }), cuerpo?.error].filter(Boolean).join(" "));
  }
  return response;
}

/** El aviso de un puente que corre pero no tiene lo que la app le pide. */
export const PUENTE_DESACTUALIZADO = () => t("El servidor local está corriendo pero es una versión anterior. Actualízalo en la carpeta del proyecto: git checkout main && git pull && npm run bg:reiniciar");

/**
 * Por qué falló una petición al puente, en palabras.
 *
 * Un fallo de red (TypeError) no distingue un puente apagado de uno viejo
 * que responde sin CORS a una ruta que no conoce: se pregunta por el estado,
 * que existe en todas las versiones. Si contesta, está encendido y lo que
 * falta es actualizarlo.
 */
export async function motivoDeFallo(fallo: unknown): Promise<string> {
  if (fallo instanceof TypeError) {
    return (await fetchSourcesStatus())
      ? PUENTE_DESACTUALIZADO()
      : t("El servidor local no respondió. Arranca npm run bg:server y reintenta.");
  }
  return fallo instanceof Error ? fallo.message : String(fallo);
}

export async function fetchSourcesStatus(): Promise<SourcesStatus | null> {
  try {
    return await bridgeJson<SourcesStatus>("/api/sources/status", 2_500);
  } catch {
    return null;
  }
}

export function fetchStatsbombCompetitions() {
  return bridgeJson<ApiCompetition[]>("/api/statsbomb/competitions");
}

export function fetchSkillcornerCompetitions() {
  return bridgeJson<ApiCompetition[]>("/api/skillcorner/competitions");
}

function toDataset(fileName: string, season: string, rows: DataRow[], provider: SourceDataset["provider"]): SourceDataset {
  if (!rows.length) throw new Error(t("La plataforma no devolvió jugadores para esa competición."));
  return {
    fileName,
    season: extractSeason(season),
    headers: Object.keys(rows[0]),
    rows,
    provider,
    cargadoEl: Date.now(),
  };
}

export async function fetchStatsbombDataset(competition: ApiCompetition): Promise<SourceDataset> {
  const payload = await bridgeJson<{ rows: DataRow[] }>(
    `/api/statsbomb/player-stats?competition_id=${competition.competition_id}&season_id=${competition.season_id}`,
  );
  return toDataset(`StatsBomb · ${competition.name} ${competition.season}`, competition.season, payload.rows, "statsbomb");
}

/**
 * Estadísticas de temporada de cada equipo de una competición (StatsBomb).
 * Crudas: el estilo se calcula en lib/estiloEquipo.ts.
 */
/** Dónde aparece un jugador en todo el catálogo de StatsBomb de la suscripción (cargado o no). */
export type AparicionDeJugador = ApiCompetition & { equipo: string; minutos: number; partidos: number };

export async function fetchDondeAparece(jugador: string, nacimiento: string): Promise<{ apariciones: AparicionDeJugador[]; revisadas: number }> {
  const consulta = new URLSearchParams({ jugador, nacimiento });
  // La primera vez baja las ligas que no estén en disco: puede tardar un minuto.
  return bridgeJson(`/api/statsbomb/donde-aparece?${consulta.toString()}`, 300_000);
}

/** Los últimos `n` partidos de un jugador con su club y su fila con las columnas de la base (StatsBomb, por partido). */
export type FormaReciente = {
  /** Cada partido con su puesto o puestos (de las alineaciones), de más a menos minutos. */
  partidos: Array<{
    partido: number; fecha: string; rival: string; minutos: number; puestos?: Array<{ puesto: string; minutos: number }>;
    /** Goles de su equipo y del rival (un puente antiguo no los manda). */
    gf?: number; gc?: number;
    /** Su fila con solo ese partido (un puente antiguo no la manda). */
    fila?: Record<string, number>;
  }>;
  minutos: number;
  fila: Record<string, number>;
  /** Cuántos partidos jugó su equipo en la temporada. */
  del_equipo: number;
};

export async function fetchForma(competition: ApiCompetition, equipo: string, jugador: string, n: number): Promise<FormaReciente> {
  const consulta = new URLSearchParams({
    competition_id: String(competition.competition_id), season_id: String(competition.season_id), equipo, jugador, n: String(n),
  });
  return bridgeJson<FormaReciente>(`/api/statsbomb/forma?${consulta.toString()}`, 300_000);
}

export async function fetchStatsbombTeamStats(competition: ApiCompetition): Promise<FilaEquipo[]> {
  const payload = await bridgeJson<{ rows: FilaEquipo[] }>(
    `/api/statsbomb/team-stats?competition_id=${competition.competition_id}&season_id=${competition.season_id}`,
  );
  return payload.rows ?? [];
}

/**
 * En qué puestos juega un equipo en su temporada, de las alineaciones de
 * StatsBomb. La clave es la del perfil de estilo: "competición:temporada:equipo".
 */
export async function fetchPuestosDeEquipo(clave: string): Promise<Alineaciones> {
  const [competicion, temporada, equipo] = clave.split(":");
  return bridgeJson(
    `/api/statsbomb/team-positions?competition_id=${competicion}&season_id=${temporada}&team_id=${equipo}`,
    300_000,
  );
}

/**
 * El escudo de un equipo, de API-Football a través del puente. `liga` ayuda a
 * casar el nombre (se busca primero entre los equipos de esa liga). Sin clave
 * de API-Football, `logo` es null y `estado` dice "sin-clave".
 */
export async function fetchLogo(equipo: string, liga = ""): Promise<{ logo: string | null; estado?: string }> {
  return bridgeJson(`/api/logos?equipo=${encodeURIComponent(equipo)}&liga=${encodeURIComponent(liga)}`, 150_000);
}

/** Los jugadores de una liga con su valor y su fin de contrato, de Transfermarkt. */
export async function fetchMercadoDeLiga(liga: string): Promise<{ jugadores: JugadorDeMercado[]; estado?: string; incompleta?: boolean }> {
  // La primera vez son decenas de llamadas a Transfermarkt (una liga de 30
  // clubes, un minuto largo); después sale del disco del puente.
  return bridgeJson(`/api/transfermarkt/liga?liga=${encodeURIComponent(liga)}`, 300_000);
}

/** Los que no salieron en su liga, buscados por nombre y validados por nacimiento. */
export async function fetchMercadoPorNombre(jugadores: Array<{ nombre: string; nacimiento: string }>): Promise<Record<string, JugadorDeMercado | null>> {
  const respuesta = await fetch(`${LOCAL_BRIDGE}/api/transfermarkt/buscar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jugadores }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!respuesta.ok) throw new Error(tf("El servidor local respondió {code}.", { code: respuesta.status }));
  return (await respuesta.json() as { jugadores: Record<string, JugadorDeMercado | null> }).jugadores;
}

export type RolesDeLiga = {
  liga: string;
  temporada: string;
  partidos: number;
  roles: string[];
  jugadores: Array<{ jugador: string; equipo: string; intervenciones: number; roles: Record<string, number> }>;
};

/**
 * Los roles en la secuencia de todos los jugadores de una liga y temporada.
 * La primera vez el puente baja los eventos de todos los partidos: minutos.
 */
export async function fetchRolesDeSecuencia(liga: string, temporada: string): Promise<RolesDeLiga> {
  return bridgeJson<RolesDeLiga>(
    `/api/statsbomb/sequence-roles?liga=${encodeURIComponent(liga)}&temporada=${encodeURIComponent(temporada)}`,
    900_000,
  );
}

/** Cuántos partidos de la liga lleva leídos el puente; `total` es null mientras pide la lista. */
export type AvanceFlujo = { hechos: number; total: number | null };

/**
 * El flujo de posesión de todos los equipos de una liga y temporada: sus
 * pases y conducciones repartidos por la cancha (lib/flujoPosesion.ts).
 *
 * La primera vez el puente baja los eventos de todos los partidos —minutos—
 * y, con avance=1, lo hace aparte: responde 202 con el avance y aquí se
 * vuelve a preguntar hasta que llega la liga. Ninguna petición queda abierta
 * minutos, que es lo que el navegador corta. Un puente de antes del 202 no
 * conoce avance=1 y responde la liga en una sola petición larga, y por eso el
 * plazo de cada una sigue siendo amplio.
 */
export async function fetchFlujoDePosesion(competicion: ApiCompetition, alAvanzar?: (avance: AvanceFlujo) => void): Promise<LigaFlujo> {
  const ruta = `/api/statsbomb/possession-flow?competition_id=${competicion.competition_id}&season_id=${competicion.season_id}&avance=1`;
  for (;;) {
    const respuesta = await bridgeFetch(ruta, 900_000);
    if (respuesta.status !== 202) return respuesta.json() as Promise<LigaFlujo>;
    const avance = await respuesta.json().catch(() => null) as Partial<AvanceFlujo> | null;
    alAvanzar?.({ hechos: Number(avance?.hechos) || 0, total: typeof avance?.total === "number" ? avance.total : null });
    await new Promise((resolver) => setTimeout(resolver, 2_000));
  }
}

/**
 * Todos los partidos jugados de una liga y temporada, de los dos lados: la
 * formación y los puestos del once de cada equipo y sus estadísticas del
 * partido (lib/partido.ts). La primera vez baja las formaciones de los
 * eventos: minutos en una liga entera; después sale del disco del puente.
 */
export function fetchPartidosDeLiga(competicion: number, temporada: number) {
  return bridgeJson<LigaPartidos>(`/api/statsbomb/team-matches?competition_id=${competicion}&season_id=${temporada}`, 1_800_000);
}

/**
 * La forma de cada equipo en cada partido de una liga y temporada: dónde
 * defiende y presiona, cuánto mide su bloque, dónde recupera, por dónde
 * ataca (lib/fases.ts). La primera vez baja los eventos de toda la liga.
 */
export function fetchFormaDeLiga(competicion: number, temporada: number) {
  return bridgeJson<LigaForma>(`/api/statsbomb/team-shape?competition_id=${competicion}&season_id=${temporada}`, 1_800_000);
}

/**
 * Cada córner y falta al área de una liga y temporada (lib/balonParado.ts).
 * Sale de los mismos resúmenes por partido que los duelos: la primera vez
 * baja los eventos de toda la liga.
 */
export function fetchBalonParado(competicion: number, temporada: number) {
  return bridgeJson<LigaDeParado>(`/api/statsbomb/set-pieces?competition_id=${competicion}&season_id=${temporada}`, 1_800_000);
}

export type ExtrasDeEquipo = {
  partidos: number;
  conPpda: number;
  /** Media por partido: las estadísticas por partido no traen los conteos. */
  ppda: number | null;
  ppdaContra: number | null;
  minutosTotales: number;
  formaciones: Array<{ formacion: string; minutos: number; inicios: number }>;
};

/**
 * Formaciones más usadas y PPDA a favor y en contra de un equipo. La clave es
 * la del perfil de estilo: "competición:temporada:equipo". La primera vez baja
 * los eventos de sus partidos (un par de minutos); después sale de la caché.
 */
export async function fetchExtrasDeEquipo(clave: string): Promise<ExtrasDeEquipo> {
  const [competicion, temporada, equipo] = clave.split(":");
  return bridgeJson<ExtrasDeEquipo>(
    `/api/statsbomb/team-extras?competition_id=${competicion}&season_id=${temporada}&team_id=${equipo}`,
    300_000,
  );
}

/** Game intelligence de SkillCorner por equipo: promedios por jugador y partido. */
export async function fetchSkillcornerTeamStats(edition: ApiCompetition): Promise<Array<Record<string, unknown>>> {
  const payload = await bridgeJson<{ rows: Array<Record<string, unknown>> }>(
    `/api/skillcorner/team-stats?competition_edition_id=${edition.id}`,
  );
  return payload.rows ?? [];
}

/**
 * Los eventos de un jugador en su temporada de StatsBomb, para la ficha
 * ampliada. La primera vez de un equipo el puente baja sus ~30 partidos (un
 * par de minutos); después salen del disco.
 */
export function fetchEventosJugador(liga: string, temporada: string, equipo: string, jugador: string) {
  const q = (valor: string) => encodeURIComponent(valor);
  return bridgeJson<EventosJugador>(
    `/api/statsbomb/player-events?liga=${q(liga)}&temporada=${q(temporada)}&equipo=${q(equipo)}&jugador=${q(jugador)}`,
    300_000,
  );
}

export async function fetchSkillcornerDataset(competition: ApiCompetition): Promise<SourceDataset> {
  const payload = await bridgeJson<{ rows: DataRow[] }>(
    `/api/skillcorner/player-stats?competition_edition_id=${competition.id}`,
  );
  return toDataset(`SkillCorner · ${competition.name} ${competition.season}`, competition.season, payload.rows, "skillcorner");
}

// ---- Carreras sin balón, evento a evento ----

/** Una carrera con sus coordenadas: lo que dibuja una flecha en el mapa. */
export type CarreraSinBalon = {
  player_name: string;
  team_shortname: string;
  event_subtype: string;
  period: string;
  x_start: number | null;
  y_start: number | null;
  x_end: number | null;
  y_end: number | null;
  speed_avg: number | null;
  speed_avg_band: string;
  distance_covered: number | null;
  dangerous: boolean;
  received: boolean;
  targeted: boolean;
  xthreat: number | null;
  break_defensive_line: boolean;
  lead_to_shot: boolean;
  lead_to_goal: boolean;
  /** El partido del que salió. Falta si el puente es anterior a este campo. */
  match_id?: number;
};

/** Un partido de la temporada del equipo, para poder mirar uno solo. */
export type PartidoCarreras = {
  id: number;
  /** ISO, tal como lo da SkillCorner. */
  fecha: string;
  local: string;
  visitante: string;
  /** Nulos si SkillCorner no trae el marcador en el listado. */
  golesLocal: number | null;
  golesVisitante: number | null;
  /** Falso si no está procesado o no entra en la suscripción. */
  conDatos: boolean;
};

export type RespuestaCarreras = {
  runs: CarreraSinBalon[];
  jugadores: string[];
  partidos: number;
  partidosConDatos: number;
  /** Por qué un partido no trae datos: calidad, sin_procesar, sin_licencia. */
  estados: Record<string, number>;
  /** Más recientes primero. Falta con un puente antiguo: entonces no hay selector. */
  listaPartidos?: PartidoCarreras[];
};

/**
 * Carreras sin balón de una temporada, por equipo. Pasa por el puente local
 * porque SkillCorner sirve un CSV por partido: la temporada entera son
 * decenas de llamadas que el servidor cachea en disco.
 *
 * La primera carga de un equipo tarda (baja todos sus partidos); a partir de
 * ahí sale del caché en milisegundos, por eso el timeout es largo.
 */
export function fetchOffBallRuns(competitionEditionId: number, equipo: string) {
  return bridgeJson<RespuestaCarreras>(
    `/api/skillcorner/off-ball-runs?competition_edition_id=${competitionEditionId}&team=${encodeURIComponent(equipo)}`,
    300_000,
  );
}

/** Los clubes de una edición, para elegirlos en vez de teclearlos. */
export function fetchSkillcornerTeams(competitionEditionId: number) {
  return bridgeJson<string[]>(`/api/skillcorner/teams?competition_edition_id=${competitionEditionId}`, 60_000);
}


// ---- Mesa de detección: ratings de liga y fotos mensuales ----

/**
 * Ratings de Opta Power Rankings. El feed es público y responde con
 * `access-control-allow-origin: *`, así que se lee directo desde el navegador
 * y funciona igual en GitHub Pages que en local, sin pasar por el puente.
 *
 * Devuelve null si no se pudo leer: quien llama decide qué decir en pantalla,
 * pero nunca se rellena con un valor inventado.
 */
export async function fetchOptaLeagueMeta(): Promise<OptaLiga[] | null> {
  try {
    const response = await fetch(OPTA_URL, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return null;
    const payload = await response.json() as OptaLiga[];
    return Array.isArray(payload) && payload.length ? payload : null;
  } catch {
    return null;
  }
}

export type ResumenFoto = {
  archivo: string;
  liga: string;
  ligaNombre: string;
  mes: string;
  generado: string;
  minutosMin: number;
  jugadores: number;
};

/**
 * Las fotos mensuales viven SOLO en el servidor local (~/.fos-scouting/
 * snapshots). El repositorio es público y los datos de Wyscout están bajo
 * licencia: no pueden viajar a GitHub. Sin servidor, la función avisa en vez
 * de fallar en silencio.
 */
export async function fetchSnapshotList(liga: string): Promise<ResumenFoto[]> {
  try {
    return await bridgeJson<ResumenFoto[]>(`/api/snapshots/list?liga=${encodeURIComponent(liga)}`, 5_000);
  } catch {
    return [];
  }
}

export async function fetchSnapshot(liga: string, mes: string): Promise<FotoMensual | null> {
  try {
    return await bridgeJson<FotoMensual>(
      `/api/snapshots/get?liga=${encodeURIComponent(liga)}&mes=${encodeURIComponent(mes)}`,
      5_000,
    );
  } catch {
    return null;
  }
}

/** URL de descarga del respaldo: el navegador la abre y baja el ZIP. */
export function snapshotExportUrl() {
  return `${LOCAL_BRIDGE}/api/snapshots/export`;
}

/** Restaura un respaldo. Las fotos del ZIP pisan las del mismo mes y liga. */
export async function importSnapshots(archivo: File): Promise<{ importadas: number; omitidas: number }> {
  const cuerpo = new FormData();
  cuerpo.append("archivo", archivo);
  let response: Response;
  try {
    response = await fetch(`${LOCAL_BRIDGE}/api/snapshots/import`, {
      method: "POST", body: cuerpo, signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new Error(t("El servidor local no está corriendo. Arranca npm run bg:server y reintenta."));
  }
  const payload = await response.json() as { importadas?: number; omitidas?: number; error?: string };
  if (!response.ok) throw new Error(payload.error || t("No se pudo restaurar el respaldo."));
  return { importadas: payload.importadas ?? 0, omitidas: payload.omitidas ?? 0 };
}

export async function saveSnapshot(foto: FotoMensual): Promise<{ archivo: string; ruta: string; jugadores: number }> {
  let response: Response;
  try {
    response = await fetch(`${LOCAL_BRIDGE}/api/snapshots/save`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(foto),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error(t("El servidor local no está corriendo. Arranca npm run bg:server y reintenta."));
  }
  const payload = await response.json() as { archivo?: string; ruta?: string; jugadores?: number; error?: string };
  if (!response.ok || !payload.archivo) throw new Error(payload.error || t("No se pudo guardar la foto del mes."));
  return { archivo: payload.archivo, ruta: payload.ruta ?? "", jugadores: payload.jugadores ?? 0 };
}

// ---- Lecturas escritas por Claude (vía el puente local) ----
// La clave de Anthropic nunca llega al navegador: el texto se pide al
// servidor local, que es quien la guarda.

export type AiSummaryKind = "quick" | "extended" | "comparison";

export type AiPlayerFacts = {
  name: string;
  team: string;
  position: string;
  cohortLabel: string;
  age: string | number;
  minutes: string | number;
  matches: string | number;
  cohortSize: number;
  sources: string;
  league?: string;
  season?: string;
};

export type AiMetricFact = { label: string; value: number; percentile: number; inverse?: boolean };
/** Una familia (rasgo que junta varias métricas) con su percentil frente a su posición. */
export type AiFamilyFact = { familia: string; percentil: number };

export async function fetchAiSummary(body: {
  kind: AiSummaryKind;
  lang: string;
  player: AiPlayerFacts;
  metrics: AiMetricFact[];
  candidate?: AiPlayerFacts;
  candidateMetrics?: AiMetricFact[];
  similarity?: number;
  /** Solo la lectura rápida: el jugador entero para analizarlo, no solo la ficha. */
  families?: AiFamilyFact[];
  extraMetrics?: AiMetricFact[];
}): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${LOCAL_BRIDGE}/api/ai/summary`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(150_000),
    });
  } catch {
    throw new Error(t("El servidor local no está corriendo. Arranca npm run bg:server y reintenta."));
  }
  const payload = await response.json() as { text?: string; error?: string };
  if (!response.ok || !payload.text) {
    const detail = payload.error ?? "";
    // Por defecto escribe Claude Code con la cuenta de Claude (el plan, sin créditos).
    if (/not logged in|\/login/i.test(detail)) throw new Error(t("Claude Code no tiene tu sesión iniciada. Ejecuta una vez claude auth login en la terminal y reintenta."));
    if (/usage limit|limit reached|rate limit/i.test(detail)) throw new Error(t("Llegaste al límite de uso de tu plan de Claude. Reintenta cuando se renueve."));
    if (/sin-claude-code/i.test(detail)) throw new Error(t("No encuentro Claude Code en este Mac. Instálalo e inicia sesión con tu cuenta de Claude."));
    if (/credit balance|billing/i.test(detail)) throw new Error(t("La cuenta de Anthropic no tiene saldo. Recarga créditos y reintenta."));
    if (/sin clave/i.test(detail)) throw new Error(t("Falta la clave de Anthropic en el servidor local."));
    throw new Error(detail || t("No se pudo escribir el texto."));
  }
  return payload.text.trim();
}

/** Las listas de seguimiento compartidas (el archivo de iCloud Drive que lleva el puente). */
export type SeguimientoRemoto = { estado: unknown; version: string; compartida: boolean; donde: string };

export function fetchSeguimientoCompartido(): Promise<SeguimientoRemoto> {
  return bridgeJson<SeguimientoRemoto>("/api/seguimiento", 15_000);
}

/**
 * Guarda las listas en el archivo compartido. `version` es la que se leyó:
 * si otro computador escribió entre medio, no se pisa y vuelve lo suyo para
 * juntarlo otra vez.
 */
export async function guardarSeguimientoCompartido(estado: unknown, version: string): Promise<
  { ok: true; version: string; compartida: boolean; donde: string } | { ok: false; conflicto: SeguimientoRemoto }
> {
  const respuesta = await fetch(`${LOCAL_BRIDGE}/api/seguimiento`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ estado, version }),
    signal: AbortSignal.timeout(15_000),
  });
  const cuerpo = await respuesta.json().catch(() => null) as ({ error?: string; estado?: unknown; version?: string; compartida?: boolean; donde?: string } | null);
  if (respuesta.status === 409 && cuerpo) {
    return { ok: false, conflicto: { estado: cuerpo.estado, version: cuerpo.version ?? "", compartida: true, donde: "" } };
  }
  if (!respuesta.ok) throw new Error([tf("El servidor local respondió {code}.", { code: respuesta.status }), cuerpo?.error].filter(Boolean).join(" "));
  return { ok: true, version: cuerpo?.version ?? "", compartida: Boolean(cuerpo?.compartida), donde: cuerpo?.donde ?? "" };
}
