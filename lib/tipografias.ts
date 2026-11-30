/**
 * Tipografías de la plataforma y de la hoja.
 *
 * Cada preset elige una letra para el texto y otra para títulos y cifras. Se
 * aplican redefiniendo las variables de fuente en <body> (donde next/font las declara): la interfaz lee
 * --font-ui y la hoja --font-barlow (texto), --font-oswald y
 * --font-barlow-condensed (títulos y cifras), así que cambiar tres variables
 * cambia todo sin tocar una sola regla. "Clásico" no redefine nada: son las
 * de siempre. Los archivos viven en app/fonts (SIL OFL), no se pide nada a Google.
 */
export type Tipografia = { id: string; nombre: string; detalle: string; cuerpo: string; titulo: string };

const SISTEMA = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const TIPOGRAFIAS: Tipografia[] = [
  { id: "clasico", nombre: "Clásico", detalle: "Barlow y Oswald, como hasta ahora", cuerpo: "", titulo: "" },
  { id: "moderno", nombre: "Moderno", detalle: "Inter, limpio y neutro", cuerpo: "var(--font-inter)", titulo: "var(--font-inter)" },
  { id: "contraste", nombre: "Contraste", detalle: "Inter con títulos Bricolage", cuerpo: "var(--font-inter)", titulo: "var(--font-bricolage)" },
  { id: "geometrico", nombre: "Geométrico", detalle: "Sora, redondeado y actual", cuerpo: "var(--font-sora)", titulo: "var(--font-sora)" },
  { id: "tecnico", nombre: "Técnico", detalle: "Space Grotesk, de datos", cuerpo: "var(--font-spacegrotesk)", titulo: "var(--font-spacegrotesk)" },
  { id: "suave", nombre: "Suave", detalle: "Plus Jakarta Sans, amable", cuerpo: "var(--font-jakarta)", titulo: "var(--font-jakarta)" },
  { id: "editorial", nombre: "Editorial", detalle: "Manrope con títulos Bricolage", cuerpo: "var(--font-manrope)", titulo: "var(--font-bricolage)" },
];

export const TIPOGRAFIA_PREDETERMINADA = "clasico";

/** Las variables de <body> que implementan un preset; vacío para "clásico". */
export function variablesDeTipografia(id: string): Record<string, string> {
  const t = TIPOGRAFIAS.find((x) => x.id === id);
  if (!t || !t.cuerpo) return {};
  return {
    "--font-ui": `${t.cuerpo}, ${SISTEMA}`,
    "--font-barlow": `${t.cuerpo}, Arial, sans-serif`,
    "--font-oswald": `${t.titulo}, Arial, sans-serif`,
    "--font-barlow-condensed": `${t.titulo}, Arial, sans-serif`,
  };
}
