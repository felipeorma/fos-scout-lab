"use client";

import { motion, useReducedMotion } from "framer-motion";
import { colorSobreOscuro, fondoParaTinta, textoSobre } from "@/lib/colores";
import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { ComparisonRadar, type EstiloRadarComparativo } from "./ComparisonRadar";
import { Search } from "./Icons";
import { formatPlayerPositions } from "@/lib/positions";
import { framePhotoTransform, opaqueBounds } from "@/lib/photoFraming";
import { similarityMetricDensity } from "@/lib/reportPageLayout";
import { formatCell } from "@/lib/scouting";
import { conSigno } from "@/lib/fuerzaDelClub";
import { type SimilarityMetricComparison } from "@/lib/similarity";
import { SIMILARITY_METRIC_GROUPS, similarityMetricGroup } from "@/lib/similarityMetricGroups";
import { numberLocale, t, tDefault, tf } from "@/lib/i18n";
import { enlaceDeTransfermarkt, type TransfermarktProfile } from "@/lib/transfermarkt";
import type { ExtraDeSimilitud } from "@/lib/similitudClaves";
import { BarraDegradada, ChipDeCambio, FilaDeMetrica, tonosDeColor } from "./KitNight";

const TRANSFERMARKT_LOGO = process.env.NEXT_PUBLIC_GITHUB_PAGES === "true"
  ? "/fos-scout-lab/tm_logo.svg"
  : "/tm_logo.svg";
const STAR_PATH = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";
const STAR_DIM = [56, 66, 88];
const STAR_GOLD = [250, 204, 21];
const STAR_INCANDESCENT = [255, 240, 158];

/** Contexto para leer el parecido: la fuerza de su club y su forma reciente. Las hojas guardadas antes no lo traen. */
export type ContextoDelJugador = {
  /** xG sin penaltis a favor menos en contra por partido; el puesto, el de su club más reciente. */
  club?: { xgd: number; puesto: number; equipos: number; varios: boolean };
  /** Índice en sus últimos partidos, el de la temporada sobre las mismas métricas y el ajustado por la fuerza de sus rivales. */
  forma?: { partidos: number; reciente: number; temporada: number; ajustado?: number };
};

export type SimilarityReportPlayer = {
  profile: TransfermarktProfile;
  name: string;
  team: string;
  position: string;
  age: string;
  passport: string;
  color: string;
  /** El mismo color, legible como texto sobre la hoja. Las hojas guardadas antes no lo traen. */
  textColor?: string;
  labelColor: string;
  labelTransparency: number;
  photoScale: number;
  /** cómo encaja la foto en su marco: completa, recortada o encuadre automático */
  photoFit?: "auto" | "contain" | "cover";
  /** Las temporadas con las que entra ("2025 + 2026"). Las hojas guardadas antes no lo traen. */
  temporadas?: string;
  contexto?: ContextoDelJugador;
};

export type SimilarityReportPayload = {
  version: 2;
  sourceName: string;
  metricCohort: string;
  similarity: number;
  target: SimilarityReportPlayer;
  candidate: SimilarityReportPlayer;
  metrics: SimilarityMetricComparison[];
  /** Duelos, coincidencias, claves y otros parecidos. Las hojas guardadas antes no lo traen. */
  extra?: ExtraDeSimilitud;
  /** Cuñas (por defecto) o los dos radares superpuestos. */
  estiloRadar?: EstiloRadarComparativo;
};

export function isSimilarityReportPayload(value: unknown): value is SimilarityReportPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<SimilarityReportPayload>;
  const validPlayer = (player: unknown) => {
    if (!player || typeof player !== "object") return false;
    const item = player as Partial<SimilarityReportPlayer>;
    return typeof item.name === "string"
      && typeof item.team === "string"
      && typeof item.position === "string"
      && typeof item.age === "string"
      && typeof item.passport === "string"
      && typeof item.color === "string"
      && typeof item.labelColor === "string"
      && typeof item.labelTransparency === "number"
      && typeof item.photoScale === "number"
      && Boolean(item.profile && typeof item.profile === "object");
  };
  return payload.version === 2
    && typeof payload.sourceName === "string"
    && typeof payload.metricCohort === "string"
    && typeof payload.similarity === "number"
    && validPlayer(payload.target)
    && validPlayer(payload.candidate)
    && Array.isArray(payload.metrics);
}

