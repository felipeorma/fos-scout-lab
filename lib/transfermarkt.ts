import { leerConImagenes } from "./almacen.ts";
export type TransfermarktProfile = {
  sourceUrl: string;
  name: string;
  number: string;
  playerImage: string;
  clubLogo: string;
  leagueLogo: string;
  club: string;
  league: string;
  marketValue: string;
  birthDate: string;
  age: string;
  birthPlace: string;
  citizenship: string;
  height: string;
  position: string;
  foot: string;
  agent: string;
  nationalTeam: string;
  capsGoals: string;
  contract: string;
  joined: string;
  lastUpdate: string;
};

const EMPTY_PROFILE: TransfermarktProfile = {
  sourceUrl: "",
  name: "",
  number: "",
  playerImage: "",
  clubLogo: "",
  leagueLogo: "",
  club: "",
  league: "",
  marketValue: "",
  birthDate: "",
  age: "",
  birthPlace: "",
  citizenship: "",
  height: "",
  position: "",
  foot: "",
  agent: "",
  nationalTeam: "",
  capsGoals: "",
  contract: "",
  joined: "",
  lastUpdate: "",
};

export function createEmptyTransfermarktProfile(seed: Partial<TransfermarktProfile> = {}): TransfermarktProfile {
  return { ...EMPTY_PROFILE, ...seed };
}

function decode(value: string) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&euro;/gi, "€")
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

