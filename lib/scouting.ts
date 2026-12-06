import { formatPlayerPositions, mergePlayerPositions, primaryPositionRole, roleCohort } from "./positions.ts";
import { numberLocale, t, tf } from "./i18n.ts";
import { SIMILARITY_METRIC_GROUPS, similarityMetricGroup } from "./similarityMetricGroups.ts";
// procedencia.ts solo importa tipos de este archivo: no hay ciclo en ejecución.
import { ligaYAnioDe } from "./procedencia.ts";

export type CellValue = string | number | boolean | Date | null | undefined;
export type DataRow = Record<string, CellValue>;

export type SourceDataset = {
  fileName: string;
  season: number;
  headers: string[];
  rows: DataRow[];
  /** Plataforma de origen; los minutos no se suman entre proveedores distintos. */
  provider?: MetricSource;
  /** Cuándo se leyó el archivo o se pidió a la plataforma (milisegundos). Lo firma el pie del PDF. */
  cargadoEl?: number;
  /**
   * El nombre del archivo tal como se subió, si después se le puso liga y
   * temporada a mano (ver lib/nombresDeBase.ts). Es la identidad de la base:
   * dos Excel distintos pueden acabar con el mismo nombre de liga.
   */
  nombreOriginal?: string;
};

export type AggregationResult = {
  rows: DataRow[];
  headers: string[];
  playerColumn: string;
  minutesColumn: string;
  matchesColumn: string;
  warnings: string[];
};

export type MetricColorGroup = "finishing" | "creating" | "passing" | "defending" | "goalkeeper" | "physical";

export type MetricSource = "wyscout" | "statsbomb" | "skillcorner";
/** El orden de los bloques del mapping de roles: primero Wyscout, después StatsBomb y al final SkillCorner. */
export const METRIC_SOURCE_ORDER: MetricSource[] = ["wyscout", "statsbomb", "skillcorner"];

export type RadarMetric = {
  key: string;
  label: string;
  value: number;
  percentile: number;
  group: number;
  colorGroup?: MetricColorGroup;
  inverse?: boolean;
  source?: MetricSource;
  /** Nº de valores reales de la cohorte contra los que se calculó el percentil */
  sample?: number;
  sinIndice?: boolean;
  familia?: string;
  familiaPrincipal?: boolean;
};

export type PlayerReport = {
  player: string;
  team: string;
  position: string;
  cohort: string;
  age: string;
  /** En ISO, o "" si la base no la trae. La ficha la enseña si Transfermarkt no la da. */
  birthDate: string;
  foot: string;
  passport: string;
  marketValue: string;
  contract: string;
  matches: number;
  minutes: number;
  goals: number;
  assists: number;
  cohortSize: number;
  /** Percentil medio, tal cual. Es lo que muestra el centro del radar. */
  score: number;
  /** Con cuánto peso ordena en un ranking. Ver `indiceDeScouting`. */
  indice: number;
  /** Cuántas métricas sostienen el índice: sin las que no separan ni las repetidas de familia. */
  metricasDelIndice: number;
  metrics: RadarMetric[];
  reading: string;
  /**
   * Cómo se consiguió el radar cuando el perfil normal lo dejaba vacío. Solo
   * aparece si se pidió `rescate` y el jugador tiene minutos:
   *  - "sin-minimo": nadie de su posición llega al mínimo de minutos; se mide
   *    contra todos los de su posición.
   *  - "sin-posicion": la base no le registra posición; se mide contra todos
   *    los jugadores de campo.
   *  - "solo-disponibles": no tiene ninguna métrica de su perfil (suele ser una
   *    fila con solo físicos); se enseñan las que sí tiene.
   */
  rescate?: "sin-minimo" | "sin-posicion" | "solo-disponibles";
  /** La cohorte forzada no tenía métricas para él y se volvió a la automática. */
  cohorteDescartada?: string;
  /** Las métricas elegidas a mano no existen en esta base y se usó el set del perfil. */
  seleccionDescartada?: boolean;
  /**
   * Contra quién se midió, cuando se pidió medir contra su liga (`porLiga`):
   *  - modo "liga": los de su puesto en sus mismas liga y temporada (`claves`).
   *  - modo "todas": se pidió su liga pero no llegaba al mínimo de jugadores
   *    (`enSuLiga` dice cuántos había) y se midió contra todas las cargadas.
   * Sin `porLiga`, o con una sola competición cargada, no aparece.
   */
  frente?: { modo: "liga" | "todas"; claves: string[]; enSuLiga: number };
};

/**
 * Por debajo de este número de jugadores de su puesto, su liga no da para un
 * percentil: con nueve pares, un solo jugador mueve once puntos. Es el mismo
 * mínimo que usa la búsqueda de similares en su modo por liga.
 */
export const MINIMO_COHORTE_EN_SU_LIGA = 10;

const PLAYER_ALIASES = ["player", "jugador", "player name", "nombre jugador"];
const MINUTES_ALIASES = ["minutes played", "minutes", "mins", "minutos jugados", "minutos"];
const MATCHES_ALIASES = ["matches played", "matches", "apps", "appearances", "partidos jugados", "partidos"];
const AGE_ALIASES = ["age", "edad"];
const POSITION_ALIASES = ["position", "posicion especifica", "posicion"];
const TEAM_ALIASES = ["team within selected timeframe", "equipo durante el periodo seleccionado", "team", "equipo"];

/**
 * Los nombres de columna son pocos —unos cientos— y se normalizan miles de
 * veces: cada búsqueda de columna recorre las cabeceras enteras. Con memoria
 * el acierto es prácticamente del 100% y el mapa nunca crece, así que aquí no
 * hace falta tope.
 */
const memoCabecera = new Map<string, string>();

export function normalizeHeader(value: unknown) {
  const bruto = String(value ?? "");
  const recordado = memoCabecera.get(bruto);
  if (recordado !== undefined) return recordado;
  const limpio = bruto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();
  memoCabecera.set(bruto, limpio);
  return limpio;
}

export function extractSeason(fileName: string) {
  // Preferir siempre el último año de 4 dígitos ("U23 2026.xlsx" → 2026, no
  // 2023); solo si no existe, aceptar un número de 2 dígitos aislado.
  const fullYears = fileName.match(/\b(?:19|20)\d{2}\b/g);
  if (fullYears?.length) return Number(fullYears[fullYears.length - 1]);
  const shortYears = fileName.match(/\b\d{2}\b/g);
  if (shortYears?.length) return 2000 + Number(shortYears[shortYears.length - 1]);
  return 0;
}

export function numeric(value: CellValue): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : Number.NaN;
  if (value === null || value === undefined || value === "") return Number.NaN;
  const raw = String(value).trim().replace(/%$/, "").replace(/\s/g, "");
  // Con los dos separadores, el último es el decimal: "1.234,5" y "1,234.5"
  // son el mismo número. Antes se daba por hecho el formato europeo y
  // "1,234.5" salía 1,2345.
  const punto = raw.lastIndexOf(".");
  const coma = raw.lastIndexOf(",");
  if (punto >= 0 && coma >= 0) {
    const decimal = punto > coma ? "." : ",";
    const parsed = Number(raw.replaceAll(decimal === "." ? "," : ".", "").replace(decimal, "."));
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }
  // "2,340" / "2.340" / "1,234,567" son números con separador de miles, no
  // decimales: grupos de exactamente 3 dígitos tras el primer separador. La
  // parte entera nunca es 0: "0.123" es un decimal de tres cifras —xG,
  // OBV, cualquier ratio de StatsBomb—, no 123.
  if (/^[+-]?[1-9]\d{0,2}([.,]\d{3})+$/.test(raw)) {
    return Number(raw.replace(/[.,]/g, ""));
  }
  const parsed = Number(raw.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

// Letras cirílicas y griegas idénticas de forma a las latinas. Aparecen en los
// exports y parten a un jugador en dos: "Erik" y "Еrik" no son el mismo texto
// aunque se vean iguales.
const HOMOGLIFOS: Record<string, string> = {
  "\u0410": "A", "\u0412": "B", "\u0415": "E", "\u041A": "K", "\u041C": "M", "\u041D": "H",
  "\u041E": "O", "\u0420": "P", "\u0421": "C", "\u0422": "T", "\u0425": "X",
  "\u0430": "a", "\u0435": "e", "\u043E": "o", "\u0440": "p", "\u0441": "c", "\u0443": "y", "\u0445": "x",
  "\u0391": "A", "\u0392": "B", "\u0395": "E", "\u0397": "H", "\u039A": "K", "\u039C": "M",
  "\u039D": "N", "\u039F": "O", "\u03A1": "P", "\u03A4": "T", "\u03A7": "X", "\u03BF": "o",
};

/**
 * Memoria de nombres ya normalizados.
 *
 * Normalizar es puro y carísimo: cinco pasadas de expresión regular más un
 * normalize() por llamada, y en un cruce de dieciséis ligas se lleva la mitad
 * del tiempo total. No es que sea lento de más, es que se llama miles de veces
 * sobre los mismos nombres: cada candidato a fusión se compara contra todos
 * los de su vecindad de apellido, y en cada comparación se vuelve a normalizar
 * a los dos. A partir de la segunda vez esto es una búsqueda en un Map.
 */
const memoIdentidad = new Map<string, string>();

function normalizeIdentityText(value: CellValue) {
  const bruto = String(value ?? "");
  const recordado = memoIdentidad.get(bruto);
  if (recordado !== undefined) return recordado;
  const limpio = bruto
    .replace(/[\u0400-\u04FF\u0370-\u03FF]/g, (letra) => HOMOGLIFOS[letra] ?? letra)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  // Tope por si una sesión larga encadena bases muy distintas. Se vacía entera
  // en lugar de llevar cuentas de uso: rehacer el trabajo perdido cuesta menos
  // que administrar un desalojo fino.
  if (memoIdentidad.size > 200_000) memoIdentidad.clear();
  memoIdentidad.set(bruto, limpio);
  return limpio;
}

/**
 * Edad utilizable para comparar identidades. Una celda vacía es una edad
 * DESCONOCIDA, no un cero: Number("") vale 0 y es finito, así que sin este
 * filtro el motor creía que el jugador tenía cero años y lo separaba de su
 * propia ficha en la otra plataforma.
 */
function edadComparable(value: string) {
  const texto = String(value ?? "").trim();
  if (!texto) return Number.NaN;
  const numero = Number(texto);
  return Number.isFinite(numero) && numero > 0 ? numero : Number.NaN;
}

function normalizeIdentityAge(value: CellValue) {
  const age = numeric(value);
  return Number.isFinite(age) ? String(age) : normalizeIdentityText(value);
}

export function findColumn(headers: string[], aliases: string[], contains = false) {
  const normalized = headers.map((header) => [header, normalizeHeader(header)] as const);
  for (const alias of aliases) {
    const target = normalizeHeader(alias);
    const match = normalized.find(([, header]) => contains ? header.includes(target) : header === target);
    if (match) return match[0];
  }
  return "";
}

export function detectCoreColumns(headers: string[]) {
  const player = findColumn(headers, PLAYER_ALIASES) || findColumn(headers, ["player", "jugador"], true);
  const minutes = findColumn(headers, MINUTES_ALIASES);
  const matches = findColumn(headers, MATCHES_ALIASES);
  return { player, minutes, matches };
}

function uniqueText(values: CellValue[]) {
  const seen = new Set<string>();
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text && text.toLowerCase() !== "nan") seen.add(text);
  }
  return [...seen].sort((a, b) => a.localeCompare(b, "es")).join(", ");
}

function isPer90(header: string) {
  return /(^|\s)(per\s*90|per90|90)(\s|$)/i.test(normalizeHeader(header)) || /\/\s*90/i.test(header);
}

function isPercentage(header: string) {
  const h = normalizeHeader(header);
  return header.includes("%") || /\b(pct|percentage|accuracy|precision|success|successful|won)\b/i.test(h);
}

function findDenominatorHeader(percentHeader: string, headers: string[]) {
  const p = normalizeHeader(percentHeader);
  const rules: Array<[RegExp, string[]]> = [
    [/defensive duels won|duelos defensivos ganados/, ["defensive duels per 90", "duelos defensivos 90"]],
    [/aerial duels won|duelos aereos ganados/, ["aerial duels per 90", "duelos aereos 90"]],
    [/offensive duels won|duelos ofensivos ganados/, ["offensive duels per 90", "duelos ofensivos 90"]],
    [/duels won|duelos ganados/, ["duels per 90", "duelos 90"]],
    [/shots on target|tiros a la porteria|remates a puerta/, ["shots per 90", "shots", "remates 90", "remates"]],
    [/goal conversion|conversion de gol/, ["shots per 90", "shots", "remates 90", "remates"]],
    [/cross/, ["crosses per 90", "crosses attempted", "centros 90"]],
    [/dribbl|regates/, ["dribbles per 90", "dribbles attempted", "regates 90"]],
    [/forward pass|pases hacia adelante/, ["forward passes per 90", "pases hacia adelante 90"]],
    [/back pass|pases hacia atras/, ["back passes per 90", "pases hacia atras 90"]],
    [/lateral pass|pases laterales/, ["lateral passes per 90", "pases laterales 90"]],
    [/long pass|pases largos/, ["long passes per 90", "pases largos 90"]],
    [/progressive pass|pases progresivos/, ["progressive passes per 90", "pases progresivos 90"]],
    [/final third|ultimo tercio/, ["passes to final third per 90", "pases al ultimo tercio 90"]],
    [/penalty area|area de penalti/, ["passes to penalty area per 90", "pases al area de penalti 90"]],
    [/smart pass|pases inteligentes/, ["smart passes per 90", "pases inteligentes 90"]],
    [/through pass|pases filtrados/, ["through passes per 90", "pases filtrados 90"]],
    [/pass completion|accurate passes|precision pases/, ["passes per 90", "passes attempted", "pases 90"]],
  ];
  const rule = rules.find(([pattern]) => pattern.test(p));
  return rule ? findColumn(headers, rule[1]) : "";
}

function denominatorWeight(row: DataRow, denominator: string, minutesColumn: string) {
  const den = numeric(row[denominator]);
  if (!Number.isFinite(den)) return Number.NaN;
  if (isPer90(denominator)) {
    const mins = numeric(row[minutesColumn]);
    return Number.isFinite(mins) ? den * mins / 90 : Number.NaN;
  }
  return den;
}

function average(values: number[]) {
  const valid = values.filter(Number.isFinite);
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : Number.NaN;
}

function weightedAverage(entries: Array<{ value: number; weight: number }>) {
  const valid = entries.filter(({ value, weight }) => Number.isFinite(value) && Number.isFinite(weight) && weight > 0);
  const weight = valid.reduce((sum, entry) => sum + entry.weight, 0);
  return weight ? valid.reduce((sum, entry) => sum + entry.value * entry.weight, 0) / weight : Number.NaN;
}

function maxPerProvider(entries: Array<{ row: DataRow; provider: MetricSource }>, pick: (row: DataRow) => number) {
  const perProvider = new Map<string, number>();
  for (const entry of entries) {
    perProvider.set(entry.provider, (perProvider.get(entry.provider) ?? 0) + pick(entry.row));
  }
  return Math.max(0, ...perProvider.values());
}

/**
 * Minutos, partidos y goles de varias temporadas: el máximo entre
 * proveedores dentro de cada temporada, y la suma entre temporadas.
 *
 * El máximo entre proveedores existe porque Wyscout y StatsBomb describen los
 * mismos minutos de la misma temporada. Aplicado a todo junto fallaba al
 * mezclar proveedores entre temporadas: un Excel de Wyscout de 2025 con 1.500
 * minutos y StatsBomb 2026 con 476 daban 1.500, no 1.976.
 */
function sumaPorTemporadas(entries: Array<{ row: DataRow; provider: MetricSource; season: number }>, pick: (row: DataRow) => number) {
  const porTemporada = new Map<number, typeof entries>();
  for (const entry of entries) porTemporada.set(entry.season, [...(porTemporada.get(entry.season) ?? []), entry]);
  let total = 0;
  for (const suyas of porTemporada.values()) total += maxPerProvider(suyas, pick);
  return total;
}

// ---- Equivalencia y canonización de nombres de club ----
// Los exports escriben el mismo club de formas distintas ("Cavalry FC",
// "Cavalry", "Vancouver Football Club"). Se agrupan para que el desplegable
// de equipos muestre una sola entrada por club.
const CLUB_STOPWORDS = new Set(["fc", "cf", "sc", "afc", "cd", "ac", "fk", "sk", "club", "football", "futbol", "soccer", "de", "du", "des", "the"]);
const CLUB_ALIAS_GROUPS = [["york united", "inter toronto"]];
/**
 * Compara dos nombres de club permitiendo siglas: un token corto vale por las
 * palabras siguientes de la otra lista si deletrea sus iniciales. Exige que la
 * sigla tenga al menos dos letras y consuma al menos dos palabras, para que
 * "FC" o un "II" no se traguen medio nombre.
 */
/** Distancia de edición acotada: solo interesa si difieren en ≤1 letra. */
function difiereEnUnaLetra(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  const [corta, larga] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0, j = 0, fallos = 0;
  while (i < corta.length && j < larga.length) {
    if (corta[i] === larga[j]) { i += 1; j += 1; continue; }
    fallos += 1;
    if (fallos > 1) return false;
    if (corta.length === larga.length) { i += 1; j += 1; } else { j += 1; }
  }
  return fallos + (larga.length - j) + (corta.length - i) <= 1;
}

/** Mismo nombre salvo una errata de una letra en una palabra larga. */
/**
 * Nombres de pila equivalentes: uno es prefijo del otro ("Max" de "Maxwell")
 * o forman un par de diminutivo conocido. Solo se consulta cuando el apellido
 * y el club ya coinciden, que es lo que hace segura la equivalencia.
 */
