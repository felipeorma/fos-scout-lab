import type { CSSProperties } from "react";
import { mezclar } from "@/lib/similarityMetricGroups";

export type ReportTheme = {
  name: string;
  canvas: string;
  paper: string;
  accent: string;
  ink: string;
  muted: string;
  surface: string;
  line: string;
  dark: string;
  /** Hoja oscura (look Night): cambia el radar, la impresión y algún detalle que se pensó para papel. */
  oscuro?: boolean;
  /** Degradado vertical de la tarjeta, de arriba abajo; sin él, el papel liso. */
  paperTop?: string;
  paperBottom?: string;
  /** Texto más apagado que muted (bajadas, notas). */
  faint?: string;
  /** Fondo de las barras y pistas. */
  track?: string;
  /** Segundo color del acento: con él las mezclas (degradados, halo, aurora) pasan de un color a otro. */
  acento2?: string;
  /** Efecto de color de la hoja: plano (sin nada), brillo (halo del acento) o aurora (manchas de los dos acentos). */
  efecto?: "plano" | "brillo" | "aurora" | "lavado" | "radar";
  /** Regla de color en el borde superior de la hoja: dos tramos, cada uno de un color a otro (la de la referencia: azul→cian y ámbar→naranja). */
  regla?: [[string, string], [string, string]];
  /** Los seis colores de grupo (finalización…físico); sin ellos, los aprobados de siempre. */
  grupos?: string[];
};

/** Manchas de luz de los dos acentos en las esquinas de la hoja; más suaves sobre papel claro. */
function aurora(a: string, b: string, oscuro: boolean) {
  const f = oscuro ? [26, 20] : [13, 10];
  return `radial-gradient(900px 420px at 0% 0%, color-mix(in srgb, ${a} ${f[0]}%, transparent), transparent 62%), radial-gradient(800px 460px at 100% 100%, color-mix(in srgb, ${b} ${f[1]}%, transparent), transparent 64%)`;
}

/**
 * Los tres primeros son los temas de cliente: el informe sale con el color
 * del encargo, igual que la interfaz. Se aplican solos al cambiar de espacio,
 * y después se puede elegir otro a mano sin que nada los reimponga hasta el
 * siguiente cambio de espacio.
 *
 * Los acentos son los mismos que usa la interfaz (globals.css, bloque de
 * paletas): si se cambia uno, cambiar también el otro.
 */
export const CLIENT_THEMES: Record<"cavalry" | "maldonado" | "otros", ReportTheme> = {
  // Rojo sobre blanco y negro, que es como se presenta el club. El verde
  // militar quedaba de secundario y se comía la cabecera del informe: la
  // ficha salía con un panel verde y acentos rojos, que no es la imagen de
  // Cavalry. Los neutros van sin tinte cálido para que el rojo sea el único
  // color de la hoja.
  //
  // Desde el 15 de octubre de 2026, el look Night de diseno-reportes-cavalry.json:
  // tarjeta grafito con degradado y filete, rojo #FF3B30 como único acento.
  // El claro de antes sigue en la lista como "Cavalry claro".
  cavalry: {
    name: "Cavalry", canvas: "#08080a", paper: "#141418", accent: "#ff3b30", ink: "#f5f5f7", muted: "#b7b7c2", surface: "#1b1b20", line: "#2a2a32", dark: "#08080a",
    oscuro: true, paperTop: "#1b1b20", paperBottom: "#101013", faint: "#858592", track: "#27272f",
  },
  // Verdirrojo: manda el verde, que es el que lo separa de Cavalry.
  maldonado: { name: "Maldonado", canvas: "#e7efe9", paper: "#ffffff", accent: "#17804a", ink: "#12211a", muted: "#5f7067", surface: "#f4f9f6", line: "#dce9e2", dark: "#0f5c34" },
  otros: { name: "Neutro", canvas: "#ecedee", paper: "#ffffff", accent: "#6f747c", ink: "#1c1e21", muted: "#65686f", surface: "#f6f7f8", line: "#e4e6e8", dark: "#3a3d42" },
};

export const CAVALRY_CLARO: ReportTheme = { name: "Cavalry claro", canvas: "#dedede", paper: "#ffffff", accent: "#cd2b2b", ink: "#121212", muted: "#6e6e6e", surface: "#f5f5f5", line: "#e3e3e3", dark: "#101010" };

/**
 * Las dos hojas sin color: negro sobre blanco y blanco sobre negro. El acento
 * es la propia tinta, así que barras, cifras y filetes salen monocromos y
 * funcionan igual en pantalla, en fotocopia y en PDF en escala de grises.
 */
export const BLANCO: ReportTheme = { name: "Blanco", canvas: "#f1f1f1", paper: "#ffffff", accent: "#0a0a0a", ink: "#0a0a0a", muted: "#5c5c5c", surface: "#f6f6f6", line: "#e1e1e1", dark: "#0a0a0a", faint: "#8a8a8a", track: "#ececec", efecto: "plano" };
export const NEGRO: ReportTheme = {
  name: "Negro", canvas: "#000000", paper: "#0a0a0a", accent: "#ffffff", ink: "#fafafa", muted: "#a3a3a3", surface: "#141414", line: "#262626", dark: "#000000",
  oscuro: true, paperTop: "#131313", paperBottom: "#060606", faint: "#737373", track: "#262626", efecto: "plano",
};