function text(value = "") {
  return decode(value.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function absoluteImage(value = "") {
  const decoded = decode(value).trim();
  if (!decoded) return "";
  if (decoded.startsWith("//")) return `https:${decoded}`;
  return decoded.replace("https://tmssl.akamaized.net//", "https://tmssl.akamaized.net/");
}

function capture(html: string, pattern: RegExp) {
  return pattern.exec(html)?.[1] ?? "";
}

// Las páginas de Transfermarkt llegan en inglés (.com/.us) o español (.es);
// cada etiqueta acepta sus variantes en ambos idiomas.
function labelPattern(labels: string[]) {
  return labels.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
}

function dataHeaderValue(html: string, labels: string[]) {
  return text(capture(html, new RegExp(`<li[^>]*class="[^"]*data-header__label[^"]*"[^>]*>\\s*(?:${labelPattern(labels)})\\s*([\\s\\S]*?)<\\/li>`, "i")));
}

function infoTableValue(html: string, labels: string[]) {
  return text(capture(html, new RegExp(`<span[^>]*info-table__content--regular[^>]*>\\s*(?:${labelPattern(labels)})\\s*<\\/span>\\s*<span[^>]*info-table__content--bold[^>]*>([\\s\\S]*?)<\\/span>`, "i")));
}

export function isTransfermarktUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)transfermarkt\.(com|de|us|co\.uk|es|fr|it|pt|nl|be|at|ch|com\.tr|pl|cz|ru)$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export function parseTransfermarktProfile(html: string, sourceUrl: string): TransfermarktProfile {
  const header = capture(html, /(<header class="data-header"[\s\S]*?<\/header>)/i) || html;
  const headline = capture(header, /<h1[^>]*data-header__headline-wrapper[^>]*>([\s\S]*?)<\/h1>/i);
  const number = text(capture(headline, /data-header__shirt-number[^>]*>([\s\S]*?)<\/span>/i)).replace(/^#/, "");
  const name = text(headline.replace(/<span[^>]*data-header__shirt-number[^>]*>[\s\S]*?<\/span>/i, ""));
  const image = absoluteImage(capture(header, /<img[^>]*src="([^"]+)"[^>]*data-header__profile-image/i));
  const clubBox = capture(header, /(<div class="data-header__box--big">[\s\S]*?<\/div>\s*<div class="data-header__profile-container">)/i);
  const clubId = capture(clubBox, /\/verein\/(\d+)/i);
  const leagueLink = capture(clubBox, /<a[^>]*data-header__league-link[^>]*>([\s\S]*?)<\/a>/i);
  const leagueImage = absoluteImage(capture(leagueLink, /<img[^>]*src="([^"]+)"/i));
  const birth = dataHeaderValue(header, ["Date of birth/Age:", "F. Nacim./Edad:"]);
  const birthParts = birth.match(/^(.*?)\s*\((\d+)\)$/);
  const nationalBlock = capture(header, /(?:(?:Current|Former) International|Internacional actual|Antiguo internacional):[\s\S]*?<span[^>]*data-header__content[^>]*>([\s\S]*?)<\/span>/i);
  const capsBlock = capture(header, /(?:Caps\/Goals|Partidos\/Goles|Partidos\/goles):?([\s\S]*?)<\/li>/i);
  const marketBlock = capture(header, /data-header__market-value-wrapper[^>]*>([\s\S]*?)<\/a>/i);
  const marketValue = text(marketBlock.replace(/<p[\s\S]*$/i, "")).replace(/\s+/g, "");
  const lastUpdate = text(capture(marketBlock, /data-header__last-update[^>]*>([\s\S]*?)<\/p>/i)).replace(/^(?:Last update|.?ltima revisi.n):\s*/i, "");
  const joined = text(capture(clubBox, /(?:Joined|Fichado):?\s*<span[^>]*data-header__content[^>]*>([\s\S]*?)<\/span>/i));
  const contract = text(capture(clubBox, /(?:Contract expires|Contrato hasta):?\s*<span[^>]*data-header__content[^>]*>([\s\S]*?)<\/span>/i));

  return sinClubFicticio({
    ...EMPTY_PROFILE,
    sourceUrl,
    name,
    number,
    playerImage: image.replace("/portrait/header/", "/portrait/big/"),
    clubLogo: clubId ? `https://tmssl.akamaized.net/images/wappen/big/${clubId}.png` : "",
    leagueLogo: leagueImage.replace("/images/logo/verytiny/", "/images/logo/header/"),
    club: text(capture(clubBox, /data-header__club[^>]*>([\s\S]*?)<\/span>/i)),
    league: text(leagueLink),
    marketValue,
    birthDate: birthParts?.[1]?.trim() ?? birth,
    age: birthParts?.[2] ?? "",
    birthPlace: dataHeaderValue(header, ["Place of birth:", "Lugar de nac.:"]),
    citizenship: dataHeaderValue(header, ["Citizenship:", "Nacionalidad:"]),
    height: dataHeaderValue(header, ["Height:", "Altura:"]),
    position: dataHeaderValue(header, ["Position:", "Posición:"]),
    foot: infoTableValue(html, ["Foot:", "Pie:"]),
    agent: dataHeaderValue(header, ["Agent:", "Agente:"]) || infoTableValue(html, ["Player agent:", "Agente:"]),
    nationalTeam: text(nationalBlock),
    capsGoals: text(capsBlock).replace(/\s*\/\s*/, " / "),
    contract: contract || infoTableValue(html, ["Contract expires:", "Contrato hasta:"]),
    joined,
    lastUpdate,
  });
}

// Claves de almacenamiento por jugador. El nombre solo no basta: Wyscout
// abrevia ("S. Dewaele" puede ser Sebbe o Siebe), así que la clave incluye el
// club. Las lecturas aceptan la clave antigua (solo nombre) como fallback para
// no perder perfiles ya guardados.
function normalizeStorageToken(value: string) {
  return value.trim().toLocaleLowerCase("es");
}

/**
 * El enlace del logo de Transfermarkt: su perfil, si el guardado es de
 * Transfermarkt; si no, la búsqueda por su nombre. Solo https y solo
 * dominios de Transfermarkt: el perfil se puede pegar a mano.
 */
export function enlaceDeTransfermarkt(sourceUrl: string, nombre: string): { href: string; esPerfil: boolean } | null {
  const url = sourceUrl.trim();
  if (/^https:\/\/(www\.)?transfermarkt\.[a-z]{2,3}(\.[a-z]{2})?\//i.test(url)) return { href: url, esPerfil: true };
  const quien = nombre.trim();
  return quien ? { href: `https://www.transfermarkt.com/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(quien)}`, esPerfil: false } : null;
}

export function profileStorageKey(player: string, team = "") {
  const teamToken = normalizeStorageToken(team);
  const base = `fos-transfermarkt:${normalizeStorageToken(player)}`;
  return teamToken ? `${base}|${teamToken}` : base;
}

/** El perfil guardado: el JSON de localStorage con sus imágenes de IndexedDB (ver lib/almacen). */
export function readStoredJson<T>(newKey: string, legacyKey: string): T | null {
  const leido = leerConImagenes<T>(newKey, legacyKey);
  // Los perfiles guardados antes de filtrar los clubes que no son club, también limpios.
  return leido && typeof leido === "object" ? sinClubFicticio(leido as T & { club?: string; clubLogo?: string }) : leido;
}

/**
 * Los «clubes» de Transfermarkt que no son un club: Sin club (515), Retirado
 * (123), Desconocido (75) y Pausa (2113). Su escudo es un dibujo —una señal
 * de prohibido, unas botas colgadas, una interrogación— y no dice dónde jugó.
 */
const CLUBES_QUE_NO_SON_CLUB = new Set(["515", "123", "75", "2113"]);

/** El número de club de un escudo de Transfermarkt (…/wappen/big/515.png?lm=…), o "". */
export function idDelEscudo(url: string) {
  return /\/wappen\/[^/]+\/(\d+)\.(?:png|jpe?g|svg|webp)/i.exec(url)?.[1] ?? "";
}

/**
 * Sin club ni escudo si Transfermarkt le pone uno de esos: la ficha usa
 * entonces el club de los datos (el escudo de API-Football o sus iniciales).
 * Pasa, por ejemplo, con quien acaba contrato y Transfermarkt ya da por libre.
 */
export function sinClubFicticio<T extends { club?: string; clubLogo?: string }>(perfil: T): T {
  return CLUBES_QUE_NO_SON_CLUB.has(idDelEscudo(perfil.clubLogo ?? "")) ? { ...perfil, club: "", clubLogo: "" } : perfil;
}


/**
 * La ficha, reconstruida desde la API de Transfermarkt.
 *
 * Desde septiembre de 2026 la web pide verificación humana y la lectura del
 * HTML ya no pasa. La API que alimenta a la propia web sigue abierta y trae lo
 * mismo en JSON, pero repartido: el jugador por un lado, su club y la
 * competición por otro, y la nacionalidad en la selección, que ahí dentro es
 * un club con `isNationalTeam`. El puente junta las piezas —no manda
 * cabeceras CORS— y aquí se traducen a los campos de siempre, para que la
 * ficha se rellene igual venga de donde venga.
 *
 * Dos diferencias que conviene conocer: las fechas llegan en ISO
 * (1987-06-24) en vez del formato del sitio, y los partidos y goles con la
 * selección no están en esta API. Ambos campos son editables en la ficha.
 */
export type TmApiPayload = {
  player?: {
    name?: string;
    portraitUrl?: string;
    lifeDates?: { age?: number; dateOfBirth?: string };
    birthPlaceDetails?: { placeOfBirth?: string };
    attributes?: {
      height?: number;
      preferredFoot?: { name?: string };
      position?: { name?: string };
      contractUntil?: string;
      consultantAgency?: { name?: string };
    };
    marketValueDetails?: {
      current?: { compact?: { prefix?: string; content?: string; suffix?: string }; determined?: string };
    };
  };
  club?: { name?: string; crestUrl?: string } | null;
  competition?: { name?: string; logoUrl?: string } | null;
  nationalTeam?: { name?: string } | null;
  /** La agencia por separado: el jugador ya solo trae `consultantAgencyId`. */
  agency?: { name?: string } | null;
  shirtNumber?: number | null;
  joined?: string | null;
};

export function profileFromTmApi(api: TmApiPayload, sourceUrl: string): TransfermarktProfile {
  const jugador = api.player ?? {};
  const atributos = jugador.attributes ?? {};
  const valor = jugador.marketValueDetails?.current;
  const compacto = valor?.compact;
  // La API da la altura en metros (1.7); la ficha la enseña como "1,70 m".
  const altura = typeof atributos.height === "number" && atributos.height > 0
    ? `${atributos.height.toFixed(2).replace(".", ",")} m`
    : "";
  const enMayuscula = (texto: string) => (texto ? texto[0].toLocaleUpperCase("es") + texto.slice(1) : "");

  return sinClubFicticio({
    ...EMPTY_PROFILE,
    sourceUrl,
    name: jugador.name ?? "",
    number: api.shirtNumber ? String(api.shirtNumber) : "",
    playerImage: jugador.portraitUrl ?? "",
    clubLogo: api.club?.crestUrl ?? "",
    leagueLogo: api.competition?.logoUrl ?? "",
    club: api.club?.name ?? "",
    league: api.competition?.name ?? "",
    marketValue: compacto ? `${compacto.prefix ?? ""}${compacto.content ?? ""}${compacto.suffix ?? ""}` : "",
    birthDate: jugador.lifeDates?.dateOfBirth ?? "",
    age: jugador.lifeDates?.age ? String(jugador.lifeDates.age) : "",
    birthPlace: jugador.birthPlaceDetails?.placeOfBirth ?? "",
    // La nacionalidad no viene con nombre, solo con un id de país; la
    // selección sí trae el nombre y es el mismo país.
    citizenship: api.nationalTeam?.name ?? "",
    height: altura,
    position: atributos.position?.name ?? "",
    foot: enMayuscula(atributos.preferredFoot?.name ?? ""),
    agent: atributos.consultantAgency?.name || api.agency?.name || "",
    nationalTeam: api.nationalTeam?.name ?? "",
    contract: atributos.contractUntil ?? "",
    joined: api.joined ?? "",
    lastUpdate: valor?.determined ?? "",
  });
}
