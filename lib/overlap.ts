/**
 * Reparte los marcadores de una pista en filas: dos jugadores a menos de
 * `hueco` puntos de percentil no comparten fila, así que no se tapan.
 */
export function repartirEnFilas<T extends { percentil: number }>(items: T[], hueco: number): Array<T & { fila: number }> {
  const ultimo: number[] = [];
  return [...items].sort((a, b) => a.percentil - b.percentil).map((item) => {
    let fila = 0;
    while (ultimo[fila] !== undefined && item.percentil - ultimo[fila] < hueco) fila += 1;
    ultimo[fila] = item.percentil;
    return { ...item, fila };
  });
}
