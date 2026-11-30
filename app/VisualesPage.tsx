"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { rankingDeCohorte } from "@/lib/ranking";
import { buildPlayerReport } from "@/lib/scouting";
import { PERFILES_FILTRO } from "@/lib/perfiles";
import { repartirEnFilas } from "@/lib/overlap";
import { t, tf } from "@/lib/i18n";
import { useBaseActiva } from "./BaseActiva";
import { Escudo } from "./Escudo";

/**
 * Visuales: el hub de gráficos de scouting. Cuatro vistas sobre los mejores
 * de un puesto (mismo orden y mismos filtros que el ranking):
 *
 *  - Overlap: tres métricas, una pista cada una, jugadores colocados por percentil.
 *  - Barras: una métrica, los jugadores ordenados.
 *  - Dispersión: dos métricas, un jugador por punto, con los cuadrantes de la mediana.
 *  - Mapa de calor: jugadores contra métricas, cada celda teñida por su percentil.
 *
 * Comparten puesto, cantidad, marca (escudos, nombres o puntos) y aspecto
 * (color o rayado). El percentil es el del informe de cada jugador contra su puesto.
 */

type Vista = "overlap" | "barras" | "dispersion" | "calor";
type Marca = "escudos" | "nombres" | "puntos";
type Aspecto = "color" | "rayado";
type Punto = { indice: number; jugador: string; equipo: string; valor: number; percentil: number };

/** Los degradados de la referencia (azul→cian, ámbar→naranja, naranja). */
const PISTAS: Array<[string, string]> = [["#0078d8", "#18c8f0"], ["#f9a825", "#e46c24"], ["#ee7f2d", "#de561b"]];
const CUANTOS = [5, 8, 12, 20] as const;
const VISTAS: Array<{ id: Vista; titulo: string; detalle: string }> = [
  { id: "overlap", titulo: "Overlap", detalle: "Tres métricas, tres pistas" },
  { id: "barras", titulo: "Barras", detalle: "Una métrica, ordenados" },
  { id: "dispersion", titulo: "Dispersión", detalle: "Dos métricas, un punto cada uno" },
  { id: "calor", titulo: "Mapa de calor", detalle: "Jugadores contra métricas" },
];

const estilo = (vars: Record<string, string | number>) => vars as CSSProperties;

/** La marca de un jugador: su escudo, su nombre o un punto. Se comparte entre vistas. */
function Marcador({ p, marca, tono, onSelect, estiloExtra }: { p: Punto; marca: Marca; tono: [string, string]; onSelect?: (i: number) => void; estiloExtra?: CSSProperties }) {
  return (
    <button type="button" className={`vis-marca ${marca}`} style={{ ...estilo({ "--a": tono[0], "--b": tono[1] }), ...estiloExtra }}
      title={`${p.jugador} · ${p.equipo} · P${p.percentil} (${p.valor})`} onClick={() => onSelect?.(p.indice)}>
      {marca === "escudos" ? <Escudo equipo={p.equipo} tamano={22} respaldo /> : marca === "puntos" ? <i /> : <span>{p.jugador}</span>}
    </button>
  );
}