const DIMINUTIVOS: Record<string, string> = {
  drew: "andrew", andy: "andrew", bob: "robert", bill: "william", liam: "william",
  dick: "richard", jack: "john", harry: "henry", ted: "edward", ned: "edward",
  peppe: "giuseppe", pepe: "jose", pancho: "francisco", paco: "francisco",
  nacho: "ignacio", chema: "josemaria", lalo: "eduardo", memo: "guillermo",
  toni: "antonio", tony: "anthony", chuck: "charles", hank: "henry", jim: "james",
  sully: "sullivan", jerry: "gerald", larry: "lawrence", terry: "terence",
  // Vistos sin enlazar en la base real: SkillCorner escribe el nombre corto y
  // StatsBomb el de registro.
  manny: "emmanuel", dany: "daniel", danny: "daniel", nando: "fernando",
  gigi: "luigi", mo: "mohamed", momo: "mohamed",
};
function nombresDePilaEquivalentes(a: string, b: string) {
  if (a === b) return true;
  const [corto, largo] = a.length <= b.length ? [a, b] : [b, a];
  if (corto.length >= 3 && largo.startsWith(corto)) return true;
  // Recorte por delante: "Tomiwa" de "Oluwatomiwa". Se pide más longitud que
  // en el prefijo porque una terminación común engaña más fácil.
  if (corto.length >= 5 && largo.endsWith(corto)) return true;
  /*
   * Cuatro letras bastan cuando lo que se recorta es largo de verdad.
   *
   * Es el patrón yoruba: "Femi" de "Oluwafemi", "Timi" de "Oluwarotimi". Con
   * el umbral en cinco se quedaban sin enlazar, y son la misma persona con el
   * mismo club y la misma edad. Se exige que el nombre largo tenga nueve
   * letras o más para que la coincidencia no pueda ser casual: dos nombres
   * cortos que acaben igual no valen.
   */
  if (corto.length >= 4 && largo.length >= 9 && largo.endsWith(corto)) return true;
  return DIMINUTIVOS[corto] === largo || DIMINUTIVOS[largo] === corto;
}

function nombresCasiIguales(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  let distintas = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] === b[i]) continue;
    distintas += 1;
    if (distintas > 1) return false;
    if (Math.min(a[i].length, b[i].length) < 6 || !difiereEnUnaLetra(a[i], b[i])) return false;
  }
  return distintas === 1;
}

function mismaSecuenciaConSiglas(a: string[], b: string[]): boolean {
  const avanzar = (corta: string[], larga: string[]) => {
    let i = 0;
    let j = 0;
    let huboSigla = false;
    while (i < corta.length && j < larga.length) {
      if (corta[i] === larga[j]) { i += 1; j += 1; continue; }
      const sigla = corta[i];
      if (sigla.length >= 2 && sigla.length <= 4) {
        const consumidas = larga.slice(j, j + sigla.length);
        if (consumidas.length === sigla.length && consumidas.every((palabra, indice) => palabra[0] === sigla[indice])) {
          i += 1; j += sigla.length; huboSigla = true; continue;
        }
      }
      return false;
    }
    return huboSigla && i === corta.length && j === larga.length;
  };
  return avanzar(a, b) || avanzar(b, a);
}

const clubTokens = (value: string) => value.split(" ").filter((token) => token && !CLUB_STOPWORDS.has(token));

/*
 * Filial o primer equipo. "Toronto FC" y "Toronto FC II" son dos plantillas
 * en dos ligas (MLS y MLS Next Pro), pero por palabras una está dentro de la
 * otra y la regla de subconjunto las juntaba: el primer equipo desaparecía
 * dentro de su filial y los jugadores de las dos ligas se fundían. Si solo
 * uno de los dos nombres dice que es filial, son clubes distintos.
 */
const MARCAS_DE_FILIAL = new Set(["ii", "2", "b", "jong", "u19", "u21", "u23", "reserves"]);
const esFilial = (tokens: string[]) => tokens.some((token) => MARCAS_DE_FILIAL.has(token));

/*
 * Palabras de un nombre de club que no lo distinguen de otro de su liga: las
 * marcas de filial, los prefijos de asociación ("US Concarneau", "IF Gnistan")
 * y los apellidos de club ingleses, que comparten media división ("Sutton
 * United" y "Boston United" no tienen nada en común). Solo las usa el enlace
 * de la capa física dentro de una misma competición.
 */
const PALABRAS_GENERICAS_DE_CLUB = new Set([
  ...MARCAS_DE_FILIAL,
  "us", "as", "ss", "cs", "is", "if", "ik", "bk", "ff", "sv", "ks", "nk", "sp", "ca", "rc", "ud",
  "united", "city", "town", "athletic", "rovers", "wanderers", "county", "albion", "real", "sporting", "olympique",
]);

/**
 * Cuánto se parecen dos nombres que ya casan, de 0 a 1: 1 si dicen lo mismo
 * (mismas palabras o una sigla que deletrea las otras: "LA Galaxy II" y "Los
 * Angeles Galaxy II"); si no, las palabras compartidas sobre las totales. Sirve
 * para que una variante vaya a su club y no al primero que se le parezca:
 * "Los Angeles Galaxy II" casa con "LA Galaxy II" y también, por subconjunto,
 * con "Los Angeles II" (el filial de LAFC); gana el primero.
 */
function parecidoDeClubes(a: string, b: string) {
  const ta = clubTokens(a), tb = clubTokens(b);
  if (!ta.length || !tb.length) return 0;
  const sa = new Set(ta), sb = new Set(tb);
  if (sa.size === sb.size && [...sa].every((token) => sb.has(token))) return 1;
  if (mismaSecuenciaConSiglas(ta, tb)) return 1;
  const comunes = [...sa].filter((token) => sb.has(token)).length;
  return comunes / new Set([...sa, ...sb]).size;
}

/**
 * ¿Son clubes CLARAMENTE distintos?
 *
 * Más débil que `clubsMatch` a propósito. Exigir que dos clubes casen del
 * todo para juntar a un jugador partía ochocientas fusiones buenas: los dos
 * proveedores escriben los nombres de formas que la regla estricta no
 * reconoce —"Vancouver Whitecaps II" contra "Whitecaps FC 2"— y ahí sí es el
 * mismo sitio.
 *
 * Lo que sí distingue: no compartir NI UNA palabra distintiva. "FC Paris 13
 * Atletico" y "FC Supra du Québec" solo comparten "FC", que no cuenta. Sirve
 * para cortar una fusión que solo se sostiene en el nombre y la edad, sin
 * partir las que difieren en la grafía.
 */
export function clubesSinNadaEnComun(a: string, b: string) {
  if (!a || !b) return false;
  const ta = clubTokens(a);
  const tb = clubTokens(b);
  if (!ta.length || !tb.length) return false;
  return !ta.some((token) => tb.includes(token));
}

export function clubsMatch(a: string, b: string) {
  if (!a || !b) return false;
  if (a === b) return true;
  const listA = clubTokens(a);
  const listB = clubTokens(b);
  if (esFilial(listA) !== esFilial(listB)) return false;
  const ta = new Set(listA);
  const tb = new Set(listB);
  // El token distintivo va primero ("Inter Toronto" ≠ "Toronto FC"), así que
  // un subconjunto solo vale si ambos nombres arrancan por la misma palabra:
  // "Vancouver FC" ≡ "Vancouver Football Club", "FC Supra" ≡ "FC Supra du
  // Québec", pero clubes distintos de la misma ciudad no se confunden.
  if (listA[0] === listB[0] && ([...ta].every((token) => tb.has(token)) || [...tb].every((token) => ta.has(token)))) return true;
  // Una fuente abrevia y la otra no: "New York RB II" ≡ "New York Red Bulls II".
  // Se recorren las dos listas en paralelo permitiendo que una sigla consuma
  // las palabras cuyas iniciales deletrea.
  if (mismaSecuenciaConSiglas(listA, listB)) return true;
  return CLUB_ALIAS_GROUPS.some((group) => {
    const inA = group.find((alias) => a.includes(alias));
    const inB = group.find((alias) => b.includes(alias));
    return Boolean(inA && inB && inA !== inB);
  });
}

/**
 * Mapa "nombre tal como viene" → "nombre que se muestra". Agrupa las variantes
 * equivalentes y elige como etiqueta la más frecuente; a igualdad, la más
 * completa ("Vancouver Football Club" antes que "Vancouver"), y a igualdad de
 * longitud, la primera por orden alfabético para que el resultado no dependa
 * del orden en que se cargaron los archivos.
 */
export type OrigenDeEquipo = { bases: Set<number>; ligas: Set<string> };

