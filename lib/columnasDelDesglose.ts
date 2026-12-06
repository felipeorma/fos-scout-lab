/**
 * Cómo repartir los grupos del desglose de la ficha (Creación, Pase,
 * Defensa…) en columnas.
 *
 * Una columna por grupo dejaba una casi vacía cuando un grupo traía una sola
 * métrica y los demás cuatro: una barra suelta y un hueco debajo. Aquí los
 * grupos (en su orden, el del radar) se reparten en 2 a 4 columnas seguidas
 * y se elige el reparto con menos columnas casi vacías, sin que el desglose
 * crezca más de lo que ocupa un grupo pequeño. A igualdad, más columnas: la
 * ficha tiene que caber en una página.
 */
/** Lo que pesa la cabecera de un grupo y el hueco entre dos grupos apilados, en filas de métrica. */
const CABECERA = 1.1;
const HUECO = 0.65;
/** Cuánto se deja crecer el desglose para no dejar una columna casi vacía: una cabecera y una fila, con su hueco. */
const HOLGURA = 2.8;
/** Una columna por debajo de esta fracción de la más alta se ve vacía. */
const CASI_VACIA = 0.6;

const alto = (filas: number[]) => filas.reduce((total, n) => total + n + CABECERA, 0) + HUECO * Math.max(0, filas.length - 1);

/** Los repartos posibles de `n` grupos seguidos en `k` columnas, como índices de corte. */
function repartos(n: number, k: number): number[][][] {
  if (k === 1) return [[Array.from({ length: n }, (_, i) => i)]];
  const salida: number[][][] = [];
  for (let primera = 1; primera <= n - k + 1; primera += 1) {
    for (const resto of repartos(n - primera, k - 1)) {
      salida.push([Array.from({ length: primera }, (_, i) => i), ...resto.map((columna) => columna.map((i) => i + primera))]);
    }
  }
  return salida;
}

/** `filas`: cuántas métricas enseña cada grupo, en orden. Devuelve los índices de los grupos de cada columna. */
export function columnasDelDesglose(filas: number[], maximo = 4): number[][] {
  if (filas.length <= 1) return filas.map((_, i) => [i]);
  const opciones = [];
  for (let k = 2; k <= Math.min(maximo, filas.length); k += 1) {
    // De los repartos en k columnas, el más bajo.
    const mejor = repartos(filas.length, k)
      .map((columnas) => ({ columnas, alturas: columnas.map((columna) => alto(columna.map((i) => filas[i]))) }))
      .map((reparto) => ({ ...reparto, maxima: Math.max(...reparto.alturas) }))
      .sort((a, b) => a.maxima - b.maxima)[0];
    opciones.push({ k, ...mejor, vacias: mejor.alturas.filter((altura) => altura < CASI_VACIA * mejor.maxima).length });
  }
  const masBaja = Math.min(...opciones.map((opcion) => opcion.maxima));
  return opciones
    .filter((opcion) => opcion.maxima <= masBaja + HOLGURA + 1e-9)
    .sort((a, b) => a.vacias - b.vacias || b.k - a.k)[0].columnas;
}
