"use client";

import { useState } from "react";
import { numberLocale, t, tf } from "@/lib/i18n";
import { METRIC_SOURCE_COLORS } from "@/lib/similarityMetricGroups";
import { LOGOS_PLATAFORMA, LogoPlataforma } from "./LogosPlataforma";
import { useBaseActiva } from "./BaseActiva";
import { Check, ChevronRight, FileSpreadsheet, Merge, MoreHorizontal, Plus, Search, Sparkles, Trash, Upload } from "./Icons";
import { Interruptor } from "./Interruptor";
import { FilaDeMenu, MenuFlotante } from "./MenuFlotante";
import { EditorDeNombreDeBase } from "./EditorDeNombreDeBase";
import { nombreActual, type NombreDeBase } from "@/lib/nombresDeBase";

/**
 * La base activa: qué hay cargado y cómo cambiarlo.
 *
 * Cargar ligas estaba repartido en tres sitios que hacían cosas distintas —la
 * portada montaba una base nueva, "Conectar API" añadía una competición y
 * "Reemplazar archivos" sustituía todo— y ninguno enseñaba lo que ya había.
 * Para saber qué estabas mirando tenías que deducirlo de una barra de chips.
 * Aquí se ve el inventario y se sale a cualquiera de las tres acciones.
 */