export function canonicalTeamNames(counts: Map<string, number>, origenes?: Map<string, OrigenDeEquipo>): Map<string, string> {
  // Primero los nombres de la base (Wyscout/StatsBomb), que fundan los
  // grupos; las variantes de SkillCorner (peso 0) se reparten después.
  const variants = [...counts.keys()].filter(Boolean).sort((a, b) =>
    Number((counts.get(b) ?? 0) > 0) - Number((counts.get(a) ?? 0) > 0) || a.localeCompare(b, "es"));
  const clusters: Array<{ identity: string; names: string[] }> = [];
  /*
   * Dos nombres distintos pueden ir juntos solo si no vienen de la misma base
   * (un proveedor que da "LA Galaxy II" y "Los Angeles II" en la misma liga
   * está diciendo que son dos clubes) y sí de la misma liga ("Vancouver FC"
   * en la CPL y "Vancouver Whitecaps" en la MLS se parecen por palabras y no
   * son el mismo). El mismo nombre exacto se une siempre, en cualquier liga.
   */
  const compatibles = (a: string, b: string) => {
    if (normalizeIdentityText(a) === normalizeIdentityText(b)) return true;
    const oa = origenes?.get(a), ob = origenes?.get(b);
    if (!oa || !ob) return true;
    if ([...oa.bases].some((base) => ob.bases.has(base))) return false;
    return [...oa.ligas].some((liga) => ob.ligas.has(liga));
  };
  for (const name of variants) {
    const identity = normalizeIdentityText(name);
    if (!identity) continue;
    // Al grupo que mejor le encaja, no al primero que le encaje: el
    // agrupamiento en cadena metía el filial de LAFC con el Galaxy II.
    let mejor: { identity: string; names: string[] } | null = null;
    let mejorParecido = 0;
    for (const candidate of clusters) {
      if (!candidate.names.every((other) => compatibles(name, other))) continue;
      const parecido = Math.max(0, ...candidate.names.map((other) => {
        const otra = normalizeIdentityText(other);
        return clubsMatch(identity, otra) ? parecidoDeClubes(identity, otra) || 0.01 : 0;
      }));
      if (parecido > mejorParecido) { mejor = candidate; mejorParecido = parecido; }
    }
    if (mejor) mejor.names.push(name);
    else clusters.push({ identity, names: [name] });
  }
  const mapping = new Map<string, string>();
  for (const cluster of clusters) {
    const label = [...cluster.names].sort((a, b) => {
      const byCount = (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
      if (byCount) return byCount;
      const byTokens = clubTokens(normalizeIdentityText(b)).length - clubTokens(normalizeIdentityText(a)).length;
      if (byTokens) return byTokens;
      // A igualdad, gana la grafía acentuada: "Atlético Ottawa", no "Atletico".
      const accents = (value: string) => (/[^\u0000-\u007F]/.test(value) ? 1 : 0);
      const byAccents = accents(b) - accents(a);
      if (byAccents) return byAccents;
      return a.localeCompare(b, "es");
    })[0];
    for (const name of cluster.names) mapping.set(name, label);
  }
  return mapping;
}

/**
 * Lo que jugó un jugador en una temporada, dentro de su fila ya fusionada.
 *
 * Al cruzar dos temporadas, la fila del jugador las junta —minutos sumados,
 * métricas por 90 ponderadas por minutos— y así el radar las cuenta a las
 * dos. Pero la ficha tiene que poder decir cuánto jugó en cada una: catorce
 * partidos este año no se leen igual con treinta el anterior que sin nada.
 */
export type TemporadaDeJugador = {
  /** "2026", "2025/2026" o, si el archivo no lo dice, su nombre. */
  etiqueta: string;
  /** El año con el que se ordena; 0 si el archivo no lo dice (cuenta como el más reciente). */
  anio: number;
  ligas: string[];
  equipo: string;
  /** El club en cada una de sus ligas de esa temporada. */
  equipoPorLiga: Record<string, string>;
  partidos: number;
  minutos: number;
  /** NaN si la base no trae la columna. */
  goles: number;
  asistencias: number;
};

/*
 * Fuera de la fila, para no colar una columna nueva en tablas, exportaciones
 * y catálogos de métricas. Las filas que salen del cruce son objetos nuevos
 * y la plataforma las usa tal cual, así que la referencia basta como clave.
 */
const temporadasPorFila = new WeakMap<DataRow, TemporadaDeJugador[]>();

/** Las temporadas de un jugador, de la más reciente a la más antigua. */
export function temporadasDeFila(fila: DataRow | undefined): TemporadaDeJugador[] {
  return (fila && temporadasPorFila.get(fila)) || [];
}

/**
 * Vuelve a colgar las temporadas de cada fila. El cruce corre en un Web
 * Worker y sus filas llegan copiadas, como objetos nuevos: sin esto la ficha
 * no sabría en qué temporadas aparece cada jugador.
 */
export function registrarTemporadas(filas: DataRow[], temporadas: TemporadaDeJugador[][]) {
  filas.forEach((fila, indice) => {
    if (temporadas[indice]?.length) temporadasPorFila.set(fila, temporadas[indice]);
  });
}

export function aggregateDatasets(datasets: SourceDataset[]): AggregationResult {
  if (datasets.length < 1) throw new Error(t("Selecciona al menos un archivo de datos."));
  const allHeaders = [...new Set(datasets.flatMap((dataset) => dataset.headers))];
  const core = detectCoreColumns(allHeaders);
  if (!core.player) throw new Error(t("No se encontró una columna de jugador (Player/Jugador)."));
  if (!core.minutes) throw new Error(t("No se encontró la columna de minutos jugados."));
  if (!core.matches) throw new Error(t("No se encontró la columna de partidos jugados."));
  const ageColumn = findColumn(allHeaders, AGE_ALIASES);
  const teamColumn = findColumn(allHeaders, TEAM_ALIASES);
  // Cada export puede traer el club en una columna distinta ("Team within
  // selected timeframe" o "Team"); se resuelve por fila con fallback para que
  // ninguna base quede con equipo vacío al combinar.
  const teamColumns = TEAM_ALIASES.map((alias) => findColumn(allHeaders, [alias])).filter(Boolean);
  const rawTeam = (row: DataRow) => {
    for (const column of teamColumns) {
      // Los espacios dobles o finales del export no deben abrir una entrada
      // aparte en el desplegable de equipos.
      // Fuera la nota final entre paréntesis: SkillCorner escribe "Crown
      // Legacy FC (Charlotte II)" y ese "II" lo convertía en otro club.
      const value = String(row[column] ?? "").trim().replace(/\s+/g, " ").replace(/\s*\([^)]*\)$/, "");
      if (value && value.toLowerCase() !== "nan") return value;
    }
    return "";
  };
  // La etiqueta visible sale de la base (Wyscout/StatsBomb): SkillCorner aporta
  // sus variantes al grupo pero no las impone, porque puede arrastrar nombres
  // viejos tras un rebranding.
  const teamCounts = new Map<string, number>();
  const origenes = new Map<string, OrigenDeEquipo>();
  datasets.forEach((dataset, indice) => {
    const weight = dataset.provider === "skillcorner" ? 0 : 1;
    const liga = normalizeIdentityText(ligaYAnioDe(dataset.fileName).liga);
    for (const row of dataset.rows) {
      const name = rawTeam(row);
      if (!name) continue;
      teamCounts.set(name, (teamCounts.get(name) ?? 0) + weight);
      const origen = origenes.get(name) ?? { bases: new Set<number>(), ligas: new Set<string>() };
      // Solo las APIs dan un nombre por club: un archivo de Wyscout puede
      // traer "Cavalry FC" y "Cavalry" en la misma hoja, y son uno.
      if (dataset.provider === "statsbomb" || dataset.provider === "skillcorner") origen.bases.add(indice);
      origen.ligas.add(liga);
      origenes.set(name, origen);
    }
  });
  const teamLabels = canonicalTeamNames(teamCounts, origenes);
  const rowTeam = (row: DataRow) => {
    const name = rawTeam(row);
    return teamLabels.get(name) ?? name;
  };

  const birthColumn = findColumn(allHeaders, ["birth date", "fecha de nacimiento", "date of birth", "birthday"]);
  const birthIdentity = (row: DataRow) => {
    if (!birthColumn) return "";
    const match = String(row[birthColumn] ?? "").match(/\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : "";
  };

  const combined = datasets.flatMap((dataset, sourceIndex) => dataset.rows.map((row) => ({
    row,
    season: dataset.season,
    sourceIndex,
    source: dataset.fileName.replace(/\.(xlsx|xls|csv)$/i, ""),
    provider: dataset.provider ?? "wyscout" as MetricSource,
    player: String(row[core.player] ?? "").trim(),
    ageIdentity: normalizeIdentityAge(ageColumn ? row[ageColumn] : ""),
    clubIdentity: normalizeIdentityText(rowTeam(row)),
    /*
     * De qué competición sale, sin el proveedor ni la temporada.
     * "StatsBomb · National League 2026/2027" y su capa de SkillCorner dan
     * las dos "national league": describen el mismo torneo. Hace falta para
     * distinguir un traspaso de un homónimo, que es lo único que los separa
     * cuando comparten nombre y edad.
     */
    competencia: normalizeIdentityText(
      dataset.fileName
        .replace(/^(StatsBomb|SkillCorner|Wyscout)\s*·\s*/i, "")
        // La extensión primero: sin quitarla, el año no queda al final y
        // "CPL 2024.xlsx" y "CPL 2025.xlsx" pasaban por competiciones
        // distintas, lo que partía al mismo jugador entre temporadas.
        .replace(/\.(xlsx|xls|csv|tsv|txt)$/i, "")
        .replace(/\s+\d{4}(?:\s*[/-]\s*\d{2,4})?$/, ""),
    ),
    birthIdentity: birthIdentity(row),
  }))).filter((entry) => entry.player);

  const grouped = new Map<string, typeof combined>();
  for (const entry of combined) {
    const key = [
      normalizeIdentityText(entry.player),
      entry.ageIdentity,
      entry.clubIdentity,
    ].join("::");
    grouped.set(key, [...(grouped.get(key) ?? []), entry]);
  }

  // Fusión entre temporadas: la clave nombre+edad+club separa al mismo jugador
  // cuando cumple años o cambia de club entre archivos. Se fusionan grupos con
  // el mismo nombre cuya edad difiere en ≤1 (o falta), salvo que compartan
  // archivo de origen — dos filas del mismo archivo son homónimos reales.
  const byName = new Map<string, Array<typeof combined>>();
  for (const entries of grouped.values()) {
    const name = normalizeIdentityText(entries[0].player);
    byName.set(name, [...(byName.get(name) ?? []), entries]);
  }
  const mergedGroups: Array<typeof combined> = [];
  for (const groups of byName.values()) {
    const clusters: Array<typeof combined> = [];
    for (const group of groups) {
      const groupSources = new Set(group.map((entry) => entry.sourceIndex));
      const groupAges = group.map((entry) => edadComparable(entry.ageIdentity)).filter(Number.isFinite);
      /*
       * Además del club. Esta etapa juntaba por nombre exacto y edad
       * compatible, sin mirar dónde jugaba cada uno, y eso permitía una
       * cadena que fusionaba a dos personas distintas: un Ibrahim Koné de
       * 27 años en el Paris 13 Atletico y otro de 36 en el FC Supra du
       * Québec acababan siendo la misma fila. El puente era una tercera
       * entrada que compartía nombre con el primero y edad con el segundo,
       * de modo que ninguno de los dos se comparó nunca con el otro.
       *
       * Con el club dentro, esa cadena se corta: dos homónimos de la misma
       * edad en clubes que no casan ya no se juntan. Los nombres de club se
       * comparan con la misma regla que el resto del cruce, así que
       * "Vancouver FC" y "Vancouver Football Club" siguen siendo el mismo
       * sitio.
       */
      const groupClubs = [...new Set(group.map((entry) => entry.clubIdentity).filter(Boolean))];
      const groupBirths = new Set(group.map((entry) => entry.birthIdentity).filter(Boolean));
      const target = clusters.find((cluster) => {
        if (cluster.some((entry) => groupSources.has(entry.sourceIndex))) return false;
        /*
         * Con dos temporadas cargadas, el mismo nombre en la misma liga un año
         * y el siguiente ya no es siempre la misma persona. Si un mismo
         * proveedor da fecha de nacimiento a los dos y no coinciden, son dos
         * jugadores. Solo dentro de un proveedor: entre plataformas la fecha
         * puede venir vacía o escrita distinto, y ahí no se usa para separar.
         */
        const otraPersona = group.some((a) => a.birthIdentity && cluster.some((b) => (
          b.provider === a.provider && b.birthIdentity && b.birthIdentity !== a.birthIdentity
          && !cluster.some((c) => c.birthIdentity === a.birthIdentity)
        )));
        if (otraPersona) return false;
        const clusterClubs = [...new Set(cluster.map((entry) => entry.clubIdentity).filter(Boolean))];
        /*
         * No se exige que los clubes CASEN —eso partía ochocientas fusiones
         * buenas, porque los dos proveedores escriben los nombres distinto—
         * sino que no sean claramente ajenos: basta con que compartan una
         * palabra distintiva. Es lo justo para cortar la cadena de los
         * homónimos sin castigar las diferencias de grafía.
         */
        /*
         * El club solo veta ENTRE COMPETICIONES DISTINTAS.
         *
         * Dentro de una misma liga, dos filas con el mismo nombre y la misma
         * edad en clubes distintos son un traspaso de invierno: medido sobre
         * la base real, 543 de 550 casos. Exigirles el club los partía todos.
         *
         * Entre competiciones distintas no. Un Ibrahim Koné de 36 años en el
         * FC Supra du Québec y otro en el Paris 13 Atletico no son el mismo
         * hombre que cambió de club: son dos personas en dos continentes. Ahí
         * el club sí tiene que decir algo, y basta con que compartan una
         * palabra distintiva para no castigar las grafías de cada proveedor.
         */
        /*
         * Y solo cuando se SABE de qué competición viene cada uno.
         *
         * El nombre de un archivo de la API lo dice —"StatsBomb · National
         * League 2026/2027"— pero el de un Excel subido es lo que el scout
         * haya escrito: "canadians.xlsx" no es una competición distinta de
         * la CPL, es un archivo sin etiquetar. Aplicarles la regla partía al
         * mismo jugador entre su liga y una lista suelta.
         */
        const competicionConocida = (entrada: typeof group[number]) => entrada.provider !== "wyscout";
        const sePuedeComparar = group.every(competicionConocida) && cluster.every(competicionConocida);
        const mismaCompeticion = group.some((a) => cluster.some((b) => a.competencia === b.competencia));
        /*
         * Salvo que compartan fecha de nacimiento exacta. Mismo nombre y mismo
         * día de nacimiento es la misma persona aunque haya cambiado de liga y
         * de club: es el fichaje de una temporada a otra —de la USL a la CPL—,
         * justo el que la ficha necesita ver con sus dos temporadas. Sin esto
         * quedaba partido en dos filas, una por liga. Los homónimos que la
         * regla del club separa no tienen la misma fecha.
         */
        const mismaFecha = cluster.some((entry) => entry.birthIdentity && groupBirths.has(entry.birthIdentity));
        if (sePuedeComparar && !mismaCompeticion && !mismaFecha && groupClubs.length && clusterClubs.length
          && groupClubs.every((a) => clusterClubs.every((b) => clubesSinNadaEnComun(a, b)))) return false;
        const clusterAges = cluster.map((entry) => edadComparable(entry.ageIdentity)).filter(Number.isFinite);
        if (!groupAges.length || !clusterAges.length) return true;
        return groupAges.some((a) => clusterAges.some((b) => Math.abs(a - b) <= 1));
      });
      if (target) target.push(...group);
      else clusters.push([...group]);
    }
    mergedGroups.push(...clusters);
  }

  // Fusión de nombres abreviados entre plataformas: "S. Dewaele" (Wyscout) y
  // "Sébastien Dewaele" (StatsBomb) son el mismo jugador si comparten club,
  // apellido e inicial, con edad compatible. Solo se fusiona cuando el
  // candidato es único, para no mezclar homónimos.
  // Igual que la normalización, y por el mismo motivo: los mismos nombres se
  // parten en palabras una y otra vez. La memoria muere con el cruce, así que
  // no hace falta tope. Nadie muta el array que se devuelve; si algún día
  // alguien lo ordena o le añade algo, tendrá que copiarlo antes.
  const memoTokens = new Map<string, string[]>();
  const nameTokens = (value: string) => {
    const recordado = memoTokens.get(value);
    if (recordado) return recordado;
    const tokens = normalizeIdentityText(value).split(" ").filter(Boolean);
    memoTokens.set(value, tokens);
    return tokens;
  };
  const isAbbreviated = (value: string) => {
    const tokens = nameTokens(value);
    return tokens.length >= 2 && tokens[0].length === 1;
  };
  // Los clubes no se escriben igual entre plataformas ("Vancouver FC" vs
  // "Vancouver Football Club", "FC Supra" vs "FC Supra du Québec"): se
  // comparan por tokens significativos (subconjunto) más alias explícitos
  // para rebrandings ("York United" pasó a ser "Inter Toronto" en 2026).
  const compatible = (a: typeof combined, b: typeof combined) => {
    const ta = nameTokens(a[0].player);
    const tb = nameTokens(b[0].player);
    if (!ta.length || !tb.length) return false;
    // El apellido admite una errata de una letra ("Ittycheria" contra
    // "Iittycheria"), pero solo si es largo: en uno corto, una letra de
    // diferencia son dos personas distintas.
    const apellidoA = ta[ta.length - 1];
    const apellidoB = tb[tb.length - 1];
    if (apellidoA !== apellidoB
      && !(Math.min(apellidoA.length, apellidoB.length) >= 6 && difiereEnUnaLetra(apellidoA, apellidoB))) return false;
    // Basta compartir la inicial del nombre ("J. Smith" ≡ "Jordan Smith") o que
    // el nombre corto esté contenido en el largo: SkillCorner recorta el primer
    // nombre de pila ("Elage Bah" por "Thierno Elage Bah") y esos duplicados
    // quedaban como jugadores distintos, con media ficha cada uno.
    const contenido = ta.every((token) => tb.includes(token)) || tb.every((token) => ta.includes(token));
    const pilaEquivalente = ta.slice(0, -1).some((uno) => tb.slice(0, -1).some((otro) => nombresDePilaEquivalentes(uno, otro)));
    if (ta[0][0] !== tb[0][0] && !contenido && !pilaEquivalente) return false;
    const clubsA = [...new Set(a.map((entry) => entry.clubIdentity).filter(Boolean))];
    const clubsB = [...new Set(b.map((entry) => entry.clubIdentity).filter(Boolean))];
    if (!clubsA.some((clubA) => clubsB.some((clubB) => clubsMatch(clubA, clubB)))) return false;
    // Nombre exacto y club compatible ya identifican a la persona: la edad no
    // puede vetar. Las plataformas discrepan en la edad de los juveniles —el
    // mismo jugador figura con 15 en una y 17 en otra— y eso los duplicaba.
    // Nombre exacto, o uno contenido en el otro ("Lisboa Feliciano" dentro de
    // "Erick Lisboa Feliciano"): con el club ya validado, la persona está
    // identificada y la edad no puede vetar.
    const nombreA = nameTokens(a[0].player);
    const nombreB = nameTokens(b[0].player);
    const unoDentroDelOtro = nombreA.every((token) => nombreB.includes(token)) || nombreB.every((token) => nombreA.includes(token));
    if (normalizeIdentityText(a[0].player) === normalizeIdentityText(b[0].player) || unoDentroDelOtro) return true;
    const agesA = a.map((entry) => edadComparable(entry.ageIdentity)).filter(Number.isFinite);
    const agesB = b.map((entry) => edadComparable(entry.ageIdentity)).filter(Number.isFinite);
    if (!agesA.length || !agesB.length) return true;
    return agesA.some((x) => agesB.some((y) => Math.abs(x - y) <= 1));
  };
  /**
   * Índice por apellido, para no comparar cada grupo contra todos.
   *
   * El bucle de abajo era cuadrático y con trabajo caro dentro: retokenizaba
   * los dos nombres en cada comparación. Con nueve ligas juntas —4.343
   * jugadores— tardaba cincuenta segundos, y el crecimiento era el esperado
   * de un n²: 644 filas en un segundo, 2.351 en catorce.
   *
   * La poda es exacta, no una heurística: compatible() empieza exigiendo que
   * el apellido coincida, o que difiera en una letra si tiene seis o más. Así
   * que un par que no comparta apellido —ni un apellido a una letra— nunca
   * habría pasado igualmente. Para cubrir la errata se indexa también por las
   * variantes del apellido con una letra menos: dos textos a distancia uno
   * comparten al menos una de esas variantes.
   */
  const tokensPorGrupo = mergedGroups.map((group) => nameTokens(group[0].player));
  const clavesDeApellido = (apellido: string) => {
    if (!apellido) return [];
    const claves = [apellido];
    // Solo los largos admiten errata, igual que en compatible().
    if (apellido.length >= 6) {
      for (let i = 0; i < apellido.length; i += 1) claves.push(apellido.slice(0, i) + apellido.slice(i + 1));
    }
    return claves;
  };
  const porApellido = new Map<string, number[]>();
  mergedGroups.forEach((_, indice) => {
    const tokens = tokensPorGrupo[indice];
    const apellido = tokens[tokens.length - 1] ?? "";
    for (const clave of clavesDeApellido(apellido)) {
      porApellido.set(clave, [...(porApellido.get(clave) ?? []), indice]);
    }
  });
  const absorbidos = new Set<number>();

  for (let shortIndex = mergedGroups.length - 1; shortIndex >= 0; shortIndex -= 1) {
    if (absorbidos.has(shortIndex)) continue;
    const group = mergedGroups[shortIndex];
    const tokensGrupo = tokensPorGrupo[shortIndex];
    const recortable = isAbbreviated(group[0].player) || tokensGrupo.length >= 2;
    if (!recortable) continue;
    const apellidoGrupo = tokensGrupo[tokensGrupo.length - 1] ?? "";
    const posibles = new Set<number>();
    for (const clave of clavesDeApellido(apellidoGrupo)) {
      for (const indice of porApellido.get(clave) ?? []) if (indice !== shortIndex) posibles.add(indice);
    }
    const candidates = [...posibles].filter((indice) => !absorbidos.has(indice)).map((indice) => mergedGroups[indice]).filter((other) => {
      if (other === group) return false;
      // Nombre idéntico: son la misma persona aunque una plataforma no traiga
      // la edad y la clave nombre+edad+club los haya separado. Pasa en masa
      // cuando SkillCorner devuelve la fecha de nacimiento vacía.
      const otrosTokens = nameTokens(other[0].player);
      // Mismo apellido y algún nombre de pila equivalente, esté donde esté:
      // "Zach Booth" contra "Chadwick Zachary Booth". El club ya está validado
      // en compatible(), que es lo que sostiene la equivalencia.
      const diminutivo = otrosTokens.length >= 2 && tokensGrupo.length >= 2
        && otrosTokens[otrosTokens.length - 1] === tokensGrupo[tokensGrupo.length - 1]
        && otrosTokens.slice(0, -1).some((uno) => tokensGrupo.slice(0, -1).some((otro) => nombresDePilaEquivalentes(uno, otro)));
      const mismoNombre = normalizeIdentityText(other[0].player) === normalizeIdentityText(group[0].player)
        || nombresCasiIguales(otrosTokens, tokensGrupo) || diminutivo;
      // Si no, solo se absorbe hacia el nombre más completo, nunca al revés.
      if (!mismoNombre && nameTokens(other[0].player).length <= tokensGrupo.length && !isAbbreviated(group[0].player)) return false;
      if (isAbbreviated(other[0].player) && isAbbreviated(group[0].player)) return false;
      return compatible(group, other);
    });
    if (candidates.length === 1) {
      candidates[0].push(...group);
      // Marcar en vez de sacar del array: el índice por apellido apunta a
      // posiciones, y quitar una los correría todos.
      absorbidos.add(shortIndex);
    }
  }
  if (absorbidos.size) {
    const vivos = mergedGroups.filter((_, indice) => !absorbidos.has(indice));
    mergedGroups.length = 0;
    mergedGroups.push(...vivos);
  }

  // Fusión por fecha de nacimiento: "Ballou Tabla" (SkillCorner) y "Ballou
  // Jean-Yves Tabla" (StatsBomb) comparten cumpleaños exacto, apellido e
  // inicial aunque el nombre y el club no coincidan textualmente. Solo se
  // fusiona con candidato único y nunca dentro del mismo archivo.
  for (let index = mergedGroups.length - 1; index >= 0; index -= 1) {
    const group = mergedGroups[index];
    const births = new Set(group.map((entry) => entry.birthIdentity).filter(Boolean));
    if (!births.size) continue;
    const tokens = nameTokens(group[0].player);
    if (!tokens.length) continue;
    const surname = tokens[tokens.length - 1];
    const initial = tokens[0][0];
    const sources = new Set(group.map((entry) => entry.sourceIndex));
    const clubs = [...new Set(group.map((entry) => entry.clubIdentity).filter(Boolean))];
    const candidates = mergedGroups.filter((other) => {
      if (other === group) return false;
      if (other.some((entry) => sources.has(entry.sourceIndex))) return false;
      const otherTokens = nameTokens(other[0].player);
      if (!otherTokens.length || otherTokens[otherTokens.length - 1] !== surname) return false;
      if (!other.some((entry) => births.has(entry.birthIdentity))) return false;
      // El cumpleaños exacto es una señal fuerte, pero no basta sola: dos
      // jugadores distintos pueden compartir apellido, inicial y fecha.
      const otherClubs = [...new Set(other.map((entry) => entry.clubIdentity).filter(Boolean))];
      const mismoClub = Boolean(clubs.length) && Boolean(otherClubs.length)
        && clubs.some((club) => otherClubs.some((otherClub) => clubsMatch(club, otherClub)));
      /*
       * Con el club validado, la inicial del nombre sobra.
       *
       * Exigirla dejaba fuera al mismo jugador cuando las plataformas parten
       * su nombre por sitios distintos: "Oluwatunmise Sobowale" en una y
       * "Tummise Sobowale" en la otra, con el mismo 19 de marzo de 1999 y el
       * mismo Shamrock Rovers, quedaban como dos personas con media ficha
       * cada una. Es el patrón yoruba de siempre, pero recortado por delante,
       * que es justo donde la inicial deja de servir.
       *
       * Apellido + fecha de nacimiento exacta + club compatible identifican a
       * una persona tan bien como un documento. Sin club que lo respalde la
       * inicial sigue haciendo falta: ahí la fecha sola sí puede juntar a dos
       * homónimos nacidos el mismo día.
       */
      if (mismoClub) return true;
      if (otherTokens[0][0] !== initial) return false;
      return !clubs.length || !otherClubs.length;
    });
    if (candidates.length === 1) {
      candidates[0].push(...group);
      mergedGroups.splice(index, 1);
    }
  }

  /*
   * Enlace de la capa física con su base, dentro de la misma competición.
   *
   * SkillCorner nunca es base: es una capa sobre la liga de StatsBomb o de
   * Wyscout que se cargó con ella. Aun así quedaban filas sueltas solo de
   * SkillCorner —209 con las dieciséis ligas, en octubre de 2026— porque los
   * dos proveedores escriben el club distinto ("US Concarneau" y "Concarneau",
   * "Jong Ajax Amsterdam" y "Ajax II", "IF Gnistan" y "Gnistan") y las etapas
   * de arriba exigen que el club case. Cada una era un jugador fantasma: salía
   * en el desplegable con sus tres mil minutos y sin una sola métrica de
   * juego —"no encontramos métricas para esta cohorte"—, mientras su fila de
   * verdad se quedaba sin físicos.
   *
   * Dentro de una misma competición se le puede pedir menos al club, porque el
   * universo es una sola liga y la persona se identifica de otra forma:
   *   - con la misma fecha de nacimiento en los dos lados, basta el apellido y
   *     la inicial, un nombre contenido en el otro, o una palabra larga en
   *     común si además el club es afín: así entran las grafías que cada
   *     proveedor escribe a su manera ("Turner-Cooke" y "Turner-Cook",
   *     "Bezzekhami" y "Berrezkami") sin abrir la puerta a nadie más;
   *   - sin fecha en alguno, un nombre contenido en el otro —o el mismo
   *     apellido con un nombre de pila equivalente— y un club afín.
   * Dos fechas distintas vetan siempre. Solo con candidato único, nunca contra
   * una fila del mismo archivo y nunca entre competiciones: eso sigue siendo
   * cosa de las etapas de arriba, que sí miran el club entero.
   *
   * Dos cuidados con la fecha. El 1 de enero no cuenta como día: es lo que los
   * proveedores escriben cuando solo saben el año, así que no confirma ni veta
   * por sí solo; pero el año sí dice algo, y más de uno de diferencia separa
   * ("Tre Wright", 2004, no es "Trevor Wright", 2002). Y el día y el mes
   * cruzados valen como la misma fecha ("2007-05-07" y "2007-07-05"), que es
   * el error de formato de siempre y no dos personas.
   */
  const soloCapaFisica = (grupo: typeof combined) => grupo.every((entrada) => entrada.provider === "skillcorner");
  const distintivasDeClub = (club: string) => clubTokens(club).filter((token) => !PALABRAS_GENERICAS_DE_CLUB.has(token));
  const clubesAfines = (unos: string[], otros: string[]) => unos.some((uno) => otros.some((otro) => {
    const a = distintivasDeClub(uno);
    const b = distintivasDeClub(otro);
    return a.some((token) => b.includes(token));
  }));
  const fechasUtiles = (grupo: typeof combined) => new Set(
    grupo.map((entrada) => entrada.birthIdentity).filter((fecha) => fecha && !fecha.endsWith("-01-01")),
  );
  const diaYMesCruzados = (fecha: string) => {
    const [anio, mes, dia] = fecha.split("-");
    return `${anio}-${dia}-${mes}`;
  };
  const aniosDeNacimiento = (grupo: typeof combined) => [...new Set(
    grupo.map((entrada) => Number(entrada.birthIdentity.slice(0, 4))).filter((anio) => anio > 1900),
  )];
  for (let index = mergedGroups.length - 1; index >= 0; index -= 1) {
    const grupo = mergedGroups[index];
    if (!soloCapaFisica(grupo)) continue;
    const tokens = nameTokens(grupo[0].player);
    // Un nombre de una sola palabra no identifica a nadie por sí solo.
    if (tokens.length < 2) continue;
    const apellido = tokens[tokens.length - 1];
    const fuentes = new Set(grupo.map((entrada) => entrada.sourceIndex));
    const competencias = new Set(grupo.map((entrada) => entrada.competencia));
    const nacimientos = fechasUtiles(grupo);
    const anios = aniosDeNacimiento(grupo);
    const clubes = [...new Set(grupo.map((entrada) => entrada.clubIdentity).filter(Boolean))];
    const candidatos = mergedGroups.filter((otro) => {
      if (otro === grupo || soloCapaFisica(otro)) return false;
      if (otro.some((entrada) => fuentes.has(entrada.sourceIndex))) return false;
      if (!otro.some((entrada) => competencias.has(entrada.competencia))) return false;
      const otros = nameTokens(otro[0].player);
      if (otros.length < 2) return false;
      const nacimientosDelOtro = fechasUtiles(otro);
      const mismaFecha = [...nacimientos].some((fecha) => nacimientosDelOtro.has(fecha) || nacimientosDelOtro.has(diaYMesCruzados(fecha)));
      if (nacimientos.size && nacimientosDelOtro.size && !mismaFecha) return false;
      const aniosDelOtro = aniosDeNacimiento(otro);
      if (!mismaFecha && anios.length && aniosDelOtro.length
        && !anios.some((a) => aniosDelOtro.some((b) => Math.abs(a - b) <= 1))) return false;
      const contenido = tokens.every((token) => otros.includes(token)) || otros.every((token) => tokens.includes(token));
      const apellidoDelOtro = otros[otros.length - 1];
      const mismoApellido = apellido === apellidoDelOtro
        || (Math.min(apellido.length, apellidoDelOtro.length) >= 6 && difiereEnUnaLetra(apellido, apellidoDelOtro));
      const clubesDelOtro = [...new Set(otro.map((entrada) => entrada.clubIdentity).filter(Boolean))];
      const clubAfin = clubesAfines(clubes, clubesDelOtro);
      if (mismaFecha) {
        const palabraLargaEnComun = tokens.some((token) => token.length >= 4 && otros.includes(token));
        return contenido || (mismoApellido && tokens[0][0] === otros[0][0]) || (palabraLargaEnComun && clubAfin);
      }
      const pilaEquivalente = tokens.slice(0, -1).some((uno) => otros.slice(0, -1).some((otro2) => nombresDePilaEquivalentes(uno, otro2)));
      return (contenido || (mismoApellido && pilaEquivalente)) && clubAfin;
    });
    if (candidatos.length === 1) {
      candidatos[0].push(...grupo);
      mergedGroups.splice(index, 1);
    }
  }

  const positionColumn = findColumn(allHeaders, ["position", "posicion", "posicion especifica"]);
  const passportColumn = findColumn(allHeaders, ["passport country", "pais de pasaporte", "nacionalidad"]);
  const currentTeamColumn = findColumn(allHeaders, ["current team", "equipo actual"]);
  const contractColumn = findColumn(allHeaders, ["contract expires", "vencimiento contrato"]);
  const idColumn = findColumn(allHeaders, ["id", "player id", "wyid"]);

  const goalsColumn = findColumn(allHeaders, ["goals", "goles"]);
  const assistsColumn = findColumn(allHeaders, ["assists", "asistencias"]);

  const excluded = new Set([core.minutes, core.matches]);
  if (ageColumn) excluded.add(ageColumn);
  // Las columnas de metadatos (contrato, club, posición, id…) nunca deben
  // entrar al bucle numérico: "Contract expires" = 2027 y 2020 se convertía
  // en 2023.5 al promediarse.
  for (const column of [positionColumn, passportColumn, currentTeamColumn, contractColumn, idColumn, ...teamColumns]) {
    if (column) excluded.add(column);
  }
  const numericHeaders = allHeaders.filter((header) => {
    if (!header || header === core.player || excluded.has(header)) return false;
    // Basta con que exista algún valor: las columnas específicas de rol
    // (atajadas, goles evitados, salidas…) solo traen datos para los porteros
    // y un umbral de cobertura las eliminaría del combinado.
    const values = combined.map(({ row }) => numeric(row[header])).filter(Number.isFinite);
    return values.length > 0;
  });
  /*
   * Las columnas de StatsBomb y SkillCorner son tasas —por 90, por 30 minutos
   * de posesión, medias de distancia o de velocidad— aunque su nombre no lo
   * diga ("Deep progressions (SB)", "Runs in behind P30 (SC)"). Sin esto caían
   * en los totales y, al juntar dos temporadas, se promediaban sin ponderar:
   * 300′ de una pesaban lo mismo que 2.700′ de la otra, en la vista de dos
   * temporadas que la ficha usa por defecto y cuyo pie dice "ponderadas por
   * minutos". Las de porcentaje siguen su propio camino, más abajo.
   */
  const esTasaDePlataforma = (header: string) => /\((sb|sc)\)\s*$/i.test(header) && !header.includes("%");
  const per90Headers = numericHeaders.filter((header) => isPer90(header) || esTasaDePlataforma(header));
  const percentHeaders = numericHeaders.filter((header) => !per90Headers.includes(header) && isPercentage(header));
  const totalHeaders = numericHeaders.filter((header) => !per90Headers.includes(header) && !percentHeaders.includes(header));
  // Conteos acumulativos (goles, asistencias, tarjetas…) se SUMAN entre
  // archivos, igual que partidos y minutos; el resto de totales (altura,
  // peso, valor de mercado…) se promedia.
  const CUMULATIVE_HEADERS = new Set([
    "goals", "non penalty goals", "assists", "xg", "xa", "shots", "shots against",
    "head goals", "conceded goals", "prevented goals", "clean sheets",
    "yellow cards", "red cards", "penalties taken", "xg against",
    "second assists", "third assists",
  ]);
  const cumulativeHeaders = totalHeaders.filter((header) => CUMULATIVE_HEADERS.has(normalizeHeader(header)));
  /*
   * Lo que describe al jugador en un momento —valor de mercado, altura,
   * peso, si está cedido— no se promedia entre temporadas: se toma de la más
   * reciente. Promediado, un jugador que pasó de €200K a €600K salía en €400K,
   * un valor que no tuvo nunca.
   */
  const PUNTUALES = ["market value", "valor de mercado", "height", "altura", "weight", "peso", "on loan", "en prestamo"];
  const pointInTimeHeaders = totalHeaders.filter((header) => !cumulativeHeaders.includes(header)
    && PUNTUALES.some((alias) => normalizeHeader(header).startsWith(alias)));
  const averagedHeaders = totalHeaders.filter((header) => !cumulativeHeaders.includes(header) && !pointInTimeHeaders.includes(header));

  const rows = mergedGroups.map((entries) => {
    // Un archivo sin año en el nombre (season 0) es un export actual, no el
    // más antiguo: se ordena como el más reciente.
    const seasonOrder = (season: number) => season || Number.MAX_SAFE_INTEGER;
    const sorted = [...entries].sort((a, b) => (seasonOrder(a.season) - seasonOrder(b.season)) || (a.sourceIndex - b.sourceIndex));
    // SkillCorner es una capa física sobre la base, nunca la fuente de la
    // identidad: nombre, club, posición y edad salen de Wyscout/StatsBomb
    // (su club puede estar desactualizado — "York United" por "Inter Toronto").
    const identitySorted = sorted.filter((entry) => entry.provider !== "skillcorner");
    const candidatosIdentidad = identitySorted.length ? identitySorted : sorted;
    /**
     * De qué registro sale la identidad —club y posición— cuando el jugador
     * aparece en varias bases.
     *
     * Manda la temporada más reciente, porque un traspaso debe mostrar el
     * club nuevo aunque allí haya jugado menos. Dentro de una misma
     * temporada manda donde más jugó: un juvenil sale a la vez en el primer
     * equipo y en el filial, y sin ese desempate ganaba el que se hubiera
     * cargado antes. Gallatin Sandnes salía como "Seattle Sounders" o como
     * "Tacoma Defiance" según el orden, cuando jugó 34 minutos en el primero
     * y 2.016 en el segundo; leído como jugador de la MLS parece otro
     * jugador. Lo mismo con la posición: la principal es la del sitio donde
     * de verdad juega, no la del archivo que entró primero.
     *
     * El último desempate es el nombre del club, que no depende del orden de
     * carga. Así dos scouts con los mismos archivos ven lo mismo.
     */
    const minutosDe = (fila: DataRow) => numeric(fila[core.minutes]) || 0;
    const identidadOrdenada = [...candidatosIdentidad].sort((a, b) => (
      (seasonOrder(b.season) - seasonOrder(a.season))
      || (minutosDe(b.row) - minutosDe(a.row))
      || normalizeIdentityText(rowTeam(a.row)).localeCompare(normalizeIdentityText(rowTeam(b.row)))
    ));
    const latest = identidadOrdenada[0];
    const seasons = uniqueText(sorted.map(({ season }) => season || ""));
    const output: DataRow = {
      Player: latest.player,
      // De la temporada más reciente a la más antigua: quien toma la primera
      // fuente —la ficha ampliada para pedir eventos, la mesa para la liga—
      // quiere la de ahora, no la del año pasado.
      "Data sources": uniqueText([...sorted]
        .sort((a, b) => (seasonOrder(b.season) - seasonOrder(a.season)) || (a.sourceIndex - b.sourceIndex))
        .map(({ source }) => source)),
      // Dentro de una temporada, el máximo entre proveedores (Wyscout y
      // StatsBomb describen los mismos minutos); entre temporadas, la suma.
      [core.matches]: sumaPorTemporadas(sorted, (row) => numeric(row[core.matches]) || 0),
      [core.minutes]: sumaPorTemporadas(sorted, (row) => numeric(row[core.minutes]) || 0),
    };
    if (seasons) output.Seasons = seasons;

    if (teamColumn) output.Team = rowTeam(latest.row);
    if (positionColumn) output.Position = mergePlayerPositions(identidadOrdenada.map(({ row }) => row[positionColumn]));
    if (passportColumn) output["Passport country"] = uniqueText(sorted.map(({ row }) => row[passportColumn]));
    if (currentTeamColumn) output["Current Team"] = latest.row[currentTeamColumn] ?? "";
    if (contractColumn) output["Contract expires"] = latest.row[contractColumn] ?? "";
    if (ageColumn) output.Age = latest.row[ageColumn] ?? "";
    /*
     * La fecha de nacimiento del jugador ya fusionado.
     *
     * El motor la usaba para decidir quién es la misma persona y acto seguido
     * la tiraba: de 13.559 filas en crudo, 13.316 la traían y ninguna la
     * conservaba al salir de aquí. Se perdía por omisión —la fila de salida se
     * arma con una lista de columnas de texto y esta no estaba—, no por
     * criterio. Costaba dos cosas: la ficha solo podía enseñar el nacimiento
     * pegando un enlace de Transfermarkt, cuando StatsBomb y SkillCorner ya lo
     * dan; y los pares de nombres dudosos no se podían resolver aguas abajo,
     * que es justo donde la fecha zanja si son la misma persona o dos hermanos.
     *
     * Manda la misma fuente que manda para el resto de la identidad: primero
     * Wyscout/StatsBomb y solo después SkillCorner, que puede devolverla vacía.
     * Sale normalizada a ISO porque es la forma con la que ya se comparaba.
     */
    if (birthColumn) {
      const conFecha = [...identidadOrdenada, ...sorted].find((entry) => birthIdentity(entry.row));
      if (conFecha) output["Birth date"] = birthIdentity(conFecha.row);
    }

    for (const header of cumulativeHeaders) {
      const values = sorted.map(({ row }) => numeric(row[header])).filter(Number.isFinite);
      // Igual que minutos y partidos: el máximo entre proveedores dentro de
      // una temporada —Wyscout y StatsBomb describen los mismos goles— y la
      // suma entre temporadas.
      output[header] = values.length ? sumaPorTemporadas(sorted, (row) => numeric(row[header]) || 0) : Number.NaN;
    }
    for (const header of averagedHeaders) output[header] = average(sorted.map(({ row }) => numeric(row[header])));
    for (const header of pointInTimeHeaders) {
      // El orden de la identidad: temporada más reciente y, dentro, donde más jugó.
      const reciente = [...identidadOrdenada, ...[...sorted].reverse()].find(({ row }) => Number.isFinite(numeric(row[header])));
      output[header] = reciente ? numeric(reciente.row[header]) : Number.NaN;
    }
    for (const header of per90Headers) {
      output[header] = weightedAverage(sorted.map(({ row }) => ({
        value: numeric(row[header]),
        weight: numeric(row[core.minutes]),
      })));
    }
    for (const header of percentHeaders) {
      const denominator = findDenominatorHeader(header, allHeaders);
      output[header] = weightedAverage(sorted.map(({ row }) => ({
        value: numeric(row[header]),
        weight: denominator ? denominatorWeight(row, denominator, core.minutes) : numeric(row[core.minutes]),
      })));
    }

    /*
     * Cuánto jugó en cada temporada. Las entradas de una misma temporada se
     * juntan con la misma regla que la fila entera —se suman dentro de un
     * proveedor, y entre proveedores manda el máximo—, así que StatsBomb y su
     * capa de SkillCorner del mismo año no cuentan doble, y dos ligas del
     * mismo año (un traspaso de invierno) sí se suman. Los archivos sin año
     * en el nombre no se pueden fechar: van juntos, como una sola temporada
     * —la del export, que el cruce ya trata como la más reciente—, con su
     * nombre por etiqueta. Dos Excel sin año no son dos temporadas.
     */
    const porTemporada = new Map<number, typeof sorted>();
    for (const entry of sorted) porTemporada.set(entry.season, [...(porTemporada.get(entry.season) ?? []), entry]);
    temporadasPorFila.set(output, [...porTemporada.values()].map((entradas) => {
      const base = entradas.filter((entry) => entry.provider !== "skillcorner");
      const identidad = [...(base.length ? base : entradas)].sort((a, b) => minutosDe(b.row) - minutosDe(a.row))[0];
      const ligas = [...new Set((base.length ? base : entradas).map((entry) => ligaYAnioDe(entry.source).liga))];
      // Goles y asistencias, solo si alguna base de esa temporada los trae:
      // si no, un cero sería inventado.
      const total = (columna: string) => (columna && entradas.some(({ row }) => Number.isFinite(numeric(row[columna])))
        ? maxPerProvider(entradas, (row) => numeric(row[columna]) || 0)
        : Number.NaN);
      return {
        etiqueta: ligaYAnioDe(identidad.source).temporada || (identidad.season ? String(identidad.season) : ligas.join(" + ")),
        anio: identidad.season,
        ligas,
        equipo: rowTeam(identidad.row),
        // El club en cada liga de esa temporada (donde más jugó en ella): quien
        // pasó de la CPL a Sligo a mitad de año es de Sligo en la temporada,
        // pero de su club de la CPL cuando se filtra por la CPL.
        equipoPorLiga: Object.fromEntries(ligas.map((liga) => {
          const enLaLiga = (base.length ? base : entradas).filter((entry) => ligaYAnioDe(entry.source).liga === liga);
          const principal = [...enLaLiga].sort((a, b) => minutosDe(b.row) - minutosDe(a.row))[0];
          return [liga, principal ? rowTeam(principal.row) : rowTeam(identidad.row)];
        })),
        partidos: maxPerProvider(entradas, (row) => numeric(row[core.matches]) || 0),
        minutos: maxPerProvider(entradas, (row) => numeric(row[core.minutes]) || 0),
        goles: total(goalsColumn),
        asistencias: total(assistsColumn),
      };
    }).sort((a, b) => (seasonOrder(b.anio) - seasonOrder(a.anio)) || (b.minutos - a.minutos)));
    return output;
  }).sort((a, b) => numeric(b[core.minutes]) - numeric(a[core.minutes]));

  const leading = ["Player", "Data sources", "Seasons", "Team", "Position", "Passport country", "Current Team", "Contract expires", "Age", "Birth date", core.matches, core.minutes];
  const headers = [...new Set([...leading.filter((header) => rows.some((row) => row[header] !== undefined)), ...totalHeaders, ...per90Headers, ...percentHeaders])];
  const warnings = [
    ...(!ageColumn ? [t("No se encontró una columna de edad; la clave de identidad usó nombre y club.")] : []),
    ...(!teamColumn ? [t("No se encontró una columna de club; la clave de identidad usó nombre y edad.")] : []),
  ];
  return { rows, headers, playerColumn: core.player, minutesColumn: core.minutes, matchesColumn: core.matches, warnings };
}

export function cohortOf(value: CellValue) {
  return roleCohort(primaryPositionRole(value));
}

/**
 * La columna de posición de una base.
 *
 * Para quien necesite saber la cohorte de una fila sin construirle el informe
 * entero: el ranking descarta miles de jugadores por posición antes de
 * calcular nada, y calcularles el informe para luego tirarlo costaba un orden
 * de magnitud más.
 */
export function positionColumnOf(headers: string[]) {
  return findColumn(headers, POSITION_ALIASES);
}

type MetricDefinition = {
  label: string; aliases: string[]; group: number; colorGroup: MetricColorGroup;
  inverse?: boolean; source?: MetricSource;
  /**
   * Se dibuja en el radar pero no entra en el índice: no separa a nadie, o
   * no se repite de una temporada a otra (ver REPETIBILIDAD más abajo).
   */
  sinIndice?: boolean;
  /** Métricas que miden lo mismo; en el índice entra una sola de cada familia. */
  familia?: string;
  /** La que representa a su familia cuando están varias. */
  familiaPrincipal?: boolean;
};

// Sets de métricas por rol según la especificación del cuaderno de análisis.
// `colorGroup` fija el color del anillo del radar; para Wingers, Forwards y
// Attack Midfielders los duelos aéreos cuentan como señal ofensiva.
export const METRICS: Record<string, MetricDefinition[]> = {
  GK: [
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 2, colorGroup: "passing" },
    { label: "Pases largos precisos, %", aliases: ["accurate long passes %", "precision pases largos %", "pases largos precisos %"], group: 2, colorGroup: "passing" },
    { label: "Duelos aéreos /90", aliases: ["aerial duels per 90", "duelos aereos 90"], group: 1, colorGroup: "goalkeeper" },
    { label: "Porcentaje de atajadas, %", aliases: ["save rate %", "paradas %", "porcentaje de atajadas %"], group: 0, colorGroup: "goalkeeper" },
    { label: "Goles evitados /90", aliases: ["prevented goals per 90", "goles evitados 90"], group: 0, colorGroup: "goalkeeper" },
    { label: "Goles concedidos /90", aliases: ["conceded goals per 90", "goles recibidos 90", "goles concedidos 90"], group: 0, colorGroup: "goalkeeper", inverse: true },
    { label: "xG en contra /90", aliases: ["xg against per 90", "xg en contra 90"], group: 0, colorGroup: "goalkeeper", inverse: true },
    { label: "Salidas /90", aliases: ["exits per 90", "salidas 90"], group: 1, colorGroup: "goalkeeper" },
  ],
  CB: [
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 0, colorGroup: "finishing" },
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 2, colorGroup: "passing" },
    { label: "Pases largos precisos, %", aliases: ["accurate long passes %", "precision pases largos %", "pases largos precisos %"], group: 2, colorGroup: "passing" },
    { label: "Pases /90", aliases: ["passes per 90", "pases 90"], group: 2, colorGroup: "passing" },
    { label: "Pases recibidos /90", aliases: ["received passes per 90", "pases recibidos 90"], group: 2, colorGroup: "passing" },
    { label: "Duelos aéreos ganados, %", aliases: ["aerial duels won %", "duelos aereos ganados %"], group: 0, colorGroup: "defending" },
    { label: "Duelos defensivos ganados, %", aliases: ["defensive duels won %", "duelos defensivos ganados %"], group: 0, colorGroup: "defending" },
    { label: "Entradas deslizantes PAdj", aliases: ["padj sliding tackles", "entradas padj", "entradas deslizantes padj", "sliding tackles padj"], group: 0, colorGroup: "defending" },
    { label: "Intercepciones /90", aliases: ["interceptions per 90", "interceptaciones 90", "intercepciones 90"], group: 1, colorGroup: "defending" },
    { label: "Acciones defensivas exitosas /90", aliases: ["successful defensive actions per 90", "acciones defensivas realizadas 90", "acciones defensivas exitosas 90"], group: 1, colorGroup: "defending" },
  ],
  FB: [
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 2, colorGroup: "finishing" },
    { label: "Regates exitosos, %", aliases: ["successful dribbles %", "regates realizados %", "regates exitosos %"], group: 2, colorGroup: "creating" },
    { label: "Duelos ofensivos /90", aliases: ["offensive duels per 90", "duelos ofensivos 90", "duelos atacantes 90"], group: 2, colorGroup: "creating" },
    { label: "Duelos ofensivos ganados, %", aliases: ["offensive duels won %", "duelos ofensivos ganados %", "duelos atacantes ganados %"], group: 2, colorGroup: "creating" },
    { label: "Carreras progresivas /90", aliases: ["progressive runs per 90", "carreras en progresion 90"], group: 2, colorGroup: "creating" },
    { label: "xA /90", aliases: ["xa per 90", "xa 90"], group: 2, colorGroup: "creating" },
    { label: "Asistencias /90", aliases: ["assists per 90", "asistencias 90"], group: 2, colorGroup: "creating" },
    { label: "Centros /90", aliases: ["crosses per 90", "centros 90"], group: 1, colorGroup: "creating" },
    { label: "Centros precisos, %", aliases: ["accurate crosses %", "precision centros %", "centros precisos %"], group: 1, colorGroup: "creating" },
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases largos precisos, %", aliases: ["accurate long passes %", "precision pases largos %", "pases largos precisos %"], group: 1, colorGroup: "passing" },
    { label: "Duelos defensivos /90", aliases: ["defensive duels per 90", "duelos defensivos 90"], group: 0, colorGroup: "defending" },
    { label: "Duelos defensivos ganados, %", aliases: ["defensive duels won %", "duelos defensivos ganados %"], group: 0, colorGroup: "defending" },
    { label: "Intercepciones /90", aliases: ["interceptions per 90", "interceptaciones 90", "intercepciones 90"], group: 0, colorGroup: "defending" },
  ],
  DMF: [
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 0, colorGroup: "finishing" },
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases /90", aliases: ["passes per 90", "pases 90"], group: 1, colorGroup: "passing" },
    { label: "Pases recibidos /90", aliases: ["received passes per 90", "pases recibidos 90"], group: 1, colorGroup: "passing" },
    { label: "Pases largos precisos, %", aliases: ["accurate long passes %", "precision pases largos %", "pases largos precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases progresivos /90", aliases: ["progressive passes per 90", "pases progresivos 90"], group: 1, colorGroup: "passing" },
    { label: "Pases progresivos precisos, %", aliases: ["accurate progressive passes %", "precision pases progresivos %", "pases progresivos precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases clave /90", aliases: ["key passes per 90", "jugadas claves 90", "pases clave 90"], group: 2, colorGroup: "creating" },
    { label: "Duelos defensivos /90", aliases: ["defensive duels per 90", "duelos defensivos 90"], group: 0, colorGroup: "defending" },
    { label: "Duelos defensivos ganados, %", aliases: ["defensive duels won %", "duelos defensivos ganados %"], group: 0, colorGroup: "defending" },
    { label: "Intercepciones /90", aliases: ["interceptions per 90", "interceptaciones 90", "intercepciones 90"], group: 0, colorGroup: "defending" },
    { label: "Entradas deslizantes PAdj", aliases: ["padj sliding tackles", "entradas padj", "entradas deslizantes padj", "sliding tackles padj"], group: 0, colorGroup: "defending" },
    { label: "Acciones defensivas exitosas /90", aliases: ["successful defensive actions per 90", "acciones defensivas realizadas 90", "acciones defensivas exitosas 90"], group: 0, colorGroup: "defending" },
    { label: "Duelos aéreos ganados, %", aliases: ["aerial duels won %", "duelos aereos ganados %"], group: 0, colorGroup: "defending" },
    { label: "Duelos ganados, %", aliases: ["duels won %", "duelos ganados %"], group: 0, colorGroup: "defending" },
  ],
  B2B: [
    { label: "Goles /90", aliases: ["goals per 90", "goles 90"], group: 0, colorGroup: "finishing" },
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 0, colorGroup: "finishing" },
    { label: "Toques en el área /90", aliases: ["touches in box per 90", "toques en el area de penalti 90"], group: 0, colorGroup: "finishing" },
    { label: "Regates exitosos, %", aliases: ["successful dribbles %", "regates realizados %", "regates exitosos %"], group: 0, colorGroup: "creating" },
    { label: "Carreras progresivas /90", aliases: ["progressive runs per 90", "carreras en progresion 90"], group: 0, colorGroup: "creating" },
    { label: "Asistencias /90", aliases: ["assists per 90", "asistencias 90"], group: 1, colorGroup: "creating" },
    { label: "xA /90", aliases: ["xa per 90", "xa 90"], group: 1, colorGroup: "creating" },
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases /90", aliases: ["passes per 90", "pases 90"], group: 1, colorGroup: "passing" },
    { label: "Pases recibidos /90", aliases: ["received passes per 90", "pases recibidos 90"], group: 1, colorGroup: "passing" },
    { label: "Pases progresivos /90", aliases: ["progressive passes per 90", "pases progresivos 90"], group: 1, colorGroup: "passing" },
    { label: "Pases progresivos precisos, %", aliases: ["accurate progressive passes %", "precision pases progresivos %", "pases progresivos precisos %"], group: 1, colorGroup: "passing" },
    { label: "Duelos defensivos /90", aliases: ["defensive duels per 90", "duelos defensivos 90"], group: 2, colorGroup: "defending" },
    { label: "Intercepciones /90", aliases: ["interceptions per 90", "interceptaciones 90", "intercepciones 90"], group: 2, colorGroup: "defending" },
    { label: "Duelos ganados, %", aliases: ["duels won %", "duelos ganados %"], group: 2, colorGroup: "defending" },
    { label: "Duelos aéreos ganados, %", aliases: ["aerial duels won %", "duelos aereos ganados %"], group: 2, colorGroup: "defending" },
  ],
  AM: [
    { label: "Goles /90", aliases: ["goals per 90", "goles 90"], group: 0, colorGroup: "finishing" },
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 0, colorGroup: "finishing" },
    { label: "Tiros al arco, %", aliases: ["shots on target %", "tiros a la porteria %", "tiros al arco %", "remates a puerta %"], group: 0, colorGroup: "finishing" },
    { label: "Toques en el área /90", aliases: ["touches in box per 90", "toques en el area de penalti 90"], group: 0, colorGroup: "finishing" },
    { label: "Regates exitosos, %", aliases: ["successful dribbles %", "regates realizados %", "regates exitosos %"], group: 2, colorGroup: "creating" },
    { label: "Duelos ofensivos /90", aliases: ["offensive duels per 90", "duelos ofensivos 90", "duelos atacantes 90"], group: 2, colorGroup: "creating" },
    { label: "Duelos ofensivos ganados, %", aliases: ["offensive duels won %", "duelos ofensivos ganados %", "duelos atacantes ganados %"], group: 2, colorGroup: "creating" },
    { label: "Carreras progresivas /90", aliases: ["progressive runs per 90", "carreras en progresion 90"], group: 2, colorGroup: "creating" },
    { label: "Asistencias /90", aliases: ["assists per 90", "asistencias 90"], group: 1, colorGroup: "creating" },
    { label: "Pases clave /90", aliases: ["key passes per 90", "jugadas claves 90", "pases clave 90"], group: 1, colorGroup: "creating" },
    { label: "Pases recibidos /90", aliases: ["received passes per 90", "pases recibidos 90"], group: 1, colorGroup: "passing" },
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases progresivos precisos, %", aliases: ["accurate progressive passes %", "precision pases progresivos %", "pases progresivos precisos %"], group: 1, colorGroup: "passing" },
    { label: "Pases largos precisos, %", aliases: ["accurate long passes %", "precision pases largos %", "pases largos precisos %"], group: 1, colorGroup: "passing" },
  ],
  WING: [
    { label: "Goles /90", aliases: ["goals per 90", "goles 90"], group: 0, colorGroup: "finishing" },
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 0, colorGroup: "finishing" },
    { label: "Tiros al arco, %", aliases: ["shots on target %", "tiros a la porteria %", "tiros al arco %", "remates a puerta %"], group: 0, colorGroup: "finishing" },
    { label: "Toques en el área /90", aliases: ["touches in box per 90", "toques en el area de penalti 90"], group: 0, colorGroup: "finishing" },
    { label: "Regates exitosos, %", aliases: ["successful dribbles %", "regates realizados %", "regates exitosos %"], group: 2, colorGroup: "creating" },
    { label: "Duelos ofensivos /90", aliases: ["offensive duels per 90", "duelos ofensivos 90", "duelos atacantes 90"], group: 2, colorGroup: "creating" },
    { label: "Duelos ofensivos ganados, %", aliases: ["offensive duels won %", "duelos ofensivos ganados %", "duelos atacantes ganados %"], group: 2, colorGroup: "creating" },
    { label: "Carreras progresivas /90", aliases: ["progressive runs per 90", "carreras en progresion 90"], group: 2, colorGroup: "creating" },
    { label: "xA /90", aliases: ["xa per 90", "xa 90"], group: 1, colorGroup: "creating" },
    { label: "Asistencias /90", aliases: ["assists per 90", "asistencias 90"], group: 1, colorGroup: "creating" },
    { label: "Centros /90", aliases: ["crosses per 90", "centros 90"], group: 1, colorGroup: "creating" },
    { label: "Centros precisos, %", aliases: ["accurate crosses %", "precision centros %", "centros precisos %"], group: 1, colorGroup: "creating" },
    { label: "Pases clave /90", aliases: ["key passes per 90", "jugadas claves 90", "pases clave 90"], group: 1, colorGroup: "creating" },
    { label: "Duelos defensivos ganados, %", aliases: ["defensive duels won %", "duelos defensivos ganados %"], group: 0, colorGroup: "defending" },
  ],
  CF: [
    { label: "Goles /90", aliases: ["goals per 90", "goles 90"], group: 0, colorGroup: "finishing" },
    { label: "xG /90", aliases: ["xg per 90", "xg 90"], group: 0, colorGroup: "finishing" },
    { label: "Tiros al arco, %", aliases: ["shots on target %", "tiros a la porteria %", "tiros al arco %", "remates a puerta %"], group: 0, colorGroup: "finishing" },
    { label: "Duelos ofensivos /90", aliases: ["offensive duels per 90", "duelos ofensivos 90", "duelos atacantes 90"], group: 1, colorGroup: "finishing" },
    { label: "Duelos ofensivos ganados, %", aliases: ["offensive duels won %", "duelos ofensivos ganados %", "duelos atacantes ganados %"], group: 1, colorGroup: "finishing" },
    { label: "Toques en el área /90", aliases: ["touches in box per 90", "toques en el area de penalti 90"], group: 0, colorGroup: "finishing" },
    { label: "Duelos aéreos ganados, %", aliases: ["aerial duels won %", "duelos aereos ganados %"], group: 1, colorGroup: "finishing" },
    { label: "Regates exitosos, %", aliases: ["successful dribbles %", "regates realizados %", "regates exitosos %"], group: 2, colorGroup: "creating" },
    { label: "Carreras progresivas /90", aliases: ["progressive runs per 90", "carreras en progresion 90"], group: 2, colorGroup: "creating" },
    { label: "xA /90", aliases: ["xa per 90", "xa 90"], group: 2, colorGroup: "creating" },
    { label: "Asistencias /90", aliases: ["assists per 90", "asistencias 90"], group: 2, colorGroup: "creating" },
    { label: "Pases recibidos /90", aliases: ["received passes per 90", "pases recibidos 90"], group: 2, colorGroup: "passing" },
    { label: "Pases precisos, %", aliases: ["accurate passes %", "precision pases %", "pases precisos %"], group: 2, colorGroup: "passing" },
  ],
};