/**
 * Línea "Scouting": medida de la hoja de visuales de referencia (variables
 * --accent #E8652E, --gold #F5C451, tinta #0A1B33 / #0B0F14, gris #5B6470 y
 * #4A5B73, lavado del acento). Naranja con dorado como segundo acento, sobre
 * blanco con tinta azul marino, o toda en marino. El efecto "lavado" es el
 * del acento que baja desde arriba, con la regla de color en el borde.
 */
const REGLA_SCOUTING: ReportTheme["regla"] = [["#0078d8", "#18c8f0"], ["#f9a825", "#e46c24"]];
const SCOUTING: ReportTheme[] = [
  { name: "Scouting", canvas: "#eef1f5", paper: "#ffffff", accent: "#e8652e", acento2: "#f5c451", ink: "#0a1b33", muted: "#5b6470", surface: "#f6f8fb", line: "#e2e7ee", dark: "#0a1b33", faint: "#66768c", track: "#e8ecf2", efecto: "lavado", regla: REGLA_SCOUTING },
  { name: "Scouting Marino", canvas: "#050e1b", paper: "#0a1b33", accent: "#e8652e", acento2: "#f5c451", ink: "#f4f7fb", muted: "#a7b4c6", surface: "#10264a", line: "#1d3860", dark: "#050e1b", oscuro: true, paperTop: "#0f2444", paperBottom: "#081528", faint: "#66768c", track: "#1a3157", efecto: "lavado", regla: REGLA_SCOUTING },
];

/** Hojas con color y mezcla: cada una lleva dos acentos y un efecto. */
const CON_MEZCLA: ReportTheme[] = [
  { name: "Neón", canvas: "#06090a", paper: "#0d1213", accent: "#c6ff3d", acento2: "#19e3c1", ink: "#f2fff6", muted: "#9bb3ab", surface: "#141c1d", line: "#223033", dark: "#06090a", oscuro: true, paperTop: "#141c1d", paperBottom: "#0a0f10", faint: "#6c8680", track: "#1d2a2c", efecto: "radar" },
  { name: "Pulso", canvas: "#0a0712", paper: "#130e1f", accent: "#a78bfa", acento2: "#f472b6", ink: "#f6f1ff", muted: "#b0a4cc", surface: "#1b1430", line: "#2f2450", dark: "#0a0712", oscuro: true, paperTop: "#1b1430", paperBottom: "#0f0a1a", faint: "#7d6fa3", track: "#2a1f47", efecto: "radar" },
  { name: "Océano", canvas: "#060b12", paper: "#0c1520", accent: "#22d3ee", acento2: "#3b82f6", ink: "#eaf6ff", muted: "#9ab4c8", surface: "#122032", line: "#1f3550", dark: "#060b12", oscuro: true, paperTop: "#122032", paperBottom: "#09111b", faint: "#678299", track: "#1a2d45", efecto: "radar" },
  { name: "Brasa", canvas: "#0d0805", paper: "#18100b", accent: "#fb923c", acento2: "#ef4444", ink: "#fff4ea", muted: "#c4a994", surface: "#241711", line: "#3a2519", dark: "#0d0805", oscuro: true, paperTop: "#241711", paperBottom: "#120b07", faint: "#8d7260", track: "#33211a", efecto: "radar" },
  { name: "Esmeralda", canvas: "#e4f1ec", paper: "#ffffff", accent: "#0f9d6e", acento2: "#0ea5e9", ink: "#0d2219", muted: "#5b7468", surface: "#f1f9f6", line: "#d6e9e0", dark: "#0b4d36", efecto: "aurora" },
  { name: "Lavanda", canvas: "#ece8f6", paper: "#ffffff", accent: "#7c3aed", acento2: "#db2777", ink: "#1b1230", muted: "#74698f", surface: "#f6f3fc", line: "#e4ddf3", dark: "#2e1a5e", efecto: "aurora" },
  { name: "Coral", canvas: "#f6e9e4", paper: "#fffdfc", accent: "#f0553d", acento2: "#f59e0b", ink: "#2a1612", muted: "#8a6d65", surface: "#fbf1ed", line: "#f0dcd5", dark: "#4d1d12", efecto: "brillo" },
];

