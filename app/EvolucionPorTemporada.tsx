"use client";

import { useState } from "react";
import { useBaseActiva } from "./BaseActiva";
import { cruzarEnSegundoPlano } from "@/lib/cruceEnSegundoPlano";
import { origenPorFila } from "@/lib/procedencia";
import { rankingDeCohorte } from "@/lib/ranking";
import { numberLocale, t, tf } from "@/lib/i18n";
import type { DataRow } from "@/lib/scouting";

/** Las temporadas que se miran como mucho, de la más reciente hacia atrás. */
const TEMPORADAS_COMO_MUCHO = 5;

type Punto = {
  anio: number;
  liga: string;
  equipo: string;
  minutos: number;
  /** Su puesto en su grupo (mismo puesto, su liga y temporada) y de cuántos; null si no llega a los minutos. */
  puesto: number | null;
  de: number;
  indice: number | null;
};

const claveDeFila = (fila: DataRow | undefined) => `${String(fila?.Player ?? "")}|${String(fila?.["Birth date"] ?? "")}`;
// Lo ya calculado, por jugador, puesto y mínimo de minutos: volver a su ficha no lo repite.
const calculados = new Map<string, Punto[]>();

/**
 * Su puesto en su grupo, temporada a temporada: la misma cuenta que el
 * Ranking (su puesto, su liga y su temporada, con el mínimo de minutos),
 * rehecha con cada temporada cargada por separado.
 *
 * Cada temporada es un cruce entero de sus bases más un ranking, unos
 * segundos en total: por eso se calcula al pedirlo y no al abrir la ficha.
 * Va debajo de la hoja, solo en pantalla.
 *
 * El dibujo pone arriba al primero de su grupo. Como los grupos no miden lo
 * mismo (3º de 42 no es 3º de 12), la altura es el puesto relativo y cada
 * punto lleva escrito el puesto real.
 */
export function EvolucionPorTemporada({ fila, nombre, cohorte, minutosMin }: {
  fila: DataRow | undefined;
  nombre: string;
  cohorte: string;
  minutosMin: number;
}) {
  const { datasets, competiciones } = useBaseActiva();
  const clave = `${claveDeFila(fila)}|${cohorte}|${minutosMin}`;
  const [estado, setEstado] = useState<{ clave: string; puntos: Punto[] | null; calculando: boolean; error: string }>({ clave: "", puntos: null, calculando: false, error: "" });
  const vigente = estado.clave === clave ? estado : { clave, puntos: calculados.get(clave) ?? null, calculando: false, error: "" };

  const calcular = async () => {
    setEstado({ clave, puntos: null, calculando: true, error: "" });
    try {
      const anios = [...new Set(datasets.map((base) => base.season))].filter(Number.isFinite).sort((a, b) => b - a).slice(0, TEMPORADAS_COMO_MUCHO);
      const puntos: Punto[] = [];
      for (const anio of anios) {
        const { rows } = await cruzarEnSegundoPlano(datasets.filter((base) => base.season === anio));
        const suya = rows.findIndex((otra) => claveDeFila(otra) === claveDeFila(fila));
        if (suya < 0) continue;
        const origen = origenPorFila(rows, competiciones);
        const ranking = rankingDeCohorte(rows, cohorte, minutosMin, { porLiga: { clavesPorFila: origen.map((o) => o.claves) } });
        const susClaves = origen[suya]?.claves ?? [];
        const delGrupo = ranking.filter((otra) => (origen[otra.indice]?.claves ?? []).some((c) => susClaves.includes(c))).sort((a, b) => b.puntuacion - a.puntuacion);
        const puesto = delGrupo.findIndex((otra) => otra.indice === suya);
        puntos.push({
          anio,
          liga: (origen[suya]?.ligas ?? []).join(" + "),
          equipo: String(rows[suya]?.Team ?? ""),
          minutos: Number(rows[suya]?.["Minutes played"]) || 0,
          puesto: puesto >= 0 ? puesto + 1 : null,
          de: delGrupo.length,
          indice: puesto >= 0 ? Math.round(delGrupo[puesto].puntuacion) : null,
        });
        // Un respiro entre temporadas para que la página siga respondiendo.
        await new Promise((listo) => setTimeout(listo, 0));
      }
      puntos.sort((a, b) => a.anio - b.anio);
      calculados.set(clave, puntos);
      setEstado({ clave, puntos, calculando: false, error: "" });
    } catch (error) {
      setEstado({ clave, puntos: null, calculando: false, error: error instanceof Error ? error.message : String(error) });
    }
  };

  const puntos = vigente.puntos;
  const conPuesto = puntos?.filter((p) => p.puesto !== null) ?? [];
  return <section className="evolucion-temporadas" aria-labelledby="evolucion-titulo">
    <header>
      <h3 id="evolucion-titulo">{t("Su puesto en su grupo, temporada a temporada")}</h3>
      <p>{tf("Como en el Ranking: frente a los de su puesto en su liga y temporada, con al menos {m} minutos.", { m: minutosMin })}</p>
    </header>
    {!puntos && <div className="evolucion-accion">
      <button type="button" className="button secondary compact" onClick={calcular} disabled={vigente.calculando}>
        {vigente.calculando ? t("Calculando cada temporada…") : t("Calcular su evolución")}
      </button>
      <span>{t("Rehace cada temporada cargada por separado: tarda unos segundos.")}</span>
      {vigente.error && <span className="evolucion-error" role="alert">{tf("No se pudo calcular: {e}", { e: vigente.error })}</span>}
    </div>}
    {puntos && puntos.length < 2 && <p className="evolucion-vacio">{puntos.length
      ? tf("Solo hay una temporada de {n} en las bases cargadas: carga otra en Base activa para ver cómo cambia.", { n: nombre })
      : tf("{n} no aparece en las bases cargadas con temporada.", { n: nombre })}</p>}
    {puntos && puntos.length >= 2 && <GraficoDeEvolucion puntos={puntos} />}
    {puntos && puntos.length >= 2 && conPuesto.length < puntos.length && <p className="evolucion-vacio">{tf("Las temporadas sin puesto no llegan a {m} minutos: no entran en su grupo.", { m: minutosMin })}</p>}
  </section>;
}

