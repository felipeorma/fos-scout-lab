"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { numberLocale, t, tf } from "@/lib/i18n";
import { cohortOf, type DataRow, type PlayerReport } from "@/lib/scouting";
import { cohortLabel } from "./estudio/datos";
import { indicesDeLaForma, medirLaForma, nivelDelRival } from "@/lib/formaReciente";
import { conSigno, PUNTOS_POR_XGD } from "@/lib/fuerzaDelClub";
import type { ApiCompetition } from "@/lib/remoteData";
import { similarityMetricGroup } from "@/lib/similarityMetricGroups";
import { FilaDeMetrica, FranjaDeCifras, tonosDeColor } from "./KitNight";
import { sinSufijoDeProveedor, unSoloProveedor } from "@/lib/proveedor";
import { useFormaDelJugador } from "./useFormaDelJugador";
import { moverEnRadios, tabDeRadio } from "./useFoco";
import { Escudo } from "./Escudo";

const VENTANAS = [3, 5, 10] as const;
/** Las cohortes que son variantes del mismo puesto (pivote / interior, extremo / extremo directo). */
const familia = (cohorte: string) => ({ DMF: "MID", B2B: "MID", DWING: "WING" } as Record<string, string>)[cohorte] ?? cohorte;
/** Por debajo, la forma es una señal y no un nivel: se avisa. */
const MINUTOS_PARA_FIARSE = 450;
/** Por debajo de esta diferencia de xG por partido, sus rivales son los de un calendario normal. */
const RIVALES_COMO_SIEMPRE = 0.15;

/**
 * La forma reciente: sus últimos 3, 5 o 10 partidos con su club, medidos
 * contra la misma cohorte que la temporada (lib/formaReciente). La barra es
 * su percentil en esos partidos; la marca, el de la temporada; el chip, la
 * diferencia. Sirve para ver si viene subiendo o bajando antes de un
 * informe, no para sustituir a la temporada: con pocos minutos, cualquier
 * número se mueve mucho, y se dice.
 *
 * Es una hoja del informe, como la ficha: mismo ancho, mismo tema y su
 * propia página Legal en el PDF, justo detrás de la ficha. Mientras no hay
 * datos (bajando, error, sin partidos) la hoja se marca vacía y no se
 * imprime.
 */
