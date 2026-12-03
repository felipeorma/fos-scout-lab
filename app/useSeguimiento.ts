"use client";

import { useSyncExternalStore } from "react";
import { ESTADO_VACIO, dejarDeSeguir, devolver, leerEstado, mismoSeguimiento, sigue, sincronizar, type EntradaDeSeguimiento, type EstadoDeSeguimiento } from "@/lib/seguimiento";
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
/*
 * Quien escucha no recibe el estado: se le avisa y lee lo suyo
 * (useSyncExternalStore). Así la raíz de la app, que solo quiere saber cuántos
 * jugadores hay, no se vuelve a pintar entera cuando cambia una nota: antes,
 * cada tecla en una nota repintaba la app completa (49 ms por tecla).
 */
const oyentes = new Set<() => void>();
const avisar = () => { for (const oyente of oyentes) oyente(); };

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
const SINCRO_INICIAL: Sincronizacion = { fase: "esperando", compartida: false, donde: "", ultima: null, error: "" };
let sincro = SINCRO_INICIAL;
const oyentesDeSincro = new Set<() => void>();
function cambiarSincro(cambio: Partial<Sincronizacion>) {
  sincro = { ...sincro, ...cambio };
  for (const oyente of oyentesDeSincro) oyente();
}

function guardarAqui(nuevo: EstadoDeSeguimiento) {
  estado = nuevo;
  try { window.localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sigue en esta sesión */ }
  avisar();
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
  // Otra pestaña del navegador cambió las listas: se recogen (un solo oyente para toda la app).
  window.addEventListener("storage", (evento) => {
    if (evento.key !== CLAVE) return;
    try { estado = leerEstado(JSON.parse(evento.newValue ?? "null")) ?? ESTADO_VACIO; } catch { return; }
    avisar();
  });
}

/** Cambia el estado de todos, lo guarda y, en un momento, lo comparte. */
export function cambiarSeguimiento(cambio: (actual: EstadoDeSeguimiento) => EstadoDeSeguimiento) {
  leer();
  guardarAqui(cambio(estado));
  sincronizarEnUnRato();
}

function suscribir(oyente: () => void) {
  leer();
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}
const tomarEstado = () => estado;
const estadoVacio = () => ESTADO_VACIO;

/** El estado entero: solo para la página de seguimiento, que lo enseña todo. */
export function useSeguimiento() {
  return useSyncExternalStore(suscribir, tomarEstado, estadoVacio);
}

/** Lo de ahora, sin suscribirse: para leerlo dentro de un efecto o de un clic. */
export const leerSeguimiento = () => { leer(); return estado; };

/*
 * Las claves de los seguidos, como un conjunto que solo cambia de identidad
 * cuando entra o sale alguien. Una nota, o mover a alguien de lista, no
 * cambian quién está: el Ranking no tiene por qué repintar sus cuarenta filas.
 */
const SIN_CLAVES: ReadonlySet<string> = new Set();
let claves: { entradas: EntradaDeSeguimiento[]; conjunto: ReadonlySet<string> } = { entradas: ESTADO_VACIO.entradas, conjunto: SIN_CLAVES };
function clavesSeguidas(): ReadonlySet<string> {
  if (claves.entradas === estado.entradas) return claves.conjunto;
  const nuevas = new Set(estado.entradas.map((e) => e.clave));
  const iguales = nuevas.size === claves.conjunto.size && [...nuevas].every((clave) => claves.conjunto.has(clave));
  claves = { entradas: estado.entradas, conjunto: iguales ? claves.conjunto : nuevas };
  return claves.conjunto;
}
export function useClavesSeguidas() {
  return useSyncExternalStore(suscribir, clavesSeguidas, () => SIN_CLAVES);
}
/** Si se sigue a este jugador (la estrella de la barra). */
export function useSiguiendo(clave: string) {
  return useSyncExternalStore(suscribir, () => sigue(estado, clave), () => false);
}
/** Cuántos jugadores distintos hay en las listas. */
export function useJugadoresSeguidos() {
  return useSyncExternalStore(suscribir, () => clavesSeguidas().size, () => 0);
}

/*
 * Quitar con deshacer. Quitar a alguien se llevaba su nota sin vuelta atrás;
 * ahora queda unos segundos un aviso con «Deshacer» (AvisoDeQuitado), el
 * mismo para la estrella de la barra, la del Ranking y la ✕ de las listas.
 */
export type Quitado = { id: number; entradas: EntradaDeSeguimiento[]; nombre: string; lista: string | null; conNota: boolean };
let quitado: Quitado | null = null;
let quitados = 0;
const oyentesDeQuitado = new Set<() => void>();
const cambiarQuitado = (nuevo: Quitado | null) => { quitado = nuevo; for (const oyente of oyentesDeQuitado) oyente(); };

/** Lo quita de una lista (o de todas, sin lista) y deja deshacerlo. */
export function quitarDelSeguimiento(clave: string, lista?: string) {
  leer();
  const entradas = estado.entradas.filter((e) => e.clave === clave && (lista === undefined || e.lista === lista));
  if (!entradas.length) return;
  cambiarSeguimiento((actual) => dejarDeSeguir(actual, clave, lista));
  const unaSola = new Set(entradas.map((e) => e.lista)).size === 1;
  cambiarQuitado({ id: ++quitados, entradas, nombre: entradas[0].nombre, lista: unaSola ? entradas[0].lista : null, conNota: entradas.some((e) => e.nota.trim()) });
}
export function deshacerQuitar() {
  if (!quitado) return;
  const { entradas } = quitado;
  cambiarQuitado(null);
  cambiarSeguimiento((actual) => devolver(actual, entradas));
}
export const olvidarQuitado = () => cambiarQuitado(null);
export function useUltimoQuitado() {
  return useSyncExternalStore(
    (oyente) => { oyentesDeQuitado.add(oyente); return () => { oyentesDeQuitado.delete(oyente); }; },
    () => quitado,
    () => null,
  );
}

/** Cómo va la sincronización entre computadores, para decirlo en la página. */
export function useSincronizacionDeSeguimiento() {
  return useSyncExternalStore(
    (oyente) => { oyentesDeSincro.add(oyente); return () => { oyentesDeSincro.delete(oyente); }; },
    () => sincro,
    () => SINCRO_INICIAL,
  );
}