METRICS.MID = METRICS.DMF;
METRICS.OTHER = METRICS.WING;
// La hoja de perfiles separa el extremo asociativo del extremo directo: misma
// base Wyscout (copia, no alias) y distinto bloque de plataforma más abajo.
METRICS.DWING = [...METRICS.WING];

// Cohortes que comparten grupo de referencia: "Extremos directos" es otra
// lente de métricas sobre los mismos extremos, no otra población.
const PEER_COHORTS: Record<string, string> = { DWING: "WING" };
export function peerCohort(cohort: string) {
  return PEER_COHORTS[cohort] ?? cohort;
}

// ---- Métricas de plataformas conectadas por API ----
// Solo aparecen en el radar cuando la base cargada trae sus columnas (es
// decir, cuando se añadió StatsBomb o SkillCorner desde "Conectar API").
// Perfiles posicionales definidos por dirección de scouting (agosto 2026):
// StatsBomb aporta el bloque técnico-táctico y SkillCorner el bloque de
// game intelligence + físico (siempre en verde y como porción "salida").
function sbMetric(label: string, aliases: string[], group: number, colorGroup: MetricColorGroup, inverse = false, extra: Partial<MetricDefinition> = {}): MetricDefinition {
  return { label, aliases, group, colorGroup, inverse, source: "statsbomb", ...extra };
}
function scMetric(label: string, aliases: string[], inverse = false, extra: Partial<MetricDefinition> = {}): MetricDefinition {
  return { label, aliases, group: 2, colorGroup: "physical", inverse, source: "skillcorner", ...extra };
}