export function FormaReciente({ informe, filas, indice, minutosMin, elegidas, porLiga, fuente, conMedia = false, estilo, oscuro = false, notaDeDatos, firmas }: {
  informe: PlayerReport;
  filas: DataRow[];
  indice: number;
  minutosMin: number;
  elegidas?: string[];
  porLiga?: { clavesPorFila: string[][] };
  /** De dónde sacar sus partidos: su liga y temporada en StatsBomb, su club y su nombre. */
  fuente: { competicion: ApiCompetition; equipo: string; jugador: string };
  /** Si la ficha se mide con la media de varias temporadas: la marca lo dice. */
  conMedia?: boolean;
  /** El tema del informe (los mismos colores que la ficha). */
  estilo?: CSSProperties;
  oscuro?: boolean;
  /** La línea de procedencia de los datos, la misma del pie de la ficha. */
  notaDeDatos?: string;
  /** Autor y destinatario, como en el pie de la ficha. */
  firmas?: ReactNode;
}) {
  const [ventana, setVentana] = useState<number>(5);
  // El partido bajo el ratón: se marca a la vez en su columna y en su punto del índice.
  const [activo, setActivo] = useState<number | null>(null);
  // Sus partidos y la fuerza de cada rival (la misma de la fuerza del club):
  // no es lo mismo rendir ante el primero que ante el último.
  const { cargando, error, forma, frente } = useFormaDelJugador(fuente, ventana);
  const comparacion = useMemo(
    () => (forma?.partidos.length ? medirLaForma(filas, indice, minutosMin, informe.cohort, elegidas, porLiga, informe.metrics, forma.fila) : null),
    [forma, filas, indice, minutosMin, informe, elegidas, porLiga],
  );

  // En qué puesto jugó: el de más minutos en la ventana, en cuántos partidos
  // fue su puesto principal y si cae fuera del grupo con que se le mide.
  const puesto = useMemo(() => {
    const partidos = forma?.partidos ?? [];
    const minutosPorPuesto = new Map<string, number>();
    for (const partido of partidos) for (const p of partido.puestos ?? []) minutosPorPuesto.set(p.puesto, (minutosPorPuesto.get(p.puesto) ?? 0) + p.minutos);
    const principal = [...minutosPorPuesto.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!principal) return null;
    return {
      principal,
      partidos: partidos.filter((partido) => partido.puestos?.[0]?.puesto === principal).length,
      fuera: familia(cohortOf(principal)) !== familia(informe.cohort),
    };
  }, [forma, informe.cohort]);
  const indices = comparacion ? indicesDeLaForma(comparacion.cambios) : null;
  // El índice de cada partido: el mismo cálculo con la fila de ese partido sola.
  const indicePorPartido = useMemo(() => {
    if (!forma?.partidos.length || !comparacion) return null;
    const valores = forma.partidos.map((p) => {
      if (!p.fila || !Object.keys(p.fila).length) return null;
      const medida = medirLaForma(filas, indice, minutosMin, informe.cohort, elegidas, porLiga, informe.metrics, p.fila);
      const media = medida ? indicesDeLaForma(medida.cambios) : null;
      return media ? Math.round(media.reciente) : null;
    });
    return valores.filter((valor) => valor !== null).length >= 2 ? valores : null;
  }, [forma, comparacion, filas, indice, minutosMin, informe, elegidas, porLiga]);
  // De más antiguo a más reciente, de izquierda a derecha, como se lee el tiempo.
  const enOrden = useMemo(() => (forma?.partidos ?? []).map((p, i) => ({ p, i })).sort((a, b) => a.p.fecha.localeCompare(b.p.fecha)), [forma]);
  // Bajo «Ajustado por rival»: cuánto se movió y por qué, en corto.
  const rivales = !frente ? "" : frente.diferencia >= RIVALES_COMO_SIEMPRE ? t("más duros")
    : frente.diferencia <= -RIVALES_COMO_SIEMPRE ? t("más flojos") : t("normales");
  const textoDePuestos = (puestos: Array<{ puesto: string; minutos: number }> = []) =>
    (puestos.length > 1 ? puestos.map((p) => `${p.puesto} ${p.minutos}′`).join(" · ") : puestos[0]?.puesto ?? "");

  const fecha = (texto: string) => (texto ? new Date(`${texto}T12:00:00`).toLocaleDateString(numberLocale(), { day: "numeric", month: "short" }) : "");
  const sube = comparacion?.cambios.filter((c) => c.cambio >= 10).length ?? 0;
  const baja = comparacion?.cambios.filter((c) => c.cambio <= -10).length ?? 0;
  const conDatos = Boolean(forma && forma.partidos.length > 0 && comparacion);

  const unaFuente = unSoloProveedor(informe.metrics);
  return <div className="legal-page-shell">
    <article className="scout-report jordhy-report forma-hoja" style={estilo} data-oscuro={oscuro ? "" : undefined}
      data-hoja-vacia={conDatos ? undefined : ""} aria-label={t("Forma reciente")}>
      <header className="forma-hoja-cabecera">
        <div>
          <span>{t("Forma reciente")}</span>
          <h2>{fuente.jugador}</h2>
          <p>{tf("Sus últimos {n} partidos con {e}", { n: ventana, e: fuente.equipo })}</p>
        </div>
        <div className="rank-tabs forma-ventanas" role="radiogroup" aria-label={t("Cuántos partidos")} onKeyDown={moverEnRadios}>
          {VENTANAS.map((n, i) => <button key={n} type="button" role="radio" aria-checked={ventana === n} tabIndex={tabDeRadio(ventana === n, i === 0, VENTANAS.some((v) => v === ventana))} className={ventana === n ? "on" : undefined} onClick={() => setVentana(n)}>{tf("Últimos {n}", { n })}</button>)}
        </div>
      </header>

      <div className="forma-hoja-cuerpo">
        {cargando && <p className="forma-nota" aria-live="polite">{t("Bajando sus partidos de StatsBomb… la primera vez tarda unos segundos por partido.")}</p>}
        {error && <p className="forma-nota aviso">{tf("No se pudo leer su forma: {e}", { e: error })}</p>}
        {forma && !forma.partidos.length && <p className="forma-nota">{tf("No aparece en los partidos de {e} de esta temporada.", { e: fuente.equipo })}</p>}
        {forma && forma.partidos.length > 0 && <>
          <FranjaDeCifras className="forma-franja" celdas={[
            { etiqueta: t("Minutos"), valor: `${forma.minutos.toLocaleString(numberLocale())}′`, bajada: tf("{n} partidos", { n: forma.partidos.length }) },
            ...(puesto ? [{ etiqueta: t("Puesto"), valor: puesto.principal, bajada: tf("{n} de {t} partidos", { n: puesto.partidos, t: forma.partidos.length }) }] : []),
            { etiqueta: t("Índice"), valor: indices ? Math.round(indices.reciente) : "—", bajada: indices ? tf("temporada {s}", { s: Math.round(indices.temporada) }) : undefined },
            ...(frente && indices ? [{ etiqueta: t("Ajustado por rival"), valor: Math.round(indices.reciente + frente.ajuste), bajada: `${conSigno(frente.ajuste, 1)} · ${rivales}` }] : []),
            { etiqueta: t("Suben 10+"), valor: comparacion ? sube : "—" },
            { etiqueta: t("Bajan 10+"), valor: comparacion ? baja : "—" },
          ]} />
          {/* Cada partido, una columna: fecha y resultado arriba; el rival con
              su puesto en la liga; su puesto y sus minutos, con una barra que
              se llena hasta los 90′ para ver de un vistazo si fue titular.
              Hasta cinco por fila, para que ninguno quede solo en la segunda. */}
          <ol className="forma-partidos" style={{ "--columnas": Math.min(5, forma.partidos.length) } as CSSProperties}
            data-con-activo={activo !== null ? "" : undefined} onMouseLeave={() => setActivo(null)}>
            {enOrden.map(({ p, i }) => {
              const resultado = p.gf == null || p.gc == null ? null : p.gf > p.gc ? "g" : p.gf < p.gc ? "p" : "e";
              const marcador = `${p.gf}–${p.gc}`;
              return <li key={p.partido} style={{ "--minutos": Math.min(1, p.minutos / 90) } as CSSProperties}
                data-activo={activo === p.partido ? "" : undefined} onMouseEnter={() => setActivo(p.partido)}>
                <div className="forma-partido-arriba"><b>{fecha(p.fecha)}</b>
                  {resultado && <span className="forma-resultado" data-r={resultado}
                    title={tf(resultado === "g" ? "Ganó {m}" : resultado === "p" ? "Perdió {m}" : "Empató {m}", { m: marcador })}>
                    <i aria-hidden="true">{t(resultado === "g" ? "G" : resultado === "p" ? "P" : "E")}</i>{marcador}</span>}
                </div>
                <div className="forma-partido-rival"><Escudo equipo={p.rival} liga={fuente.competicion.name} tamano={14} respaldo alImprimir /><span>{p.rival}</span>
                  {frente?.rivales[i] && <i data-nivel={nivelDelRival(frente.rivales[i])}
                    title={tf("{p}º de {n} de la liga en fuerza: {x} xG sin penaltis por partido, a favor menos en contra", { p: frente.rivales[i].puesto, n: frente.rivales[i].equipos, x: conSigno(frente.rivales[i].xgd) })}>
                    {tf("{p}º", { p: frente.rivales[i].puesto })}</i>}
                </div>
                <div className="forma-partido-pie">{p.puestos?.length ? <em title={t("Puesto en el partido")}>{textoDePuestos(p.puestos)}</em> : <span />}<small>{`${p.minutos}′`}</small></div>
              </li>;
            })}
          </ol>
          {indicePorPartido && indices && <IndicePorPartido temporada={Math.round(indices.temporada)} conFechas={enOrden.length > 5}
            activo={activo} onActivo={setActivo}
            puntos={enOrden.map(({ p, i }) => ({ clave: p.partido, fecha: fecha(p.fecha), rival: p.rival, minutos: p.minutos, indice: indicePorPartido[i] }))} />}
          {puesto?.fuera && <p className="forma-nota aviso">{tf("Jugó sobre todo de {p}, fuera de su grupo en la ficha: se le sigue midiendo contra los {c}.", { p: puesto.principal, c: cohortLabel(informe.cohort).toLocaleLowerCase(numberLocale()) })}</p>}
          {forma.minutos < MINUTOS_PARA_FIARSE && <p className="forma-nota aviso">{t("Pocos minutos: tómalo como una señal, no como su nivel.")}</p>}
          {comparacion && <div className="forma-filas">
            {comparacion.cambios.map((c) => {
              const grupo = similarityMetricGroup(c, informe.cohort);
              return <FilaDeMetrica key={c.key} etiqueta={unaFuente ? sinSufijoDeProveedor(t(c.label)) : t(c.label)} cifra={`P${c.reciente}`} detalle={conMedia ? tf("media P{p}", { p: c.temporada }) : tf("temporada P{p}", { p: c.temporada })}
                chip={<CambioEnTexto cambio={c.cambio} />} valor={c.reciente} tonos={tonosDeColor(grupo.color)} marca={c.temporada} />;
            })}
          </div>}
        </>}
      </div>

      <footer className="dossier-footer">
        <p>
          {forma && forma.partidos.length > 0 && tf("{m}′ en {n} partidos, medidos contra la misma cohorte que la ficha.", { m: forma.minutos.toLocaleString(numberLocale()), n: forma.partidos.length })}
          {` ${conMedia ? t("La barra es su percentil en esos partidos; la marca, el de la media de sus temporadas.") : t("La barra es su percentil en esos partidos; la marca, el de la temporada.")}`}
          {frente && ` ${tf("Junto a cada rival, su puesto en la liga por xG sin penaltis a favor menos en contra. Sus rivales promedian {m} por partido; los de un calendario normal de {e}, {b}. El ajuste por rival usa el mismo coeficiente que la fuerza del club ({k} puntos por 1,0 de xG): enfrentar a un rival más fuerte es como jugar en un club más débil.", { m: conSigno(frente.media), e: fuente.equipo, b: conSigno(frente.base), k: PUNTOS_POR_XGD.toLocaleString(numberLocale()) })}`}
          {frente && frente.conDato < (forma?.partidos.length ?? 0) && ` ${tf("{n} rivales no tienen dato de fuerza y no cuentan en el ajuste.", { n: (forma?.partidos.length ?? 0) - frente.conDato })}`}
          {indices && ` ${t("El índice es la media de esos percentiles; el de la temporada, sobre las mismas métricas.")}`}
          {indicePorPartido && ` ${tf("El de cada partido es el mismo cálculo con ese partido solo; con menos de {m}′ (punto hueco) es poco más que ruido.", { m: POCOS_MINUTOS_DEL_PARTIDO })}`}
          {comparacion && comparacion.sinDato > 0 && ` ${tf("{n} métricas del radar no tienen dato por partido (las ajustadas por posesión y las de SkillCorner): quedan fuera.", { n: comparacion.sinDato })}`}
          {notaDeDatos && ` ${notaDeDatos}`}
        </p>
        {firmas}
      </footer>
    </article>
  </div>;
}

