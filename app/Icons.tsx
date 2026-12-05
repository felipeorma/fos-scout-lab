import type { CSSProperties, ReactNode } from "react";

type IconProps = { size?: number; className?: string };

/**
 * Iconos dibujados, no glifos.
 *
 * Antes cada icono era un carácter Unicode (▥ ▦ ⌑ ⠿). Se veían desparejos
 * porque cada uno viene de una familia distinta con su propio grosor y su
 * propia caja: un ▦ pesa el triple que una ✓ al mismo tamaño, y varios ni
 * siquiera existen en todas las plataformas.
 *
 * Todos comparten ahora la misma retícula de 24, el mismo trazo de 1.8 (el de la referencia) y
 * `currentColor`, así que heredan el color de donde se pongan y se alinean
 * entre sí sin corregir nada a mano.
 */
const TRAZO = 1.8;

function icono(nodos: ReactNode, relleno = false) {
  return function Icon({ size = 18, className = "" }: IconProps) {
    return (
      <svg
        aria-hidden="true"
        className={`ui-icon ${className}`}
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill={relleno ? "currentColor" : "none"}
        stroke={relleno ? "none" : "currentColor"}
        strokeWidth={TRAZO}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ "--icon-size": `${size}px` } as CSSProperties}
      >
        {nodos}
      </svg>
    );
  };
}