/*
 * REPETIBILIDAD. Una métrica que no se repite de una temporada a otra no dice
 * cómo es el jugador sino cómo le fue, y en un promedio solo añade ruido.
 * Medido el 14 de octubre de 2026 con StatsBomb, en doce ligas: jugadores de
 * campo y porteros con 900′ o más en dos temporadas seguidas de la misma
 * liga, con su percentil dentro de su liga, temporada y puesto (que es como
 * entra en el índice). Correlación entre una temporada y la siguiente, con
 * su IC del 95 %:
 *   Atajadas % 0,05 (−0,13 a 0,23) · OBV defensivo 0,10 (0,05 a 0,16) ·
 *   OBV portero 0,16 (0,00 a 0,31) · PSxG en contra 0,21 (0,00 a 0,38) ·
 *   Entradas ganadas % 0,25 (0,13 a 0,30) · Conversión de gol % 0,25
 *   (0,06 a 0,49).
 * Las seis quedan fuera del índice (`sinIndice`) y se siguen dibujando. Para
 * comparar: progresiones profundas 0,60, conducciones 0,66, pases JA 0,74.
 * Goles /90, PSxG sin penales y remates también rondan 0,25–0,55, pero ya
 * entran una sola vez por familia, con el xG. Las de Wyscout no se pudieron
 * medir (no hay dos temporadas del mismo export); las de juego de SkillCorner
 * tampoco (la temporada 2025 solo trae el paquete físico).
 */