export function similarityStarColor(percentage: number) {
  const blend = (from: number[], to: number[], amount: number) =>
    `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount)).join(", ")})`;
  if (percentage <= 70) return blend(STAR_DIM, STAR_GOLD, percentage / 70);
  return blend(STAR_GOLD, STAR_INCANDESCENT, (percentage - 70) / 30);
}

export function similarityStarGlow(percentage: number) {
  return Math.pow(percentage / 100, 2.4);
}

function formatMetricValue(value: number, key: string) {
  return `${formatCell(value)}${key.includes("%") ? "%" : ""}`;
}

function ReportImage({ src, alt, className, style }: { src: string; alt: string; className: string; style?: CSSProperties }) {
  // Images come from Transfermarkt or from a source selected by the user.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} style={style} />;
}

function SimilarityStarScore({ similarity }: { similarity: number }) {
  const percentage = Math.min(Math.max(Math.round(similarity), 0), 100);
  const glow = similarityStarGlow(percentage);
  const isNearHundred = percentage >= 95;
  const reduceMotion = useReducedMotion();
  const id = useId().replace(/:/g, "");
  const starTop = 1.75;
  const starHeight = 19.5;
  const fillHeight = starHeight * percentage / 100;
  const fillTop = starTop + starHeight - fillHeight;
  const starColor = similarityStarColor(percentage);

  return <div
    className="similarity-star-score"
    role="img"
    aria-label={tf("{p}% de similitud", { p: percentage })}
    style={{
      "--similarity-glow": glow,
    } as CSSProperties}
  >
    <div className="similarity-star-visual">
      <motion.svg
        viewBox="-3 -3 30 30"
        aria-hidden="true"
        initial={false}
        animate={{
          filter: `drop-shadow(0 0 ${1 + glow * 18}px rgba(250,204,21,${Math.min(.94, .14 + glow * .8)})) drop-shadow(0 0 ${glow * 7}px rgba(255,248,202,${glow * .72}))`,
          scale: !reduceMotion && isNearHundred ? [1, 1.07, 1] : 1,
        }}
        transition={{
          filter: { duration: .45, ease: "easeOut" },
          scale: { duration: 1.25, repeat: !reduceMotion && isNearHundred ? Infinity : 0, ease: "easeInOut" },
        }}
      >
        <defs>
          <linearGradient id={`${id}-star-fill`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={starColor} />
            <stop offset="68%" stopColor={starColor} />
            <stop offset="100%" stopColor={percentage >= 90 ? "#fffbe4" : "#fde68a"} />
          </linearGradient>
          <clipPath id={`${id}-star-progress`}>
            <rect x="0" y={fillTop} width="24" height={fillHeight} />
          </clipPath>
        </defs>
        <path className="similarity-star-track" d={STAR_PATH} />
        <path
          className="similarity-star-fill"
          d={STAR_PATH}
          fill={`url(#${id}-star-fill)`}
          clipPath={`url(#${id}-star-progress)`}
        />
        <path className="similarity-star-outline" d={STAR_PATH} />
      </motion.svg>
      <span className="similarity-star-number"><b>{percentage}</b><small>%</small></span>
    </div>
    <span className="similarity-star-label">{t("similitud")}</span>
  </div>;
}

/**
 * Encuadra la foto midiendo dónde está realmente el jugador dentro del lienzo.
 * Si la imagen no se puede leer (otro origen sin CORS), se deja el encuadre
 * clásico y la foto sigue viéndose.
 */
function PlayerPortrait({ src, alt, photoScale, fit = "auto" }: { src: string; alt: string; photoScale: number; fit?: "auto" | "contain" | "cover" }) {
  const frameRef = useRef<HTMLSpanElement>(null);
  const [style, setStyle] = useState<CSSProperties | null>(null);

  useEffect(() => {
    let cancelled = false;
    const frame = frameRef.current;
    if (!src || !frame || fit !== "auto") return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const box = opaqueBounds(data, canvas.width, canvas.height);
        if (!box) return;
        const rect = frame.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const { scale, translateX, translateY } = framePhotoTransform(box, rect.width, rect.height, photoScale / 100);
        if (cancelled) return;
        setStyle({
          width: canvas.width,
          height: canvas.height,
          transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
          transformOrigin: "0 0",
        });
      } catch { /* imagen de otro origen: encuadre clásico */ }
    };
    image.src = src;
    return () => { cancelled = true; };
  }, [src, photoScale, fit]);

  return <span ref={frameRef} className={`comparison-player-photo-frame fit-${fit} ${style ? "is-framed" : ""}`} style={style ? undefined : { "--photo-scale": photoScale / 100 } as CSSProperties}>
    <ReportImage src={src} alt={alt} className="comparison-player-image" style={style ?? undefined} />
  </span>;
}

