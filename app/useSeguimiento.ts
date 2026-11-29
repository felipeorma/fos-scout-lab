"use client";

import { useEffect, useState } from "react";
import { ESTADO_VACIO, leerEstado, mismoSeguimiento, sincronizar, type EstadoDeSeguimiento } from "@/lib/seguimiento";
import { fetchSeguimientoCompartido, guardarSeguimientoCompartido } from "@/lib/remoteData";

/**
 * Las listas de seguimiento, una sola vez para toda la plataforma: la barra
 * del jugador, el Ranking y la página de seguimiento leen y escriben el mismo
 * estado. Se guarda en este navegador y, con el puente, en un archivo de
 * iCloud Drive que comparten los computadores (lib/seguimiento.ts,
 * sincronizar): al abrir, unos segundos después de cada cambio, al volver a
 * la ventana y cada minuto mientras se ve.
 */
const CLAVE = "fos-seguimiento-v1";
let estado: EstadoDeSeguimiento = ESTADO_VACIO;
let leido = false;
const oyentes = new Set<(nuevo: EstadoDeSeguimiento) => void>();

export type Sincronizacion = {
  fase: "esperando" | "sincronizando" | "al-dia" | "sin-puente" | "error";
  /** Si el archivo viaja a otros computadores (iCloud Drive) o se queda en este. */
  compartida: boolean;
  /** Dónde está, dicho para la pantalla: "iCloud Drive › FOS Scout Lab". */
  donde: string;
  /** La última vez que quedó al día (ms). */
  ultima: number | null;
  error: string;
};
let sincro: Sincronizacion = { fase: "esperando", compartida: false, donde: "", ultima: null, error: "" };
const oyentesDeSincro = new Set<(nueva: Sincronizacion) => void>();
function cambiarSincro(cambio: Partial<Sincronizacion>) {
  sincro = { ...sincro, ...cambio };
  for (const oyente of oyentesDeSincro) oyente(sincro);
}

function guardarAqui(nuevo: EstadoDeSeguimiento) {
  estado = nuevo;
  try { window.localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sigue en esta sesión */ }
  for (const oyente of oyentes) oyente(estado);
}

let enCurso: Promise<void> | null = null;
let otraVez = false;
/**
 * Junta lo de aquí con el archivo compartido y deja los dos iguales. Si ya
 * hay una en marcha, se repite al acabar (lo cambiado entre medio no se pierde).
 */
export function sincronizarSeguimiento(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (enCurso) { otraVez = true; return enCurso; }
  enCurso = (async () => {
    cambiarSincro({ fase: "sincronizando" });
    try {
      let remoto = await fetchSeguimientoCompartido();
      cambiarSincro({ compartida: remoto.compartida, donde: remoto.donde });
      for (let intento = 0; intento < 4; intento += 1) {
        const suyo = leerEstado(remoto.estado) ?? ESTADO_VACIO;
        const junto = sincronizar(estado, suyo);
        if (!mismoSeguimiento(junto, estado)) guardarAqui(junto);
        if (remoto.version && mismoSeguimiento(junto, suyo)) break;
        const guardado = await guardarSeguimientoCompartido(junto, remoto.version);
        if (guardado.ok) break;
        // Otro computador escribió entre medio: se junta con lo suyo y se reintenta.
        remoto = { ...guardado.conflicto, compartida: remoto.compartida, donde: remoto.donde };
      }
      cambiarSincro({ fase: "al-dia", ultima: Date.now(), error: "" });
    } catch (error) {
      // Sin puente (apagado, o en un teléfono) las listas siguen aquí: no es un error.
      const sinPuente = error instanceof TypeError || (error instanceof Error && /AbortError|TimeoutError|timed out|aborted/i.test(`${error.name} ${error.message}`));
      cambiarSincro(sinPuente ? { fase: "sin-puente", error: "" } : { fase: "error", error: error instanceof Error ? error.message : String(error) });
    } finally {
      enCurso = null;
      if (otraVez) { otraVez = false; void sincronizarSeguimiento(); }
    }
  })();
  return enCurso;
}

let pendiente: ReturnType<typeof setTimeout> | null = null;
const sincronizarEnUnRato = () => {
  if (pendiente) clearTimeout(pendiente);
  pendiente = setTimeout(() => { pendiente = null; void sincronizarSeguimiento(); }, 1500);
};

function leer() {
  if (leido || typeof window === "undefined") return;
  leido = true;
  try {
    estado = leerEstado(JSON.parse(window.localStorage.getItem(CLAVE) ?? "null")) ?? ESTADO_VACIO;
  } catch { /* sin nada guardado */ }
  // Al abrir, al volver a la ventana y cada minuto mientras se ve.
  void sincronizarSeguimiento();
  let ultimaVuelta = Date.now();
  const alVolver = () => {
    if (document.visibilityState !== "visible" || Date.now() - ultimaVuelta < 10_000) return;
    ultimaVuelta = Date.now();
    void sincronizarSeguimiento();
  };
  window.addEventListener("focus", alVolver);
  document.addEventListener("visibilitychange", alVolver);
  window.setInterval(() => { if (document.visibilityState === "visible" && sincro.fase !== "sin-puente") void sincronizarSeguimiento(); }, 60_000);
}

/** Cambia el estado de todos, lo guarda y, en un momento, lo comparte. */
export function cambiarSeguimiento(cambio: (actual: EstadoDeSeguimiento) => EstadoDeSeguimiento) {
  leer();
  guardarAqui(cambio(estado));
  sincronizarEnUnRato();
}

export function useSeguimiento() {
  const [actual, setActual] = useState<EstadoDeSeguimiento>(ESTADO_VACIO);
  useEffect(() => {
    leer();
    oyentes.add(setActual);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActual(estado);
    // Otra pestaña del navegador cambió las listas: se recogen.
    const deOtraPestana = (evento: StorageEvent) => {
      if (evento.key !== CLAVE) return;
      estado = leerEstado(JSON.parse(evento.newValue ?? "null")) ?? ESTADO_VACIO;
      for (const oyente of oyentes) oyente(estado);
    };
    window.addEventListener("storage", deOtraPestana);
    return () => { oyentes.delete(setActual); window.removeEventListener("storage", deOtraPestana); };
  }, []);
  return actual;
}

/** Cómo va la sincronización entre computadores, para decirlo en la página. */
export function useSincronizacionDeSeguimiento() {
  const [actual, setActual] = useState<Sincronizacion>(sincro);
  useEffect(() => {
    oyentesDeSincro.add(setActual);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActual(sincro);
    return () => { oyentesDeSincro.delete(setActual); };
  }, []);
  return actual;
}
