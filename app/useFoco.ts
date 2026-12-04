"use client";

import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from "react";

/*
 * El foco del teclado en lo que se abre encima: los cajones de la derecha
 * («Personalizar», «Más filtros») y los diálogos (Apariencia, imprimir,
 * conectar plataformas…). Antes ninguno lo movía: al abrir, el foco se
 * quedaba en el botón de fuera y con el teclado había que recorrer la página
 * entera para llegar a lo abierto; en los diálogos, además, Escape no cerraba
 * y Tab se escapaba por detrás del velo.
 */

const ENFOCABLES = [
  "button:not(:disabled)", "a[href]", "input:not(:disabled):not([type=hidden])", "select:not(:disabled)",
  "textarea:not(:disabled)", "summary", "[tabindex]:not([tabindex='-1'])",
].join(", ");

/** Lo que se puede alcanzar con Tab dentro de un elemento, en orden. */
export function enfocablesDe(raiz: HTMLElement) {
  return [...raiz.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((el) => el.getClientRects().length > 0 && !el.closest("[inert]"));
}

/** El primero marcado con data-foco-inicial; si no hay, el primero que se alcanza. */
function primerFoco(raiz: HTMLElement) {
  return raiz.querySelector<HTMLElement>("[data-foco-inicial]") ?? enfocablesDe(raiz)[0] ?? null;
}

/** Devuelve el foco a donde estaba si se quedó dentro de lo que se cierra (o en ninguna parte). */
function devolverFoco(origen: HTMLElement | null, raiz: HTMLElement | null) {
  const activo = document.activeElement;
  const perdido = !activo || activo === document.body || Boolean(raiz?.contains(activo)) || !activo.isConnected;
  if (perdido && origen?.isConnected) origen.focus({ preventScroll: true });
}

/**
 * Cajón lateral, no modal: al abrir, el foco entra (al primer control, o al
 * marcado con data-foco-inicial); Escape lo cierra; al cerrarlo, por donde
 * sea, el foco vuelve al botón que lo abrió.
 */
export function useCajonLateral<T extends HTMLElement = HTMLElement>(abierto: boolean, onCerrar: () => void) {
  const cajon = useRef<T>(null);
  const cerrar = useEffectEvent(onCerrar);
  useEffect(() => {
    if (!abierto) return;
    const raiz = cajon.current;
    const origen = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (raiz && !raiz.contains(document.activeElement)) primerFoco(raiz)?.focus({ preventScroll: true });
    const alPulsar = (evento: globalThis.KeyboardEvent) => { if (evento.key === "Escape" && !evento.defaultPrevented) cerrar(); };
    window.addEventListener("keydown", alPulsar);
    return () => {
      window.removeEventListener("keydown", alPulsar);
      devolverFoco(origen, raiz);
    };
  }, [abierto]);
  return cajon;
}

/**
 * Diálogo modal (el velo con aria-modal): el foco entra al abrir, Tab y
 * Mayús+Tab dan la vuelta dentro sin salir por detrás, Escape cierra (si se
 * puede cerrar: no mientras carga) y, al cerrar, el foco vuelve a donde estaba.
 */
export function useDialogo<T extends HTMLElement = HTMLDivElement>(abierto: boolean, onCerrar: () => void, cerrable = true) {
  const dialogo = useRef<T>(null);
  const cerrar = useEffectEvent(() => { if (cerrable) onCerrar(); });
  useEffect(() => {
    if (!abierto) return;
    const raiz = dialogo.current;
    if (!raiz) return;
    const origen = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    primerFoco(raiz)?.focus({ preventScroll: true });
    const alPulsar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key === "Escape") {
        // Antes que nadie (va en captura): con un cajón abierto debajo, cierra solo el diálogo.
        evento.preventDefault();
        evento.stopPropagation();
        cerrar();
        return;
      }
      if (evento.key !== "Tab") return;
      const lista = enfocablesDe(raiz);
      if (!lista.length) { evento.preventDefault(); return; }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const activo = document.activeElement;
      const fuera = !raiz.contains(activo);
      if (evento.shiftKey && (activo === primero || fuera)) { evento.preventDefault(); ultimo.focus(); }
      else if (!evento.shiftKey && (activo === ultimo || fuera)) { evento.preventDefault(); primero.focus(); }
    };
    document.addEventListener("keydown", alPulsar, true);
    return () => {
      document.removeEventListener("keydown", alPulsar, true);
      devolverFoco(origen, raiz);
    };
  }, [abierto]);
  return dialogo;
}

/**
 * Las flechas en un grupo de opciones (role="radiogroup"), como manda el
 * patrón de radios de ARIA: derecha/abajo pasan a la siguiente, izquierda/
 * arriba a la anterior (dando la vuelta), Inicio y Fin a los extremos. Elegir
 * sigue al foco, igual que en un grupo de radios del sistema. Va en el
 * onKeyDown del contenedor.
 */
export function moverEnRadios(evento: KeyboardEvent<HTMLElement>) {
  const paso: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  if (!(evento.key in paso) && evento.key !== "Home" && evento.key !== "End") return;
  const radios = [...evento.currentTarget.querySelectorAll<HTMLElement>("[role=radio]:not(:disabled)")];
  const actual = radios.indexOf(evento.target as HTMLElement);
  if (actual < 0 || !radios.length) return;
  const destino = evento.key === "Home" ? 0 : evento.key === "End" ? radios.length - 1 : (actual + paso[evento.key] + radios.length) % radios.length;
  evento.preventDefault();
  radios[destino].focus();
  radios[destino].click();
}

/**
 * En un grupo de radios solo una opción está en el orden de Tab: la elegida
 * (o la primera, si no hay ninguna). Las demás se alcanzan con las flechas.
 */
export const tabDeRadio = (elegida: boolean, primera: boolean, hayElegida: boolean) => (elegida || (!hayElegida && primera) ? 0 : -1);
