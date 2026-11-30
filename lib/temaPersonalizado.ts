/**
 * Un tema de la hoja hecho con pocos colores.
 *
 * El usuario elige acento, segundo acento y papel (y si la hoja es clara u
 * oscura); el resto —tinta, grises, líneas, pistas— se calcula para que SIEMPRE
 * se lea: la tinta se parte del mejor contraste con el papel, el gris
 * secundario se ajusta hasta 4,5:1 y el acento se corrige hasta 3:1 si el
 * color elegido se perdía contra el papel. Así no se puede configurar una hoja
 * con texto oscuro sobre fondo oscuro.
 */

export type EntradaDeTema = {
  accent: string;
  acento2?: string;
  paper: string;
  oscuro: boolean;
  efecto?: "plano" | "brillo" | "aurora" | "lavado" | "radar";
  name?: string;
};

export type TemaCalculado = {
  name: string; canvas: string; paper: string; accent: string; acento2?: string; ink: string; muted: string; surface: string; line: string; dark: string;
  oscuro?: boolean; paperTop?: string; paperBottom?: string; faint: string; track: string; efecto: "plano" | "brillo" | "aurora" | "lavado" | "radar";
};

const canal = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
export const esHex = (valor: string) => /^#[0-9a-f]{6}$/i.test(valor);
export const mezcla = (a: string, b: string, peso: number) =>
  "#" + [0, 1, 2].map((i) => Math.round(canal(a, i) * (1 - peso) + canal(b, i) * peso).toString(16).padStart(2, "0")).join("");

export function luminancia(hex: string) {
  const [r, g, b] = [0, 1, 2].map((i) => { const v = canal(hex, i) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Acerca `color` al extremo (blanco sobre fondo oscuro, negro sobre claro) hasta llegar a `minimo`:1 contra `fondo`. */
function conContraste(color: string, fondo: string, minimo: number, haciaClaro: boolean) {
  const extremo = haciaClaro ? "#ffffff" : "#000000";
  let actual = color;
  for (let paso = 1; paso <= 40 && contraste(actual, fondo) < minimo; paso += 1) actual = mezcla(color, extremo, paso / 40);
  return actual;
}

/**
 * Entre luminancia 0,085 y 0,35 ninguna tinta (blanca ni negra) llega a 7:1: es
 * la franja de los grises medios. Un papel ahí se lleva al borde más cercano,
 * oscureciéndolo o aclarándolo, para que el texto siempre tenga de dónde leerse.
 */
function papelLegible(papel: string) {
  const l = luminancia(papel);
  if (l <= 0.085 || l >= 0.35) return papel;
  const haciaOscuro = l - 0.085 < 0.35 - l;
  const extremo = haciaOscuro ? "#000000" : "#ffffff";
  let actual = papel;
  for (let paso = 1; paso <= 60; paso += 1) {
    actual = mezcla(papel, extremo, paso / 60);
    const nueva = luminancia(actual);
    if (haciaOscuro ? nueva <= 0.085 : nueva >= 0.35) break;
  }
  return actual;
}

export function temaPersonalizado(entrada: EntradaDeTema): TemaCalculado {
  const oscuro = entrada.oscuro;
  const papelElegido = esHex(entrada.paper) ? entrada.paper.toLowerCase() : oscuro ? "#141418" : "#ffffff";
  const paper = papelLegible(papelElegido);
  // La hoja es oscura o clara según cómo se lee el papel, no según lo que se pidió.
  const esOscuro = luminancia(paper) < 0.2;
  const ink = esOscuro ? "#f5f5f7" : "#0f1318";
  const accentElegido = esHex(entrada.accent) ? entrada.accent.toLowerCase() : "#e8652e";
  const accent = conContraste(accentElegido, paper, 3, esOscuro);
  const acento2Elegido = entrada.acento2 && esHex(entrada.acento2) ? entrada.acento2.toLowerCase() : undefined;
  const acento2 = acento2Elegido ? conContraste(acento2Elegido, paper, 3, esOscuro) : undefined;
  const muted = conContraste(mezcla(ink, paper, 0.4), paper, 4.5, !esOscuro ? false : true);
  const surface = mezcla(paper, ink, esOscuro ? 0.05 : 0.03);
  const line = mezcla(paper, ink, esOscuro ? 0.14 : 0.1);
  const track = mezcla(paper, ink, esOscuro ? 0.11 : 0.07);
  const faint = conContraste(mezcla(ink, paper, 0.55), paper, 3, esOscuro);
  const base = {
    name: entrada.name ?? "Personalizado",
    canvas: esOscuro ? mezcla(paper, "#000000", 0.45) : mezcla(paper, ink, 0.07),
    paper, accent, ...(acento2 ? { acento2 } : {}), ink, muted, surface, line, track, faint,
    dark: esOscuro ? mezcla(paper, "#000000", 0.5) : mezcla(accent, "#000000", 0.62),
    efecto: entrada.efecto ?? (acento2 ? "aurora" : "plano"),
  } as TemaCalculado;
  if (esOscuro) { base.oscuro = true; base.paperTop = mezcla(paper, "#ffffff", 0.05); base.paperBottom = mezcla(paper, "#000000", 0.3); }
  return base;
}
