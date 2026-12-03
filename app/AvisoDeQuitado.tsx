"use client";

import { useEffect, useState } from "react";
import { LISTA_POR_DEFECTO } from "@/lib/seguimiento";
import { t, tf } from "@/lib/i18n";
import { deshacerQuitar, olvidarQuitado, useUltimoQuitado, type Quitado } from "./useSeguimiento";

/** Cuánto se queda el aviso a la vista. Se para mientras el puntero o el foco están encima. */
const SEGUNDOS = 8;

/**
 * «Quitaste a X de la lista · Deshacer». Quitar a un jugador —con la estrella
 * de la barra, la del Ranking o la ✕ de las listas— se llevaba su nota sin
 * vuelta atrás. Va una sola vez en la app, abajo, y la región anunciada existe
 * siempre para que el lector de pantalla diga el aviso al aparecer.
 */
export function AvisoDeQuitado() {
  const quitado = useUltimoQuitado();
  return <div className="aviso-deshacer-zona" role="status" aria-live="polite">
    {quitado && <Aviso key={quitado.id} quitado={quitado} />}
  </div>;
}

function Aviso({ quitado }: { quitado: Quitado }) {
  const [pausado, setPausado] = useState(false);
  useEffect(() => {
    if (pausado) return;
    const reloj = window.setTimeout(olvidarQuitado, SEGUNDOS * 1000);
    return () => window.clearTimeout(reloj);
  }, [pausado]);
  const lista = quitado.lista === LISTA_POR_DEFECTO ? t(LISTA_POR_DEFECTO) : quitado.lista;
  const texto = lista ? tf("Quitaste a {p} de «{l}»", { p: quitado.nombre, l: lista }) : tf("Quitaste a {p} de tus listas", { p: quitado.nombre });
  return <div className="aviso-deshacer"
    onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}
    onFocus={() => setPausado(true)} onBlur={() => setPausado(false)}>
    <span>{quitado.conNota ? tf("{texto}, con su nota.", { texto }) : `${texto}.`}</span>
    <button type="button" onClick={deshacerQuitar}>{t("Deshacer")}</button>
  </div>;
}
