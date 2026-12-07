"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Estrella, EstrellaLlena, Search } from "./Icons";
import { numberLocale, t, tf } from "@/lib/i18n";

export type JugadorDeLaBarra = { index: number; player: string; team: string; ligas?: string[] };
/** Una acción del buscador: ir a una página, imprimir, cambiar el tema. `palabras` amplía con qué se encuentra. */
export type AccionDeLaBarra = { id: string; texto: string; palabras?: string; hacer: () => void };
/** Las acciones salen al escribir al menos esto, para no tapar a los jugadores con una letra. */
const LETRAS_PARA_ACCIONES = 2;
const MAXIMO_ACCIONES = 4;

/** Evento para abrir el buscador desde cualquier página ("Cambiar jugador"). */
export const ABRIR_BUSCADOR = "fos-abrir-buscador";

const normal = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const MAXIMO_RESULTADOS = 40;
/** El grupo de «Ahora en otra liga» en Explorar; no choca con un nombre de club. */
const EN_OTRA_LIGA = "\u0000en-otra-liga";
const ordenar = new Intl.Collator("es", { sensitivity: "base", numeric: true }).compare;

/**
 * La barra del jugador principal: EL sitio donde se elige a quién se mira,
 * en todas las pestañas. Antes había tres —esta barra, el panel de la ficha
 * (liga y año → equipo → jugador) y el paso 1 de Similitud— y cada uno
 * pedía lo mismo a su manera.
 *
 *  - Buscar: por nombre o por club, con teclado.
 *  - Explorar: liga → club → jugador, para quien no sabe el nombre.
 *  - Atrás y adelante: el mismo historial que el navegador.
 *  - Con qué temporadas se le mide, seguirle, y los últimos vistos.
 *  - Qué hay cargado, y el paso a Base activa para cambiarlo.
 *
 * Elegir aquí cambia el jugador en todas las pestañas y no cambia de página.
 */
