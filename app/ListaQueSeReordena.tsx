"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Las filas de una lista que cambia de orden se deslizan a su nuevo sitio en
 * vez de saltar (la técnica FLIP: se mide dónde estaba cada fila, se deja que
 * React la mueva y se anima la diferencia con transform). Así, al cambiar de
 * familia o de métrica, se ve quién sube y quién baja; las filas que entran
 * aparecen con un fundido corto.
 *
 * Cada hijo directo de la lista lleva `data-clave`. Solo anima cuando cambia
 * el orden (`orden`), nunca en el primer pintado, y no anima nada con
 * «reducir movimiento» ni en listas de más de 60 filas.
 */
export function useReordenSuave<T extends HTMLElement>(orden: string) {
  const lista = useRef<T>(null);
  const antes = useRef<{ orden: string; sitios: Map<string, number> } | null>(null);
  useLayoutEffect(() => {
    const elemento = lista.current;
    if (!elemento) return;
    const arriba = elemento.getBoundingClientRect().top;
    const filas = [...elemento.children] as HTMLElement[];
    const sitios = new Map<string, number>();
    for (const fila of filas) if (fila.dataset.clave) sitios.set(fila.dataset.clave, fila.getBoundingClientRect().top - arriba);
    const previo = antes.current;
    antes.current = { orden, sitios };
    if (!previo || previo.orden === orden || filas.length > 60) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const fila of filas) {
      const clave = fila.dataset.clave;
      if (!clave) continue;
      const desde = previo.sitios.get(clave);
      const hasta = sitios.get(clave);
      if (desde === undefined || hasta === undefined) {
        fila.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
        continue;
      }
      const salto = desde - hasta;
      if (Math.abs(salto) < 1) continue;
      fila.animate([{ transform: `translateY(${salto}px)` }, { transform: "translateY(0)" }], { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  });
  return lista;
}

/** Un `<ol>` cuyas filas se deslizan al reordenarse. Cada `<li>` lleva `data-clave`. */
export function ListaQueSeReordena({ orden, className, children }: { orden: string; className?: string; children: ReactNode }) {
  const lista = useReordenSuave<HTMLOListElement>(orden);
  return <ol ref={lista} className={className}>{children}</ol>;
}
