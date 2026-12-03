"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { numberLocale, t, tf } from "@/lib/i18n";
import { LISTA_POR_DEFECTO, anotar, type EntradaDeSeguimiento, borrarLista, crearLista, juntar, leerEstado, mover, renombrarLista } from "@/lib/seguimiento";
import { cambiarSeguimiento, quitarDelSeguimiento, sincronizarSeguimiento, useSeguimiento, useSincronizacionDeSeguimiento, type Sincronizacion } from "./useSeguimiento";
import { BotonExportar } from "./BotonExportar";
import { ArrowDownToLine, ChevronRight, MoreHorizontal, Plus, Printer, Trash, Upload, X } from "./Icons";
import { FilaDeMenu, MenuFlotante } from "./MenuFlotante";
import { Escudo } from "./Escudo";

/** Jugadores por hoja Legal: con notas de tres o cuatro líneas, caben sin encoger la letra. */
const POR_HOJA = 10;

/**
 * Las listas de seguimiento: a quién se está siguiendo, por qué y cómo se le
 * midió cuando se le marcó. Se marca con la estrella de la barra del jugador
 * o del Ranking; aquí se ordenan en listas, se anotan y se abren.
 *
 * Es una página de trabajo: se exporta a CSV y como copia para llevarla a
 * otro ordenador. Para el staff, además, se imprime: una hoja Legal por
 * lista (o solo la elegida), con cada jugador, cómo se le midió y la nota
 * entera. En pantalla las hojas no se ven; salen al imprimir, con el tema del
 * informe, y una lista larga sigue en otra hoja.
 */