const SB = {
  carries: sbMetric("Conducciones (SB)", ["carries sb"], 1, "creating", false, { familia: "progresion" }),
  deepProg: sbMetric("Progresiones profundas (SB)", ["deep progressions sb"], 2, "passing", false, { familia: "progresion", familiaPrincipal: true }),
  obvDribbleCarry: sbMetric("OBV regate y conducción (SB)", ["dribble carry obv sb"], 1, "creating"),
  obvDefensive: sbMetric("OBV defensivo (SB)", ["defensive action obv sb"], 0, "defending", false, { sinIndice: true }),
  obvPass: sbMetric("OBV pase (SB)", ["pass obv sb"], 2, "passing"),
  ballRecoveries: sbMetric("Recuperaciones (SB)", ["ball recoveries sb"], 0, "defending"),
  counterpressures: sbMetric("Contrapresiones (SB)", ["counterpressures sb"], 0, "defending"),
  challenge: sbMetric("Entradas ganadas % (SB)", ["tackle dribbled past % sb"], 0, "defending", false, { sinIndice: true }),
  deepCompletions: sbMetric("Pases profundos completados (SB)", ["deep completions sb"], 2, "passing"),
  tacklesInterceptions: sbMetric("Entradas + intercepciones (SB)", ["tackles interceptions sb"], 0, "defending"),
  opKeyPasses: sbMetric("Pases clave JA (SB)", ["op key passes sb"], 1, "creating", false, { familia: "creacion" }),
  opPassesIntoBox: sbMetric("Pases al área JA (SB)", ["op passes into box sb"], 1, "creating"),
  opXa: sbMetric("xG asistido JA (SB)", ["op xg assisted sb"], 1, "creating", false, { familia: "creacion", familiaPrincipal: true }),
  passingPct: sbMetric("Precisión de pase % (SB)", ["passing % sb"], 2, "passing"),
  longBallPct: sbMetric("Precisión balón largo % (SB)", ["long ball % sb"], 2, "passing"),
  longBalls: sbMetric("Balones largos (SB)", ["long balls sb"], 2, "passing"),
  aerialWinPct: sbMetric("Aéreos ganados % (SB)", ["aerial win % sb"], 0, "defending"),
  aerialWinPctAtt: sbMetric("Aéreos ganados % (SB)", ["aerial win % sb"], 0, "finishing"),
  aerialWins: sbMetric("Aéreos ganados (SB)", ["aerial wins sb"], 0, "defending"),
  aerialWinsAtt: sbMetric("Aéreos ganados (SB)", ["aerial wins sb"], 0, "finishing"),
  tackles: sbMetric("Entradas (SB)", ["tackles sb"], 0, "defending"),
  interceptions: sbMetric("Intercepciones (SB)", ["interceptions sb"], 0, "defending"),
  blocksPerShot: sbMetric("Bloqueos por remate (SB)", ["blocks per shot sb"], 0, "defending"),
  pressuredPassPct: sbMetric("Precisión bajo presión % (SB)", ["pressured pass % sb"], 2, "passing"),
  opPasses: sbMetric("Pases JA (SB)", ["op passes sb"], 2, "passing", false, { familia: "progresion" }),
  shots: sbMetric("Remates (SB)", ["np shots sb"], 0, "finishing", false, { familia: "remate" }),
  xg: sbMetric("xG (SB)", ["xg sb"], 0, "finishing", false, { familia: "remate", familiaPrincipal: true }),
  throughBalls: sbMetric("Pases filtrados (SB)", ["through balls sb"], 1, "creating"),
  dribbles: sbMetric("Regates exitosos (SB)", ["successful dribbles sb"], 1, "creating"),
  touchesBox: sbMetric("Toques en el área (SB)", ["touches in box sb"], 0, "finishing"),
  goalConversion: sbMetric("Conversión de gol % (SB)", ["goal conversion % sb"], 0, "finishing", false, { sinIndice: true }),
  goals: sbMetric("Goles /90 (SB)", ["goals per 90 sb"], 0, "finishing", false, { familia: "remate" }),
  npPsxg: sbMetric("PSxG sin penales (SB)", ["np psxg sb"], 0, "finishing", false, { familia: "remate" }),
  foulsWon: sbMetric("Faltas recibidas (SB)", ["fouls won sb"], 1, "creating"),
  penaltyWins: sbMetric("Penales ganados (SB)", ["penalty wins sb"], 1, "creating", false, { sinIndice: true }),
  boxCross: sbMetric("Centros al área % (SB)", ["box cross % sb"], 1, "creating"),
};

// Los volúmenes van normalizados a 30 minutos con balón del equipo; esa base
// se explica una vez en el pie del informe en lugar de arrastrar "P30" en cada
// etiqueta. Los acrónimos de la plataforma (PSV-99, HSR, xPass, COD) se
// escriben con palabras para que se lean sin diccionario.
const SC = {
  passCompletion: scMetric("Pases completados % (SC)", ["pass completion % sc"]),
  linebreakPasses: scMetric("Pases rompe-líneas (SC)", ["linebreak passes p30 sc"]),
  // El valor crudo es la probabilidad de completar el pase: cuanto más bajo,
  // más difícil es lo que intenta. Se invierte para que el percentil alto
  // signifique "arriesga más", que es la lectura útil para el scout.
  avgXPass: scMetric("Dificultad de pase (SC)", ["avg xpass attempted sc"], true, { sinIndice: true }),
  passesToRuns: scMetric("Pases a desmarques (SC)", ["passes to runs p30 sc"]),
  wideOptions: scMetric("Opciones en banda (SC)", ["wide options p30 sc"]),
  linebreakOptions: scMetric("Opciones rompe-líneas (SC)", ["linebreak options p30 sc"]),
  boxOptions: scMetric("Opciones en el área (SC)", ["box options p30 sc"]),
  retention: scMetric("Retención bajo presión % (SC)", ["retention under pressure % sc"]),
  forwardCarries: scMetric("Conducciones que ganan campo (SC)", ["forward long carries p30 sc"]),
  directRegain: scMetric("Recuperación directa en duelo % (SC)", ["direct regain % sc"]),
  beaten: scMetric("Superado en duelo % (SC)", ["beaten in duel % sc"], true),
  overlapRuns: scMetric("Desmarques por fuera y por dentro (SC)", ["overlap underlap runs p30 sc"]),
  offBallRuns: scMetric("Desmarques totales (SC)", ["off ball runs p30 sc"]),
  pullingWideRuns: scMetric("Desmarques abriendo el campo (SC)", ["pulling wide runs p30 sc"]),
  runsInBehind: scMetric("Rupturas a la espalda (SC)", ["runs in behind p30 sc"], false, { familia: "rupturas", familiaPrincipal: true }),
  dangerousRuns: scMetric("Rupturas peligrosas (SC)", ["dangerous runs behind p30 sc"], false, { familia: "rupturas" }),
  runsReceived: scMetric("Desmarques atendidos (SC)", ["runs received p30 sc"]),
  psv99: scMetric("Velocidad punta km/h (SC)", ["psv 99 sc", "psv99 sc"], false, { sinIndice: true }),
  hsr: scMetric("Distancia a alta velocidad (SC)", ["hsr distance sc"]),
  metersPerMinute: scMetric("Metros por minuto (SC)", ["meters per minute sc"]),
  timeToSprint: scMetric("Reacción al sprint tras giro (SC)", ["time to sprint post cod sc"], true),
};

METRICS.GK.push(
  sbMetric("OBV portero (SB)", ["gk obv sb"], 0, "goalkeeper", false, { sinIndice: true }),
  sbMetric("Precisión balón largo % (SB)", ["long ball % sb"], 0, "goalkeeper"),
  sbMetric("Atajadas % (SB)", ["shot stopping % sb"], 0, "goalkeeper", false, { sinIndice: true }),
  sbMetric("PSxG en contra (SB)", ["opp np psxg faced sb"], 0, "goalkeeper", true, { sinIndice: true }),
  sbMetric("OBV pase (SB)", ["pass obv sb"], 0, "goalkeeper"),
  sbMetric("Distancia de intervención (SB)", ["gk aggressive distance sb"], 0, "goalkeeper"),
  sbMetric("Longitud de pase (SB)", ["pass length sb"], 0, "goalkeeper"),
  SC.passCompletion, SC.linebreakPasses, SC.avgXPass,
);
METRICS.CB.push(
  SB.passingPct, SB.obvPass, SB.deepProg, SB.longBallPct, SB.longBalls, SB.obvDribbleCarry,
  SB.aerialWinPct, SB.aerialWins, SB.obvDefensive, SB.tackles, SB.interceptions, SB.blocksPerShot, SB.challenge,
  SC.directRegain, SC.beaten, SC.linebreakPasses, SC.psv99,
);
METRICS.FB.push(
  SB.carries, SB.deepProg, SB.obvDribbleCarry, SB.obvDefensive, SB.obvPass, SB.ballRecoveries,
  SB.counterpressures, SB.challenge, SB.deepCompletions, SB.tacklesInterceptions, SB.opKeyPasses,
  SB.opPassesIntoBox, SB.opXa,
  SC.overlapRuns, SC.directRegain, SC.hsr, SC.psv99,
);
METRICS.DMF.push(
  SB.passingPct, SB.pressuredPassPct, SB.opPasses, SB.longBallPct, SB.longBalls, SB.deepProg,
  SB.obvPass, SB.obvDribbleCarry, SB.obvDefensive, SB.tacklesInterceptions, SB.ballRecoveries,
  SB.counterpressures, SB.challenge,
  SC.retention, SC.linebreakPasses, SC.directRegain,
);
METRICS.B2B.push(
  SB.shots, SB.xg, SB.opXa, SB.opKeyPasses, SB.obvPass, SB.deepProg, SB.opPasses, SB.longBalls,
  SB.carries, SB.obvDribbleCarry, SB.obvDefensive, SB.tacklesInterceptions, SB.counterpressures,
  SC.offBallRuns, SC.passesToRuns, SC.retention, SC.metersPerMinute,
);
METRICS.AM.push(
  SB.xg, SB.opXa, SB.touchesBox, SB.obvDribbleCarry, SB.throughBalls, SB.opKeyPasses, SB.dribbles,
  SB.carries, SB.opPassesIntoBox, SB.deepProg, SB.deepCompletions, SB.obvPass,
  SC.linebreakOptions, SC.passesToRuns, SC.retention,
);
METRICS.CF.push(
  SB.goalConversion, SB.shots, SB.goals, SB.xg, SB.npPsxg, SB.touchesBox, SB.aerialWinPctAtt,
  SB.aerialWinsAtt, SB.foulsWon, SB.penaltyWins, SB.obvDribbleCarry, SB.counterpressures,
  SC.runsInBehind, SC.dangerousRuns, SC.runsReceived, SC.boxOptions,
);
// Extremo asociativo: recibe entre líneas, asocia y habilita al que rompe.
METRICS.WING.push(
  SB.shots, SB.xg, SB.opXa, SB.opKeyPasses, SB.throughBalls, SB.dribbles, SB.carries, SB.deepProg,
  SB.deepCompletions, SB.obvPass, SB.obvDribbleCarry, SB.obvDefensive,
  SC.pullingWideRuns, SC.wideOptions, SC.passesToRuns, SC.retention,
);
// Extremo directo: ataca el espacio, conduce y centra; se mide contra los
// mismos extremos de la base, pero con la lente de la velocidad pura.
METRICS.DWING.push(
  SB.boxCross, SB.carries, SB.deepProg, SB.touchesBox, SB.obvDribbleCarry, SB.ballRecoveries,
  SB.counterpressures, SB.opKeyPasses, SB.opPassesIntoBox, SB.opXa, SB.shots, SB.xg, SB.dribbles,
  SC.runsInBehind, SC.forwardCarries, SC.psv99, SC.timeToSprint,
);


export function percentile(value: number, values: number[], inverse = false) {
  const valid = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!valid.length || !Number.isFinite(value)) return 0;
  const below = valid.filter((candidate) => candidate < value).length;
  const equal = valid.filter((candidate) => candidate === value).length;
  const rank = Math.round(((below + equal * 0.5) / valid.length) * 100);
  return inverse ? 100 - rank : rank;
}

function field(row: DataRow, headers: string[], aliases: string[]) {
  const header = findColumn(headers, aliases);
  return header ? row[header] : "";
}

// Lectura táctica estilo dirección de scouting: cada cohorte tiene perfiles
// (nueve referencia, falso nueve, central con toque, rústico…) y se elige el
// que mejor respaldan los percentiles. `lows` marca métricas que deben ser
// bajas para que el perfil gane fuerza (p. ej. poco juego aéreo en un nueve
// de espacio).
type TacticalRule = { labels: string[]; lows?: string[]; text: string; role: string };

const TACTICAL_PROFILES: Record<string, TacticalRule[]> = {
  GK: [
    { labels: ["Porcentaje de atajadas, %", "Goles evitados /90"], text: "Detiene más de lo que le corresponde: evita goles que, por la calidad del remate rival, normalmente terminarían dentro.", role: "portero de reflejos (shot-stopper)" },
    { labels: ["Salidas /90", "Duelos aéreos /90"], text: "Gobierna su área: sale a cortar centros y gana el duelo aéreo con regularidad, una garantía en balón parado defensivo.", role: "portero dominador del área" },
    { labels: ["Pases largos precisos, %", "Pases precisos, %"], text: "Con el pie es fiable: mantiene la calma en salida corta y también encuentra al compañero con el envío largo.", role: "portero iniciador" },
  ],
  CB: [
    { labels: ["Pases precisos, %", "Pases largos precisos, %", "Pases /90"], text: "Su diferencial es la salida limpia: encuentra pases por dentro que saltan la primera presión rival sin arriesgar la pérdida.", role: "central con salida de balón (ball-playing)" },
    { labels: ["Duelos defensivos ganados, %", "Duelos aéreos ganados, %", "Entradas deslizantes PAdj"], lows: ["Pases /90"], text: "Su valor está en el duelo: gana lo físico y lo aéreo con regularidad; con el balón aporta menos, conviene rodearlo de buen pie.", role: "central de área y duelos" },
    { labels: ["Intercepciones /90", "Acciones defensivas exitosas /90"], text: "Defiende leyendo el juego: llega antes que el rival y corta la jugada en origen en lugar de corregir atrás.", role: "central de anticipación para línea adelantada" },
  ],
  FB: [
    { labels: ["Centros /90", "Centros precisos, %"], text: "Su argumento es el centro: llega a línea de fondo con frecuencia y el envío al área encuentra rematador más de lo habitual.", role: "lateral de amplitud y centro" },
    { labels: ["Carreras progresivas /90", "Regates exitosos, %"], text: "Gana metros con el balón controlado: conduce y encara para hacer avanzar al equipo por su banda.", role: "carrilero de conducción" },
    { labels: ["Duelos defensivos ganados, %", "Intercepciones /90"], text: "Primero defiende: el duelo y el corte son lo más sólido de su juego, con menos aporte en campo rival.", role: "lateral defensivo para bloque medio-bajo" },
  ],
  DMF: [
    { labels: ["Acciones defensivas exitosas /90", "Intercepciones /90", "Entradas deslizantes PAdj"], text: "Corta el juego rival antes de que llegue a la zaga: recupera, intercepta y entra bien, con volumen alto y pocas fallas.", role: "pivote de contención delante de la zaga" },
    { labels: ["Pases progresivos /90", "Pases /90", "Pases precisos, %"], text: "Da salida limpia bajo presión: pide el balón, lo cuida y mantiene el ritmo de circulación aunque lo aprieten.", role: "pivote organizador de la salida" },
    { labels: ["Pases clave /90", "Pases progresivos precisos, %"], text: "Desde zonas profundas encuentra el pase que rompe líneas y deja a un compañero de cara al arco.", role: "mediocentro con último pase" },
  ],
  B2B: [
    { labels: ["Goles /90", "Toques en el área /90", "xG /90"], text: "Llega al área sin balón: aparece en zona de remate en el momento justo y convierte esas llegadas en gol.", role: "interior llegador (box-to-box ofensivo)" },
    { labels: ["Pases progresivos /90", "Pases precisos, %", "xA /90"], text: "Conecta defensa y ataque con el pase: progresa con criterio y casi no pierde balones en la construcción.", role: "interior conector entre líneas" },
    { labels: ["Duelos defensivos /90", "Intercepciones /90", "Duelos ganados, %"], text: "Cubre los dos lados del juego: recupera en campo propio, gana duelos y reinicia el ataque de inmediato.", role: "mediocentro de ida y vuelta" },
  ],
  WING: [
    { labels: ["Regates exitosos, %", "Carreras progresivas /90", "Duelos ofensivos ganados, %"], text: "El uno contra uno es su argumento: encara, supera a su marcador y hace avanzar al equipo en campo abierto.", role: "extremo de transición y uno contra uno" },
    { labels: ["xG /90", "Toques en el área /90"], text: "Pisa el área con frecuencia: sus llegadas por dentro y sus desmarques a la espalda del lateral (runs in behind) terminan en ocasiones claras.", role: "extremo interior con gol (inside forward)" },
    { labels: ["xA /90", "Pases clave /90", "Centros precisos, %"], text: "Hace mejores a los demás: su último pase y su centro generan ocasiones claras partido tras partido.", role: "extremo creador" },
  ],
  AM: [
    { labels: ["Goles /90", "xG /90", "Toques en el área /90"], text: "Suma gol desde segunda línea: llega al área como un delantero más y sus remates valen puntos.", role: "mediapunta llegador (segundo delantero)" },
    { labels: ["Asistencias /90", "Pases clave /90"], text: "Su diferencial es el último pase: recibe entre líneas y deja a los delanteros de cara al gol con regularidad.", role: "enganche creador entre líneas" },
    { labels: ["Regates exitosos, %", "Carreras progresivas /90", "Duelos ofensivos ganados, %"], text: "Rompe líneas con el balón controlado: recibe de espaldas, gira y avanza donde otros necesitan dos pases.", role: "interior que progresa por conducción" },
  ],
  CF: [
    { labels: ["Duelos aéreos ganados, %", "Pases recibidos /90"], text: "Sostiene el juego de espaldas: gana el duelo aéreo, aguanta el balón y permite que el equipo suba en bloque.", role: "nueve de referencia (target man)" },
    { labels: ["Pases recibidos /90", "Asistencias /90", "Pases precisos, %"], lows: ["Duelos aéreos ganados, %"], text: "Asocia más de lo que remata: su mejor versión aparece saliendo de la zona de definición para combinar y liberar espacio a las llegadas.", role: "delantero asociativo (falso nueve)" },
    { labels: ["xG /90", "Toques en el área /90"], lows: ["Pases recibidos /90"], text: "Su peligro nace del desmarque: participa poco en la circulación, pero cada ataque al espacio a la espalda de la defensa (runs in behind) termina en remate.", role: "delantero de ruptura al espacio" },
  ],
};