function HeaderPlayer({ player, label, side }: { player: SimilarityReportPlayer; label: string; side: "left" | "right" }) {
  const { profile, name, team, position, age, passport, color, photoScale, photoFit } = player;
  return <div className={`duel-header-player ${side}`} style={{ "--player-color": color, "--player-ink": textoSobre(color) , "--player-role-bg": fondoParaTinta(color)} as CSSProperties}>
    <div className="duel-header-photo">
      <span className="duel-header-glow" aria-hidden="true" />
      {profile.clubLogo && <ReportImage src={profile.clubLogo} alt={profile.club || team} className="duel-header-crest" />}
      {profile.number && <b className="duel-header-number">#{profile.number}</b>}
      {profile.playerImage
        ? <PlayerPortrait key={`${profile.playerImage.slice(-40)}-${photoScale}-${photoFit ?? "auto"}`} src={profile.playerImage} alt={name} photoScale={photoScale} fit={photoFit ?? "auto"} />
        : <span className="duel-header-initials">{name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>}
    </div>
    <div className="duel-header-copy">
      <span className="duel-header-role">{label}</span>
      <b style={{ color: colorSobreOscuro(color) }}>{name}</b>
      {!profile.clubLogo && <em className="duel-header-club"><span>{profile.club || team}</span></em>}
      {/* La posición calculada manda sobre la del perfil de Transfermarkt.
          Iba al revés, y por eso al elegir "Métricas de: Delanteros" el
          listón seguía diciendo "Mediapunta": el perfil pisaba lo que la
          pantalla había decidido. El perfil solo rellena cuando no hay nada
          calculado. */}
      <small>{formatPlayerPositions(position || profile.position)}</small>
      <small>{tf("{age} años · {passport}", { age: profile.age || age, passport: profile.citizenship || passport })}</small>
      {player.temporadas && <small className="duel-header-temporadas">{player.temporadas.includes("+")
        ? tf("Temporadas {t} · media por minutos", { t: player.temporadas })
        : tf("Temporada {t}", { t: player.temporadas })}</small>}
      {player.contexto?.club && <small className="duel-header-contexto">{player.contexto.club.varios
        ? tf("Sus clubes: {x} xG/partido", { x: conSigno(player.contexto.club.xgd) })
        : tf("Su club: {p}º de {n} · {x} xG/partido", { p: player.contexto.club.puesto, n: player.contexto.club.equipos, x: conSigno(player.contexto.club.xgd) })}</small>}
      {player.contexto?.forma && <small className="duel-header-contexto">{player.contexto.forma.ajustado !== undefined
        ? tf("Últimos {n}: índice {r} (temporada {s}) · ajustado por rival {a}", { n: player.contexto.forma.partidos, r: player.contexto.forma.reciente, s: player.contexto.forma.temporada, a: player.contexto.forma.ajustado })
        : tf("Últimos {n}: índice {r} (temporada {s})", { n: player.contexto.forma.partidos, r: player.contexto.forma.reciente, s: player.contexto.forma.temporada })}</small>}
      {profile.marketValue && <strong className="duel-header-value">{profile.marketValue}{(() => {
        const enlace = enlaceDeTransfermarkt(profile.sourceUrl, name);
        const logo = <ReportImage src={TRANSFERMARKT_LOGO} alt="Transfermarkt" className="duel-header-tm" />;
        return enlace ? <a className="transfermarkt-enlace" href={enlace.href} target="_blank" rel="noopener noreferrer"
          title={enlace.esPerfil ? tf("Abrir el perfil de {p} en Transfermarkt", { p: name }) : tf("Buscar a {p} en Transfermarkt", { p: name })}>{logo}</a> : logo;
      })()}</strong>}
    </div>
  </div>;
}

/** Una frase con plantilla ("{a} · {b}") donde cada nombre se escribe con el color de su jugador. */
function fraseConColores(plantilla: string, nombres: Record<string, { texto: string; color: string }>) {
  return plantilla.split(/(\{[a-z]\})/).map((trozo, indice) => {
    const dato = nombres[trozo.match(/^\{([a-z])\}$/)?.[1] ?? ""];
    return dato ? <b key={indice} style={{ color: dato.color }}>{dato.texto}</b> : trozo;
  });
}

function MetricGroupLegend({ metrics, cohort }: { metrics: SimilarityMetricComparison[]; cohort: string }) {
  const present = SIMILARITY_METRIC_GROUPS.filter((group) => metrics.some((metric) => similarityMetricGroup(metric, cohort).id === group.id));
  return <div className="similarity-metric-group-legend" aria-label={t("Leyenda de grupos métricos")}>
    {present.map((group) => <span key={group.id}><i style={{ "--metric-group-color": group.color } as CSSProperties} /><b>{t(group.label)}</b></span>)}
  </div>;
}

function MetricComparison({ metric, cohort, targetName, candidateName, targetColor, candidateColor }: { metric: SimilarityMetricComparison; cohort: string; targetName: string; candidateName: string; targetColor: string; candidateColor: string }) {
  const targetValue = formatMetricValue(metric.targetValue, metric.key);
  const candidateValue = formatMetricValue(metric.candidateValue, metric.key);
  const total = metric.targetPercentile + metric.candidatePercentile;
  const targetShare = total > 0 ? (metric.targetPercentile / total) * 100 : 50;
  const winner = metric.targetPercentile > metric.candidatePercentile ? "target" : metric.candidatePercentile > metric.targetPercentile ? "candidate" : "tie";
  // Las métricas llegan agrupadas por categoría; el filete del color de su
  // grupo hace visible dónde termina una y empieza la siguiente sin gastar
  // alto de hoja.
  const group = similarityMetricGroup(metric, cohort);
  return <div className={`metric-duel winner-${winner}`} style={{ "--target-color": targetColor, "--candidate-color": candidateColor, "--target-share": `${targetShare}%`, "--metric-group-color": group.color } as CSSProperties} aria-label={`${t(metric.label)} - ${targetName}: ${targetValue}; ${candidateName}: ${candidateValue}`}>
    <div className="metric-duel-head"><span>{t(metric.label)}</span>{metric.weight !== 1 && <small>{metric.weight === 0 ? t("Sin influencia") : tf("Peso {p}%", { p: Math.round(metric.weight * 100) })}</small>}</div>
    <div className="metric-duel-row">
      <b className={`duel-value target ${winner === "target" ? "win" : ""}`}>{targetValue}</b>
      <div className="metric-duel-bar"><i className="duel-side target" /><i className="duel-side candidate" /></div>
      <b className={`duel-value candidate ${winner === "candidate" ? "win" : ""}`}>{candidateValue}</b>
    </div>
  </div>;
}

/** Duelos del encabezado: etiqueta y cifras a cada lado, barra dividida con el color de cada uno. */
function Duelos({ extra, target, candidate }: { extra: ExtraDeSimilitud; target: SimilarityReportPlayer; candidate: SimilarityReportPlayer }) {
  // Con separador de miles también en cuatro cifras (3.131), en el idioma de la hoja.
  const cifra = (valor: number, decimales = 0) => valor.toLocaleString(numberLocale(), { minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: "always" } as Intl.NumberFormatOptions);
  return <div className="sim-duelos" style={{ "--sim-a": target.color, "--sim-b": candidate.color } as CSSProperties}>
    {extra.duelos.map((duelo) => {
      const total = duelo.objetivo + duelo.comparable || 1;
      return <div key={duelo.etiqueta} className="sim-duelo">
        <div><b>{cifra(duelo.objetivo, duelo.decimales)}</b><span>{t(duelo.etiqueta)}</span><b>{cifra(duelo.comparable, duelo.decimales)}</b></div>
        <i><em className="a" style={{ width: `${(duelo.objetivo / total) * 100}%` }} /><em className="b" style={{ width: `${(duelo.comparable / total) * 100}%` }} /></i>
      </div>;
    })}
  </div>;
}

/** Una métrica en "Dónde coinciden / se separan": barra del comparable, marca del objetivo, chip con la diferencia. */
function FilaComparada({ metric, cohort }: { metric: SimilarityMetricComparison; cohort: string }) {
  const grupo = similarityMetricGroup(metric, cohort);
  return <FilaDeMetrica etiqueta={t(metric.label)} cifra={formatMetricValue(metric.candidateValue, metric.key)} detalle={`P${metric.candidatePercentile}`}
    chip={<ChipDeCambio cambio={metric.candidatePercentile - metric.targetPercentile} />}
    valor={metric.candidatePercentile} tonos={tonosDeColor(grupo.color)} marca={metric.targetPercentile} />;
}

export function SimilarityReportMain({ payload }: { payload: SimilarityReportPayload }) {
  const { target, candidate, metrics, extra } = payload;
  const porClave = new Map(metrics.map((metric) => [metric.key, metric]));
  const apellido = (nombre: string) => nombre.trim().split(/\s+/).slice(-1)[0] ?? nombre;
  return <div className="similarity-report-main" data-metric-density={similarityMetricDensity(metrics.length)}>
    <header className="similarity-report-header duel-header">
      <HeaderPlayer player={target} label={t("JUGADOR OBJETIVO")} side="left" />
      <div className="duel-header-center"><SimilarityStarScore similarity={payload.similarity} /><div className="sim-marcador"><b>{Math.round(payload.similarity)}<small>%</small></b><span>{t("Parecido")}</span></div><small><span className="report-lupa"><Search size={9} /></span> {t("COMPARACIÓN DE JUGADORES")} · {tf("Percentiles posicionales · {src}", { src: tDefault(payload.sourceName) })}</small></div>
      <HeaderPlayer player={candidate} label={t("JUGADOR COMPARABLE")} side="right" />
    </header>
    {extra && extra.duelos.length > 0 && <Duelos extra={extra} target={target} candidate={candidate} />}
    <div className="similarity-report-body">
      <div className={extra ? "similarity-showdown con-lado" : "similarity-showdown radar-only"}>
        <div className="similarity-radar-column">
          <ComparisonRadar metrics={metrics} metricCohort={payload.metricCohort} targetName={target.name} candidateName={candidate.name} targetColor={target.color} candidateColor={candidate.color} targetTextColor={target.textColor} candidateTextColor={candidate.textColor} targetLabelColor={target.labelColor} candidateLabelColor={candidate.labelColor} targetLabelTransparency={target.labelTransparency} candidateLabelTransparency={candidate.labelTransparency} similarity={payload.similarity} estilo={payload.estiloRadar} />
          <MetricGroupLegend metrics={metrics} cohort={payload.metricCohort} />
        </div>
        {extra && <div className="sim-lado">
          <section className="sim-tarjeta">
            <h4>{t("Dónde coinciden")}</h4>
            <p>{fraseConColores(t("Marca = {a} · barra = {b}"), { a: { texto: apellido(target.name), color: target.textColor ?? target.color }, b: { texto: apellido(candidate.name), color: candidate.textColor ?? candidate.color } })}</p>
            {extra.coinciden.map((clave) => porClave.get(clave)).filter((m): m is SimilarityMetricComparison => Boolean(m)).map((metric) => <FilaComparada key={metric.key} metric={metric} cohort={payload.metricCohort} />)}
          </section>
          <section className="sim-tarjeta">
            <h4>{t("Dónde se separan")}</h4>
            <p>{fraseConColores(t("Chip = diferencia de {b} en puntos de percentil"), { b: { texto: apellido(candidate.name), color: candidate.textColor ?? candidate.color } })}</p>
            {extra.separan.map((clave) => porClave.get(clave)).filter((m): m is SimilarityMetricComparison => Boolean(m)).map((metric) => <FilaComparada key={metric.key} metric={metric} cohort={payload.metricCohort} />)}
          </section>
        </div>}
      </div>
      {extra ? <div className="sim-cierre">
        <section className="sim-tarjeta">
          <h4>{t("Claves")}</h4>
          <ol className="sim-vinetas">{extra.claves.map((clave, i) => <li key={i}>{clave}</li>)}</ol>
        </section>
        {extra.otros.length > 0 && <section className="sim-tarjeta">
          <h4>{t("Otros parecidos")}</h4>
          <ol className="sim-otros">{extra.otros.map((otro, i) => <li key={`${otro.nombre}-${i}`}>
            <span className="n">{i + 2}</span>
            <span className="quien"><b>{otro.nombre}</b><small>{otro.detalle}</small><BarraDegradada valor={otro.parecido} tonos={tonosDeColor("#ff3b30")} /></span>
            <span className="v">{`${Math.round(otro.parecido)} %`}</span>
          </li>)}</ol>
        </section>}
      </div> : <div className="similarity-metric-section">
        <div className="similarity-metric-head"><span style={{ color: target.color }}>{target.name}</span><b>{t("COMPARATIVA MÉTRICA A MÉTRICA")}</b><span style={{ color: candidate.color }}>{candidate.name}</span></div>
        <div className="metric-comparison-list">{metrics.map((metric) => <MetricComparison key={metric.key} metric={metric} cohort={payload.metricCohort} targetName={target.name} candidateName={candidate.name} targetColor={target.color} candidateColor={candidate.color} />)}</div>
      </div>}
    </div>
  </div>;
}
