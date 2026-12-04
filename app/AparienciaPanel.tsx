"use client";

import { useState } from "react";
import { BLANCO, CAVALRY_CLARO, CLIENT_THEMES, NEGRO, REPORT_THEMES, type ReportTheme } from "./reportTheme";
import { contraste, temaPersonalizado } from "@/lib/temaPersonalizado";
import { t } from "@/lib/i18n";
import { Check, X } from "./Icons";
import { moverEnRadios, tabDeRadio, useDialogo } from "./useFoco";
import { RETRATOS, TIPOGRAFIAS } from "@/lib/tipografias";

/**
 * Apariencia: todo lo que cambia cómo se ve la plataforma y la hoja, en un solo sitio.
 *
 *  - Interfaz: tema claro u oscuro.
 *  - Hoja del informe: temas ya hechos, agrupados, con muestra.
 *  - Colores a medida: acento, segundo acento, papel y efecto. La tinta, los
 *    grises y las líneas se calculan solos para que el texto SIEMPRE se lea
 *    (lib/temaPersonalizado), así que no se puede montar texto oscuro sobre
 *    fondo oscuro.
 *  - Color del radar: por grupo o por plataforma.
 */

const GRUPOS: Array<{ titulo: string; nombres: string[] }> = [
  { titulo: "Sin color", nombres: [BLANCO.name, NEGRO.name] },
  { titulo: "Scouting", nombres: ["Scouting", "Scouting Marino"] },
  { titulo: "Con mezcla de colores", nombres: ["Neón", "Pulso", "Océano", "Brasa", "Esmeralda", "Lavanda", "Coral"] },
  { titulo: "De cliente", nombres: [CLIENT_THEMES.cavalry.name, CAVALRY_CLARO.name, CLIENT_THEMES.maldonado.name, CLIENT_THEMES.otros.name] },
  { titulo: "Clásicos", nombres: ["Ficha 01", "Noche", "Arena", "Editorial", "Azul"] },
];
const EFECTOS: Array<{ id: NonNullable<ReportTheme["efecto"]>; nombre: string }> = [
  { id: "plano", nombre: "Plano" }, { id: "brillo", nombre: "Brillo" }, { id: "aurora", nombre: "Aurora" }, { id: "lavado", nombre: "Lavado" }, { id: "radar", nombre: "Radar" },
];

function Muestra({ tema }: { tema: ReportTheme }) {
  const fondo = tema.oscuro ? tema.paperTop ?? tema.paper : tema.paper;
  return (
    <i className="ap-muestra" style={{ background: fondo, borderColor: tema.line }} aria-hidden="true">
      <b style={{ background: `linear-gradient(90deg, ${tema.accent}, ${tema.acento2 ?? tema.accent})` }} />
      <u style={{ background: tema.ink }} /><u style={{ background: tema.muted, width: "46%" }} />
    </i>
  );
}