TACTICAL_PROFILES.MID = TACTICAL_PROFILES.DMF;
TACTICAL_PROFILES.OTHER = TACTICAL_PROFILES.WING;

function tacticalNote(cohort: string, metrics: RadarMetric[]): TacticalRule | null {
  const percentileOf = (label: string) => metrics.find((metric) => metric.label === label)?.percentile;
  const rules = TACTICAL_PROFILES[cohort] ?? TACTICAL_PROFILES[peerCohort(cohort)] ?? TACTICAL_PROFILES.OTHER;
  let best: TacticalRule | null = null;
  let bestScore = 0;
  for (const rule of rules) {
    const values = rule.labels.map(percentileOf).filter((value): value is number => value !== undefined);
    if (!values.length) continue;
    let score = average(values);
    const lows = (rule.lows ?? []).map(percentileOf).filter((value): value is number => value !== undefined);
    if (lows.length) score += (55 - average(lows)) * 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }
  return best && bestScore >= 58 ? best : null;
}

const FACET_PHRASES: Record<string, string> = {
  finishing: "la finalización",
  creating: "la creación de juego",
  passing: "el pase",
  defending: "el trabajo defensivo",
  goalkeeper: "el rendimiento bajo los palos",
};

function roleReading(cohort: string, metrics: RadarMetric[]) {
  if (!metrics.length) return "";
  // Informe corto en lenguaje llano: en qué se apoya su juego, qué muestra el
  // dato, en qué rol encajaría, dónde destaca y qué vigilar. Sin jerga.
  //
  // La lectura se apoya en lo que se repite: las métricas fuera del índice
  // por ruido no deciden ni su fuerte ni su punto débil (un delantero no es
  // "flojo en conversión" por un año de mala suerte). Y una faceta de una
  // sola métrica no puede ser "en lo que se apoya su juego": con un pivote
  // con un único dato de presión al 98 %, la ficha decía que su juego era
  // defensivo. Solo si ninguna faceta tiene dos, vale la de una.
  const fiables = metrics.some((metric) => !metric.sinIndice) ? metrics.filter((metric) => !metric.sinIndice) : metrics;
  const facets = SIMILARITY_METRIC_GROUPS.map((group) => {
    const suyas = fiables.filter((metric) => similarityMetricGroup(metric, cohort).id === group.id);
    return { group, score: average(suyas.map((metric) => metric.percentile)), cuantas: suyas.length };
  }).filter((facet) => Number.isFinite(facet.score)).sort((a, b) => b.score - a.score);
  const conVarias = facets.filter((facet) => facet.cuantas >= 2);
  const dominant = (conVarias.length ? conVarias : facets)[0];
  const top = [...fiables].sort((a, b) => b.percentile - a.percentile).slice(0, 3);
  const weak = [...fiables].sort((a, b) => a.percentile - b.percentile)[0];
  // En la frase sobra de qué proveedor sale cada métrica: «balones largos», no «balones largos (sb)».
  const readable = (label: string) => t(label).replace(/\s*\((?:SB|SC|WY)\)/gi, "").replace(/\s*\/90/g, "").replace(/,\s*%$/, "").toLowerCase();
  const strengths = top.filter((metric) => metric.percentile >= 60).map((metric) => readable(metric.label));
  let text = dominant
    ? tf("Su juego se apoya en {facet}: ahí supera al {p}% de los jugadores de su posición.", { facet: t(FACET_PHRASES[dominant.group.id] ?? dominant.group.label), p: Math.round(dominant.score) })
    : "";
  const tactic = tacticalNote(cohort, metrics);
  if (tactic) {
    text += ` ${t(tactic.text)}`;
    text += tf(" Encajaría en un rol de {role}.", { role: t(tactic.role) });
  }
  if (strengths.length) text += tf(" Sus números más sólidos están en {list}.", { list: strengths.join(", ") });
  if (weak && weak.percentile < 35) text += tf(" El punto a vigilar es {metric}, hoy por debajo de lo esperado para su posición.", { metric: readable(weak.label) });
  return text.trim();
}

/**
 * Métricas que la base cargada permite dibujar: toda definición conocida —de
 * cualquier perfil— cuya columna exista en los datos. Es el universo que se
 * ofrece para añadir o quitar del radar; el set por defecto sigue siendo el
 * del perfil del jugador.
 */
export type CatalogueMetric = MetricDefinition & { key: string };

export function metricCatalogue(rows: DataRow[], cohort = "OTHER"): CatalogueMetric[] {
  const headers = headersOf(rows);
  const seen = new Set<string>();
  const catalogue: CatalogueMetric[] = [];
  // Una misma etiqueta puede estar definida en varios perfiles con distinto
  // grupo de color (OBV de pase es "pase" para un lateral y "portería" para un
  // portero). Manda la definición del perfil activo.
  const ordenadas = [...(METRICS[cohort] ?? []), ...Object.values(METRICS).flat()];
  for (const definition of ordenadas) {
    if (seen.has(definition.label)) continue;
    // La columna real es la que decide el grupo de color: clasificar por la
    // etiqueta manda métricas al bloque equivocado ("Pass OBV" a portería).
    const key = findColumn(headers, definition.aliases);
    if (!key) continue;
    seen.add(definition.label);
    catalogue.push({ ...definition, key });
  }
  const rank = new Map(SIMILARITY_METRIC_GROUPS.map((group, index) => [group.id, index] as const));
  return catalogue.sort((a, b) => {
    const byGroup = (rank.get(similarityMetricGroup(a, cohort).id) ?? 99) - (rank.get(similarityMetricGroup(b, cohort).id) ?? 99);
    return byGroup || a.label.localeCompare(b.label, "es");
  });
}

/** Métricas que trae por defecto un perfil, en su orden de definición. */
export function defaultMetricLabels(cohort: string): string[] {
  return (METRICS[cohort] ?? METRICS.OTHER).map((definition) => definition.label);
}


/**
 * La misma destreza medida por dos plataformas.
 *
 * Al enlazar StatsBomb sobre una base de Wyscout —el flujo habitual— entraban
 * al radar las dos versiones de lo mismo: "Goles /90" y "Goles /90 (SB)", o
 * "Duelos aéreos ganados, %" y "Aéreos ganados % (SB)". No es solo ruido
 * visual: el índice es la media de los percentiles, así que esa destreza
 * pasaba a pesar el doble que cualquier otra. Un delantero bueno de cabeza
 * subía por partida doble.
 *
 * Solo se emparejan las que miden lo mismo Y de la misma forma. Una tasa y un
 * volumen de la misma acción son métricas distintas: "Regates exitosos, %"
 * (cuántos completa de los que intenta) y "Regates exitosos (SB)" (cuántos
 * hace) responden a preguntas diferentes y las dos merecen su sitio.
 *
 * Cuando el jugador tiene dato en las dos, se queda la primera del conjunto
 * de su perfil. Si la base es de StatsBomb, la columna de Wyscout no existe y
 * se queda la suya sin más: no hace falta saber de qué plataforma viene nada.
 *
 * Una elección manual de métricas manda sobre esto: si el scout pide las dos
 * a propósito, las dos salen.
 */
const METRICAS_EQUIVALENTES: string[][] = [
  ["Goles /90", "Goles /90 (SB)"],
  ["xG /90", "xG (SB)"],
  ["Intercepciones /90", "Intercepciones (SB)"],
  ["Toques en el área /90", "Toques en el área (SB)"],
  ["Duelos aéreos ganados, %", "Aéreos ganados % (SB)"],
  ["Pases precisos, %", "Precisión de pase % (SB)"],
  ["Pases largos precisos, %", "Precisión balón largo % (SB)"],
  ["Porcentaje de atajadas, %", "Atajadas % (SB)"],
];

/** Etiqueta → familia, para descartar en una pasada. */
const FAMILIA_DE_METRICA = new Map<string, number>(
  METRICAS_EQUIVALENTES.flatMap((grupo, indice) => grupo.map((label) => [label, indice] as const)),
);

/** Deja una sola métrica por destreza, conservando el orden del perfil. */
function sinDuplicadosDeDestreza<T extends { label: string }>(metricas: T[]): T[] {
  const familiasVistas = new Set<number>();
  return metricas.filter((metrica) => {
    const familia = FAMILIA_DE_METRICA.get(metrica.label);
    if (familia === undefined) return true;
    if (familiasVistas.has(familia)) return false;
    familiasVistas.add(familia);
    return true;
  });
}

/**
 * Una sola métrica por familia en el índice.
 *
 * Medido sobre las dieciséis ligas en septiembre de 2026: en delanteros el
 * remate entraba por cinco puertas —xG con PSxG 0,83; goles con PSxG 0,79;
 * conversión con goles 0,76; remates con xG 0,71—, así que esa destreza
 * pesaba cinco veces dentro de una media de dieciséis métricas. Igual con las
 * rupturas a la espalda y las peligrosas (0,96), con pases JA, conducciones y
 * progresiones profundas (0,77 a 0,93) y con xG asistido y pases clave (0,72
 * a 0,84).
 *
 * Se queda la principal de cada familia; si esa no está en el perfil, la
 * primera que aparezca. Las demás se siguen dibujando en el radar.
 */
function unaPorFamilia<T extends { familia?: string; familiaPrincipal?: boolean }>(metricas: T[]): T[] {
  const elegida = new Map<string, T>();
  for (const metrica of metricas) {
    if (!metrica.familia) continue;
    const actual = elegida.get(metrica.familia);
    if (!actual || (metrica.familiaPrincipal && !actual.familiaPrincipal)) elegida.set(metrica.familia, metrica);
  }
  return metricas.filter((metrica) => !metrica.familia || elegida.get(metrica.familia) === metrica);
}

/**
 * Las cabeceras de una base, recordadas por base.
 *
 * Recorrer todas las filas para juntar sus claves cuesta poco una vez y una
 * fortuna cuatro mil veces: era el 65% del tiempo de construir un informe, y
 * la pestaña de rankings construye uno por jugador. Sobre 4.343 filas, esa
 * sola pasada convertía treinta segundos en diez.
 *
 * La memoria se guarda contra el propio array —no contra una copia— y se
 * invalida si cambia de longitud, que es como crece una base aquí: siempre
 * se reconstruye entera, nunca se le empujan filas sueltas.
 */
const _cabecerasPorBase = new WeakMap<object, { largo: number; cabeceras: string[] }>();

export function headersOf(rows: DataRow[]): string[] {
  const recordado = _cabecerasPorBase.get(rows);
  if (recordado && recordado.largo === rows.length) return recordado.cabeceras;
  const cabeceras = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  _cabecerasPorBase.set(rows, { largo: rows.length, cabeceras });
  return cabeceras;
}


/**
 * El número por el que se ordena un ranking de scouting.
 *
 * El percentil medio, que es lo que usábamos, premia al parejo por encima del
 * especialista. Un jugador con tres percentiles de 99 y cuatro de 1 sacaba 43;
 * uno mediocre en todo, 49. La app prometía justo lo contrario —"el que
 * sobresale en algo, no el correcto en todo"— y ordenaba por el número que
 * hace lo opuesto.
 *
 * Se corrige acercando la media hacia las tres mejores métricas. Tres, y no
 * la mejor: un pico aislado suele ser ruido, no talento. Emiliano Chavez daba
 * percentil 88 en entradas más intercepciones con 5 en recuperaciones y 8 en
 * OBV defensivo, cosas que deberían ir juntas; con 556 minutos eso es la
 * muestra hablando, no el jugador. Mirando solo el máximo subía 528 puestos.
 * Mirando las tres mejores, no: hacen falta varias fuerzas coherentes.
 *
 * El peso es 0,35 porque a 0,5 el especialista empata con el titular sólido, y
 * eso ya es pasarse: destacar en tres cosas no vale tanto como ser bueno en
 * todas. Sobre la base real mueve 15 puestos de media y deja intacto el 90%
 * de cada top 10 — reordena el medio de la tabla, que es donde se busca al
 * infravalorado, no la cabeza.
 */
const PESO_DEL_PICO = 0.35;

export function indiceDeScouting(percentiles: number[]): number {
  if (!percentiles.length) return 0;
  const media = average(percentiles);
  const mejores = [...percentiles].sort((a, b) => b - a).slice(0, 3);
  return Math.round(media + PESO_DEL_PICO * (average(mejores) - media));
}


/**
 * El grupo de pares de una cohorte, recordado por base.
 *
 * buildPlayerReport lo recalculaba en cada llamada, recorriendo la base
 * entera para quedarse con los de la misma posición. Eso convierte una
 * pasada de ranking en cuadrática: con la base grande de "todas las ligas"
 * —once mil setecientos jugadores— la pantalla se quedaba veinte segundos
 * congelada. En una pasada todos los jugadores de una cohorte comparten el
 * mismo grupo, así que se calcula una vez.
 *
 * La clave incluye el mínimo de minutos porque cambiarlo cambia quién entra.
 */
const _paresPorBase = new WeakMap<DataRow[], { largo: number; grupos: Map<string, DataRow[]> }>();

function paresDeCohorte(rows: DataRow[], peerGroup: string, positionColumn: string, columnaMinutos: string, minimumMinutes: number) {
  let entrada = _paresPorBase.get(rows);
  if (!entrada || entrada.largo !== rows.length) {
    entrada = { largo: rows.length, grupos: new Map() };
    _paresPorBase.set(rows, entrada);
  }
  const clave = `${peerGroup}|${minimumMinutes}`;
  const recordado = entrada.grupos.get(clave);
  if (recordado) return recordado;
  const pares = rows.filter((candidate) => (
    cohortOf(positionColumn ? candidate[positionColumn] : "") === peerGroup
    && (minimumMinutes <= 0 || numeric(candidate[columnaMinutos]) >= minimumMinutes)
  ));
  entrada.grupos.set(clave, pares);
  return pares;
}


/**
 * Los valores de una métrica dentro de un grupo de pares, recordados.
 *
 * Es el mismo caso que el grupo de pares: en una pasada de ranking, los mil
 * delanteros de la base comparten exactamente la misma población para cada
 * métrica, y se reconstruía entera por jugador y por métrica. Con la base de
 * todas las ligas eso era el grueso del tiempo.
 */
const _poblacionesPorPares = new WeakMap<DataRow[], Map<string, number[]>>();

/**
 * Todos los jugadores de campo de la base, recordados igual que los pares.
 * Es el grupo de referencia de quien no tiene posición registrada.
 */
function jugadoresDeCampo(rows: DataRow[], positionColumn: string, columnaMinutos: string, minimumMinutes: number) {
  let entrada = _paresPorBase.get(rows);
  if (!entrada || entrada.largo !== rows.length) {
    entrada = { largo: rows.length, grupos: new Map() };
    _paresPorBase.set(rows, entrada);
  }
  const clave = `__DE_CAMPO__|${minimumMinutes}`;
  const recordado = entrada.grupos.get(clave);
  if (recordado) return recordado;
  const pares = rows.filter((candidate) => (
    cohortOf(positionColumn ? candidate[positionColumn] : "") !== "GK"
    && numeric(candidate[columnaMinutos]) > 0
    && (minimumMinutes <= 0 || numeric(candidate[columnaMinutos]) >= minimumMinutes)
  ));
  entrada.grupos.set(clave, pares);
  return pares;
}

/**
 * Los pares de un jugador dentro de sus ligas y temporadas, recordados.
 *
 * Todos los de una misma liga comparten grupo, así que en un ranking se
 * calcula una vez por liga y no una por jugador; y al ser el mismo arreglo,
 * las poblaciones de cada métrica también se reutilizan.
 */
