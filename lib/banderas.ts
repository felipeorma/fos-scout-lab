/**
 * La bandera de un país a partir de su nombre, como lo escriben
 * Transfermarkt, StatsBomb o Wyscout ("Syria", "Korea, South", "Côte
 * d'Ivoire", "Bosnia-Herzegovina"), en inglés o en español.
 *
 * Los nombres salen del propio navegador (Intl.DisplayNames, todos los
 * códigos ISO de dos letras) y se completan con los del fútbol que no son
 * países ISO (Inglaterra, Escocia…) o que cada fuente escribe a su manera.
 * La imagen es la de flagcdn.com, en SVG: nítida en pantalla y en el PDF.
 */
const ALIAS: Record<string, string> = {
  england: "gb-eng", inglaterra: "gb-eng", scotland: "gb-sct", escocia: "gb-sct", wales: "gb-wls", gales: "gb-wls",
  "northern ireland": "gb-nir", "irlanda del norte": "gb-nir", "great britain": "gb",
  "korea south": "kr", "korea republic": "kr", "republic of korea": "kr", "korea dpr": "kp", "korea north": "kp",
  "ivory coast": "ci", "cote divoire": "ci", "dr congo": "cd", "congo dr": "cd", "rd congo": "cd", "democratic republic of congo": "cd",
  "congo republic": "cg", usa: "us", "united states of america": "us", turkey: "tr", turquia: "tr", "czech republic": "cz", "republica checa": "cz",
  "bosnia herzegovina": "ba", "bosnia and herzegovina": "ba", "cape verde": "cv", "cape verde islands": "cv", "republic of ireland": "ie",
  ireland: "ie", "the gambia": "gm", "chinese taipei": "tw", macedonia: "mk", "fyr macedonia": "mk", swaziland: "sz",
  "st kitts nevis": "kn", "st lucia": "lc", "st vincent grenadines": "vc", "trinidad tobago": "tt", "antigua barbuda": "ag",
  "sao tome principe": "st", "guinea bissau": "gw", "east timor": "tl", palestine: "ps", "vatican city": "va", russia: "ru",
  iran: "ir", syria: "sy", vietnam: "vn", laos: "la", moldova: "md", bolivia: "bo", venezuela: "ve", tanzania: "tz",
  "faroe islands": "fo", "islas feroe": "fo", curacao: "cw", kosovo: "xk",
};

const limpio = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[’'`.]/g, "").replace(/&/g, " ").replace(/[-,()/]/g, " ").replace(/\s+/g, " ").trim();

let nombres: Map<string, string> | null = null;
function tabla() {
  if (nombres) return nombres;
  nombres = new Map(Object.entries(ALIAS));
  const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const idioma of ["en", "es"]) {
    let regiones: Intl.DisplayNames;
    try { regiones = new Intl.DisplayNames([idioma], { type: "region", fallback: "none" }); } catch { continue; }
    for (const a of letras) for (const b of letras) {
      const codigo = a + b;
      let nombre: string | undefined;
      try { nombre = regiones.of(codigo); } catch { nombre = undefined; }
      if (nombre && !nombres.has(limpio(nombre))) nombres.set(limpio(nombre), codigo.toLowerCase());
    }
  }
  return nombres;
}

/** Los códigos de los países que nombra el texto: "Sweden Syria" → ["se", "sy"]. Sin repetir y en orden. */
export function paisesDe(texto: string | undefined | null): string[] {
  const palabras = limpio(String(texto ?? "")).split(" ").filter(Boolean);
  const mapa = tabla();
  const salida: string[] = [];
  // De izquierda a derecha, el nombre más largo que case: "Northern Ireland"
  // antes que "Ireland", y "Sweden Syria" en dos.
  for (let i = 0; i < palabras.length;) {
    let largo = Math.min(5, palabras.length - i);
    for (; largo > 0; largo -= 1) {
      const codigo = mapa.get(palabras.slice(i, i + largo).join(" "));
      if (codigo) { if (!salida.includes(codigo)) salida.push(codigo); break; }
    }
    i += Math.max(1, largo);
  }
  return salida;
}

export const urlDeBandera = (codigo: string) => `https://flagcdn.com/${codigo}.svg`;