/** La subida o bajada frente a la temporada, en texto con su color: «+51», «−15» o «igual» (menos de 5 puntos). */
function CambioEnTexto({ cambio }: { cambio: number }) {
  if (!Number.isFinite(cambio) || Math.abs(cambio) < 5) return <span className="forma-cambio igual">{t("igual")}</span>;
  return <span className={`forma-cambio ${cambio > 0 ? "bueno" : "malo"}`}>{cambio > 0 ? "+" : "−"}{Math.round(Math.abs(cambio))}</span>;
}

/** Por debajo de esto, el índice de un partido es poco más que ruido: se dibuja hueco. */
const POCOS_MINUTOS_DEL_PARTIDO = 30;

/**
 * El índice de cada partido sobre la línea de su temporada. Con cinco o menos,
 * cada punto cae bajo la columna de su partido; con más, lleva su fecha y el
 * mejor y el peor llevan escrito su rival, sin leyenda que ir a buscar.
 *
 * Pasar por una columna (aquí o en las tarjetas de arriba) marca ese partido en
 * los dos sitios a la vez y escribe su rival y sus minutos junto al punto.
 */
function IndicePorPartido({ puntos, temporada, conFechas, activo, onActivo }: {
  puntos: Array<{ clave: number; fecha: string; rival: string; minutos: number; indice: number | null }>;
  temporada: number;
  conFechas: boolean;
  activo: number | null;
  onActivo: (clave: number | null) => void;
}) {
  const ancho = 1000;
  const arriba = 30;
  const abajo = conFechas ? 36 : 14;
  const alto = 140 + abajo;
  const x = (i: number) => ((i + 0.5) / puntos.length) * ancho;
  const y = (valor: number) => arriba + (1 - valor / 100) * (alto - arriba - abajo);
  const conDato = puntos.flatMap((punto, i) => (punto.indice === null ? [] : [{ ...punto, indice: punto.indice, i }]));
  const linea = conDato.map((punto, k) => `${k ? "L" : "M"}${x(punto.i).toFixed(1)} ${y(punto.indice).toFixed(1)}`).join(" ");
  const tono = (valor: number) => (valor - temporada >= 5 ? "bueno" : temporada - valor >= 5 ? "malo" : "");
  // Con fechas no hay tarjetas encima de cada punto: el mejor y el peor dicen contra quién.
  const extremos = new Set<number>();
  if (conFechas && conDato.length >= 3) {
    const ordenados = [...conDato].sort((a, b) => a.indice - b.indice);
    if (ordenados[0].indice !== ordenados[ordenados.length - 1].indice) {
      extremos.add(ordenados[0].clave);
      extremos.add(ordenados[ordenados.length - 1].clave);
    }
  }
  const columna = ancho / puntos.length;
  // Los mismos números en una tabla, para copiarlos o leerlos con lector de pantalla.
  const [comoTabla, setComoTabla] = useState(false);
  // El rival va debajo del punto; si el punto está muy abajo, encima del valor.
  const yDelRival = (valor: number) => (y(valor) + 34 <= alto - abajo + 6 ? y(valor) + 34 : y(valor) - 44);
  return <figure className="forma-indice" data-con-activo={activo !== null && conDato.some((p) => p.clave === activo) ? "" : undefined}>
    <figcaption>
      <span>{t("Índice por partido")}</span>
      <span className="forma-indice-leyenda"><i aria-hidden="true" />{tf("temporada {s}", { s: temporada })}
        <button type="button" className="forma-indice-alternar" aria-pressed={comoTabla} onClick={() => setComoTabla((antes) => !antes)}>
          {comoTabla ? t("Ver gráfico") : t("Ver como tabla")}
        </button>
      </span>
    </figcaption>
    {comoTabla && <table className="forma-indice-tabla">
      <thead><tr><th scope="col">{t("Fecha")}</th><th scope="col">{t("Rival")}</th><th scope="col">{t("Minutos")}</th><th scope="col">{t("Índice")}</th><th scope="col">{t("Frente a la temporada")}</th></tr></thead>
      <tbody>{puntos.map((punto) => <tr key={punto.clave}>
        <td>{punto.fecha}</td><td>{punto.rival}</td><td>{`${punto.minutos}′`}</td>
        <td>{punto.indice ?? "—"}</td>
        <td className={punto.indice === null ? undefined : tono(punto.indice) || undefined}>{punto.indice === null ? "—" : conSigno(punto.indice - temporada, 0)}</td>
      </tr>)}</tbody>
    </table>}
    <svg data-oculto={comoTabla ? "" : undefined} viewBox={`0 0 ${ancho} ${alto}`} role="img" fontFamily="inherit" onMouseLeave={() => onActivo(null)}
      aria-label={tf("Índice por partido: {v}. Temporada {s}.", { v: puntos.map((punto) => `${punto.fecha} ${punto.rival} ${punto.indice ?? "—"}`).join(", "), s: temporada })}>
      <line className="forma-indice-temporada" x1={0} x2={ancho} y1={y(temporada)} y2={y(temporada)} />
      <path className="forma-indice-linea" d={linea} />
      {conDato.map((punto) => {
        const marcado = punto.clave === activo;
        return <g key={punto.clave} data-activo={marcado ? "" : undefined}>
          {marcado && <line className="forma-indice-guia" x1={x(punto.i)} x2={x(punto.i)} y1={4} y2={alto - abajo + 4} />}
          <circle cx={x(punto.i)} cy={y(punto.indice)} r={marcado ? 9 : 7} className={punto.minutos < POCOS_MINUTOS_DEL_PARTIDO ? "hueco" : undefined} />
          <text x={x(punto.i)} y={y(punto.indice) - 17} textAnchor="middle" className={["forma-indice-valor", tono(punto.indice)].filter(Boolean).join(" ")}>{punto.indice}</text>
          {(marcado || (activo === null && extremos.has(punto.clave))) && <text x={x(punto.i)} y={yDelRival(punto.indice)} textAnchor="middle" className="forma-indice-rival">
            {marcado ? `${punto.rival} · ${punto.minutos}′` : punto.rival}
          </text>}
        </g>;
      })}
      {conFechas && puntos.map((punto, i) => <text key={punto.clave} x={x(i)} y={alto - 8} textAnchor="middle" className="forma-indice-fecha">{punto.fecha}</text>)}
      {/* Las columnas que escuchan el ratón, encima de todo y sin pintar nada. */}
      {puntos.map((punto, i) => <rect key={punto.clave} className="forma-indice-columna" x={i * columna} y={0} width={columna} height={alto}
        onMouseEnter={() => onActivo(punto.clave)} aria-hidden="true" />)}
    </svg>
  </figure>;
}
