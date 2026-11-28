import { buildPlayerReport, type DataRow, type RadarMetric } from "./scouting.ts";
import { PUNTOS_POR_XGD, type FuerzaDeClub } from "./fuerzaDelClub.ts";

/**
 * La forma reciente de un jugador: sus últimos partidos medidos contra la
 * cohorte de la temporada.
 *
 * StatsBomb da por partido las mismas acciones que la temporada, en totales;
 * el puente las lleva a las columnas de la base (por 90 y razones rehechas
 * con sus partes). Aquí se pone esa fila en el lugar de la suya y se mide
 * igual que la temporada: mismo grupo, mismas métricas. Lo que no existe por
 * partido (los ajustados por posesión, SkillCorner) queda vacío —no se mezcla
 * con el valor de la temporada—, y la pantalla dice cuántas faltan.
 */
export function filaConLaForma(original: DataRow, forma: Record<string, number>): DataRow {
  const reciente: DataRow = { ...original };
  for (const columna of Object.keys(original)) {
    if (/\((SB|SC)\)$/.test(columna)) reciente[columna] = columna in forma ? forma[columna] : "";
  }
  return reciente;
}

export type CambioDeForma = {
  key: string;
  label: string;
  group: number;
  colorGroup?: string;
  /** Percentil en la temporada y en los últimos partidos, contra la misma cohorte. */
  temporada: number;
  reciente: number;
  valorReciente: number;
  cambio: number;
};

/** Métrica a métrica, de lo que más sube a lo que más baja; y cuántas no tienen dato por partido. */
export function compararForma(temporada: RadarMetric[], reciente: RadarMetric[]): { cambios: CambioDeForma[]; sinDato: number } {
  const porClave = new Map(reciente.map((metrica) => [metrica.key, metrica]));
  const cambios: CambioDeForma[] = [];
  let sinDato = 0;
  for (const metrica of temporada) {
    const ahora = porClave.get(metrica.key);
    if (!ahora || !Number.isFinite(ahora.value)) { sinDato += 1; continue; }
    cambios.push({
      key: metrica.key, label: metrica.label, group: metrica.group, colorGroup: metrica.colorGroup,
      temporada: metrica.percentile, reciente: ahora.percentile, valorReciente: ahora.value, cambio: ahora.percentile - metrica.percentile,
    });
  }
  cambios.sort((a, b) => b.cambio - a.cambio);
  return { cambios, sinDato };
}

const normal = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Tercio de la tabla de fuerza en que cae un rival: arriba, en medio o abajo. */
export function nivelDelRival(fuerza: FuerzaDeClub): "duro" | "medio" | "flojo" {
  const tercio = Math.ceil(fuerza.equipos / 3);
  if (fuerza.puesto <= tercio) return "duro";
  if (fuerza.puesto > fuerza.equipos - tercio) return "flojo";
  return "medio";
}

export type FormaFrenteAlRival = {
  /** La fuerza de cada rival, en el orden de los partidos (null si no está en la liga). */
  rivales: Array<FuerzaDeClub | null>;
  /** xG sin penaltis a favor menos en contra de sus rivales, ponderado por sus minutos en cada partido. */
  media: number;
  /** El rival de una temporada normal de su equipo: la media de los demás equipos de la liga. */
  base: number;
  /** Cuánto más duros (+) o flojos (−) que esa media. */
  diferencia: number;
  /** Puntos que se suman al índice de esos partidos por la dureza de los rivales. */
  ajuste: number;
  /** Partidos con la fuerza del rival. */
  conDato: number;
};

/**
 * La forma frente al rival: no es lo mismo rendir ante el primero que ante el
 * último. La fuerza de cada rival es la de lib/fuerzaDelClub (su xGD por
 * partido en la temporada); se compara la de sus rivales en la ventana con la
 * de un calendario normal de su equipo —los demás equipos de la liga, a los
 * que se enfrenta por igual—.
 *
 * El ajuste usa el mismo coeficiente medido para el club propio: en un
 * partido lo que cuenta es la diferencia entre los dos equipos, así que un
 * rival +1,0 más fuerte equivale a jugar en un club 1,0 más débil, y le
 * quita 3,6 puntos al índice. Se le devuelven. Es un ajuste del índice, no de
 * cada métrica: cuánto sube o baja cada acción ante un rival fuerte no está
 * medido, y no se inventa.
 */
export function formaFrenteAlRival(
  partidos: Array<{ rival: string; minutos: number }>,
  fuerzas: Map<string, FuerzaDeClub>,
  equipo: string,
): FormaFrenteAlRival | null {
  const porNombre = new Map([...fuerzas].map(([nombre, fuerza]) => [normal(nombre), fuerza]));
  const rivales = partidos.map((partido) => porNombre.get(normal(partido.rival)) ?? null);
  let peso = 0;
  let suma = 0;
  rivales.forEach((fuerza, i) => {
    if (!fuerza) return;
    const minutos = Math.max(partidos[i].minutos, 1);
    peso += minutos;
    suma += fuerza.xgd * minutos;
  });
  const conDato = rivales.filter(Boolean).length;
  if (!conDato || peso <= 0) return null;
  const propio = porNombre.get(normal(equipo));
  const todos = [...porNombre.values()];
  const demas = propio ? todos.filter((fuerza) => fuerza !== propio) : todos;
  const base = demas.length ? demas.reduce((total, fuerza) => total + fuerza.xgd, 0) / demas.length : 0;
  const media = suma / peso;
  const diferencia = media - base;
  return { rivales, media, base, diferencia, ajuste: PUNTOS_POR_XGD * diferencia, conDato };
}

/** El índice de la forma y el de la temporada sobre las mismas métricas: la media de sus percentiles. */
export function indicesDeLaForma(cambios: CambioDeForma[]): { reciente: number; temporada: number } | null {
  if (!cambios.length) return null;
  const media = (valores: number[]) => valores.reduce((total, valor) => total + valor, 0) / valores.length;
  return { reciente: media(cambios.map((c) => c.reciente)), temporada: media(cambios.map((c) => c.temporada)) };
}

/**
 * Mide sus últimos partidos como la temporada: pone su fila de la forma en el
 * lugar de la suya y rehace el informe contra la misma cohorte, con las
 * mismas métricas. Devuelve la comparación métrica a métrica.
 */
export function medirLaForma(
  filas: DataRow[], indice: number, minutosMin: number, cohorte: string, elegidas: string[] | null | undefined,
  porLiga: { clavesPorFila: string[][] } | undefined, temporada: RadarMetric[], fila: Record<string, number>,
) {
  if (!filas[indice]) return null;
  const copia = [...filas];
  copia[indice] = filaConLaForma(filas[indice], fila);
  const reciente = buildPlayerReport(copia, indice, minutosMin, cohorte, elegidas, { rescate: true, porLiga });
  return reciente ? compararForma(temporada, reciente.metrics) : null;
}