export function VisualesPage({ onSelectPlayer }: { onSelectPlayer?: (indice: number) => void }) {
  const [vista, setVista] = useState<Vista>("overlap");
  const [perfil, setPerfil] = useState("WING");
  const [cuantos, setCuantos] = useState<number>(8);
  const [marca, setMarca] = useState<Marca>("escudos");
  const [aspecto, setAspecto] = useState<Aspecto>("color");
  const [elegidas, setElegidas] = useState<string[]>([]);
  const { vista: periodo, filtros } = useBaseActiva();
  const { rows, pasaFiltros } = periodo;
  const minutosMin = filtros.minutosMin;

  const mejores = useMemo(
    () => rankingDeCohorte(rows, perfil, minutosMin).filter((fila) => pasaFiltros(fila.indice)).slice(0, cuantos),
    [rows, perfil, minutosMin, pasaFiltros, cuantos],
  );
  const informes = useMemo(
    () => mejores.map((fila) => ({ fila, informe: buildPlayerReport(rows, fila.indice, minutosMin, perfil === "DWING" ? "DWING" : "AUTO", null, {}) })),
    [mejores, rows, minutosMin, perfil],
  );
  const disponibles = useMemo(() => {
    const vistas = new Map<string, number>();
    for (const { informe } of informes) for (const m of informe?.metrics ?? []) vistas.set(m.label, (vistas.get(m.label) ?? 0) + 1);
    return [...vistas.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
  }, [informes]);

  /** Las métricas elegidas en cada ranura; las que no se han tocado toman las primeras disponibles. */
  const ranura = (i: number) => (elegidas[i] && disponibles.includes(elegidas[i]) ? elegidas[i] : disponibles[i]);
  const elegir = (i: number, label: string) => setElegidas((previas) => { const siguiente = [0, 1, 2].map((n) => previas[n] ?? ""); siguiente[i] = label; return siguiente; });
  const puntosDe = (label: string | undefined): Punto[] => !label ? [] : informes.flatMap(({ fila, informe }) => {
    const m = informe?.metrics.find((x) => x.label === label);
    return m ? [{ indice: fila.indice, jugador: fila.jugador, equipo: fila.equipo, valor: m.value, percentil: m.percentile }] : [];
  });

  const selector = (i: number, etiqueta?: string) => (
    <label className="vis-metrica">
      {etiqueta && <span>{etiqueta}</span>}
      <i style={estilo({ "--a": PISTAS[i % 3][0], "--b": PISTAS[i % 3][1] })} aria-hidden="true" />
      <select value={ranura(i) ?? ""} onChange={(e) => elegir(i, e.target.value)}>{disponibles.map((label) => <option key={label} value={label}>{t(label)}</option>)}</select>
    </label>
  );

  const vacio = !mejores.length || !disponibles.length;

  return (
    <section className="vis" aria-label={t("Visuales")}>
      <header className="vis-cabecera">
        <div>
          <h2>{t("Visuales")}</h2>
          <p>{tf("Los {n} mejores del puesto, vistos de cuatro formas.", { n: mejores.length })}</p>
        </div>
        <div className="vis-controles">
          <label><span>{t("Puesto")}</span>
            <select value={perfil} onChange={(e) => setPerfil(e.target.value)}>{PERFILES_FILTRO.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
          <label><span>{t("Jugadores")}</span>
            <select value={cuantos} onChange={(e) => setCuantos(Number(e.target.value))}>{CUANTOS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label><span>{t("Marca")}</span>
            <select value={marca} onChange={(e) => setMarca(e.target.value as Marca)}><option value="escudos">{t("Escudos")}</option><option value="nombres">{t("Nombres")}</option><option value="puntos">{t("Puntos")}</option></select></label>
          <label><span>{t("Aspecto")}</span>
            <select value={aspecto} onChange={(e) => setAspecto(e.target.value as Aspecto)}><option value="color">{t("Color")}</option><option value="rayado">{t("Rayado")}</option></select></label>
        </div>
      </header>

      <nav className="vis-galeria" role="tablist" aria-label={t("Visuales")}>
        {VISTAS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={vista === v.id} className={vista === v.id ? "activa" : undefined} onClick={() => setVista(v.id)}>
            <b>{t(v.titulo)}</b><small>{t(v.detalle)}</small>
          </button>
        ))}
      </nav>

      {vacio ? <p className="vis-vacio" data-hoja-vacia>{t("Carga una base con jugadores de este puesto y minutos suficientes.")}</p> : (
        <>
          {vista === "overlap" && <div className="vis-pistas">{[0, 1, 2].map((i) => {
            const tono = PISTAS[i % 3];
            const puntos = repartirEnFilas(puntosDe(ranura(i)), marca === "nombres" ? 22 : 7);
            const filas = Math.max(1, ...puntos.map((p) => p.fila + 1));
            return (
              <div className="vis-pista" key={i} style={estilo({ "--a": tono[0], "--b": tono[1], "--filas": filas })}>
                {selector(i)}
                <div className={`vis-carril ${aspecto}`}>
                  <div className="vis-regla" aria-hidden="true">{[0, 25, 50, 75, 100].map((n) => <span key={n} style={{ left: `${n}%` }}>{n}</span>)}</div>
                  {puntos.map((p) => <Marcador key={p.indice} p={p} marca={marca} tono={tono} onSelect={onSelectPlayer} estiloExtra={{ left: `${p.percentil}%`, top: `calc(${p.fila} * var(--paso))` }} />)}
                </div>
              </div>
            );
          })}</div>}

          {vista === "barras" && (() => {
            const tono = PISTAS[0];
            const filas = puntosDe(ranura(0)).sort((a, b) => b.percentil - a.percentil);
            return (
              <div className="vis-barras" style={estilo({ "--a": tono[0], "--b": tono[1] })}>
                {selector(0)}
                <ol>{filas.map((p, k) => (
                  <li key={p.indice}>
                    <span className="vis-puesto">{k + 1}</span>
                    <button type="button" className="vis-jugador" onClick={() => onSelectPlayer?.(p.indice)}><Escudo equipo={p.equipo} tamano={20} respaldo /><b>{p.jugador}</b><small>{p.equipo}</small></button>
                    <div className={`vis-pista-barra ${aspecto}`}><em style={{ width: `${Math.max(p.percentil, 2)}%` }} /></div>
                    <span className="vis-cifra">{p.valor}<small>P{p.percentil}</small></span>
                  </li>
                ))}</ol>
              </div>
            );
          })()}

          {vista === "dispersion" && (() => {
            const px = puntosDe(ranura(0));
            const py = puntosDe(ranura(1));
            const conjunto = px.flatMap((a) => { const b = py.find((q) => q.indice === a.indice); return b ? [{ ...a, y: b.percentil, valorY: b.valor }] : []; });
            return (
              <div className="vis-dispersion">
                <div className="vis-ejes">{selector(0, t("Eje X"))}{selector(1, t("Eje Y"))}</div>
                <div className={`vis-lienzo ${aspecto}`}>
                  <span className="vis-cuadrante q1">{t("Alto en las dos")}</span><span className="vis-cuadrante q2">{t("Alto en Y")}</span>
                  <span className="vis-cuadrante q3">{t("Bajo en las dos")}</span><span className="vis-cuadrante q4">{t("Alto en X")}</span>
                  <i className="vis-mediana-x" aria-hidden="true" /><i className="vis-mediana-y" aria-hidden="true" />
                  {conjunto.map((p) => <Marcador key={p.indice} p={p} marca={marca} tono={PISTAS[0]} onSelect={onSelectPlayer} estiloExtra={{ left: `${p.percentil}%`, top: `${100 - p.y}%` }} />)}
                </div>
                <div className="vis-eje-x" aria-hidden="true"><span>0</span><span>{ranura(0)}</span><span>100</span></div>
              </div>
            );
          })()}

          {vista === "calor" && (() => {
            const columnas = disponibles.slice(0, 8);
            return (
              <div className="vis-calor-envoltorio">
                <table className="vis-calor">
                  <thead><tr><th>{t("Jugador")}</th>{columnas.map((c) => <th key={c}><span>{t(c)}</span></th>)}</tr></thead>
                  <tbody>{informes.map(({ fila, informe }) => (
                    <tr key={fila.indice}>
                      <th scope="row"><button type="button" className="vis-jugador" onClick={() => onSelectPlayer?.(fila.indice)}><Escudo equipo={fila.equipo} tamano={18} respaldo /><b>{fila.jugador}</b></button></th>
                      {columnas.map((c) => {
                        const m = informe?.metrics.find((x) => x.label === c);
                        return <td key={c} style={m ? estilo({ "--p": m.percentile }) : undefined} data-vacio={m ? undefined : ""} title={m ? `${m.value} · P${m.percentile}` : ""}>{m ? m.percentile : "–"}</td>;
                      })}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            );
          })()}
        </>
      )}
    </section>
  );
}
