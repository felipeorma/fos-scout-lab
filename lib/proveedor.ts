/**
 * El proveedor de cada métrica va en su nombre: «Recuperaciones (SB)». Con
 * varias fuentes en la misma ficha (StatsBomb y SkillCorner) el sufijo dice
 * de dónde sale cada una; con una sola, se repetía en todas las etiquetas sin
 * decir nada que no esté ya en el pie.
 */
const SUFIJO_DE_PROVEEDOR = /\s*\((?:SB|SC|WY)\)/gi;

export const sinSufijoDeProveedor = (texto: string) => texto.replace(SUFIJO_DE_PROVEEDOR, "");

/** ¿Vienen todas de la misma fuente? Entonces el sufijo sobra. */
export const unSoloProveedor = (metricas: ReadonlyArray<{ source?: string }>) =>
  new Set(metricas.map((metrica) => metrica.source ?? "wyscout")).size <= 1;