export function SeguimientoPage({ estaEnLaBase, onAbrir, onComparar, onImprimir, estilo, oscuro = false, firmas }: {
  /** Si el jugador está en las bases cargadas (si no, no se puede abrir). */
  estaEnLaBase: (clave: string) => boolean;
  onAbrir: (clave: string) => void;
  onComparar: (clave: string) => void;
  /** Abre la impresión con esta página. */
  onImprimir?: () => void;
  /** El tema del informe, como la ficha. */
  estilo?: CSSProperties;
  oscuro?: boolean;
  /** Autor y destinatario, como en el pie de la ficha. */
  firmas?: ReactNode;
}) {
  const estado = useSeguimiento();
  const sincro = useSincronizacionDeSeguimiento();
  const [elegida, setElegida] = useState(LISTA_POR_DEFECTO);
  const [nueva, setNueva] = useState("");
  const [renombrando, setRenombrando] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  // El aviso de importar se va solo: antes se quedaba puesto hasta recargar.
  useEffect(() => {
    if (!aviso) return;
    const reloj = window.setTimeout(() => setAviso(""), 8000);
    return () => window.clearTimeout(reloj);
  }, [aviso]);
  const archivo = useRef<HTMLInputElement>(null);
  const [queImprimir, setQueImprimir] = useState<"todas" | "esta">("todas");
  const lista = estado.listas.includes(elegida) ? elegida : LISTA_POR_DEFECTO;
  const entradas = estado.entradas.filter((e) => e.lista === lista).sort((a, b) => b.anadido - a.anadido);
  const fecha = (ms: number) => (ms ? new Date(ms).toLocaleDateString(numberLocale(), { day: "numeric", month: "short", year: "numeric" }) : "—");

  // Las hojas para el staff: cada lista con jugadores, de diez en diez.
  const porAnadido = (a: EntradaDeSeguimiento, b: EntradaDeSeguimiento) => b.anadido - a.anadido;
  const hojas = (queImprimir === "esta" ? [lista] : estado.listas).flatMap((nombre) => {
    const suyas = estado.entradas.filter((e) => e.lista === nombre).sort(porAnadido);
    const partes = Math.ceil(suyas.length / POR_HOJA);
    return Array.from({ length: partes }, (_, parte) => ({
      nombre, total: suyas.length, parte: parte + 1, partes, desde: parte * POR_HOJA, entradas: suyas.slice(parte * POR_HOJA, (parte + 1) * POR_HOJA),
    }));
  });
  const hoy = new Date().toLocaleDateString(numberLocale(), { day: "numeric", month: "long", year: "numeric" });
  const nombreDeLista = (nombre: string) => (nombre === LISTA_POR_DEFECTO ? t(LISTA_POR_DEFECTO) : nombre);

  const crear = (evento: FormEvent) => {
    evento.preventDefault();
    const nombre = nueva.trim();
    if (!nombre) return;
    cambiarSeguimiento((actual) => crearLista(actual, nombre));
    setElegida(nombre.replace(/\s+/g, " "));
    setNueva("");
  };
  const exportarCopia = () => {
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" }));
    enlace.download = `seguimiento-${new Date().toISOString().slice(0, 10)}.json`;
    enlace.click();
    // Soltarlo en el acto puede cortar la descarga en Safari: se suelta después.
    window.setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
  };
  const importarCopia = async (fichero: File | undefined) => {
    if (!fichero) return;
    try {
      const copia = leerEstado(JSON.parse(await fichero.text()));
      if (!copia) { setAviso(t("Ese archivo no es una copia de seguimiento.")); return; }
      cambiarSeguimiento((actual) => juntar(actual, copia));
      setAviso(tf("Importados {n} jugadores; no se borró nada de lo que ya había.", { n: copia.entradas.length }));
    } catch {
      setAviso(t("No se pudo leer el archivo."));
    }
  };

  return <>
  <section className="seguimiento-page" data-hoja-vacia={estado.entradas.length ? undefined : ""}>
    <header>
      <div>
        <h2>{t("Los jugadores que sigues")}</h2>
        <p>{t("Márcalos con la estrella de la barra del jugador o del Ranking. Aquí se ordenan en listas, se anotan y se abren.")}</p>
        <EstadoDeSincronizacion sincro={sincro} />
      </div>
    </header>

    <div className="seguimiento-barra">
      {/* Botones con aria-pressed, como los del Ranking. Eran «pestañas»
          (role=tab) sin panel y sin flechas: el lector de pantalla prometía
          un manejo que el teclado no tenía. */}
      <div className="rank-tabs seguimiento-listas" role="group" aria-label={t("Listas")}>
        {estado.listas.map((nombre) => {
          const cuantos = estado.entradas.filter((e) => e.lista === nombre).length;
          return <button key={nombre} type="button" aria-pressed={nombre === lista} className={nombre === lista ? "on" : undefined} onClick={() => setElegida(nombre)}>
            {nombre === LISTA_POR_DEFECTO ? t(LISTA_POR_DEFECTO) : nombre}<small>{cuantos}</small>
          </button>;
        })}
      </div>
      <form className="seguimiento-nueva" onSubmit={crear}>
        <input name="nueva-lista" autoComplete="off" value={nueva} onChange={(evento) => setNueva(evento.target.value)} placeholder={t("Nueva lista…")} aria-label={t("Nombre de la nueva lista")} />
        <button type="submit" className="button secondary compact" disabled={!nueva.trim()}><Plus size={13} />{t("Crear")}</button>
      </form>
      <div className="seguimiento-acciones">
        {lista !== LISTA_POR_DEFECTO && (renombrando === null
          ? <button type="button" className="button secondary compact" onClick={() => setRenombrando(lista)}>{t("Renombrar")}</button>
          : <form className="seguimiento-nueva" onSubmit={(evento) => { evento.preventDefault(); cambiarSeguimiento((actual) => renombrarLista(actual, lista, renombrando)); setElegida(renombrando.trim().replace(/\s+/g, " ") || lista); setRenombrando(null); }}>
            <input name="nombre-de-la-lista" autoComplete="off" autoFocus value={renombrando} onChange={(evento) => setRenombrando(evento.target.value)} aria-label={t("Nuevo nombre de la lista")} />
            <button type="submit" className="button secondary compact">{t("Guardar")}</button>
            <button type="button" className="button secondary compact" onClick={() => setRenombrando(null)} aria-label={t("Cancelar")}><X size={13} /></button>
          </form>)}
        <BotonExportar nombre={[t("seguimiento"), lista]} cuantas={entradas.length}
          columnas={[t("Lista"), t("Jugador"), t("Equipo"), t("Posición"), t("Edad"), t("Ligas"), t("Período"), t("Índice"), t("Nota"), t("Añadido")]}
          filas={() => entradas.map((e) => [e.lista, e.nombre, e.equipo, e.posicion, e.edad, e.ligas.join(" · "), e.periodo, e.indice, e.nota, fecha(e.anadido)])} />
        {/* Lo de cada día a la vista (renombrar, exportar a CSV); copiar, importar
            y vaciar, que se usan poco y uno borra, en «Más». */}
        <MenuFlotante className="seguimiento-mas" etiqueta={t("Más opciones de la lista")} icono={<><MoreHorizontal size={15} /><span>{t("Más")}</span></>}>
          <FilaDeMenu onClick={exportarCopia}><ArrowDownToLine size={14} /><span>{t("Exportar copia")}</span></FilaDeMenu>
          <FilaDeMenu onClick={() => archivo.current?.click()}><Upload size={14} /><span>{t("Importar copia")}</span></FilaDeMenu>
          <FilaDeMenu peligro onClick={() => {
            if (!entradas.length && lista === LISTA_POR_DEFECTO) return;
            const pregunta = lista === LISTA_POR_DEFECTO
              ? tf("¿Vaciar «{l}»? Se quitan sus {n} jugadores.", { l: t(LISTA_POR_DEFECTO), n: entradas.length })
              : tf("¿Borrar la lista «{l}» y sus {n} jugadores?", { l: lista, n: entradas.length });
            if (window.confirm(pregunta)) { cambiarSeguimiento((actual) => borrarLista(actual, lista)); setElegida(LISTA_POR_DEFECTO); }
          }}><Trash size={14} /><span>{lista === LISTA_POR_DEFECTO ? t("Vaciar la lista") : t("Borrar la lista")}</span></FilaDeMenu>
        </MenuFlotante>
        <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(evento) => { void importarCopia(evento.target.files?.[0]); evento.target.value = ""; }} />
      </div>
      {onImprimir && <div className="seguimiento-imprimir">
        <span>{t("Hoja para el staff")}</span>
        <div className="rank-tabs" role="group" aria-label={t("Qué listas imprimir")}>
          {([["todas", t("Todas las listas")], ["esta", t("Solo esta lista")]] as const).map(([valor, texto]) => (
            <button key={valor} type="button" aria-pressed={queImprimir === valor} className={queImprimir === valor ? "on" : undefined} onClick={() => setQueImprimir(valor)}>{texto}</button>
          ))}
        </div>
        <button type="button" className="button secondary compact" disabled={!hojas.length} onClick={onImprimir}><Printer size={13} />{t("Imprimir / PDF")}</button>
        <small>{hojas.length ? tf("{n} hojas tamaño legal, con las notas completas.", { n: hojas.length }) : t("Nada que imprimir: esta lista está vacía.")}</small>
      </div>}
      {aviso && <p className="seguimiento-aviso" role="status">{aviso}</p>}
    </div>

    {entradas.length ? <ol className="seguimiento-lista">
      {entradas.map((e) => {
        const enLaBase = estaEnLaBase(e.clave);
        return <li key={`${e.lista}|${e.clave}`}>
          <div className="seguimiento-quien">
            <b><Escudo equipo={e.equipo} liga={e.ligas[0] ?? ""} tamano={18} respaldo />{e.nombre}
              {e.indice !== null && <span className="seguimiento-indice" title={tf("Índice al marcarlo ({p})", { p: e.periodo })}>{e.indice}</span>}</b>
            <small>{[e.equipo, e.posicion, e.edad ? tf("{n} años", { n: e.edad }) : "", e.ligas.join(" · ")].filter(Boolean).join(" · ")}</small>
            <small>{[e.periodo, tf("añadido {f}", { f: fecha(e.anadido) })].filter(Boolean).join(" · ")}</small>
          </div>
          <NotaDelJugador entrada={e} />
          <div className="seguimiento-fila-acciones">
            <button type="button" className="button secondary compact" disabled={!enLaBase} title={enLaBase ? undefined : t("No está en las bases cargadas: carga su liga para abrirle.")} onClick={() => onAbrir(e.clave)}>{t("Abrir ficha")}<ChevronRight size={13} /></button>
            <button type="button" className="button secondary compact" disabled={!enLaBase} onClick={() => onComparar(e.clave)}>{t("Buscar parecidos")}</button>
            {estado.listas.length > 1 && <select aria-label={tf("Mover a {p} a otra lista", { p: e.nombre })} value="" onChange={(evento) => { const a = evento.target.value; if (a) cambiarSeguimiento((actual) => mover(actual, e.clave, e.lista, a)); }}>
              <option value="">{t("Mover a…")}</option>
              {estado.listas.filter((l) => l !== e.lista).map((l) => <option key={l} value={l}>{l === LISTA_POR_DEFECTO ? t(LISTA_POR_DEFECTO) : l}</option>)}
            </select>}
            <button type="button" className="seguimiento-quitar" aria-label={tf("Quitar a {p} de la lista", { p: e.nombre })} title={t("Quitar de la lista")}
              onClick={() => quitarDelSeguimiento(e.clave, e.lista)}><X size={14} /></button>
          </div>
        </li>;
      })}
    </ol> : <p className="seguimiento-vacia">{t("Esta lista está vacía. Marca jugadores con la estrella de la barra del jugador o del Ranking.")}</p>}
  </section>

  {hojas.length > 0 && <div className="seguimiento-hojas">
    {hojas.map((hoja) => <div key={`${hoja.nombre}|${hoja.parte}`} className="legal-page-shell">
      <article className="scout-report jordhy-report seguimiento-hoja" style={estilo} data-oscuro={oscuro ? "" : undefined} aria-label={tf("Lista de seguimiento: {l}", { l: nombreDeLista(hoja.nombre) })}>
        <header className="seguimiento-hoja-cabecera">
          <span>{t("LISTA DE SEGUIMIENTO")}</span>
          <h2>{nombreDeLista(hoja.nombre)}</h2>
          <p>{[hoja.total === 1 ? t("1 jugador") : tf("{n} jugadores", { n: hoja.total }), hoy, hoja.partes > 1 ? tf("hoja {i} de {k}", { i: hoja.parte, k: hoja.partes }) : ""].filter(Boolean).join(" · ")}</p>
        </header>
        <ol className="seguimiento-hoja-lista">
          {hoja.entradas.map((e, i) => <li key={e.clave}>
            <span className="seguimiento-hoja-n">{String(hoja.desde + i + 1).padStart(2, "0")}</span>
            <div className="seguimiento-hoja-quien">
              <b><Escudo equipo={e.equipo} liga={e.ligas[0] ?? ""} tamano={18} respaldo alImprimir />{e.nombre}</b>
              <small>{[e.equipo, e.posicion, e.edad ? tf("{n} años", { n: e.edad }) : ""].filter(Boolean).join(" · ")}</small>
              {e.ligas.length > 0 && <small>{e.ligas.join(" · ")}</small>}
            </div>
            <div className="seguimiento-hoja-medida">
              <span>{t("Índice")}</span>
              <b>{e.indice ?? "—"}</b>
              <small>{e.periodo}</small>
              <small>{tf("añadido {f}", { f: fecha(e.anadido) })}</small>
            </div>
            <p className={e.nota.trim() ? "seguimiento-hoja-nota" : "seguimiento-hoja-nota vacia"}>{e.nota.trim() || t("Sin nota.")}</p>
          </li>)}
        </ol>
        <footer className="dossier-footer">
          <p>{t("El índice es el percentil medio de su radar contra los de su puesto, con las temporadas con que se le midió al añadirle a la lista: el período va debajo.")}</p>
          {firmas}
        </footer>
      </article>
    </div>)}
  </div>}
  </>;
}

