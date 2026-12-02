"use client";

import { useEffect, useMemo, useState } from "react";
import { formaFrenteAlRival, type FormaFrenteAlRival } from "@/lib/formaReciente";
import type { FuerzaDeClub } from "@/lib/fuerzaDelClub";
import { fetchForma, type ApiCompetition, type FormaReciente } from "@/lib/remoteData";
import type { DataRow, TemporadaDeJugador } from "@/lib/scouting";
import { fuerzasDeCompeticion } from "./useFuerzaDeClubes";

/** De dónde sacar la forma de un jugador: su liga y temporada en StatsBomb, su club y su nombre. */
export type FuenteDeForma = { competicion: ApiCompetition; equipo: string; jugador: string };

const sinEspacios = (texto: string) => texto.replace(/\s+/g, "");

/** Lo pedido en la sesión: la cabecera de la ficha y su hoja de forma piden lo mismo y sale una sola petición. */
const pedidas = new Map<string, Promise<FormaReciente>>();
function pedirForma(clave: string, fuente: FuenteDeForma, ventana: number) {
  let promesa = pedidas.get(clave);
  if (!promesa) {
    promesa = fetchForma(fuente.competicion, fuente.equipo, fuente.jugador, ventana);
    // Si falla, se olvida para poder reintentar.
    promesa.catch(() => pedidas.delete(clave));
    pedidas.set(clave, promesa);
  }
  return promesa;
}

/**
 * La fuente de la forma para una temporada suya: solo si esa temporada viene
 * de StatsBomb (un Excel de Wyscout no tiene partidos que pedir) y está en el
 * catálogo.
 */
export function fuenteDeFormaDe(fila: DataRow | null | undefined, temporada: TemporadaDeJugador | null | undefined, catalogo: ApiCompetition[]): FuenteDeForma | null {
  const liga = temporada?.ligas[0];
  if (!fila || !temporada || !liga) return null;
  if (!String(fila["Data sources"] ?? "").includes(`StatsBomb · ${liga}`)) return null;
  const competicion = catalogo.find((c) => c.name === liga && sinEspacios(String(c.season ?? "")) === sinEspacios(temporada.etiqueta));
  if (!competicion?.competition_id || !competicion.season_id) return null;
  return { competicion, equipo: temporada.equipoPorLiga[liga] || temporada.equipo, jugador: String(fila.Player ?? "") };
}

/**
 * Sus últimos `ventana` partidos con su club y la fuerza de cada rival. La
 * forma la baja el puente (y la guarda en disco); la fuerza es la misma de
 * la fuerza del club, una petición por liga en la sesión.
 */
export function useFormaDelJugador(fuente: FuenteDeForma | null, ventana: number) {
  const clave = fuente ? `${fuente.competicion.competition_id}|${fuente.competicion.season_id}|${fuente.equipo}|${fuente.jugador}|${ventana}` : "";
  const idLiga = fuente ? `${fuente.competicion.competition_id}|${fuente.competicion.season_id}` : "";
  const [datos, setDatos] = useState<{ clave: string; forma: FormaReciente | null; error: string } | null>(null);
  const [fuerzas, setFuerzas] = useState<{ id: string; mapa: Map<string, FuerzaDeClub> } | null>(null);

  useEffect(() => {
    if (!fuente) return;
    let vivo = true;
    pedirForma(clave, fuente, ventana)
      .then((forma) => { if (vivo) setDatos({ clave, forma, error: "" }); })
      .catch((error: unknown) => { if (vivo) setDatos({ clave, forma: null, error: error instanceof Error ? error.message : String(error) }); });
    return () => { vivo = false; };
    // `fuente` entra por su clave: un objeto nuevo con lo mismo no vuelve a pedir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  useEffect(() => {
    if (!fuente) return;
    let vivo = true;
    fuerzasDeCompeticion(fuente.competicion)
      .then((mapa) => { if (vivo) setFuerzas({ id: idLiga, mapa }); })
      .catch(() => { if (vivo) setFuerzas({ id: idLiga, mapa: new Map() }); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idLiga]);

  const vigentes = fuente && datos?.clave === clave ? datos : null;
  const forma = vigentes?.forma ?? null;
  const frente = useMemo<FormaFrenteAlRival | null>(() => {
    const mapa = fuerzas?.id === idLiga ? fuerzas.mapa : null;
    return fuente && forma?.partidos.length && mapa?.size ? formaFrenteAlRival(forma.partidos, mapa, fuente.equipo) : null;
  }, [forma, fuerzas, idLiga, fuente]);
  return { cargando: Boolean(fuente) && !vigentes, error: vigentes?.error ?? "", forma, frente };
}
