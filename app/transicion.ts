"use client";

import { flushSync } from "react-dom";

/**
 * Un cambio que se ve como un fundido corto en vez de un salto: el cambio de
 * tema (sin el fogonazo de oscuro a claro) y el paso de una página a otra.
 * Usa la View Transitions API del navegador, sin librerías; donde no existe o
 * con «reducir movimiento», el cambio se hace tal cual.
 */
export function conTransicion(cambio: () => void) {
  const documento = document as Document & { startViewTransition?: (hacer: () => void) => unknown };
  if (typeof documento.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cambio();
    return;
  }
  documento.startViewTransition(() => flushSync(cambio));
}