export const ArrowDownToLine = icono(<><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M5 20h14" /></>);
export const BarChart3 = icono(<><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>);
export const Check = icono(<path d="m4.5 12.5 5 5L19.5 7" />);
export const ChevronDown = icono(<path d="m6 9.5 6 6 6-6" />);
export const CircleHelp = icono(<><circle cx="12" cy="12" r="9" /><path d="M9.4 9.3a2.7 2.7 0 1 1 3.2 3.4v1.5" /><path d="M12.5 17.4h.01" /></>);
export const FileSpreadsheet = icono(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M8.5 13h7" /><path d="M8.5 17h7" /><path d="M12 13v4" /></>);
export const Files = icono(<><path d="M9 3h5l4 4v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4" /><path d="M4.5 7.5V19a2.5 2.5 0 0 0 2.5 2.5h7" /></>);
export const FolderOpen = icono(<><path d="M3 8.5V6a2 2 0 0 1 2-2h4l2 2.5h6a2 2 0 0 1 2 2v2" /><path d="m3 9.5 2.2 9A1.6 1.6 0 0 0 6.8 20h10.4a1.6 1.6 0 0 0 1.6-1.5l1.2-9z" /></>);
export const LayoutDashboard = icono(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.3" /><rect x="13.5" y="3.5" width="7" height="4.5" rx="1.3" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.3" /><rect x="13.5" y="11" width="7" height="9.5" rx="1.3" /></>);
export const LockKeyhole = icono(<><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" /><path d="M8 10V7.4a4 4 0 0 1 8 0V10" /><circle cx="12" cy="15.2" r="1.4" /></>);
export const Menu = icono(<><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>);
export const MoreHorizontal = icono(<><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>, true);
// Los del panel de secciones: uno por destino, para que la fila se reconozca
// por su forma antes de leer el nombre, como en Ajustes.
export const ChevronRight = icono(<path d="m9.5 6 6 6-6 6" />);
export const Plus = icono(<><path d="M12 5v14" /><path d="M5 12h14" /></>);
export const Database = icono(<><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6" /><path d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" /></>);
export const Trophy = icono(<><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5a3 3 0 0 0 3 4" /><path d="M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v4" /><path d="M8.5 20h7" /></>);
export const Crosshair = icono(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>);
export const Wind = icono(<><path d="M3 8h10a2.5 2.5 0 1 0-2.5-2.5" /><path d="M3 12h15a2.5 2.5 0 1 1-2.5 2.5" /><path d="M3 16h7" /></>);
export const Route = icono(<><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16" /></>);
export const RadarChart = icono(<><path d="M12 3l8.5 6.2-3.2 9.8H6.7L3.5 9.2 12 3Z" /><path d="M12 8.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4L12 8.5Z" /></>);
export const Merge = icono(<><path d="M6 3v4.6c0 1.2.6 2.3 1.6 3l3.1 2.1c1 .7 1.6 1.8 1.6 3V21" /><path d="M18 3v4.6c0 1.2-.6 2.3-1.6 3L14.5 12" /><path d="m9 18 3.3 3 3.2-3" /></>);
export const Printer = icono(<><path d="M7 9V4h10v5" /><path d="M7 18H5.5A2.5 2.5 0 0 1 3 15.5V12a2.5 2.5 0 0 1 2.5-2.5h13A2.5 2.5 0 0 1 21 12v3.5a2.5 2.5 0 0 1-2.5 2.5H17" /><rect x="7" y="14.5" width="10" height="6" rx="1.2" /></>);
export const RotateCcw = icono(<><path d="M3.5 5.5v5h5" /><path d="M4.2 10.5a8 8 0 1 1 .3 5" /></>);
export const Search = icono(<><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>);
export const ShieldCheck = icono(<><path d="M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6z" /><path d="m9 12 2.2 2.2L15.4 10" /></>);
export const Sparkles = icono(<><path d="m12 3.5 1.9 4.9 4.9 1.9-4.9 1.9L12 17.1l-1.9-4.9-4.9-1.9 4.9-1.9z" /><path d="M18.5 16.5 19.3 18.5 21.3 19.3 19.3 20.1 18.5 22.1 17.7 20.1 15.7 19.3 17.7 18.5z" /></>);
export const Upload = icono(<><path d="M12 19V8" /><path d="m7.5 12.5 4.5-4.5 4.5 4.5" /><path d="M5 4h14" /></>);
export const X = icono(<><path d="m6 6 12 12" /><path d="m18 6-12 12" /></>);
export const Grip = icono(<><circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none" /><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none" /></>);
export const ImageIcon = icono(<><rect x="3.5" y="4.5" width="17" height="15" rx="2.2" /><circle cx="9" cy="10" r="1.7" /><path d="m4.5 17.5 4.8-4.3a1.8 1.8 0 0 1 2.4 0l4.6 4.1" /><path d="m14.5 14 1.7-1.5a1.8 1.8 0 0 1 2.4 0l1.9 1.7" /></>);
export const TextIcon = icono(<><path d="M5 6.5V5h14v1.5" /><path d="M12 5v14" /><path d="M9 19h6" /></>);
export const Trash = icono(<><path d="M4.5 7h15" /><path d="M9.5 7V5.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2V7" /><path d="M6.5 7.5 7.4 19a1.8 1.8 0 0 0 1.8 1.7h5.6a1.8 1.8 0 0 0 1.8-1.7L17.5 7.5" /><path d="M10.5 11.5v5.5" /><path d="M13.5 11.5v5.5" /></>);
export const Palette = icono(<><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8h1.4a4.3 4.3 0 0 0 4.3-4.3c0-3.7-3.8-6.7-8.5-6.7z" /><circle cx="8" cy="11" r="1.2" fill="currentColor" stroke="none" /><circle cx="12" cy="8" r="1.2" fill="currentColor" stroke="none" /><circle cx="16" cy="10.5" r="1.2" fill="currentColor" stroke="none" /></>);
export const Columns = icono(<><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M12 4.5v15" /></>);
export const MoveUp = icono(<><path d="M12 19.5V5" /><path d="m6.5 10.5 5.5-5.5 5.5 5.5" /></>);
export const MoveDown = icono(<><path d="M12 4.5V19" /><path d="m6.5 13.5 5.5 5.5 5.5-5.5" /></>);
export const Pencil = icono(<><path d="M15.2 5.3 18.7 8.8" /><path d="M5 19l1-4.2L16.2 4.6a1.6 1.6 0 0 1 2.3 0l.9.9a1.6 1.6 0 0 1 0 2.3L9.2 18 5 19z" /></>);
// Los de la pizarra: el cuaderno de balón parado y el pintado de acciones.
export const Cancha = icono(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M12 5v14" /><circle cx="12" cy="12" r="2.6" /><path d="M3 9.5h2.5v5H3" /><path d="M21 9.5h-2.5v5H21" /></>);
export const Pincel = icono(<><path d="m14 4.5 5.5 5.5-7.8 7.8-5.5-5.5z" /><path d="M6.2 12.3c-2.1.2-3.2 1.8-3.2 3.7 0 1.6-.6 3-1 3.5 2.6.6 5.6.1 6.8-1.6.7-1 .6-2.1.1-2.9" /></>);
export const Mover = icono(<><path d="M12 3.5v17" /><path d="M3.5 12h17" /><path d="m9.5 6 2.5-2.5L14.5 6" /><path d="m9.5 18 2.5 2.5 2.5-2.5" /><path d="M6 9.5 3.5 12 6 14.5" /><path d="M18 9.5l2.5 2.5-2.5 2.5" /></>);
export const Balon = icono(<><circle cx="12" cy="12" r="8.5" /><path d="m12 8.6 3.2 2.3-1.2 3.8h-4l-1.2-3.8z" /><path d="M12 3.5v5.1" /><path d="m15.2 10.9 4.6-1.5" /><path d="m14 14.7 2.8 4" /><path d="m10 14.7-2.8 4" /><path d="M8.8 10.9 4.2 9.4" /></>);
export const Carrera = icono(<><circle cx="5.5" cy="17.5" r="2" /><path d="M7.8 16.2c3.3-1.3 5.6-3.9 7.2-7.6" strokeDasharray="2.2 2.6" /><path d="m12.4 8.1 3.4-1.9 1 3.6" /></>);
export const Pase = icono(<><path d="M4 18.5C6 10.5 12 6.4 19 7" /><path d="m15.6 4.4 3.4 2.6-2.5 3.4" /></>);
export const Flecha = icono(<><path d="M5 19 19 5" /><path d="M10 5h9v9" /></>);
export const Etiqueta = icono(<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 4v-4h-.5A2.5 2.5 0 0 1 4 13.5z" />);
export const Rectangulo = icono(<rect x="4" y="6" width="16" height="12" rx="1.5" />);
export const Elipse = icono(<ellipse cx="12" cy="12" rx="8.5" ry="6" />);
export const Triangulo = icono(<path d="M12 4.5 20.5 19h-17z" />);
export const Foco = icono(<><path d="M12 19.5 6.2 5.6" /><path d="M12 19.5l5.8-13.9" /><ellipse cx="12" cy="5.5" rx="5.8" ry="1.9" /><circle cx="12" cy="19.5" r="1.3" /></>);
export const Conector = icono(<><circle cx="5" cy="17" r="2" /><circle cx="12" cy="7" r="2" /><circle cx="19" cy="15" r="2" /><path d="m6.2 15.3 4.6-6.6" /><path d="m13.4 8.6 4.3 4.9" /></>);
export const Duplicar = icono(<><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" /><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" /></>);
export const Camara = icono(<><path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.5" /></>);
export const Video = icono(<><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10.5 5-3v9l-5-3" /></>);
export const Cubo = icono(<><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5" /><path d="M12 12v9" /></>);
export const Play = icono(<path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.3-7.2a1 1 0 0 0 0-1.8L8.5 3.9A1 1 0 0 0 7 4.8z" />, true);
export const Pause = icono(<><rect x="6" y="4.5" width="4" height="15" rx="1.2" /><rect x="14" y="4.5" width="4" height="15" rx="1.2" /></>, true);
export const FlechaRecta = icono(<><path d="M4 12h15" /><path d="m14 7 5 5-5 5" /></>);
export const ZonaSuelo = icono(<><ellipse cx="12" cy="14" rx="8.5" ry="4.8" fill="currentColor" fillOpacity=".22" /><path d="M12 9.2v9.6" opacity=".55" /></>);
export const ChevronLeft = icono(<path d="m14.5 6-6 6 6 6" />);
export const PantallaCompleta = icono(<><path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9" /><path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9" /><path d="M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15" /><path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" /></>);
export const Conduccion = icono(<><path d="M3.5 15c1.6-3 3.2-3 4.8 0s3.2 3 4.8 0 3.2-3 4.8 0" /><path d="m17.5 11.5 3 3.5-3.6 2.4" /></>);
export const Linea = icono(<path d="M4.5 18.5 19.5 5.5" />);
export const Presion = icono(<><path d="M5 19 18 7" /><path d="M5 19 20 13" opacity=".55" /><path d="M5 19 12 4.5" opacity=".55" /></>);
export const Cono = icono(<><path d="M9.6 4.5h4.8l3.4 13H6.2z" /><path d="M8.2 11h7.6" /><path d="M4 19.5h16" /></>);
export const RotateCw = icono(<><path d="M20.5 5.5v5h-5" /><path d="M19.8 10.5a8 8 0 1 0-.3 5" /></>);
export const Regla = icono(<><path d="M3.5 16 16 3.5l4.5 4.5L8 20.5z" /><path d="m7.2 12.3 1.8 1.8M10 9.5l1.4 1.4M12.8 6.7l1.8 1.8" /></>);
export const Bloque = icono(<><path d="M3 8.5 9 10l6-1.5 6 1.5" /><path d="M3 8.5V19h18v-9" strokeDasharray="2 2.5" /><circle cx="3.5" cy="8.5" r="1.2" /><circle cx="9" cy="10" r="1.2" /><circle cx="15" cy="8.5" r="1.2" /><circle cx="20.5" cy="10" r="1.2" /></>);
export const Teclado = icono(<><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7.5 14h9" /></>);
export const Ojo = icono(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>);
export const Microfono = icono(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>);
/** Seguir a un jugador: la estrella vacía; la llena (`EstrellaLlena`) es que ya se le sigue. */
export const Estrella = icono(<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z" />);
export const EstrellaLlena = icono(<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z" />, true);
// Los datos de la cabecera de la ficha: uno por dato, para encontrarlo por
// su forma (y su color) sin leer el rótulo.
export const Pastel = icono(<><path d="M12 7.2V10" /><path d="M12 3.4c1 .9 1.1 2 0 2.8-1.1-.8-1-1.9 0-2.8z" /><rect x="4.5" y="10" width="15" height="10" rx="1.8" /><path d="M4.5 14c1.25.9 2.5.9 3.75 0s2.5-.9 3.75 0 2.5.9 3.75 0 2.5-.9 3.75 0" /></>);
export const Ubicacion = icono(<><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></>);
export const Altura = icono(<><path d="M7 3.5h10" /><path d="M7 20.5h10" /><path d="M12 6v12" /><path d="m9 9 3-3 3 3" /><path d="m9 15 3 3 3-3" /></>);
export const Botin = icono(<><path d="M4.5 6.5h5l1 3.6c3 .4 6.2 1.3 8 2.6.9.7 1.2 1.5 1.2 2.3v1H4.5z" /><path d="M6.5 16v2.5" /><path d="M10.5 16v2.5" /><path d="M16.5 16v2.5" /></>);
export const Contrato = icono(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M8.5 12.5h6" /><path d="M8.5 17c1-1.4 1.8-1.4 2.2 0s1.2 1.2 2-.3c.5.9 1.1 1.1 2 .8" /></>);
export const Maletin = icono(<><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5" /><path d="M3.5 12.5h17" /></>);
export const Bandera = icono(<><path d="M5 21V4" /><path d="M5 4.5c2.5-1.3 4.5-1.3 7 0s4.5 1.3 7 0v9c-2.5 1.3-4.5 1.3-7 0s-4.5-1.3-7 0" /></>);
export const Camiseta = icono(<path d="M8.5 3.5 4 5.8 2.8 10.5l3 1.1v8.9h12.4v-8.9l3-1.1L20 5.8l-4.5-2.3c-.6 1.6-1.9 2.4-3.5 2.4s-2.9-.8-3.5-2.4z" />);
