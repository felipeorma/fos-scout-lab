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

/*
 * Elegidas con la guía de tipografía de Hallmark: se evitan las letras que todo
 * modelo y toda plantilla eligen primero (Plus Jakarta Sans, Space Grotesk,
 * Poppins…). Inter se queda porque es la de la referencia (ScoutingStats).
 * Antonio, condensada y pesada, da el aire deportivo; Gloock, serif de alto
 * contraste, el editorial.
 */
export const TIPOGRAFIAS: Tipografia[] = [
  { id: "clasico", nombre: "Clásico", detalle: "Barlow y Oswald, como hasta ahora", cuerpo: "", titulo: "" },
  { id: "moderno", nombre: "Referencia", detalle: "Inter, la de ScoutingStats", cuerpo: "var(--font-inter)", titulo: "var(--font-inter)" },
  { id: "contraste", nombre: "Contraste", detalle: "Hanken Grotesk con títulos Bricolage", cuerpo: "var(--font-hanken)", titulo: "var(--font-bricolage)" },
  { id: "geometrico", nombre: "Geométrico", detalle: "Lexend, abierta y legible", cuerpo: "var(--font-lexend)", titulo: "var(--font-lexend)" },
  { id: "deportivo", nombre: "Deportivo", detalle: "Figtree con cifras en Antonio", cuerpo: "var(--font-figtree)", titulo: "var(--font-antonio)" },
  { id: "editorial", nombre: "Editorial", detalle: "Onest con títulos Gloock", cuerpo: "var(--font-onest)", titulo: "var(--font-gloock)" },
  { id: "tecnico", nombre: "Técnico", detalle: "Manrope con títulos Sora", cuerpo: "var(--font-manrope)", titulo: "var(--font-sora)" },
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

/**
 * Estilos del recuadro del jugador (foto, escudo y número) de la ficha. Se
 * aplican con body[data-retrato] y CSS puro (capa-13.css): "clasico" no cambia nada.
 */
export const RETRATOS = [
  { id: "clasico", nombre: "Clásico", detalle: "El de siempre" },
  { id: "carta", nombre: "Carta", detalle: "Destello holográfico y número gigante" },
  { id: "marco", nombre: "Marco", detalle: "Visor con rejilla y esquinas" },
  { id: "cristal", nombre: "Cristal", detalle: "Vidrio sobre manchas de color" },
  { id: "neon", nombre: "Neón", detalle: "Contorno de luz y suelo de rejilla" },
] as const;
export const RETRATO_PREDETERMINADO = "carta";
