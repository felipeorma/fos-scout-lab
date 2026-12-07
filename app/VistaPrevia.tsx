"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Lo que se espera con el ratón encima antes de abrirla: pasar de largo no la abre. */
const ESPERA_AL_PASAR = 450;
const ANCHO = 300;

/**
 * Una tarjeta pequeña con más datos de un jugador al pasar el ratón por su
 * nombre (o al llegar con el teclado), para no tener que abrir su ficha solo
 * para mirar. Es informativa: no se puede pulsar, no roba el ratón y se cierra
 * al salir, al hacer scroll o con Escape.
 *
 * Se pinta dentro de `.app-shell` (no en `body`) para heredar los colores del
 * tema, con posición fija debajo del nombre o encima si abajo no cabe. El
 * contenido se calcula solo al abrirla.
 */
export function ConVistaPrevia({ children, contenido }: { children: ReactNode; contenido: () => ReactNode }) {
  const [caja, setCaja] = useState<DOMRect | null>(null);
  const ancla = useRef<HTMLSpanElement>(null);
  const reloj = useRef<number | undefined>(undefined);
  const id = useId();
  const abrir = (ya: boolean) => {
    window.clearTimeout(reloj.current);
    const hacer = () => { if (ancla.current) setCaja(ancla.current.getBoundingClientRect()); };
    if (ya) hacer(); else reloj.current = window.setTimeout(hacer, ESPERA_AL_PASAR);
  };
  const cerrar = () => { window.clearTimeout(reloj.current); setCaja(null); };

  useEffect(() => () => window.clearTimeout(reloj.current), []);
  useEffect(() => {
    if (!caja) return;
    const alMover = () => setCaja(null);
    const tecla = (evento: KeyboardEvent) => { if (evento.key === "Escape") setCaja(null); };
    window.addEventListener("scroll", alMover, true);
    window.addEventListener("resize", alMover);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("scroll", alMover, true);
      window.removeEventListener("resize", alMover);
      window.removeEventListener("keydown", tecla);
    };
  }, [caja]);

  const destino = typeof document === "undefined" ? null : (document.querySelector(".app-shell") ?? document.body);
  // Debajo del nombre si cabe (una tarjeta ronda los 260px); si no, encima.
  const abajo = caja ? caja.bottom + 270 < window.innerHeight : true;
  const izquierda = caja ? Math.max(8, Math.min(caja.left, window.innerWidth - ANCHO - 8)) : 0;
  return <span ref={ancla} className="con-vista-previa" aria-describedby={caja ? id : undefined}
    onMouseEnter={() => abrir(false)} onMouseLeave={cerrar} onFocus={() => abrir(true)} onBlur={cerrar}>
    {children}
    {caja && destino && createPortal(<div id={id} role="tooltip" className="vista-previa"
      style={{ left: izquierda, width: ANCHO, ...(abajo ? { top: caja.bottom + 8 } : { bottom: window.innerHeight - caja.top + 8 }) }}>
      {contenido()}
    </div>, destino)}
  </span>;
}
