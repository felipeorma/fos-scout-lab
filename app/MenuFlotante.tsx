"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent as EventoDeTeclado, type ReactNode } from "react";

/**
 * Un menú que sale del botón que lo abre.
 *
 * La barra superior tenía ocho grupos de controles en una sola fila: marca,
 * menú, espacios, un asistente de tres pasos, dos interruptores, una píldora
 * informativa y dos botones. Todo al mismo peso visual y siempre presente, de
 * modo que lo que se usa cada día —imprimir— pesaba lo mismo que lo que se
 * toca una vez al mes —cambiar el idioma—. Esta pieza existe para poder
 * guardar lo segundo sin esconderlo.
 *
 * Detalles que no son adorno:
 *
 * - Se abre DESDE el botón, no desde el centro de la pantalla. El
 *   `transform-origin` se ancla al disparador, así que el panel crece del
 *   sitio que se acaba de pulsar y la relación entre botón y contenido se ve
 *   sin pensarla. Y se cierra por el mismo camino: si algo aparece de un
 *   lado, se espera que vuelva por ahí.
 * - Cierra con Escape y pulsando fuera, y devuelve el foco al botón. Un menú
 *   que atrapa el foco es un menú del que no se sabe salir.
 * - Elegir una opción lo cierra. Antes se quedaba abierto debajo del diálogo
 *   que la opción abría (Apariencia) y el siguiente Escape, en cualquier
 *   otra parte, lo cerraba y se llevaba el foco a su botón.
 * - Con teclado: al abrirlo con Intro o Espacio el foco entra en la primera
 *   opción, y las flechas arriba/abajo (Inicio, Fin) pasan de una a otra.
 */
const CerrarMenu = createContext<(() => void) | null>(null);
const OPCIONES = "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled)";
export function MenuFlotante({ etiqueta, icono, children, alineado = "derecha", className = "" }: {
  /** Para lectores de pantalla; también es el `title` del botón. */
  etiqueta: string;
  /** Lo que se ve en el botón cerrado. */
  icono: ReactNode;
  children: ReactNode;
  /** De qué lado se alinea el panel con el botón. */
  alineado?: "izquierda" | "derecha";
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  // Si se abrió con el teclado (un clic con detail 0), el foco entra en el menú.
  const conTeclado = useRef(false);
  const cerrar = () => { setAbierto(false); disparador.current?.focus({ preventScroll: true }); };

  useEffect(() => {
    if (!abierto) return;
    if (conTeclado.current) panel.current?.querySelector<HTMLElement>(OPCIONES)?.focus({ preventScroll: true });
    const fuera = (evento: MouseEvent) => {
      if (!contenedor.current?.contains(evento.target as Node)) setAbierto(false);
    };
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      setAbierto(false);
      disparador.current?.focus();
    };
    // En captura: un clic en un control de dentro cierra el menú por su cuenta,
    // y si se escuchara en burbuja se cerraría antes de que el control actúe.
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return <div ref={contenedor} className={`menu-flotante ${alineado} ${className}`.trim()}>
    <button
      ref={disparador}
      type="button"
      className={abierto ? "menu-flotante-boton abierto" : "menu-flotante-boton"}
      aria-haspopup="menu"
      aria-expanded={abierto}
      aria-controls={abierto ? id : undefined}
      aria-label={etiqueta}
      title={etiqueta}
      onClick={(evento) => { conTeclado.current = evento.detail === 0; setAbierto((estaba) => !estaba); }}
    >
      {icono}
    </button>
    {abierto && <div ref={panel} id={id} role="menu" className="menu-flotante-panel" aria-label={etiqueta} onKeyDown={moverEnElMenu}>
      <CerrarMenu.Provider value={cerrar}>{children}</CerrarMenu.Provider>
    </div>}
  </div>;
}

/** Flechas arriba/abajo entre las opciones del menú, dando la vuelta; Inicio y Fin a los extremos. */
function moverEnElMenu(evento: EventoDeTeclado<HTMLDivElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(evento.key)) return;
  const opciones = [...evento.currentTarget.querySelectorAll<HTMLElement>(OPCIONES)];
  if (!opciones.length) return;
  evento.preventDefault();
  const actual = opciones.indexOf(document.activeElement as HTMLElement);
  const destino = evento.key === "Home" ? 0 : evento.key === "End" ? opciones.length - 1
    : (actual + (evento.key === "ArrowDown" ? 1 : -1) + opciones.length) % opciones.length;
  opciones[destino].focus();
}

/** Una fila del menú: acción a la izquierda, estado o control a la derecha. */
export function FilaDeMenu({ children, onClick, activo, peligro }: {
  children: ReactNode;
  onClick?: () => void;
  /** Marca la opción vigente, como el tick de iOS. */
  activo?: boolean;
  /** Para lo que destruye algo; se pinta con el color de aviso. */
  peligro?: boolean;
}) {
  const clases = ["menu-fila", activo ? "activa" : "", peligro ? "peligro" : ""].filter(Boolean).join(" ");
  if (!onClick) return <div className={clases} role="presentation">{children}</div>;
  return <BotonDeMenu className={clases} onClick={onClick}>{children}</BotonDeMenu>;
}

/** Elegir una opción cierra el menú (y deja el foco en su botón) antes de hacer lo suyo. */
function BotonDeMenu({ className, onClick, children }: { className: string; onClick: () => void; children: ReactNode }) {
  const cerrar = useContext(CerrarMenu);
  return <button type="button" role="menuitem" className={className} onClick={() => { cerrar?.(); onClick(); }}>{children}</button>;
}

/** Separa bloques dentro del menú, como los grupos de Ajustes. */
export function GrupoDeMenu({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return <div className="menu-grupo" role="group" aria-label={titulo}>
    {titulo && <span className="menu-grupo-titulo">{titulo}</span>}
    {children}
  </div>;
}
