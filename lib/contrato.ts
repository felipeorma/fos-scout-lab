/**
 * Cuándo acaba el contrato de un jugador, leído del texto que trae
 * Transfermarkt o la base ("30/11/2026", "2026-11-30", "30.11.2026",
 * "Nov 30, 2026", "30 nov 2026"), y si eso importa para el informe: un
 * contrato terminado o que acaba en menos de seis meses cambia la operación
 * (libre, precontrato, renovación).
 */
const MESES: Record<string, number> = {
  jan: 0, ene: 0, feb: 1, mar: 2, apr: 3, abr: 3, may: 4, jun: 5, jul: 6,
  aug: 7, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dec: 11, dic: 11,
};

export function leerFechaDeContrato(texto: string): Date | null {
  const limpio = texto.trim().toLowerCase();
  if (!limpio) return null;
  const crear = (anio: number, mes: number, dia: number) => {
    const fecha = new Date(anio, mes, dia);
    return fecha.getFullYear() === anio && fecha.getMonth() === mes && fecha.getDate() === dia ? fecha : null;
  };
  let m = limpio.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return crear(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = limpio.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return crear(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = limpio.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && m[1] in MESES) return crear(Number(m[3]), MESES[m[1]], Number(m[2]));
  m = limpio.match(/^(\d{1,2})\.?\s+(?:de\s+)?([a-z]{3})[a-z]*\.?\s+(?:de\s+)?(\d{4})$/);
  if (m && m[2] in MESES) return crear(Number(m[3]), MESES[m[2]], Number(m[1]));
  return null;
}

export type AvisoDeContrato = { tipo: "terminado" } | { tipo: "pronto"; meses: number };

/** Terminado, o cuántos meses le quedan si son seis o menos. Null si no se lee o queda más. */
export function avisoDeContrato(texto: string, hoy: Date): AvisoDeContrato | null {
  const fin = leerFechaDeContrato(texto);
  if (!fin) return null;
  const inicioDeHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (fin < inicioDeHoy) return { tipo: "terminado" };
  const meses = (fin.getFullYear() - hoy.getFullYear()) * 12 + (fin.getMonth() - hoy.getMonth()) - (fin.getDate() < hoy.getDate() ? 1 : 0);
  return meses <= 6 ? { tipo: "pronto", meses: Math.max(0, meses) } : null;
}

/** Una fecha de la ficha en un solo formato, sin ambigüedad entre idiomas ("21 jun 2003"); si no se lee, tal cual. */
export function fechaLegible(texto: string, locale: string): string {
  const fecha = leerFechaDeContrato(texto);
  return fecha ? fecha.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : texto;
}