export const REPORT_THEMES: ReportTheme[] = [
  CLIENT_THEMES.cavalry,
  BLANCO,
  NEGRO,
  ...SCOUTING,
  ...CON_MEZCLA,
  CAVALRY_CLARO,
  CLIENT_THEMES.maldonado,
  CLIENT_THEMES.otros,
  { name: "Ficha 01", canvas: "#e9edf4", paper: "#ffffff", accent: "#1f5fd6", ink: "#0d1b2a", muted: "#677385", surface: "#f7f9fc", line: "#e8ecf2", dark: "#16315f" },
  { name: "Noche", canvas: "#0b0f17", paper: "#111827", accent: "#6f95ff", ink: "#eef3ff", muted: "#93a2be", surface: "#182235", line: "#29364e", dark: "#080d17", oscuro: true },
  { name: "Arena", canvas: "#e8e0d3", paper: "#fffdf8", accent: "#c76137", ink: "#2c2a27", muted: "#7a7167", surface: "#f7f0e5", line: "#e8dccb", dark: "#4b3228" },
  { name: "Editorial", canvas: "#e9e7e5", paper: "#ffffff", accent: "#a93545", ink: "#20262a", muted: "#6e767a", surface: "#f7f5f4", line: "#e6e0de", dark: "#292d33" },
  { name: "Azul", canvas: "#e6edf2", paper: "#fdfefe", accent: "#286b92", ink: "#182e3b", muted: "#647783", surface: "#f1f6f8", line: "#dce7ec", dark: "#12364b" },
];

/** Seis tonos de un color a otro, para que los grupos del radar salgan en la gama del tema. */
const rampa = (a: string, b: string) => Array.from({ length: 6 }, (_, i) => mezclar(a, b, i / 5)).map((c) => c.toLowerCase());
const GRUPOS_BLANCO = rampa("#111111", "#8a8a8a");
const GRUPOS_NEGRO = rampa("#ffffff", "#8a8a8a");

/** La paleta de grupos de un tema: la suya, la de su gama de dos acentos, o ninguna (los colores aprobados). */
export function gruposDeTema(theme: ReportTheme): string[] | null {
  if (theme.grupos) return theme.grupos;
  if (theme.name === "Blanco") return GRUPOS_BLANCO;
  if (theme.name === "Negro") return GRUPOS_NEGRO;
  if (theme.acento2) return rampa(theme.accent, theme.acento2);
  return null;
}

export const DEFAULT_REPORT_THEME = CLIENT_THEMES.cavalry;

/** Tinta legible sobre un color: oscura sobre acentos claros (lima, blanco), blanca sobre el resto. */
function sobreAcento(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.4 ? "#0a0a0a" : "#ffffff";
}

export function reportThemeStyle(theme: ReportTheme) {
  const a2 = theme.acento2 ?? theme.accent;
  const efecto = theme.efecto ?? "plano";
  const nada = "linear-gradient(transparent, transparent)";
  return {
    "--report-accent-2": a2,
    "--report-on-accent": sobreAcento(theme.accent),
    "--report-mix": `linear-gradient(90deg, ${theme.accent}, ${a2})`,
    "--report-aurora": [
      theme.regla ? `linear-gradient(90deg, ${theme.regla[0][0]}, ${theme.regla[0][1]} 55%, ${theme.regla[1][0]} 55%, ${theme.regla[1][1]}) top / 100% 3px no-repeat` : "",
      // Lavado de la referencia (#vlbgWash): el acento al 50% arriba y a cero abajo.
      efecto === "lavado" ? `linear-gradient(180deg, color-mix(in srgb, ${theme.accent} ${theme.oscuro ? 30 : 16}%, transparent), transparent 260px)` : "",
      efecto === "aurora" || efecto === "radar" ? aurora(theme.accent, a2, Boolean(theme.oscuro)) : "",
    ].filter(Boolean).join(", ") || nada,
    // El resplandor del radar, llevado al resto de la hoja: barras con el color de su grupo, el anillo y las cifras.
    "--report-barra-brillo": efecto === "radar" ? "0 0 10px -1px color-mix(in srgb, var(--metric-group-color, var(--report-accent)) 65%, transparent)" : "none",
    "--report-anillo-brillo": efecto === "radar" ? `drop-shadow(0 0 9px color-mix(in srgb, ${theme.accent} 60%, transparent))` : "none",
    "--report-texto-brillo": efecto === "radar" ? `0 0 14px color-mix(in srgb, ${theme.accent} 55%, transparent)` : "none",
    "--report-glow-shadow": efecto === "plano" || efecto === "lavado" ? "none" : `0 0 0 1px color-mix(in srgb, ${theme.accent} 14%, transparent), 0 24px 70px -28px color-mix(in srgb, ${theme.accent} 45%, transparent)`,
    "--report-paper": theme.paper,
    "--report-accent": theme.accent,
    "--report-ink": theme.ink,
    "--report-muted": theme.muted,
    "--report-surface": theme.surface,
    "--report-line": theme.line,
    "--report-dark": theme.dark,
    "--report-paper-top": theme.paperTop ?? theme.paper,
    "--report-paper-bottom": theme.paperBottom ?? theme.paper,
    "--report-faint": theme.faint ?? theme.muted,
    "--report-track": theme.track ?? theme.line,
    "--designer-paper": theme.paper,
    "--designer-accent": theme.accent,
    "--designer-text": theme.ink,
  } as CSSProperties;
}