const _paresEnSusLigas = new WeakMap<string[][], { filas: DataRow[]; grupos: Map<string, DataRow[]> }>();

function paresEnSusLigas(rows: DataRow[], clavesPorFila: string[][], susClaves: string[], peers: DataRow[], clavePares: string) {
  let entrada = _paresEnSusLigas.get(clavesPorFila);
  if (!entrada || entrada.filas !== rows) {
    entrada = { filas: rows, grupos: new Map() };
    _paresEnSusLigas.set(clavesPorFila, entrada);
  }
  const clave = `${clavePares}|${[...susClaves].sort().join("¦")}`;
  const recordado = entrada.grupos.get(clave);
  if (recordado) return recordado;
  const deSusLigas = new Set(rows.filter((_, indice) => (clavesPorFila[indice] ?? []).some((c) => susClaves.includes(c))));
  const enSuLiga = peers.filter((candidato) => deSusLigas.has(candidato));
  entrada.grupos.set(clave, enSuLiga);
  return enSuLiga;
}

/**
 * El marco "su liga" de las páginas que arman su propio grupo de comparación
 * —Contexto y la Ficha ampliada—, con la misma regla que la ficha: las filas
 * que comparten alguna clave "liga año" con la suya. Si los de su puesto en
 * su liga no llegan al mínimo, el modo es "todas" y la página lo dice.
 * null cuando no hay nada que elegir: una sola competición, o una fila sin
 * procedencia conocida.
 */
export type MarcoDeSuLiga = {
  modo: "liga" | "todas";
  /** Sus claves "liga año": "Canadian Premier League 2026". */
  claves: string[];
  /** Los de su puesto con el mínimo de minutos en su liga. */
  enSuLiga: number;
  /** Los índices de `rows` de su liga y temporada, de cualquier puesto. */
  filas: Set<number>;
};

/**
 * Lo mínimo para medir a un jugador en su liga cuando se pide siempre (la
 * Ficha ampliada): cada métrica necesita cinco valores para tener media y
 * dispersión. Por debajo de diez los percentiles van de diez en diez, y la
 * página lo avisa.
 */
export const MINIMO_FAMILIAS_EN_SU_LIGA = 5;

export function marcoDeSuLiga(rows: DataRow[], clavesPorFila: string[][] | null | undefined, indice: number, cohorte: string, minimumMinutes: number, minimo = MINIMO_COHORTE_EN_SU_LIGA): MarcoDeSuLiga | null {
  const susClaves = clavesPorFila?.[indice] ?? [];
  if (!clavesPorFila || !susClaves.length || !rows[indice]) return null;
  if (new Set(clavesPorFila.flat()).size < 2) return null;
  const filas = new Set<number>();
  rows.forEach((_, i) => { if ((clavesPorFila[i] ?? []).some((clave) => susClaves.includes(clave))) filas.add(i); });
  const headers = headersOf(rows);
  const core = detectCoreColumns(headers);
  const positionColumn = findColumn(headers, POSITION_ALIASES);
  const suCohorte = cohorte === "AUTO" ? cohortOf(positionColumn ? rows[indice][positionColumn] : "") : cohorte;
  const pares = paresDeCohorte(rows, peerCohort(suCohorte), positionColumn, core.minutes, minimumMinutes);
  const enSuLiga = paresEnSusLigas(rows, clavesPorFila, susClaves, pares, `${peerCohort(suCohorte)}|${minimumMinutes}`).length;
  return { modo: enSuLiga >= minimo ? "liga" : "todas", claves: susClaves, enSuLiga, filas };
}

function poblacionDeMetrica(peers: DataRow[], key: string) {
  let cache = _poblacionesPorPares.get(peers);
  if (!cache) {
    cache = new Map();
    _poblacionesPorPares.set(peers, cache);
  }
  const recordada = cache.get(key);
  if (recordada) return recordada;
  const valores = peers.map((candidate) => numeric(candidate[key])).filter(Number.isFinite);
  cache.set(key, valores);
  return valores;
}

export function buildPlayerReport(
  rows: DataRow[], selectedIndex: number, minimumMinutes: number, forcedCohort = "AUTO", selectedMetricLabels?: string[] | null,
  /**
   * `indiceSinRecorte`: el índice de antes del recorte, con todas las métricas
   * del perfil. Lo usa la mesa de Maldonado, que compara fotos mes a mes y no
   * puede cambiar de fórmula a mitad de la serie.
   */
  /**
   * `rescate`: que un jugador con minutos no se quede sin radar. Lo pide la
   * ficha, donde se mira a UNA persona y un hueco en blanco no dice nada. El
   * ranking, la similitud y la mesa no lo piden: allí un jugador sin métricas
   * de su perfil no debe entrar en la lista con un índice hecho de otra cosa.
   */
  /**
   * `porLiga`: medir contra los de su puesto en su misma liga y temporada en
   * vez de contra todas las cargadas. `clavesPorFila[i]` son las claves
   * "liga año" de la fila i de `rows` (ver origenPorFila). Lo pide la ficha:
   * con dieciséis ligas cargadas, un jugador de la CPL cambiaba 6 puntos de
   * media —y hasta 40 en una métrica— según qué más hubiera cargado.
   */
  opciones: { indiceSinRecorte?: boolean; rescate?: boolean; porLiga?: { clavesPorFila: string[][]; minimoCohorte?: number } } = {},
): PlayerReport | null {
  const row = rows[selectedIndex];
  if (!row) return null;
  const headers = headersOf(rows);
  const core = detectCoreColumns(headers);
  const positionColumn = findColumn(headers, POSITION_ALIASES);
  const sourceCohort = cohortOf(positionColumn ? row[positionColumn] : "");
  const cohort = forcedCohort === "AUTO" ? sourceCohort : forcedCohort;
  // Con una selección propia se respeta su orden y puede traer métricas de
  // otros perfiles; sin ella, el set del perfil. El grupo de referencia y el
  // cálculo del percentil no cambian en ningún caso.
  const byLabel = new Map(Object.values(METRICS).flat().map((definition) => [definition.label, definition] as const));
  const definitions = selectedMetricLabels?.length
    ? selectedMetricLabels.map((label) => byLabel.get(label)).filter((definition): definition is MetricDefinition => Boolean(definition))
    : METRICS[cohort] ?? METRICS.OTHER;
  // El grupo de referencia son siempre los jugadores de una posición dentro de
  // la base cargada, nunca la base entera. Al forzar una cohorte se cambian a
  // la vez la lente de métricas y los pares: mirar a un portero "como delantero"
  // solo significa algo si se le compara contra delanteros.
  const peerGroup = peerCohort(cohort);
  let peers = paresDeCohorte(rows, peerGroup, positionColumn, core.minutes, minimumMinutes);
  let frente: PlayerReport["frente"];
  const susClaves = opciones.porLiga?.clavesPorFila[selectedIndex] ?? [];
  if (opciones.porLiga && susClaves.length) {
    const enSuLiga = paresEnSusLigas(rows, opciones.porLiga.clavesPorFila, susClaves, peers, `${peerGroup}|${minimumMinutes}`);
    if (enSuLiga.length >= (opciones.porLiga.minimoCohorte ?? MINIMO_COHORTE_EN_SU_LIGA)) {
      peers = enSuLiga;
      frente = { modo: "liga", claves: susClaves, enSuLiga: enSuLiga.length };
    } else {
      frente = { modo: "todas", claves: susClaves, enSuLiga: enSuLiga.length };
    }
  }
  const paresDeLaLiga = peers;
  const medir = (definiciones: MetricDefinition[], pares: DataRow[]): RadarMetric[] => (!pares.length ? [] : definiciones.flatMap((definition) => {
    const key = findColumn(headers, definition.aliases);
    if (!key) return [];
    const value = numeric(row[key]);
    if (!Number.isFinite(value)) return [];
    // Sin muestra real en la cohorte, el percentil no significa nada: la
    // métrica se omite en lugar de dibujarse contra un grupo vacío.
    const peerValues = poblacionDeMetrica(pares, key);
    if (!peerValues.length) return [];
    return [{ key, label: definition.label, value, percentile: percentile(value, peerValues, definition.inverse), group: definition.group, colorGroup: definition.colorGroup, inverse: definition.inverse, source: definition.source ?? "wyscout", sample: peerValues.length, sinIndice: definition.sinIndice, familia: definition.familia, familiaPrincipal: definition.familiaPrincipal }];
  }));
  let metrics = medir(definitions, peers);

  /*
   * Rescate: un jugador con minutos no debería quedarse en blanco.
   *
   * Medido sobre las dieciséis ligas en octubre de 2026, el radar salía vacío
   * por tres motivos que no tienen que ver con el jugador: StatsBomb no le da
   * posición a quien ha jugado un rato (170 casos, todos por debajo de 100
   * minutos), nadie de su puesto llega al mínimo en una base pequeña, o la
   * fila solo trae físicos. En los tres se puede enseñar algo honesto si se
   * dice contra quién se mide, y eso es lo que devuelve `rescate`. Cada paso
   * solo corre si el anterior no dio nada, y ninguno toca un informe que ya
   * tenía métricas.
   */
  let rescate: PlayerReport["rescate"];
  const minutosDelJugador = numeric(row[core.minutes]);
  if (opciones.rescate && !metrics.length && minutosDelJugador > 0) {
    const sinPosicion = forcedCohort === "AUTO" && sourceCohort === "OTHER";
    // Sin posición no hay "los de su puesto": su cohorte son los otros a los
    // que también les falta, que suelen ser él y nadie más. Se le mide contra
    // todos los de campo, primero con el mínimo de minutos y, si no, sin él.
    if (sinPosicion) {
      for (const minimo of [...new Set([minimumMinutes, 0])]) {
        const deCampo = jugadoresDeCampo(rows, positionColumn, core.minutes, minimo);
        const medidas = medir(definitions, deCampo);
        if (medidas.length) { peers = deCampo; metrics = medidas; rescate = "sin-posicion"; break; }
      }
    }
    if (!metrics.length && !peers.length && minimumMinutes > 0) {
      const sinMinimo = paresDeCohorte(rows, peerGroup, positionColumn, core.minutes, 0);
      const medidas = medir(definitions, sinMinimo);
      if (medidas.length) { peers = sinMinimo; metrics = medidas; rescate = "sin-minimo"; }
    }
    // Lo último es solo para la cohorte automática: forzar "porteros" sobre un
    // delantero y que salga vacío es una respuesta, no un hueco que rellenar.
    if (!metrics.length && forcedCohort === "AUTO") {
      const registradas = [...new Map(Object.values(METRICS).flat().map((definition) => [definition.label, definition] as const)).values()];
      const referencia = peers.length ? peers : paresDeCohorte(rows, peerGroup, positionColumn, core.minutes, 0);
      const medidas = medir(registradas, referencia);
      if (medidas.length) { peers = referencia; metrics = medidas; rescate = "solo-disponibles"; }
    }
  }
  // Una destreza, una métrica: con dos plataformas enlazadas entraban las dos
  // versiones y esa destreza pesaba el doble en el índice. La elección manual
  // del scout manda: si pidió las dos, salen las dos.
  const metricsUnicas = selectedMetricLabels?.length ? metrics : sinDuplicadosDeDestreza(metrics);

  // El radar se lee como el mapping de roles: un bloque por proveedor
  // (Wyscout → StatsBomb → SkillCorner) y, dentro de cada uno, agrupadas por
  // categoría (finalización → creación → pase → defensa → portero → físico)
  // para que cada color forme un arco continuo. Ordenar solo por categoría
  // mezclaba los proveedores dentro de cada color. Dentro de cada categoría
  // se respeta el orden de la definición (el sort es estable).
  const groupRank = new Map(SIMILARITY_METRIC_GROUPS.map((group, index) => [group.id, index] as const));
  const sourceRank = (metric: RadarMetric) => Math.max(0, METRIC_SOURCE_ORDER.indexOf(metric.source ?? "wyscout"));
  metricsUnicas.sort((a, b) => {
    const porFuente = sourceRank(a) - sourceRank(b);
    if (porFuente) return porFuente;
    const rankA = groupRank.get(similarityMetricGroup(a, cohort).id) ?? SIMILARITY_METRIC_GROUPS.length;
    const rankB = groupRank.get(similarityMetricGroup(b, cohort).id) ?? SIMILARITY_METRIC_GROUPS.length;
    return rankA - rankB;
  });
  const percentiles = metricsUnicas.map((metric) => metric.percentile);
  const score = percentiles.length ? Math.round(average(percentiles)) : 0;

  /*
   * Lo que se enseña y lo que ordena dejan de ser lo mismo.
   *
   * El radar sigue con todas las métricas del perfil —su centro es la media de
   * todas—, pero el índice se calcula sin las que no separan a nadie y con una
   * sola por familia. Medido sobre las dieciséis ligas en septiembre de 2026:
   * la velocidad punta deja al 45% de los centrales dentro de un 2% de la
   * mediana, la dificultad de pase al 47% de los porteros, y el 70% de los
   * delanteros tiene cero penales ganados. Ordenar por eso es ordenar por
   * ruido. Una elección manual de métricas manda sobre esto, igual que sobre
   * el descarte de duplicados.
   */
  const paraIndice = selectedMetricLabels?.length || opciones.indiceSinRecorte
    ? metricsUnicas
    : unaPorFamilia(metricsUnicas.filter((metrica) => !metrica.sinIndice));
  const percentilesDelIndice = paraIndice.map((metric) => metric.percentile);
  const text = (aliases: string[]) => String(field(row, headers, aliases) ?? "").trim();
  const value = (aliases: string[]) => numeric(field(row, headers, aliases));
  return {
    player: text(PLAYER_ALIASES) || t("Jugador"),
    team: text(TEAM_ALIASES) || t("Equipo no disponible"),
    position: formatPlayerPositions(text(POSITION_ALIASES)),
    cohort,
    age: text(["age", "edad"]) || "—",
    birthDate: text(["birth date", "fecha de nacimiento", "date of birth", "birthday"]),
    foot: text(["foot", "pie"]) || "—",
    passport: text(["passport country", "birth country", "pais de pasaporte", "pais de nacimiento"]) || "—",
    marketValue: text(["market value", "valor de mercado"]) || "—",
    contract: text(["contract expires", "vencimiento contrato"]) || "—",
    matches: value(MATCHES_ALIASES) || 0,
    minutes: value(MINUTES_ALIASES) || 0,
    goals: value(["goals", "goles"]) || 0,
    assists: value(["assists", "asistencias"]) || 0,
    cohortSize: peers.length,
    score,
    indice: indiceDeScouting(percentilesDelIndice),
    metricasDelIndice: paraIndice.length,
    metrics: metricsUnicas,
    reading: roleReading(cohort, metricsUnicas),
    ...(rescate ? { rescate } : {}),
    // Si el rescate cambió los pares, ya no se midió contra su liga.
    ...(frente ? { frente: frente.modo === "liga" && peers !== paresDeLaLiga ? { ...frente, modo: "todas" as const } : frente } : {}),
  };
}

export function formatCell(value: CellValue, digits = 2) {
  if (typeof value === "number") {
    return new Intl.NumberFormat(numberLocale(), { maximumFractionDigits: digits }).format(value);
  }
  return String(value ?? "—");
}

export const DEMO_ROWS: DataRow[] = [
  { Player: "Mateo Silva", Team: "Pacific FC II", Position: "RWF", Age: 21, "Passport country": "Chile", Foot: "Left", "Contract expires": "2027-12-31", "Market value": 450000, "Matches played": 22, "Minutes played": 1714, Goals: 8, Assists: 6, "Goals per 90": 0.42, "xG per 90": 0.37, "Shots per 90": 2.9, "Touches in box per 90": 5.8, "xA per 90": 0.28, "Key passes per 90": 1.7, "Dribbles per 90": 6.3, "Successful dribbles, %": 61.2, "Progressive runs per 90": 4.8 },
  { Player: "Lucas Rojas", Team: "North City", Position: "LWF", Age: 22, "Passport country": "Colombia", Foot: "Right", "Matches played": 24, "Minutes played": 1840, Goals: 6, Assists: 4, "Goals per 90": 0.29, "xG per 90": 0.31, "Shots per 90": 2.5, "Touches in box per 90": 4.9, "xA per 90": 0.19, "Key passes per 90": 1.3, "Dribbles per 90": 5.2, "Successful dribbles, %": 54.1, "Progressive runs per 90": 3.7 },
  { Player: "Emilio Torres", Team: "Capital United", Position: "RWF", Age: 20, "Passport country": "México", Foot: "Right", "Matches played": 19, "Minutes played": 1335, Goals: 4, Assists: 7, "Goals per 90": 0.21, "xG per 90": 0.24, "Shots per 90": 2.1, "Touches in box per 90": 4.4, "xA per 90": 0.34, "Key passes per 90": 2.1, "Dribbles per 90": 7.1, "Successful dribbles, %": 58.7, "Progressive runs per 90": 5.1 },
  { Player: "Noah Williams", Team: "Atlantic Academy", Position: "LW", Age: 23, "Passport country": "Canada", Foot: "Right", "Matches played": 25, "Minutes played": 2010, Goals: 10, Assists: 5, "Goals per 90": 0.48, "xG per 90": 0.41, "Shots per 90": 3.2, "Touches in box per 90": 6.4, "xA per 90": 0.22, "Key passes per 90": 1.5, "Dribbles per 90": 4.8, "Successful dribbles, %": 51.6, "Progressive runs per 90": 3.9 },
  { Player: "Benjamín Arce", Team: "Valley SC", Position: "LAMF", Age: 21, "Passport country": "Argentina", Foot: "Right", "Matches played": 18, "Minutes played": 1192, Goals: 3, Assists: 3, "Goals per 90": 0.18, "xG per 90": 0.2, "Shots per 90": 1.8, "Touches in box per 90": 3.8, "xA per 90": 0.17, "Key passes per 90": 1.1, "Dribbles per 90": 5.8, "Successful dribbles, %": 49.5, "Progressive runs per 90": 4.2 },
];