export function DatosPage({
  cargando, onCargarTodo, onSubirArchivo, onConectarApi,
  onQuitarCompeticion, apagadas = [], onAlternarCompeticion,
  onCargarAnio, aniosDisponibles = [],
  conTemporadaAnterior = true, onTemporadaAnterior, onRenombrar,
}: {
  cargando?: boolean;
  onCargarTodo: () => void;
  onSubirArchivo: () => void;
  onConectarApi: () => void;
  /** Sacar una competición de la base. Recibe sus archivos: una liga son una
   *  o dos bases, la de StatsBomb y su capa de SkillCorner. */
  onQuitarCompeticion?: (archivos: string[]) => void;
  /** Archivos apagados: siguen descargados pero fuera del cruce. */
  apagadas?: string[];
  onAlternarCompeticion?: (archivos: string[], encender: boolean) => void;
  /** Traer una temporada entera y sumarla a lo que ya hay. */
  onCargarAnio?: (anio: string) => void;
  aniosDisponibles?: string[];
  /** Si al cargar entra también la temporada anterior de cada liga. */
  conTemporadaAnterior?: boolean;
  onTemporadaAnterior?: (encendida: boolean) => void;
  /** Poner liga y temporada a las bases subidas desde archivo (Wyscout). */
  onRenombrar?: (archivos: string[], nombre: NombreDeBase) => void;
}) {
  const { rows, competiciones, datasets, nombre } = useBaseActiva();

  const aniosDelFondo = [...new Set(competiciones.map((c) => c.anio).filter(Boolean))].sort();
  const plataformas = (["wyscout", "statsbomb", "skillcorner"] as const)
    .filter((p) => datasets.some((d) => (d.provider ?? "wyscout") === p));
  const [filtro, setFiltro] = useState("");
  const proveedorDe = (archivo: string) => (/^SkillCorner/i.test(archivo) ? "skillcorner"
    : /^StatsBomb/i.test(archivo) ? "statsbomb" : "wyscout") as "wyscout" | "statsbomb" | "skillcorner";

  return <section className="datos-page">
    <header>
      <h2>{t("Base activa")}</h2>
      <p>{t("Todo lo que se carga entra aquí, y todas las pestañas trabajan sobre esto mismo. Cargar ligas se hace en este sitio y en ninguno más.")}</p>
    </header>

    {rows.length > 0 ? <>
      {/* El resumen, en una tarjeta: las tres cifras con separadores y las
          plataformas al pie. Las cifras iban en el color del acento, igual que
          un botón, y no son algo que se pulse. */}
      <div className="datos-resumen">
        <div className="datos-cifras">
          <div className="datos-cifra"><b>{rows.length.toLocaleString(numberLocale())}</b><span>{t("jugadores")}</span></div>
          <div className="datos-cifra"><b>{competiciones.length || datasets.length}</b><span>{t("competiciones")}</span></div>
          <div className="datos-cifra"><b>{datasets.length}</b><span>{t("bases cruzadas")}</span></div>
        </div>
        <div className="datos-plataformas">
          {plataformas.map((p) => <span key={p} className={`datos-chip on ${p}`}>
            <LogoPlataforma plataforma={p} alto={12} conTexto={!LOGOS_PLATAFORMA[p].esLogotipo} />
            {!LOGOS_PLATAFORMA[p].esLogotipo && METRIC_SOURCE_COLORS[p].label}
          </span>)}
        </div>
      </div>

      {/* Los años: encender y apagar los que ya están, y pedir otro entero.
          Comparar a un jugador con su versión del año pasado necesita las dos
          temporadas dentro, y hasta ahora solo entraba la del curso. */}
      <section className="datos-seccion datos-anios">
        <h3 className="datos-lista-titulo">{t("Años")}</h3>
        <div className="datos-anios-fila">
          {aniosDelFondo.map((anio) => {
            const suyas = competiciones.filter((c) => c.anio === anio);
            const encendido = suyas.some((c) => !c.archivos.every((a) => apagadas.includes(a)));
            return <button key={anio} type="button"
              className={encendido ? "datos-anio on" : "datos-anio"}
              aria-pressed={encendido}
              disabled={!onAlternarCompeticion}
              title={encendido ? tf("Dejar fuera las competiciones de {anio}", { anio }) : tf("Usar las competiciones de {anio}", { anio })}
              onClick={() => onAlternarCompeticion?.(suyas.flatMap((c) => c.archivos), !encendido)}>
              {anio}<small>{suyas.length === 1 ? tf("{n} liga", { n: suyas.length }) : tf("{n} ligas", { n: suyas.length })}</small>
            </button>;
          })}
          {onCargarAnio && aniosDisponibles.filter((a) => !aniosDelFondo.includes(Number(a))).map((anio) => (
            <button key={anio} type="button" className="datos-anio nuevo" disabled={cargando}
              title={tf("Cargar todas las ligas de {anio} y sumarlas", { anio })}
              onClick={() => onCargarAnio(anio)}>
              <Plus size={13} />{anio}
            </button>
          ))}
        </div>
      </section>

      {/* Lo cargado, como una lista de Ajustes: logos, nombre y temporada a la
          izquierda; el interruptor, al final de la fila, donde iOS los pone.
          Era una tabla con "Quitar" en la última columna, un botón destructivo
          a un dedo del interruptor. Quitar pasa a un menú: se llega igual,
          pero no se pulsa sin querer. */}
      <section className="datos-seccion datos-lista">
        <h3 className="datos-lista-titulo">{tf("Lo que hay cargado · {nombre}", { nombre })}</h3>
        {/* Una fila por liga y sus temporadas como botones: la misma liga salía
            en dos filas (2025 y 2026), con 29 interruptores rojos en fila. */}
        {(() => {
          const normal = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          const porLiga = new Map<string, typeof competiciones>();
          for (const c of competiciones) porLiga.set(c.liga, [...(porLiga.get(c.liga) ?? []), c]);
          /* La búsqueda solo cuenta mientras se ve el buscador. Si quitabas
             ligas hasta quedar ocho o menos, el buscador se iba pero la
             búsqueda seguía puesta: ligas ocultas sin forma de volver a verlas. */
          const conBuscador = porLiga.size > 8;
          const buscado = conBuscador ? filtro.trim() : "";
          const ligas = [...porLiga.entries()].filter(([liga]) => !buscado || normal(liga).includes(normal(buscado)));
          return <>
            {conBuscador && <label className="datos-buscar">
              <Search size={14} aria-hidden="true" />
              <input type="search" name="buscar-liga" autoComplete="off" spellCheck={false} value={filtro} onChange={(evento) => setFiltro(evento.target.value)} placeholder={t("Buscar liga…")} aria-label={t("Buscar liga")} />
              <small>{tf("{n} ligas · {t} temporadas", { n: porLiga.size, t: competiciones.length })}</small>
            </label>}
            <ul className="datos-competiciones">
              {ligas.map(([liga, temporadas]) => {
                const archivos = temporadas.flatMap((c) => c.archivos);
                const algunaEncendida = temporadas.some((c) => !c.archivos.every((archivo) => apagadas.includes(archivo)));
                const fuentes = [...new Set(archivos.map((archivo) => METRIC_SOURCE_COLORS[proveedorDe(archivo)].label))].join(" + ");
                const unaDeArchivo = temporadas.length === 1 && onRenombrar && temporadas[0].archivos.every((archivo) => proveedorDe(archivo) === "wyscout") && datasets.some((d) => d.fileName === temporadas[0].archivos[0]);
                return <li key={liga} className={algunaEncendida ? "" : "apagada"}>
                  <span className="datos-origen">
                    {[...new Set(archivos.map(proveedorDe))].map((p) => <LogoPlataforma key={p} plataforma={p} alto={14} />)}
                  </span>
                  <span className="datos-competicion">
                    {/* Las de archivo se pueden nombrar: un Excel de Wyscout se
                        llama "Search results (3)", y eso es lo que salía como liga. */}
                    <b>{unaDeArchivo
                      ? <EditorDeNombreDeBase actual={nombreActual(datasets.find((d) => d.fileName === temporadas[0].archivos[0])!)} onGuardar={(nombre) => onRenombrar!(temporadas[0].archivos, nombre)}>{liga}</EditorDeNombreDeBase>
                      : liga}</b>
                    <small>{fuentes}</small>
                  </span>
                  <span className="datos-temporadas" role="group" aria-label={tf("Temporadas de {liga}", { liga })}>
                    {temporadas.map((c) => {
                      const encendida = !c.archivos.every((archivo) => apagadas.includes(archivo));
                      const etiqueta = c.anio ? String(c.anio) : t("Sin año");
                      return <button key={`${c.liga}-${c.anio}`} type="button" className={encendida ? "datos-temporada on" : "datos-temporada"}
                        aria-pressed={encendida} disabled={!onAlternarCompeticion}
                        title={encendida ? tf("Dejar {liga} {anio} fuera de los cálculos", { liga, anio: etiqueta }) : tf("Usar {liga} {anio} en los cálculos", { liga, anio: etiqueta })}
                        onClick={() => onAlternarCompeticion?.(c.archivos, !encendida)}>
                        {encendida && <Check size={12} aria-hidden="true" />}{etiqueta}
                      </button>;
                    })}
                  </span>
                  {onQuitarCompeticion && competiciones.length > 1 && <MenuFlotante
                    className="datos-mas"
                    etiqueta={tf("Más opciones de {liga}", { liga })}
                    icono={<MoreHorizontal size={16} />}>
                    {/* Quitar saca la liga del todo y volver a usarla obliga a
                        descargarla otra vez: se pregunta antes, como al vaciar
                        una lista de seguimiento. */}
                    {temporadas.map((c) => <FilaDeMenu key={`${c.liga}-${c.anio}`} peligro onClick={() => {
                      if (window.confirm(tf("¿Quitar {liga} {anio} de la base? Para volver a usarla habrá que descargarla otra vez.", { liga, anio: c.anio ? String(c.anio) : t("Sin año") }))) onQuitarCompeticion(c.archivos);
                    }}>
                      <Trash size={14} /><span>{temporadas.length > 1 ? tf("Quitar {anio} de la base", { anio: c.anio || t("Sin año") }) : t("Quitar de la base")}</span>
                    </FilaDeMenu>)}
                    {temporadas.length > 1 && <FilaDeMenu peligro onClick={() => {
                      if (window.confirm(tf("¿Quitar las {n} temporadas de {liga} de la base? Para volver a usarlas habrá que descargarlas otra vez.", { liga, n: temporadas.length }))) onQuitarCompeticion(archivos);
                    }}>
                      <Trash size={14} /><span>{t("Quitar todas sus temporadas")}</span>
                    </FilaDeMenu>}
                  </MenuFlotante>}
                </li>;
              })}
            </ul>
            {!ligas.length && <p className="datos-lista-ayuda">{tf("Ninguna liga cargada se llama «{q}».", { q: buscado })}</p>}
          </>;
        })()}
        <p className="datos-lista-ayuda">{t("Pulsar una temporada la deja fuera de los cálculos sin perderla: se vuelve a usar sin descargarla otra vez. Quitar (en «⋯») la saca del todo.")}</p>
      </section>
    </> : <p className="datos-vacio">{t("No hay nada cargado todavía. Elige una de las tres opciones de abajo.")}</p>}

    {/* Las tres formas de meter datos, como filas de una lista agrupada. Eran
        tres tarjetas grandes en rejilla, con el aspecto de una portada, en una
        pantalla que es de ajustes. La recomendada lleva la baldosa del acento. */}
    <section className="datos-seccion">
      <h3 className="datos-lista-titulo">{t("Añadir datos")}</h3>
      <div className="datos-acciones">
        <button type="button" className="datos-accion destacada" disabled={cargando} onClick={onCargarTodo}>
          <span className="datos-accion-icono"><Sparkles size={17} /></span>
          <span className="datos-accion-texto">
            <b>{t("Cargar todas las ligas")}</b>
            <small>{conTemporadaAnterior
              ? t("Todas las competiciones de la temporada en curso y de la anterior, con los datos físicos de SkillCorner encima donde existan. Reemplaza lo que haya.")
              : t("Todas las competiciones de la temporada en curso, con los datos físicos de SkillCorner encima donde existan. Reemplaza lo que haya.")}</small>
          </span>
          <ChevronRight size={14} className="datos-accion-galon" />
        </button>
        <button type="button" className="datos-accion" disabled={cargando} onClick={onConectarApi}>
          <span className="datos-accion-icono"><Merge size={17} /></span>
          <span className="datos-accion-texto">
            <b>{t("Añadir una competición")}</b>
            <small>{t("Una liga y una temporada concretas de StatsBomb o SkillCorner, encima de lo que ya tienes o como base nueva.")}</small>
          </span>
          <ChevronRight size={14} className="datos-accion-galon" />
        </button>
        <button type="button" className="datos-accion" disabled={cargando} onClick={onSubirArchivo}>
          <span className="datos-accion-icono"><FileSpreadsheet size={17} /></span>
          <span className="datos-accion-texto">
            <b>{t("Subir archivos de Wyscout")}</b>
            <small>{t("Para las ligas que no están en la API. Puedes elegir varios y se combinan solos.")}</small>
          </span>
          <ChevronRight size={14} className="datos-accion-galon" />
        </button>
      </div>
      {/* La ficha mide al jugador con sus dos últimas temporadas: en abril, con
          cinco jornadas, la temporada en curso sola dice muy poco. Se puede
          apagar para trabajar solo con la actual. */}
      {onTemporadaAnterior && <div className="datos-preferencia">
        <span>
          <b>{t("Incluir la temporada anterior")}</b>
          <small>{t("Al cargar ligas de la API entra también la temporada anterior, y la ficha mide a cada jugador con las dos. Con Wyscout, sube los dos archivos a la vez con el año en el nombre (CPL 2025.xlsx, CPL 2026.xlsx).")}</small>
        </span>
        <Interruptor activo={conTemporadaAnterior} onCambio={onTemporadaAnterior} titulo={t("Incluir la temporada anterior")} />
      </div>}
    </section>

    {cargando && <p className="datos-cargando" role="status"><Upload size={13} /> {t("Cargando…")}</p>}
  </section>;
}