export function AparienciaPanel({ tema, onTema, reportTheme, onReportTheme, radarColorMode, onRadarColorMode, tipografia, onTipografia, retrato, onRetrato, onCerrar }: {
  tema: "claro" | "oscuro";
  onTema: (claro: boolean) => void;
  reportTheme: ReportTheme;
  onReportTheme: (tema: ReportTheme) => void;
  radarColorMode: "groups" | "platform";
  onRadarColorMode: (modo: "groups" | "platform") => void;
  tipografia: string;
  onTipografia: (id: string) => void;
  retrato: string;
  onRetrato: (id: string) => void;
  onCerrar: () => void;
}) {
  const [accent, setAccent] = useState(reportTheme.accent);
  const [acento2, setAcento2] = useState(reportTheme.acento2 ?? "#f9a825");
  const [conMezcla, setConMezcla] = useState(Boolean(reportTheme.acento2));
  const [paper, setPaper] = useState(reportTheme.paper);
  const [efecto, setEfecto] = useState<NonNullable<ReportTheme["efecto"]>>(reportTheme.efecto ?? "plano");

  /** Aplica los colores a medida: el resto del tema se calcula. */
  const aplicar = (cambios: Partial<{ accent: string; acento2: string; conMezcla: boolean; paper: string; efecto: NonNullable<ReportTheme["efecto"]> }>) => {
    const a = cambios.accent ?? accent; const b = cambios.acento2 ?? acento2; const m = cambios.conMezcla ?? conMezcla; const p = cambios.paper ?? paper; const e = cambios.efecto ?? efecto;
    if (cambios.accent !== undefined) setAccent(a); if (cambios.acento2 !== undefined) setAcento2(b); if (cambios.conMezcla !== undefined) setConMezcla(m);
    if (cambios.paper !== undefined) setPaper(p); if (cambios.efecto !== undefined) setEfecto(e);
    onReportTheme(temaPersonalizado({ accent: a, ...(m ? { acento2: b } : {}), paper: p, oscuro: false, efecto: m || (e !== "aurora" && e !== "radar") ? e : "plano" }) as ReportTheme);
  };

  const personalizado = reportTheme.name === "Personalizado";
  // Se monta al abrir: el foco entra, Escape cierra y el foco vuelve al menú.
  const dialogo = useDialogo(true, onCerrar);
  const lectura = contraste(reportTheme.ink, reportTheme.paper);

  return (
    <div ref={dialogo} className="print-dialog-overlay" role="dialog" aria-modal="true" aria-label={t("Apariencia")} onClick={onCerrar}>
      <div className="print-dialog apariencia" onClick={(event) => event.stopPropagation()}>
        <header className="ap-cabecera">
          <h3>{t("Apariencia")}</h3>
          <button type="button" className="ap-cerrar" onClick={onCerrar} aria-label={t("Cerrar")}><X size={16} /></button>
        </header>

        <section className="ap-seccion">
          <h4>{t("Interfaz")}</h4>
          <div className="ap-segmentos" role="radiogroup" aria-label={t("Tema claro u oscuro")} onKeyDown={moverEnRadios}>
            {(["claro", "oscuro"] as const).map((valor) => (
              <button key={valor} type="button" role="radio" aria-checked={tema === valor} tabIndex={tema === valor ? 0 : -1} className={tema === valor ? "activo" : undefined} onClick={() => onTema(valor === "claro")}>
                {valor === "claro" ? t("Claro") : t("Oscuro")}
              </button>
            ))}
          </div>
        </section>

        <section className="ap-seccion">
          <h4>{t("Hoja del informe")}</h4>
          {GRUPOS.map((grupo) => (
            <div className="ap-grupo" key={grupo.titulo}>
              <h5>{t(grupo.titulo)}</h5>
              <div className="ap-temas" role="radiogroup" aria-label={t(grupo.titulo)} onKeyDown={moverEnRadios}>
                {grupo.nombres.map((nombre) => REPORT_THEMES.find((x) => x.name === nombre)).filter((x): x is ReportTheme => Boolean(x)).map((opcion, i) => (
                  <button key={opcion.name} type="button" role="radio" aria-checked={reportTheme.name === opcion.name}
                    tabIndex={tabDeRadio(reportTheme.name === opcion.name, i === 0, grupo.nombres.includes(reportTheme.name))} className={reportTheme.name === opcion.name ? "activo" : undefined} onClick={() => onReportTheme(opcion)}>
                    <Muestra tema={opcion} /><span>{opcion.name}</span>{reportTheme.name === opcion.name && <Check size={14} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="ap-seccion">
          <h4>{t("Colores a medida")}</h4>
          <p className="ap-nota">{t("Elige los colores y el resto se calcula solo para que el texto siempre se lea.")}</p>
          <div className="ap-colores">
            <label><span>{t("Acento")}</span><input type="color" value={accent} onChange={(e) => aplicar({ accent: e.target.value })} /></label>
            <label className="ap-con-casilla"><span><input type="checkbox" checked={conMezcla} onChange={(e) => aplicar({ conMezcla: e.target.checked })} /> {t("Segundo acento")}</span>
              <input type="color" value={acento2} disabled={!conMezcla} onChange={(e) => aplicar({ acento2: e.target.value })} /></label>
            <label><span>{t("Papel")}</span><input type="color" value={paper} onChange={(e) => aplicar({ paper: e.target.value })} /></label>
            <label><span>{t("Efecto")}</span>
              <select value={efecto} onChange={(e) => aplicar({ efecto: e.target.value as NonNullable<ReportTheme["efecto"]> })}>{EFECTOS.map((x) => <option key={x.id} value={x.id}>{t(x.nombre)}</option>)}</select></label>
          </div>
          <div className="ap-vista" aria-live="polite">
            <Muestra tema={reportTheme} />
            <span>{personalizado ? t("Tema a medida") : reportTheme.name} · {t("lectura")} {lectura.toFixed(1)}:1</span>
          </div>
        </section>

        <section className="ap-seccion">
          <h4>{t("Tipografía")}</h4>
          <p className="ap-nota">{t("Cambia la letra de la interfaz y de la hoja. Los títulos y las cifras usan la segunda letra.")}</p>
          <div className="ap-fuentes" role="radiogroup" aria-label={t("Tipografía")} onKeyDown={moverEnRadios}>
            {TIPOGRAFIAS.map((f, i) => (
              <button key={f.id} type="button" role="radio" aria-checked={tipografia === f.id} tabIndex={tabDeRadio(tipografia === f.id, i === 0, TIPOGRAFIAS.some((x) => x.id === tipografia))} className={tipografia === f.id ? "activo" : undefined} onClick={() => onTipografia(f.id)}>
                <span className="ap-fuente-muestra" style={f.cuerpo ? { fontFamily: f.cuerpo } : undefined}>Aa <b style={{ fontFamily: f.titulo || "var(--font-oswald)" }}>49</b></span>
                <span className="ap-fuente-nombre">{t(f.nombre)}</span><small>{t(f.detalle)}</small>
                {tipografia === f.id && <Check size={14} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </section>

        <section className="ap-seccion">
          <h4>{t("Recuadro del jugador")}</h4>
          <p className="ap-nota">{t("El recuadro con la foto, el escudo y el número. Usa los colores y la letra del tema.")}</p>
          <div className="ap-retratos" role="radiogroup" aria-label={t("Recuadro del jugador")} onKeyDown={moverEnRadios}>
            {RETRATOS.map((r, i) => (
              <button key={r.id} type="button" role="radio" aria-checked={retrato === r.id} tabIndex={tabDeRadio(retrato === r.id, i === 0, RETRATOS.some((x) => x.id === retrato))} className={retrato === r.id ? "activo" : undefined} onClick={() => onRetrato(r.id)}>
                <span className={`ap-retrato-muestra ${r.id}`} aria-hidden="true"><i /><u /><b>9</b></span>
                <span>{t(r.nombre)}</span><small>{t(r.detalle)}</small>
                {retrato === r.id && <Check size={14} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </section>

        <section className="ap-seccion">
          <h4>{t("Color del radar")}</h4>
          <div className="ap-segmentos" role="radiogroup" aria-label={t("Color del radar")} onKeyDown={moverEnRadios}>
            {([["groups", "Por grupo"], ["platform", "Por plataforma"]] as const).map(([valor, nombre], i) => (
              <button key={valor} type="button" role="radio" aria-checked={radarColorMode === valor} tabIndex={tabDeRadio(radarColorMode === valor, i === 0, radarColorMode === "groups" || radarColorMode === "platform")} className={radarColorMode === valor ? "activo" : undefined} onClick={() => onRadarColorMode(valor)}>{t(nombre)}</button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