/**
 * La nota de un jugador. Se escribe en un borrador de este campo y se guarda
 * al dejar de teclear un momento o al salir de él: guardarla en cada tecla
 * escribía la lista entera en el navegador y avisaba a toda la app (49 ms por
 * tecla, con retraso visible al escribir rápido).
 */
function NotaDelJugador({ entrada }: { entrada: EntradaDeSeguimiento }) {
  const { clave, lista, nota, nombre } = entrada;
  const [borrador, setBorrador] = useState<string | null>(null);
  const reloj = useRef<number | undefined>(undefined);
  const ultimo = useRef<string | null>(null);
  const guardar = (texto: string) => {
    window.clearTimeout(reloj.current);
    reloj.current = undefined;
    ultimo.current = null;
    cambiarSeguimiento((actual) => (actual.entradas.some((x) => x.clave === clave && x.lista === lista && x.nota !== texto) ? anotar(actual, clave, lista, texto) : actual));
  };
  // Si el campo desaparece con algo sin guardar (otra página, otra lista), se guarda.
  useEffect(() => {
    const pendiente = ultimo;
    const temporizador = reloj;
    return () => {
      window.clearTimeout(temporizador.current);
      const texto = pendiente.current;
      if (texto !== null) cambiarSeguimiento((actual) => (actual.entradas.some((x) => x.clave === clave && x.lista === lista && x.nota !== texto) ? anotar(actual, clave, lista, texto) : actual));
    };
  }, [clave, lista]);
  return <textarea name={`nota-${clave}`} value={borrador ?? nota} rows={2} placeholder={t("Tu nota: por qué, qué ver en vídeo, siguiente paso…")} aria-label={tf("Nota sobre {p}", { p: nombre })}
    onChange={(evento) => {
      const texto = evento.target.value;
      setBorrador(texto);
      ultimo.current = texto;
      window.clearTimeout(reloj.current);
      reloj.current = window.setTimeout(() => guardar(texto), 700);
    }}
    onBlur={() => { if (ultimo.current !== null) guardar(ultimo.current); setBorrador(null); }} />;
}

