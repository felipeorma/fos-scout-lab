"use client";

import { useMemo, useState } from "react";
import { rankingDeCohorte } from "@/lib/ranking";
import { buildPlayerReport } from "@/lib/scouting";
import { repartirEnFilas } from "@/lib/overlap";
import { PERFILES_FILTRO } from "@/lib/perfiles";
import { t, tf } from "@/lib/i18n";
import { useBaseActiva } from "./BaseActiva";
import { Escudo } from "./Escudo";

/**
 * Overlap: tres métricas, una pista cada una, y los mejores de un puesto
 * colocados sobre ellas según su percentil. Sirve para ver de un vistazo
 * quién destaca en qué y quién coincide con quién: cuando dos jugadores caen
 * en el mismo tramo de una pista, sus marcadores se apilan.
 *
 * Los datos son los del ranking (mismo orden, mismos filtros de la barra
 * compartida); el percentil, el del informe de cada jugador contra su puesto.
 */

type Marca = "escudos" | "nombres" | "puntos";
type Aspecto = "color" | "rayado";

/** Los degradados de la referencia (azul→cian, ámbar→naranja, naranja). */
const PISTAS: Array<[string, string]> = [["#0078d8", "#18c8f0"], ["#f9a825", "#e46c24"], ["#ee7f2d", "#de561b"]];
const CUANTOS = [5, 8, 12] as const;

export function OverlapPage({ onSelectPlayer }: { onSelectPlayer?: (indice: number) => void }) {
  const [perfil, setPerfil] = useState("WING");
  const [cuantos, setCuantos] = useState<number>(8);
  const [marca, setMarca] = useState<Marca>("escudos");
  const [aspecto, setAspecto] = useState<Aspecto>("color");
  const [elegidas, setElegidas] = useState<string[]>([]);
  const { vista, filtros } = useBaseActiva();
  const { rows, pasaFiltros } = vista;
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
  const metricas = [0, 1, 2].map((i) => (elegidas[i] && disponibles.includes(elegidas[i]) ? elegidas[i] : disponibles[i])).filter(Boolean) as string[];

  const pistas = metricas.map((label, i) => {
    const puntos = informes.flatMap(({ fila, informe }) => {
      const m = informe?.metrics.find((x) => x.label === label);
      return m ? [{ indice: fila.indice, jugador: fila.jugador, equipo: fila.equipo, valor: m.value, percentil: m.percentile }] : [];
    });
    return { label, color: PISTAS[i % PISTAS.length], puntos: repartirEnFilas(puntos, marca === "nombres" ? 22 : 7) };
  });

  return (
    <section className="overlap" aria-label="Overlap">
      <header className="overlap-cabecera">
        <div>
          <h2>{t("Overlap")}</h2>
          <p>{tf("Los {n} mejores del puesto, colocados según su percentil en tres métricas.", { n: mejores.length })}</p>
        </div>
        <div className="overlap-controles">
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

      {!mejores.length || !metricas.length
        ? <p className="overlap-vacio" data-hoja-vacia>{t("Carga una base con jugadores de este puesto y minutos suficientes.")}</p>
        : <div className="overlap-pistas">
          {pistas.map((pista, i) => {
            const filas = Math.max(1, ...pista.puntos.map((p) => p.fila + 1));
            return (
              <div className="overlap-pista" key={`${i}-${pista.label}`} style={{ "--a": pista.color[0], "--b": pista.color[1], "--filas": filas } as React.CSSProperties}>
                <label className="overlap-metrica">
                  <i aria-hidden="true" />
                  <select value={pista.label} onChange={(e) => setElegidas((previas) => { const siguiente = [...metricas]; siguiente[i] = e.target.value; return siguiente.concat(previas.slice(siguiente.length)); })}>
                    {disponibles.map((label) => <option key={label} value={label}>{t(label)}</option>)}
                  </select>
                </label>
                <div className={`overlap-carril ${aspecto}`}>
                  <div className="overlap-regla" aria-hidden="true">{[0, 25, 50, 75, 100].map((n) => <span key={n} style={{ left: `${n}%` }}>{n}</span>)}</div>
                  {pista.puntos.map((p) => (
                    <button type="button" key={p.indice} className={`overlap-marca ${marca}`} style={{ left: `${p.percentil}%`, top: `calc(${p.fila} * var(--paso))` }}
                      title={`${p.jugador} · ${p.equipo} · P${p.percentil} (${p.valor})`} onClick={() => onSelectPlayer?.(p.indice)}>
                      {marca === "escudos" ? <Escudo equipo={p.equipo} tamano={22} respaldo /> : marca === "puntos" ? <i /> : <span>{p.jugador}</span>}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>}
    </section>
  );
}