export function BarraDelJugador({ jugadores, elegido, club, periodo, recientes, onElegir, historial, siguiendo = false, onSeguir, base, acciones = [] }: {
  jugadores: JugadorDeLaBarra[];
  elegido: JugadorDeLaBarra | null;
  club: string;
  /** "Temporada 2026" o "Media de 2025 + 2026". */
  periodo: string;
  /** Los últimos vistos, del más reciente al más viejo, sin el actual. */
  recientes: JugadorDeLaBarra[];
  onElegir: (indice: number) => void;
  historial: { puedeVolver: boolean; puedeAvanzar: boolean; volver: () => void; avanzar: () => void };
  /** Si el jugador está en alguna lista de seguimiento, y cómo cambiarlo. */
  siguiendo?: boolean;
  onSeguir?: () => void;
  /** Lo cargado ("15 competiciones · 2025–2026") y cómo ir a cambiarlo. */
  base?: { texto: string; detalle: string; logos?: ReactNode; onCambiar: () => void };
  /**
   * Lo que se puede hacer desde ⌘K además de buscar jugadores: escribir
   * «rank», «imprimir» u «oscuro» lo pone arriba, y Intro lo hace.
   */
  acciones?: AccionDeLaBarra[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<"buscar" | "explorar">("buscar");
  const [texto, setTexto] = useState("");
  const [activa, setActiva] = useState(0);
  const [liga, setLiga] = useState<string | null>(null);
  const [equipo, setEquipo] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  /*
   * Explorar por liga se hacía solo con el ratón: ligas, clubes y jugadores
   * eran filas sin botón. Ahora son botones, y al bajar un nivel el foco pasa
   * al primero de la lista nueva (el pulsado desaparece con la lista vieja).
   */
  const listaExplorar = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (modo !== "explorar") return;
    const activo = document.activeElement;
    if (activo && activo !== document.body && activo.isConnected) return;
    listaExplorar.current?.querySelector<HTMLElement>("button")?.focus();
  }, [modo, liga, equipo]);
  const idLista = useId();

  const resultados = useMemo(() => {
    const buscado = normal(texto.trim());
    if (!buscado) return recientes;
    const lista: JugadorDeLaBarra[] = [];
    for (const jugador of jugadores) {
      if (normal(`${jugador.player} ${jugador.team}`).includes(buscado)) lista.push(jugador);
      if (lista.length >= MAXIMO_RESULTADOS) break;
    }
    return lista;
  }, [texto, jugadores, recientes]);

  // Explorar: solo se cuenta cuando el panel está en ese modo.
  // Las acciones que casan con lo escrito, delante de los jugadores.
  const accionesQueCasan = useMemo(() => {
    const buscado = normal(texto.trim());
    if (buscado.length < LETRAS_PARA_ACCIONES) return [];
    return acciones.filter((accion) => normal(`${accion.texto} ${accion.palabras ?? ""}`).split(/\s+/).some((palabra) => palabra.startsWith(buscado))
      || normal(accion.texto).includes(buscado)).slice(0, MAXIMO_ACCIONES);
  }, [texto, acciones]);
  const totalDeOpciones = accionesQueCasan.length + resultados.length;

  const ligas = useMemo(() => {
    if (!abierto || modo !== "explorar") return [];
    const cuenta = new Map<string, number>();
    for (const jugador of jugadores) for (const l of jugador.ligas ?? []) cuenta.set(l, (cuenta.get(l) ?? 0) + 1);
    return [...cuenta].sort((a, b) => ordenar(a[0], b[0]));
  }, [abierto, modo, jugadores]);
  /*
   * Los clubes de una liga. Con varias temporadas cargadas, el registro de un
   * jugador lleva su club más reciente: el que pasó de la Allsvenskan a un
   * club neerlandés salía en la Allsvenskan bajo «ADO Den Haag · 1 jugador»,
   * mezclado por orden alfabético con los dieciséis clubes de la liga. Ahora
   * cada club tiene su liga (la de la mayoría de su plantilla) y los que
   * siguen su carrera en otra se agrupan aparte, al final (ordenados por su
   * club de ahora). Ahí caen también los clubes que bajaron o subieron.
   */
  const equipos = useMemo(() => {
    if (!liga) return { propios: [] as Array<[string, number]>, fuera: [] as JugadorDeLaBarra[] };
    const ligasDelClub = new Map<string, Map<string, number>>();
    for (const jugador of jugadores) {
      if (!jugador.team) continue;
      const cuentas = ligasDelClub.get(jugador.team) ?? new Map<string, number>();
      for (const l of jugador.ligas ?? []) cuentas.set(l, (cuentas.get(l) ?? 0) + 1);
      ligasDelClub.set(jugador.team, cuentas);
    }
    const esDeLaLiga = (club: string) => {
      const cuentas = ligasDelClub.get(club);
      if (!cuentas) return true;
      const mayor = Math.max(...cuentas.values());
      return cuentas.get(liga) === mayor;
    };
    const cuenta = new Map<string, number>();
    const fuera: JugadorDeLaBarra[] = [];
    for (const jugador of jugadores) {
      if (!jugador.ligas?.includes(liga) || !jugador.team) continue;
      if (esDeLaLiga(jugador.team)) cuenta.set(jugador.team, (cuenta.get(jugador.team) ?? 0) + 1);
      else fuera.push(jugador);
    }
    return { propios: [...cuenta].sort((a, b) => ordenar(a[0], b[0])), fuera: fuera.sort((a, b) => ordenar(a.team, b.team) || ordenar(a.player, b.player)) };
  }, [liga, jugadores]);
  const delEquipo = useMemo(
    () => (!liga || !equipo ? [] : equipo === EN_OTRA_LIGA ? equipos.fuera
      : jugadores.filter((j) => j.team === equipo && j.ligas?.includes(liga)).sort((a, b) => ordenar(a.player, b.player))),
    [liga, equipo, jugadores, equipos],
  );

  // Fuera del buscador, se cierra.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (evento: PointerEvent) => { if (!raiz.current?.contains(evento.target as Node)) setAbierto(false); };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);

  const abrir = (como: "buscar" | "explorar" = "buscar") => {
    setTexto(""); setActiva(0); setModo(como); setAbierto(true);
    if (como === "buscar") requestAnimationFrame(() => entrada.current?.focus());
  };
  // "Cambiar jugador" desde otra página abre este mismo buscador.
  useEffect(() => {
    const desdeFuera = () => { raiz.current?.scrollIntoView({ block: "nearest" }); abrir("buscar"); };
    window.addEventListener(ABRIR_BUSCADOR, desdeFuera);
    return () => window.removeEventListener(ABRIR_BUSCADOR, desdeFuera);
  }, []);
  // Atajo de teclado: ⌘K / Ctrl+K desde cualquier sitio, o "/" si no se está
  // escribiendo. Solo con la barra a la vista (en las pizarras no está, y la
  // del estudio táctico usa ⌘K para su propia paleta).
  useEffect(() => {
    const escribiendo = (objetivo: EventTarget | null) => objetivo instanceof HTMLElement
      && (objetivo.isContentEditable || Boolean(objetivo.closest("input, textarea, select")));
    const alPulsar = (evento: globalThis.KeyboardEvent) => {
      if (evento.defaultPrevented || evento.isComposing || !raiz.current?.offsetParent) return;
      const mando = (evento.metaKey || evento.ctrlKey) && !evento.altKey && !evento.shiftKey && evento.key.toLowerCase() === "k";
      const barra = evento.key === "/" && !evento.metaKey && !evento.ctrlKey && !evento.altKey && !escribiendo(evento.target);
      if (!mando && !barra) return;
      evento.preventDefault();
      raiz.current.scrollIntoView({ block: "nearest" });
      abrir("buscar");
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, []);
  // El atajo que se enseña: ⌘K en Mac, Ctrl K en lo demás. Se decide en el
  // cliente para que el HTML estático no cambie al hidratar.
  const [atajo, setAtajo] = useState("");
  useEffect(() => { setAtajo(/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K"); }, []);
  const elegir = (jugador: JugadorDeLaBarra) => { setAbierto(false); onElegir(jugador.index); };
  const hacer = (accion: AccionDeLaBarra) => { setAbierto(false); accion.hacer(); };
  const teclas = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key === "ArrowDown") { evento.preventDefault(); setActiva((i) => Math.min(i + 1, totalDeOpciones - 1)); }
    else if (evento.key === "ArrowUp") { evento.preventDefault(); setActiva((i) => Math.max(i - 1, 0)); }
    else if (evento.key === "Enter") {
      evento.preventDefault();
      if (activa < accionesQueCasan.length) hacer(accionesQueCasan[activa]);
      else { const jugador = resultados[activa - accionesQueCasan.length]; if (jugador) elegir(jugador); }
    }
    else if (evento.key === "Escape") { evento.preventDefault(); setAbierto(false); }
  };
  const cuenta = (n: number) => n.toLocaleString(numberLocale());

  return <div className="barra-jugador" role="navigation" aria-label={t("Jugador principal y navegación")}>
    <div className="barra-jugador-historial">
      <button type="button" className="barra-jugador-flecha" disabled={!historial.puedeVolver} onClick={historial.volver} aria-label={t("Atrás")} title={t("Atrás")}><ChevronLeft size={16} /></button>
      <button type="button" className="barra-jugador-flecha" disabled={!historial.puedeAvanzar} onClick={historial.avanzar} aria-label={t("Adelante")} title={t("Adelante")}><ChevronRight size={16} /></button>
    </div>
    <div className="barra-jugador-buscador" ref={raiz}>
      <button type="button" className="barra-jugador-actual" aria-haspopup="dialog" aria-expanded={abierto} onClick={() => (abierto ? setAbierto(false) : abrir())}
        aria-keyshortcuts="Meta+K Control+K /" title={atajo ? tf("Buscar jugador ({a} o /)", { a: atajo }) : undefined}>
        <Search size={15} aria-hidden="true" />
        <b>{elegido?.player ?? t("Elige un jugador")}</b>
        {club && <small>{club}</small>}
        {atajo && <kbd className="barra-jugador-atajo" aria-hidden="true">{atajo}</kbd>}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {abierto && <div className="barra-jugador-panel" role="dialog" aria-label={t("Elegir jugador")}
        onKeyDown={(evento) => { if (evento.key === "Escape") setAbierto(false); }}>
        <div className="rank-tabs barra-jugador-modos" role="group" aria-label={t("Cómo elegir")}>
          <button type="button" aria-pressed={modo === "buscar"} className={modo === "buscar" ? "on" : undefined} onClick={() => abrir("buscar")}>{t("Buscar")}</button>
          <button type="button" aria-pressed={modo === "explorar"} className={modo === "explorar" ? "on" : undefined} onClick={() => { setModo("explorar"); setLiga(null); setEquipo(null); }}>{t("Explorar por liga")}</button>
        </div>
        {modo === "buscar" ? <>
          <label className="barra-jugador-campo">
            <Search size={15} aria-hidden="true" />
            <input ref={entrada} type="search" value={texto} placeholder={t("Busca por nombre o club…")} role="combobox" aria-expanded="true" aria-controls={idLista}
              aria-activedescendant={activa < accionesQueCasan.length ? `${idLista}-a-${accionesQueCasan[activa].id}`
                : resultados[activa - accionesQueCasan.length] ? `${idLista}-${resultados[activa - accionesQueCasan.length].index}` : undefined}
              onChange={(evento) => { setTexto(evento.target.value); setActiva(0); }} onKeyDown={teclas} />
          </label>
          {!texto.trim() && recientes.length > 0 && <span className="barra-jugador-grupo">{t("Vistos hace poco")}</span>}
          <ul id={idLista} role="listbox" aria-label={t("Jugadores y acciones")}>
            {accionesQueCasan.map((accion, i) => <li key={accion.id} id={`${idLista}-a-${accion.id}`} role="option" aria-selected={i === activa}
              className={["barra-jugador-accion", i === activa ? "activa" : ""].filter(Boolean).join(" ")} onPointerEnter={() => setActiva(i)} onClick={() => hacer(accion)}>
              <b>{accion.texto}</b><small>{t("Acción")}</small>
            </li>)}
            {resultados.map((jugador, k) => {
              const i = k + accionesQueCasan.length;
              return <li key={jugador.index} id={`${idLista}-${jugador.index}`} role="option" aria-selected={i === activa}
                className={i === activa ? "activa" : undefined} onPointerEnter={() => setActiva(i)} onClick={() => elegir(jugador)}>
                <b>{jugador.player}</b><small>{jugador.team}</small>
              </li>;
            })}
          </ul>
          {texto.trim() && !resultados.length && !accionesQueCasan.length && <p className="barra-jugador-vacio">{tf("Nadie con «{q}» en las bases cargadas.", { q: texto.trim() })}</p>}
          {!texto.trim() && !recientes.length && <p className="barra-jugador-vacio">{t("Escribe un nombre o un club.")}</p>}
        </> : <>
          {/* Liga → club → jugador, con la ruta arriba para volver un paso. */}
          <nav className="barra-jugador-ruta" aria-label={t("Dónde estás")}>
            <button type="button" onClick={() => { setLiga(null); setEquipo(null); }} aria-current={!liga ? "step" : undefined}>{t("Ligas")}</button>
            {liga && <><ChevronRight size={12} aria-hidden="true" /><button type="button" onClick={() => setEquipo(null)} aria-current={!equipo ? "step" : undefined}>{liga}</button></>}
            {equipo && <><ChevronRight size={12} aria-hidden="true" /><span aria-current="step">{equipo === EN_OTRA_LIGA ? t("Ahora en otra liga") : equipo}</span></>}
          </nav>
          <ul ref={listaExplorar} className="barra-jugador-explorar" aria-label={!liga ? t("Ligas") : !equipo ? t("Clubes") : t("Jugadores")}>
            {!liga && ligas.map(([nombre, n]) => <li key={nombre}><button type="button" className="barra-jugador-opcion" onClick={() => setLiga(nombre)}><b>{nombre}</b><small>{tf("{n} jugadores", { n: cuenta(n) })}</small></button></li>)}
            {liga && !equipo && equipos.propios.map(([nombre, n]) => <li key={nombre}><button type="button" className="barra-jugador-opcion" onClick={() => setEquipo(nombre)}><b>{nombre}</b><small>{tf("{n} jugadores", { n: cuenta(n) })}</small></button></li>)}
            {liga && !equipo && equipos.fuera.length > 0 && <li className="aparte"><button type="button" className="barra-jugador-opcion" onClick={() => setEquipo(EN_OTRA_LIGA)}
              title={t("Jugaron en esta liga en alguna de las temporadas cargadas y su club actual es de otra")}>
              <b>{t("Ahora en otra liga")}</b><small>{tf("{n} jugadores", { n: cuenta(equipos.fuera.length) })}</small></button></li>}
            {liga && equipo && delEquipo.map((jugador) => <li key={jugador.index}><button type="button" className="barra-jugador-opcion" onClick={() => elegir(jugador)}><b>{jugador.player}</b>{equipo === EN_OTRA_LIGA && <small>{jugador.team}</small>}</button></li>)}
          </ul>
          {!liga && !ligas.length && <p className="barra-jugador-vacio">{t("Las bases cargadas no dicen de qué liga es cada jugador: usa Buscar.")}</p>}
        </>}
      </div>}
    </div>
    {elegido && onSeguir && <button type="button" className={siguiendo ? "barra-jugador-seguir on" : "barra-jugador-seguir"} aria-pressed={siguiendo} onClick={onSeguir}
      title={siguiendo ? t("Quitar de tus listas de seguimiento") : t("Añadir a tu lista de seguimiento")}>
      {siguiendo ? <EstrellaLlena size={15} /> : <Estrella size={15} />}<span>{siguiendo ? t("Siguiendo") : t("Seguir")}</span>
    </button>}
    {periodo && <span className="barra-jugador-periodo">{periodo}</span>}
    {recientes.length > 0 && <div className="barra-jugador-recientes" aria-label={t("Vistos hace poco")}>
      {recientes.slice(0, 3).map((jugador) => <button key={jugador.index} type="button" onClick={() => onElegir(jugador.index)} title={`${jugador.player} · ${jugador.team}`}>
        {jugador.player.split(/\s+/).slice(-1)[0]}
      </button>)}
    </div>}
    {base && <button type="button" className="barra-jugador-base" onClick={base.onCambiar} title={t("Cambiar lo cargado en Base activa")}>
      {base.logos}<span><b>{base.texto}</b><small>{base.detalle}</small></span><ChevronRight size={13} aria-hidden="true" />
    </button>}
  </div>;
}