function GraficoDeEvolucion({ puntos }: { puntos: Punto[] }) {
  const ancho = 1000;
  const arriba = 46;
  const abajo = 64;
  const alto = 250;
  const x = (i: number) => ((i + 0.5) / puntos.length) * ancho;
  // Arriba el primero; la altura es el puesto relativo dentro de su grupo.
  const y = (p: Punto) => arriba + (p.de > 1 && p.puesto !== null ? (p.puesto - 1) / (p.de - 1) : 0) * (alto - arriba - abajo);
  const conPuesto = puntos.map((p, i) => ({ p, i })).filter(({ p }) => p.puesto !== null);
  const linea = conPuesto.map(({ p, i }, k) => `${k ? "L" : "M"}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join(" ");
  const cifra = (n: number) => n.toLocaleString(numberLocale());
  return <figure className="evolucion-grafico">
    <svg viewBox={`0 0 ${ancho} ${alto}`} role="img" fontFamily="inherit"
      aria-label={puntos.map((p) => (p.puesto !== null ? tf("{a}: {p}º de {n}, índice {i}", { a: p.anio, p: p.puesto, n: p.de, i: p.indice ?? "—" }) : tf("{a}: sin puesto", { a: p.anio }))).join(". ")}>
      <line className="evolucion-tope" x1={0} x2={ancho} y1={arriba} y2={arriba} />
      <text className="evolucion-eje" x={0} y={arriba - 10}>{t("1º de su grupo")}</text>
      <line className="evolucion-tope" x1={0} x2={ancho} y1={alto - abajo} y2={alto - abajo} />
      <text className="evolucion-eje" x={0} y={alto - abajo + 22}>{t("último")}</text>
      <path className="evolucion-linea" d={linea} />
      {puntos.map((p, i) => <g key={p.anio}>
        {p.puesto !== null ? <>
          <circle cx={x(i)} cy={y(p)} r={8} />
          <text className="evolucion-puesto" x={x(i)} y={y(p) - 18} textAnchor="middle">{tf("{p}º de {n}", { p: p.puesto, n: p.de })}</text>
        </> : <text className="evolucion-sin" x={x(i)} y={arriba + (alto - arriba - abajo) / 2} textAnchor="middle">{t("sin puesto")}</text>}
        <text className="evolucion-anio" x={x(i)} y={alto - 26} textAnchor="middle">{p.anio}</text>
        <text className="evolucion-detalle" x={x(i)} y={alto - 6} textAnchor="middle">
          {[p.indice !== null ? tf("índice {i}", { i: p.indice }) : "", p.equipo, p.minutos ? `${cifra(p.minutos)}′` : ""].filter(Boolean).join(", ")}
        </text>
      </g>)}
    </svg>
  </figure>;
}