/** Dónde están las listas y si están al día con los otros computadores. */
function EstadoDeSincronizacion({ sincro }: { sincro: Sincronizacion }) {
  // El reloj avanza cada medio minuto; hasta el primer tic, "ahora mismo".
  const [ahora, setAhora] = useState(0);
  useEffect(() => {
    const reloj = window.setInterval(() => setAhora(Date.now()), 30_000);
    return () => window.clearInterval(reloj);
  }, []);
  const hace = (ms: number) => {
    const minutos = ahora > ms ? Math.round((ahora - ms) / 60_000) : 0;
    if (minutos < 1) return t("ahora mismo");
    const relativo = new Intl.RelativeTimeFormat(numberLocale(), { numeric: "auto" });
    return minutos < 60 ? relativo.format(-minutos, "minute") : relativo.format(-Math.round(minutos / 60), "hour");
  };
  const texto = sincro.fase === "sin-puente"
    ? t("Sin el servidor local se guardan solo en este navegador. Con él encendido se comparten por iCloud Drive con tus otros computadores; mientras tanto, exporta una copia.")
    : sincro.fase === "error"
      ? tf("No se pudieron sincronizar: {e}", { e: sincro.error })
      : sincro.fase === "esperando" || (sincro.fase === "sincronizando" && !sincro.donde)
        ? t("Sincronizando con tus otros computadores…")
        : sincro.compartida
          ? tf("Sincronizadas con tus otros computadores por {d}{c}.", { d: sincro.donde, c: sincro.fase === "sincronizando" ? ` · ${t("sincronizando…")}` : sincro.ultima ? ` · ${hace(sincro.ultima)}` : "" })
          : tf("Guardadas en este navegador y en {d}. Sin iCloud Drive no viajan a otros computadores: exporta una copia.", { d: sincro.donde });
  /* Lo que se anuncia es solo el cambio de estado, y aparte. Antes toda la
     línea era la región anunciada: con «hace N minutos» dentro se volvía a
     leer sola cada minuto, y con el botón dentro se leía también el botón. */
  /* Mientras sincroniza se mantiene lo último dicho: la vuelta de cada minuto
     no cambia el texto y no se vuelve a leer. Solo se oye un cambio de verdad. */
  const asentado = sincro.fase === "error" ? tf("No se pudieron sincronizar: {e}", { e: sincro.error })
    : sincro.fase === "al-dia" ? t("Listas al día.")
      : sincro.fase === "sin-puente" ? t("Listas guardadas solo en este navegador.") : null;
  const [anuncio, setAnuncio] = useState("");
  if (asentado !== null && asentado !== anuncio) setAnuncio(asentado);
  return <div className={`seguimiento-sincro ${sincro.fase}`}>
    <i aria-hidden="true" className="seguimiento-sincro-punto" />
    {texto}{" "}
    {sincro.fase !== "sincronizando" && sincro.fase !== "esperando" && <button type="button" className="seguimiento-sincro-boton" onClick={() => void sincronizarSeguimiento()}>{t("Sincronizar ahora")}</button>}
    <span className="solo-lector" role="status">{anuncio}</span>
  </div>;
}
