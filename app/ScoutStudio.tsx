"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Check, ChevronDown, ChevronRight, Database, FileSpreadsheet, ImageIcon, LockKeyhole, Menu, MoreHorizontal, Plus, Printer, RadarChart, RotateCcw, Route, Search, Sparkles, Trophy, Upload, X, ShieldCheck, LayoutDashboard, Estrella, Palette, Pastel, Ubicacion, Altura, Botin, Contrato, Maletin, Bandera, Camiseta } from "./Icons";
import { PizzaRadar } from "./PizzaRadar";
import { ScoutingBoard } from "./ScoutingBoard";
import { RunsPage } from "./RunsPage";
import { RankingPage } from "./RankingPage";
import { AparienciaPanel } from "./AparienciaPanel";
import { conTransicion } from "./transicion";
import { RETRATOS, RETRATO_PREDETERMINADO, TIPOGRAFIA_PREDETERMINADA, TIPOGRAFIAS, variablesDeTipografia } from "@/lib/tipografias";
import { EstiloPage } from "./EstiloPage";
import { SnapshotPage } from "./SnapshotPage";
import { SimilarityStudio } from "./SimilarityStudio";
import { CLIENT_THEMES, DEFAULT_REPORT_THEME, REPORT_THEMES, reportThemeStyle, type ReportTheme } from "./reportTheme";
import { LogoPlataforma } from "./LogosPlataforma";
import { ligasDeBases, origenPorFila, basesDelRadar, ligaYAnioDe } from "@/lib/procedencia";
import { aplicarNombre, conNombresGuardados, guardarNombre, identidadDeBase, nombreActual, type NombreDeBase, temporadaAnteriorDe } from "@/lib/nombresDeBase";
import { EditorDeNombreDeBase } from "./EditorDeNombreDeBase";
import { AnadirTemporadaWyscout } from "./AnadirTemporadaWyscout";
import { LigaDelMismoAnio } from "./LigaDelMismoAnio";
import { SelectorTemporadas } from "./SelectorTemporadas";
import { PeriodoDelJugador, textoDelPeriodo, type Periodo, type TemporadaDelPeriodo } from "./PeriodoDelJugador";
import { BarraDelJugador, type AccionDeLaBarra } from "./BarraDelJugador";
import { useHistorialDeNavegacion } from "./useHistorialDeNavegacion";
import { useFuerzaDeClubes } from "./useFuerzaDeClubes";
import { fuenteDeFormaDe, useFormaDelJugador } from "./useFormaDelJugador";
import { indicesDeLaForma, medirLaForma } from "@/lib/formaReciente";
import { avisoDeContrato, fechaLegible, type AvisoDeContrato } from "@/lib/contrato";
import { columnasDelDesglose } from "@/lib/columnasDelDesglose";
import { Banderas } from "./Banderas";
import { useEscudo } from "./Escudo";
import { enlaceDeTransfermarkt } from "@/lib/transfermarkt";
import { conSigno, fuerzaDelJugador } from "@/lib/fuerzaDelClub";
import { SeguimientoPage } from "./SeguimientoPage";
import { FormaReciente } from "./FormaReciente";
import { cambiarSeguimiento, leerSeguimiento, quitarDelSeguimiento, useJugadoresSeguidos, useSiguiendo } from "./useSeguimiento";
import { AvisoDeQuitado } from "./AvisoDeQuitado";
import { enfocablesDe, moverEnRadios, tabDeRadio, useCajonLateral, useDialogo } from "./useFoco";
import { seguir } from "@/lib/seguimiento";
import { TemporadaDesdeWyscout, TemporadaEscrita } from "./TemporadaAMano";
import { CLAVE_TEMPORADAS_A_MANO, delMismoAnioAMano, nuevaTemporadaAMano, type DatosDeTemporada, type TemporadaAMano } from "@/lib/temporadasAMano";
import { temporadasDeFicha, type TemporadaEnFicha } from "@/lib/temporadasDeFicha";
import { ProveedorDeBase, useEstadoDeBase } from "./BaseActiva";
import { Desplegable } from "./BarraDeFiltros";
import { contextoDeLectura } from "@/lib/lecturaIA";
import { DatosPage } from "./DatosPage";
import { Interruptor } from "./Interruptor";
import { FilaDeMenu, GrupoDeMenu, MenuFlotante } from "./MenuFlotante";
import { ESCUDOS, ESCUDOS_INFORME, RETRATO } from "./Imagenes";
import {
  buildPlayerReport,
  metricCatalogue,
  extractSeason,
  formatCell,
  temporadasDeFila,
  type DataRow,
  type PlayerReport,
  type SourceDataset,
} from "@/lib/scouting";
import { anioDeInicio, dosTemporadas, temporadaAnterior, temporadasDelAnio } from "@/lib/temporadas";
import { profileStorageKey, readStoredJson, type TransfermarktProfile } from "@/lib/transfermarkt";
import { formatPlayerPositions, puestoLegible, selectedCohortPosition } from "@/lib/positions";
import { sinSufijoDeProveedor, unSoloProveedor } from "@/lib/proveedor";
import { removePlayerImageBackground } from "@/lib/playerImageBackground";
import { avisoSkillcorner, textoDeAvisoSkillcorner } from "@/lib/avisoSkillcorner";
import { fetchAiSummary, type AiMetricFact, type AiPlayerFacts, fetchOptaLeagueMeta, fetchSkillcornerCompetitions, fetchSkillcornerDataset, fetchSourcesStatus, fetchStatsbombCompetitions, fetchStatsbombDataset, fetchTransfermarktProfile, temporadasUtiles, type ApiCompetition, type SourcesStatus } from "@/lib/remoteData";
import { nombreDelPdf, reportExportBaseName } from "@/lib/reportExportName";
import { MINUTOS_FIABLES, margenDelIndice } from "@/lib/fiabilidad";
import { alFallarElGuardado, guardarConImagenes, leerConImagenes, migrarImagenesViejas, precargarImagenes } from "@/lib/almacen";
import { MomentoDeImpresion, ocultarComoAlImprimir } from "./medidaDeImpresion";
import { aplanarFondosDeImpresion } from "./fondosDeImpresion";
import { lineaDeDatos } from "@/lib/fechasDelInforme";
import { cruzarEnSegundoPlano } from "@/lib/cruceEnSegundoPlano";
import { AutorDelInforme, ContextoDeFirma, type FirmaDelInforme } from "./FirmaDelInforme";
import { FieldLabel, FilaSeccion, InlineText, MenuDeCompeticiones, ReportImage } from "./estudio/piezas";
import { useCruceDeAnios } from "./estudio/useCruceDeAnios";
import type { JugadorDelInforme } from "@/lib/carrerasDelInforme";
import { blobToDataUrl, cohortLabel, firstPlayerSelection, horaActual, inicioDe, numberFormat, playerOptionsFor, profileFromReport, readWorkbook } from "./estudio/datos";
import { FECHA_NIVEL_RESPALDO, LIGA_DE_REFERENCIA, PUNTOS_POR_RATING, indiceANivel, nivelDeLiga, ratingDeTramos, type EntradaOpta, LIGAS_CON_NIVEL } from "@/lib/nivelDeLiga";
import { METRIC_SOURCE_COLORS, SIMILARITY_METRIC_GROUPS, similarityMetricGroup } from "@/lib/similarityMetricGroups";
import { numberLocale, setActiveLang, t, tDefault, tf, type Lang } from "@/lib/i18n";

// Página 1 = ficha del jugador · Página 2 = comparación de similitud.
type ReportPage = number;
const CARD_PAGE = 1;
/** Las cohortes que se pueden forzar en la ficha. */
const OPCIONES_DE_COHORTE: Array<[string, string]> = [
  ["AUTO", "Automática"], ["GK", "Porteros"], ["CB", "Centrales"], ["FB", "Laterales"], ["DMF", "Pivotes / mediocentros"],
  ["B2B", "Interiores (box-to-box)"], ["WING", "Extremos"], ["DWING", "Extremos directos"], ["AM", "Mediapuntas"], ["CF", "Delanteros"],
];
/** El período elegido para cada jugador (una temporada o la media de varias). */
const CLAVE_PERIODOS = "fos-scout-periodos-v1";
/** El pie como lo escriben Transfermarkt (en inglés o en español) y Wyscout, para enseñarlo en el idioma de la ficha. */
/** Cada hoja con su pareja del otro tono; las que no tienen, a la del club. */
/** Un valor de mercado con alguna cifra distinta de cero: «0», «€0» o «-» es que no se sabe. */
const hayValorDeMercado = (valor: string | undefined) => /[1-9]/.test(valor ?? "");
/** A partir de aquí la lectura rápida baja un punto de cuerpo (capa-13). */
const LECTURA_LARGA = 300;
const PAREJAS_DE_HOJA: Array<[oscura: string, clara: string]> = [
  ["Cavalry", "Cavalry claro"], ["Negro", "Blanco"], ["Scouting Marino", "Scouting"], ["Noche", "Ficha 01"],
];
function hojaDelTono(actual: ReportTheme, oscuro: boolean, espacio: "cavalry" | "maldonado"): ReportTheme {
  if (Boolean(actual.oscuro) === oscuro) return actual;
  const pareja = PAREJAS_DE_HOJA.find(([oscura, clara]) => oscura === actual.name || clara === actual.name);
  const nombre = pareja ? pareja[oscuro ? 0 : 1] : oscuro ? (espacio === "cavalry" ? "Cavalry" : "Negro") : (espacio === "cavalry" ? "Cavalry claro" : CLIENT_THEMES[espacio].name);
  return [...Object.values(CLIENT_THEMES), ...REPORT_THEMES].find((hoja) => hoja.name === nombre) ?? actual;
}

const PIES: Record<string, string> = {
  right: "Diestro", derecho: "Diestro", diestro: "Diestro", left: "Zurdo", izquierdo: "Zurdo", zurdo: "Zurdo",
  both: "Ambidiestro", ambos: "Ambidiestro", ambidiestro: "Ambidiestro", ambidextrous: "Ambidiestro",
};
const pieLegible = (valor: string | undefined) => {
  const pie = PIES[(valor ?? "").trim().toLocaleLowerCase()];
  return pie ? t(pie) : valor ?? "";
};
const SIMILARITY_PAGE = 2;
// Del 3 al 89 eran las páginas libres de "Visuales" y el 90 era "Contexto":
// se quitaron del informe. Los números no se reutilizan.
// Mesa de detección mensual para Maldonado.
const BOARD_PAGE = 91;
// Carreras sin balón de SkillCorner: una hoja más del reporte.
const RUNS_PAGE = 92;
// Flujo de posesión: las rutas del balón de cada equipo, como un mapa de viento.
// 93 era "Flujo de posesión": ahora es una sección de Estilo de juego, con
// los mismos dos equipos. El número no se reutiliza.
// Ranking de la base por posición: quién es el mejor de cada puesto.
const RANK_PAGE = 94;
// Visuales: Overlap, barras, dispersión y mapa de calor sobre los mejores de un puesto.
// 95 era "Entre ligas": su lista vive ahora en Similitud, que usa el mismo
// motor. El número no se reutiliza.
// La base activa: qué hay cargado y cómo cambiarlo. Cargar ligas estaba
// repartido en tres botones distintos —la portada, "Conectar API" y
// "Reemplazar archivos"— y cada uno hacía una parte; ahora es una etapa.
const DATA_PAGE = 96;
// Estilo de juego de los equipos: la página 7 del dossier con datos de StatsBomb.
const STYLE_PAGE = 97;
// Ficha ampliada del jugador: la página 2 del dossier con eventos de StatsBomb.
const SNAPSHOT_PAGE = 98;
// Football Blueprints: la liga entera como mapa conceptual y el reel para LinkedIn.
// El estudio táctico en 3D (empezó como cuaderno de balón parado). No necesita
// base cargada: se abre también desde la portada.
// El pintado de acciones: dibujar sobre una imagen o un vídeo. Tampoco necesita base.
// Listas de seguimiento: a quién se sigue y por qué. Página de trabajo, no hoja del informe.
const SEGUIMIENTO_PAGE = 102;
/** Las hojas de la pizarra: se abren sin datos y no son páginas del informe. */

/**
 * Cómo se llama cada sección, en un solo sitio.
 *
 * El nombre estaba escrito tres veces —en el menú, en el título y en el
 * selector de páginas— y se habían ido separando. Aquí se nombra una vez y
 * todos leen de la misma lista.
 */
const NOMBRE_DE_SECCION: Record<number, string> = {
  [CARD_PAGE]: "Ficha y radar",
  [SIMILARITY_PAGE]: "Similitud",
  [BOARD_PAGE]: "Mesa de detección",
  [RUNS_PAGE]: "Carreras",
  [RANK_PAGE]: "Ranking",
  [DATA_PAGE]: "Base activa",
  [STYLE_PAGE]: "Estilo de juego",
  [SNAPSHOT_PAGE]: "Ficha ampliada",
  [SEGUIMIENTO_PAGE]: "Seguimiento",
};

/**
 * Quién firma el informe. Hay una firma guardada por encargo —Cavalry y
 * Maldonado son clientes distintos y no se firman igual— más una temporal
 * para el trabajo suelto que no es de ninguno de los dos.
 */
type Firma = { nombre: string; cargo: string; /** Escudo del club en alta resolución (data URI), para que salga nítido al imprimir. */ escudo?: string };
type ClaveFirma = "cavalry" | "maldonado" | "temporal";
const FIRMAS_POR_DEFECTO: Record<ClaveFirma, Firma> = {
  cavalry: { nombre: "Felipe Ormazabal", cargo: "Scouting · Cavalry FC" },
  maldonado: { nombre: "Felipe Ormazabal", cargo: "Detección · Deportivo Maldonado" },
  temporal: { nombre: "Felipe Ormazabal", cargo: "Scouting report" },
};
const CLAVE_FIRMAS = "fos-scout-firmas-v1";

type ProfileAssetField = "playerImage" | "clubLogo" | "leagueLogo";

const TRANSFERMARKT_LOGO = process.env.NEXT_PUBLIC_GITHUB_PAGES === "true"
  ? "/fos-scout-lab/tm_logo.svg"
  : "/tm_logo.svg";

const PROFILE_ASSETS: Array<{ field: ProfileAssetField; label: string; linkLabel: string }> = [
  { field: "playerImage", label: "Foto del jugador", linkLabel: "Jugador" },
  { field: "clubLogo", label: "Escudo del club", linkLabel: "Escudo" },
  { field: "leagueLogo", label: "Logo de la liga", linkLabel: "Liga" },
];

/** Los rótulos que la ficha pone sola; cualquier otro lo escribió el usuario y se respeta. */
const ETIQUETAS_DE_BASE = ["BASE ANALIZADA", "BASES ANALIZADAS", "Base analizada", "Bases analizadas"];

export default function ScoutStudio() {
  const [lang, setLang] = useState<Lang>("es");
  const [langLoaded, setLangLoaded] = useState(false);
  const [reportPage, setReportPageSinFundido] = useState<ReportPage>(CARD_PAGE);
  // Cambiar de página es un fundido corto, no un salto (app/transicion.ts).
  const setReportPage = (pagina: ReportPage) => { if (pagina !== reportPage) conTransicion(() => setReportPageSinFundido(pagina)); };
  /**
   * Las páginas que ya se abrieron alguna vez.
   *
   * Antes cada pestaña se desmontaba al salir de ella y volvía en blanco:
   * los filtros del ranking, el jugador buscado, y sobre todo el fondo del
   * buscador entre ligas, que cuesta minutos de descarga. Ahora una página
   * se monta la primera vez que se visita y a partir de ahí solo se oculta,
   * así que conserva su estado.
   *
   * Montarlas todas de entrada sería peor: la pasada de rankings recorre la
   * base entera, y pagarla por una pestaña que quizá no se abra no tiene
   * sentido. Por eso se van sumando según se visitan.
   */
  const [paginasAbiertas, setPaginasAbiertas] = useState<ReportPage[]>([CARD_PAGE]);
  useEffect(() => {
    setPaginasAbiertas((abiertas) => (abiertas.includes(reportPage) ? abiertas : [...abiertas, reportPage]));
  }, [reportPage]);
  /** Si la página debe verse ahora: al imprimir manda el juego de páginas. */
  const paginaVisible = (pagina: ReportPage) => (printRun ? printRun.includes(pagina) : reportPage === pagina);
  /** Si debe existir en el DOM: ya se visitó, o entra en la impresión. */
  const paginaMontada = (pagina: ReportPage) => paginasAbiertas.includes(pagina) || Boolean(printRun?.includes(pagina));
  // `hoja-N` dice de qué página es cada hoja, para saber al imprimir cuáles están vacías.
  const claseHoja = (pagina: ReportPage) => `legal-page-shell hoja-${pagina}${paginaVisible(pagina) ? "" : " is-hidden"}`;
  // Cavalry y Maldonado son encargos distintos: comparten los datos cargados
  // pero no el flujo. El espacio elegido decide qué pestañas existen.
  const [espacio, setEspacio] = useState<"cavalry" | "maldonado">("cavalry");
  const [firmas, setFirmas] = useState<Record<ClaveFirma, Firma>>(FIRMAS_POR_DEFECTO);
  // La firma temporal es un interruptor, no un tercer espacio: sirve para el
  // informe que no va a ninguno de los dos clubes y arrastra la paleta neutra.
  const [firmaTemporal, setFirmaTemporal] = useState(false);
  // Vista rápida del reporte desde la mesa de Maldonado: no cambia de página,
  // solo abre el mismo reporte encima en una ventana. Se cierra sola si se
  // recarga el jugador desde la mesa: el clic siguiente ya la deja abierta.
  const [boardPreviewOpen, setBoardPreviewOpen] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [printPages, setPrintPages] = useState<ReportPage[]>([CARD_PAGE, SIMILARITY_PAGE]);
  const [printRun, setPrintRun] = useState<ReportPage[] | null>(null);
  /*
   * Las hojas que hoy saldrían en blanco: Entre ligas sin jugador de
   * referencia, Carreras sin carreras cargadas, Flujo sin liga, Estilo sin
   * equipo, un Ranking en el que nadie pasa los filtros. Antes se imprimían
   * igual, como una hoja con la cabecera y nada más. Se miran al abrir el
   * diálogo: cada página marca su raíz con `data-hoja-vacia`, y las que piden
   * elegir algo y nunca se abrieron están vacías por fuerza.
   */
  const [paginasVacias, setPaginasVacias] = useState<ReportPage[]>([]);
  // Con la temporada anterior por defecto: la ficha mide al jugador con sus dos
  // últimas temporadas cuando existen. Se recuerda; se apaga en Base activa.
  const [conTemporadaAnterior, setConTemporadaAnterior] = useState(true);
  function cambiarTemporadaAnterior(encendida: boolean) {
    setConTemporadaAnterior(encendida);
    try { window.localStorage.setItem("fos-temporada-anterior-v1", encendida ? "si" : "no"); } catch { /* preferencia opcional */ }
  }
  const [sourceDatasets, setSourceDatasets] = useState<SourceDataset[]>([]);
  /** Cuándo se pulsó Imprimir: el pie de cada hoja dice cuándo se generó el PDF. */
  const [impresoEl, setImpresoEl] = useState<number | null>(null);
  /**
   * Competiciones apagadas: siguen descargadas pero fuera del cruce.
   *
   * Es distinto de quitarlas. Apagar la MLS para mirar un rato sin ella y
   * volver a encenderla no debería costar otra descarga de la API; quitarla
   * sí la saca del todo. Se guarda por nombre de archivo porque es lo que
   * identifica a una base dentro de la sesión.
   */
  const [ligasApagadas, setLigasApagadas] = useState<string[]>([]);
  /** El catálogo de StatsBomb: de aquí sale la temporada anterior que se recomienda en la ficha. */
  const [catalogoSb, setCatalogoSb] = useState<ApiCompetition[]>([]);
  const [apiDialogOpen, setApiDialogOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<SourcesStatus | null | "offline">(null);
  const [cargaTotal, setCargaTotal] = useState("");
  const [apiCompetitions, setApiCompetitions] = useState<{ statsbomb: ApiCompetition[]; skillcorner: ApiCompetition[] }>({ statsbomb: [], skillcorner: [] });
  const [apiSelection, setApiSelection] = useState<{ statsbomb: string; skillcorner: string }>({ statsbomb: "", skillcorner: "" });
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  // Oferta automática de enlace con SkillCorner tras cargar una base
  // Wyscout o StatsBomb: elegir competición física, cargando, o resumen.
  const [scLink, setScLink] = useState<null | { stage: "offer" | "loading" | "done"; candidates: ApiCompetition[]; selection: string; linked?: number; total?: number; filled?: number; columns?: number; error?: string }>(null);
  const [radarColorMode, setRadarColorMode] = useState<"groups" | "platform">("groups");
  const [aiLoading, setAiLoading] = useState("");
  const [aiControlsHidden, setAiControlsHidden] = useState(true);
  // Métricas elegidas a mano, por perfil. Sin entrada para un perfil, manda su set por defecto.
  const [metricPicks, setMetricPicks] = useState<Record<string, string[]>>({});
  const [aiError, setAiError] = useState("");
  const [printLayoutError, setPrintLayoutError] = useState("");
  const [readingOverride, setReadingOverride] = useState("");
  const [reportRows, setReportRows] = useState<DataRow[]>([]);
  const [reportFileName, setReportFileName] = useState("Sin datos cargados");
  const [reportSourceCount, setReportSourceCount] = useState(0);
  const [combinedBaseName, setCombinedBaseName] = useState("Combinación temporal 01");
  const [analysisLabel, setAnalysisLabel] = useState("BASE ANALIZADA");
  const [analysisSourceTitle, setAnalysisSourceTitle] = useState("");
  const [reportRecipientName, setReportRecipientName] = useState("");
  const [reportRecipientLogoUrl, setReportRecipientLogoUrl] = useState("");
  /*
   * Claro u oscuro. La paleta clara ya existía en el CSS pero estaba muerta:
   * un segundo :root la pisaba entera, así que nadie la había visto nunca.
   * Ahora cuelga de data-tema y se recuerda entre sesiones.
   */
  const [tema, setTema] = useState<"oscuro" | "claro">("claro");
  /*
   * El menú, en panel.
   *
   * Nueve destinos no caben en una tira sin recortarse, y una columna fija se
   * come doscientos treinta píxeles de ancho todo el rato aunque casi siempre
   * se trabaje dentro de una sección. En panel aparece cuando se pide y
   * devuelve el ancho al contenido, que es de quien era.
   */
  const [menuAbierto, setMenuAbierto] = useState(false);
  // El panel "Personalizar" de la ficha (antes la columna izquierda).
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false);
  // Al abrirlo, el foco entra; Escape lo cierra y el foco vuelve al botón que lo abrió.
  const cajonDeAjustes = useCajonLateral(ajustesAbiertos, () => setAjustesAbiertos(false));
  function abrirAjustes(seccion?: string) {
    setAjustesAbiertos(true);
    // Abierto desde «Métricas»: va a esa sección, y el foco con ella.
    if (seccion) requestAnimationFrame(() => {
      const destino = document.getElementById(seccion);
      destino?.scrollIntoView({ block: "start" });
      if (destino) enfocablesDe(destino)[0]?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem("fos-scout-tema");
      if (guardado === "claro" || guardado === "oscuro") setTema(guardado);
    } catch { /* la preferencia es opcional */ }
  }, []);
  /*
   * La interfaz y las hojas van juntas. Las páginas de análisis (Ficha
   * ampliada, Similitud, Ranking…) se pintan con el tema de la interfaz y la
   * ficha con el de su hoja: con la interfaz clara y la hoja Night, la ficha
   * salía negra y las demás páginas blancas. Elegir una hoja oscura pone la
   * interfaz en oscuro, y cambiar la interfaz pasa la hoja a su pareja del
   * otro tono (Cavalry ↔ Cavalry claro, Negro ↔ Blanco…).
   */
  function guardarTema(siguiente: "claro" | "oscuro") {
    setTema(siguiente);
    try { window.localStorage.setItem("fos-scout-tema", siguiente); } catch { /* opcional */ }
  }
  // Las dos con un fundido corto: sin él, pasar de oscuro a claro es un fogonazo.
  function cambiarTema(claro: boolean) {
    conTransicion(() => {
      guardarTema(claro ? "claro" : "oscuro");
      setReportTheme((actual) => hojaDelTono(actual, !claro, espacio));
    });
  }
  function elegirHoja(opcion: ReportTheme) {
    conTransicion(() => {
      setReportTheme(opcion);
      guardarTema(opcion.oscuro ? "oscuro" : "claro");
    });
  }

  const [reportTheme, setReportTheme] = useState<ReportTheme>(DEFAULT_REPORT_THEME);
  const [reportThemeLoaded, setReportThemeLoaded] = useState(false);
  const [aparienciaAbierta, setAparienciaAbierta] = useState(false);
  /* Los diálogos: el foco entra al abrir, Tab no se sale por detrás del velo,
     Escape cierra y el foco vuelve a donde estaba (lib en useFoco). El de
     SkillCorner no se cierra mientras enlaza, igual que con el clic fuera. */
  const dialogoApi = useDialogo(apiDialogOpen, () => setApiDialogOpen(false));
  const dialogoSkillcorner = useDialogo(Boolean(scLink), () => setScLink(null), scLink?.stage !== "loading");
  const dialogoVistaRapida = useDialogo(boardPreviewOpen, () => setBoardPreviewOpen(false));
  const dialogoImprimir = useDialogo(printDialogOpen, () => setPrintDialogOpen(false));
  const [tipografia, setTipografia] = useState(TIPOGRAFIA_PREDETERMINADA);
  const [retrato, setRetrato] = useState<string>(RETRATO_PREDETERMINADO);
  // El estilo del recuadro del jugador cuelga de <body data-retrato> y se recuerda entre sesiones.
  useEffect(() => {
    try { const guardado = window.localStorage.getItem("fos-scout-retrato"); if (guardado && RETRATOS.some((x) => x.id === guardado)) setRetrato(guardado); } catch { /* opcional */ }
  }, []);
  useEffect(() => {
    document.body.dataset.retrato = retrato;
    try { window.localStorage.setItem("fos-scout-retrato", retrato); } catch { /* opcional */ }
  }, [retrato]);
  // La tipografía vive en <body>: se recuerda entre sesiones y se aplica a interfaz, hoja e impresión.
  useEffect(() => {
    try { const guardada = window.localStorage.getItem("fos-scout-tipografia"); if (guardada && TIPOGRAFIAS.some((x) => x.id === guardada)) setTipografia(guardada); } catch { /* opcional */ }
  }, []);
  useEffect(() => {
    const raiz = document.body; // next/font define sus variables en <body>: las de aquí tienen que ir al mismo nivel para ganarles
    const todas = ["--font-ui", "--font-barlow", "--font-oswald", "--font-barlow-condensed"];
    todas.forEach((nombre) => raiz.style.removeProperty(nombre));
    Object.entries(variablesDeTipografia(tipografia)).forEach(([nombre, valor]) => raiz.style.setProperty(nombre, valor));
    try { window.localStorage.setItem("fos-scout-tipografia", tipografia); } catch { /* opcional */ }
  }, [tipografia]);
  const [, setSelectedTeam] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState(0);
  const [minimumMinutes, setMinimumMinutes] = useState(500);
  const [cohort, setCohort] = useState("AUTO");
  const [reportError, setReportError] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [profile, setProfile] = useState<TransfermarktProfile>(() => profileFromReport(null));
  const [transfermarktUrl, setTransfermarktUrl] = useState("");
  const [transfermarktLoading, setTransfermarktLoading] = useState(false);
  const [transfermarktError, setTransfermarktError] = useState("");
  const [backgroundRemoving, setBackgroundRemoving] = useState(false);
  const [backgroundRemovalStatus, setBackgroundRemovalStatus] = useState("");
  const [assetSourceStatus, setAssetSourceStatus] = useState("");
  const reportInputRef = useRef<HTMLInputElement>(null);
  const printFileNameRef = useRef("");
  /** A quién se compara en Similitud: entra en el nombre del PDF. */
  const [comparableDeSimilitud, setComparableDeSimilitud] = useState<string | null>(null);
  /** Cada cruce de la base toma un turno; el que llega tarde no pisa al siguiente. */
  const turnoDelCruce = useRef(0);

  // El idioma activo alimenta t()/tf() en todo el árbol; debe fijarse antes
  // de calcular cualquier texto del render.
  setActiveLang(lang);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const players = useMemo(() => playerOptionsFor(reportRows), [reportRows, lang]);

  /*
   * La base activa y su red de filtros. Se llama al hook aquí porque esta
   * pantalla también los necesita —el selector de club y jugador se acota con
   * ellos— y no puede consumir el contexto que ella misma reparte.
   */
  const basesActivas = useMemo(() => sourceDatasets.filter((dataset) => !ligasApagadas.includes(dataset.fileName)), [sourceDatasets, ligasApagadas]);
  const base = useEstadoDeBase({
    rows: reportRows,
    datasets: sourceDatasets,
    activas: basesActivas,
    // Las listas (Ranking, Pizarra) se miden con su período: solo se cruza si están abiertas.
    conVista: paginaMontada(RANK_PAGE) || paginaMontada(BOARD_PAGE),
    nombre: reportFileName,
    minutosMin: minimumMinutes,
    onMinutosMin: setMinimumMinutes,
  });

  /*
   * Filtro de liga y año para elegir jugador.
   *
   * Con las dieciséis ligas cargadas, el desplegable de equipos pasa de ocho
   * clubes a más de doscientos y encontrar el tuyo es imposible. Estos dos
   * selectores acotan la lista; no tocan el informe, que se sigue calculando
   * contra la base entera. Es la misma decisión que en el ranking: acotan a
   * quién ves, no cómo se le mide, porque un percentil recalculado contra una
   * sola liga diría algo muy distinto del que estabas leyendo.
   */
  const procedencias = useMemo(() => ligasDeBases(sourceDatasets), [sourceDatasets]);
  const origenes = useMemo(
    () => (procedencias.length > 1 ? origenPorFila(reportRows, procedencias) : null),
    [reportRows, procedencias],
  );

  /*
   * A quién se puede elegir. Sale de los filtros globales, así que acotar por
   * liga en el ranking deja también acotado el selector de club de la ficha:
   * es la misma pregunta y ahora tiene una sola respuesta.
   */
  /*
   * Con un año elegido, cada jugador aparece con el club de ESE año, no con el
   * último: quien cambió de equipo salía en la lista de su club nuevo aunque
   * se estuviera mirando la temporada anterior.
   */
  const jugadoresVisibles = useMemo(() => {
    const { anio, liga } = base.filtros;
    return players.filter((player) => base.pasaFiltros(player.index)).map((player) => {
      if (!anio && liga === "TODAS") return player;
      // La temporada más reciente que encaja con el filtro: con solo la liga,
      // la última suya en esa liga (quien pasó de la USL a la MLS Next Pro
      // sale, filtrando por la USL, con su club de la USL).
      const temporada = temporadasDeFila(reportRows[player.index])
        .find((t) => (!anio || inicioDe(t) === anio) && (liga === "TODAS" || t.ligas.includes(liga)));
      const equipo = temporada ? (liga !== "TODAS" ? temporada.equipoPorLiga[liga] : "") || temporada.equipo : "";
      return equipo ? { ...player, team: equipo } : player;
    });
  }, [players, base, reportRows]);

  // La liga con la que se agrupa a un jugador en el menú de clubes: la del
  // filtro si la tiene, la de ese año si hay año elegido, y si no la primera.
  const ligaDeFila = (indice: number) => {
    const ligas = base.procedencia?.[indice]?.ligas ?? [];
    if (base.filtros.liga !== "TODAS" && ligas.includes(base.filtros.liga)) return base.filtros.liga;
    if (base.filtros.anio) {
      const temporada = temporadasDeFila(reportRows[indice]).find((t) => inicioDe(t) === base.filtros.anio);
      if (temporada?.ligas[0]) return temporada.ligas[0];
    }
    return ligas[0] ?? base.competiciones[0]?.liga ?? "";
  };
  /*
   * Qué temporada del jugador se mira, y cuáles anteriores se incluyen.
   *
   * Antes la ficha miraba siempre su última temporada y, como anterior, la
   * siguiente de la lista: con un año más viejo elegido en el filtro seguía
   * enseñando 2026 y 2025. Ahora la de referencia es la que pida el filtro de
   * año o el selector de la ficha —entre TODAS las temporadas en que aparece
   * en las bases cargadas—, y la anterior es la previa a esa.
   *
   * El informe se rehace sobre las bases de esas temporadas y nada más —el
   * jugador Y su cohorte—, para que la comparación siga siendo entre iguales.
   * Si lo pedido coincide con todo lo cargado, sirve la fila fusionada y no
   * se recalcula nada.
   */
  const filaElegida = reportRows[selectedPlayer];
  const temporadasDeLaFila = temporadasDeFila(filaElegida);
  const claveDelJugador = `${String(filaElegida?.Player ?? "")}|${String(filaElegida?.["Birth date"] ?? "")}`;
  /*
   * El período de cada jugador: una temporada o la media de varias. Lo
   * contesta el scout donde se dibuja —ficha, comparación, ficha ampliada—
   * y se recuerda por jugador en este navegador. Las tres páginas leen el
   * mismo. Sin contestar, se mide con la última (o la del filtro de año).
   */
  const [periodos, setPeriodos] = useState<Record<string, Periodo>>({});
  useEffect(() => {
    try {
      const leido: unknown = JSON.parse(window.localStorage.getItem(CLAVE_PERIODOS) ?? "null");
      if (leido && typeof leido === "object" && !Array.isArray(leido)) setPeriodos(leido as Record<string, Periodo>);
    } catch { /* sin nada guardado */ }
  }, []);
  function cambiarPeriodo(clave: string, periodo: Periodo) {
    setPeriodos((antes) => {
      const siguiente = { ...antes, [clave]: periodo };
      try { window.localStorage.setItem(CLAVE_PERIODOS, JSON.stringify(siguiente)); } catch { /* sigue en esta sesión */ }
      return siguiente;
    });
  }
  /*
   * Atrás y adelante (los del navegador y los de la barra) recorren páginas
   * y jugadores sin salir de la plataforma. Y los últimos vistos.
   */
  const indicePorClave = useMemo(() => {
    const mapa = new Map<string, number>();
    reportRows.forEach((fila, indice) => {
      const clave = `${String(fila.Player ?? "")}|${String(fila["Birth date"] ?? "")}`;
      if (!mapa.has(clave)) mapa.set(clave, indice);
    });
    return mapa;
  }, [reportRows]);
  // La fuerza de los clubes de cada base cargada (lib/fuerzaDelClub): para el Ranking y la ficha.
  const fuerzaDeClubes = useFuerzaDeClubes(basesActivas, catalogoSb, paginaMontada(RANK_PAGE) || paginaMontada(CARD_PAGE) || paginaMontada(SIMILARITY_PAGE));
  const historial = useHistorialDeNavegacion(reportPage, claveDelJugador, (pagina, jugador) => {
    setReportPage(pagina as ReportPage);
    const indice = indicePorClave.get(jugador);
    if (indice !== undefined && indice !== selectedPlayer) selectPlayer(indice);
  });
  // La lista de jugadores va en orden alfabético: se busca por índice, no por posición.
  const jugadorPorIndice = useMemo(() => new Map(players.map((jugador) => [jugador.index, jugador])), [players]);
  // Para "Explorar por liga" en la barra: la liga de cada jugador.
  const jugadoresDeLaBarra = useMemo(() => players.map((jugador) => ({ ...jugador, ligas: base.procedencia?.[jugador.index]?.ligas ?? [] })), [players, base.procedencia]);
  // Lo justo de las listas: si se sigue a este jugador y cuántos hay. Con el
  // estado entero, cada tecla en una nota repintaba toda la app.
  const siguiendoAlElegido = useSiguiendo(claveDelJugador);
  const jugadoresSeguidos = useJugadoresSeguidos();
  const [recientes, setRecientes] = useState<string[]>([]);
  useEffect(() => {
    if (!filaElegida?.Player) return;
    setRecientes((antes) => [claveDelJugador, ...antes.filter((clave) => clave !== claveDelJugador)].slice(0, 8));
  }, [claveDelJugador, filaElegida?.Player]);
  // Con datos cargados, salir o recargar avisa antes: se perdería lo cargado.
  useEffect(() => {
    if (!reportRows.length) return;
    const avisar = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = ""; };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [reportRows.length]);
  const periodoGuardado = periodos[claveDelJugador];
  const aniosConMetricas = temporadasDeLaFila.map((temporada) => temporada.anio);
  const periodoValido = periodoGuardado && periodoGuardado.anios.some((anio) => aniosConMetricas.includes(anio))
    ? { modo: periodoGuardado.modo, anios: periodoGuardado.anios.filter((anio) => aniosConMetricas.includes(anio)) }
    : null;
  /*
   * El período que se usa: lo contestado para este jugador; si no, el de las
   * listas (abrirle desde el Ranking de 2025 enseña su 2025, y desde la
   * media, su media) cuando tiene esas temporadas y no hay filtro de año
   * puesto —entonces manda el filtro—; si no, la última.
   */
  const delPeriodoDeLasListas = base.filtros.anio ? [] : base.vista.periodo.anios.filter((anio) => aniosConMetricas.includes(anio));
  const periodoEfectivo: Periodo | null = periodoValido
    ?? (delPeriodoDeLasListas.length ? { modo: delPeriodoDeLasListas.length > 1 ? "media" : "una", anios: delPeriodoDeLasListas } : null);
  const indiceDeReferencia = (() => {
    // La más reciente de las elegidas manda: las demás entran como anteriores.
    if (periodoEfectivo) {
      const masReciente = Math.max(...periodoEfectivo.anios);
      const elegida = temporadasDeLaFila.findIndex((temporada) => temporada.anio === masReciente);
      if (elegida >= 0) return elegida;
    }
    const { anio, liga } = base.filtros;
    if (anio || liga !== "TODAS") {
      const delFiltro = temporadasDeLaFila.findIndex((temporada) => (!anio || inicioDe(temporada) === anio)
        && (liga === "TODAS" || temporada.ligas.includes(liga)));
      if (delFiltro >= 0) return delFiltro;
    }
    return 0;
  })();
  const temporadaDeReferencia = temporadasDeLaFila[indiceDeReferencia] ?? null;
  /*
   * Las anteriores que entran salen del período; aquí solo se recuerdan las
   * añadidas a mano que se quieren ver en la ficha (no entran en el radar).
   */
  const [seleccionesPrevias, setSeleccionesPrevias] = useState<Record<string, string[]>>({});
  const contextoDeTemporadas = `${claveDelJugador}|${temporadaDeReferencia ? inicioDe(temporadaDeReferencia) : 0}`;
  const inicioDeReferencia = temporadaDeReferencia ? inicioDe(temporadaDeReferencia) : 0;
  /*
   * Las añadidas a mano o desde una fila de Wyscout traen números de temporada:
   * la ficha las enseña; los años que alimentan el radar salen de las bases.
   */
  const [temporadasAMano, setTemporadasAMano] = useState<Record<string, TemporadaAMano[]>>({});
  const manualesElegidas = (seleccionesPrevias[contextoDeTemporadas] ?? []).filter((clave) => clave.startsWith("mano:"));
  const seleccionDeTemporadas = temporadasDeFicha(temporadaDeReferencia, temporadasDeLaFila,
    temporadasAMano[claveDelJugador] ?? [], [
      ...(periodoEfectivo?.modo === "media" ? periodoEfectivo.anios.filter((anio) => anio !== temporadaDeReferencia?.anio).map((anio) => `base:${anio}`) : []),
      ...manualesElegidas,
    ]);
  /** Las temporadas del jugador para la pregunta: con métricas (de la más reciente) y las añadidas a mano. */
  const temporadasDelPeriodo: TemporadaDelPeriodo[] = [
    ...[...temporadasDeLaFila].sort((a, b) => b.anio - a.anio).map((temporada) => ({
      clave: `base:${temporada.anio}`, anio: temporada.anio, etiqueta: temporada.etiqueta, minutos: temporada.minutos,
      detalle: [temporada.equipo, temporada.ligas.join(", ")].filter(Boolean).join(" · "),
    })),
    ...(temporadasAMano[claveDelJugador] ?? []).map((temporada) => ({
      clave: `mano:${temporada.id}`, anio: 0, etiqueta: temporada.etiqueta, minutos: temporada.minutos, aMano: true,
      detalle: [temporada.equipo, temporada.liga].filter(Boolean).join(" · "),
    })),
  ];
  const periodoDelJugador: Periodo = periodoEfectivo ?? { modo: "una", anios: temporadaDeReferencia ? [temporadaDeReferencia.anio] : [] };
  const periodoContestado = Boolean(periodoValido);
  /*
   * De dónde sacar la forma reciente: su liga y temporada de referencia en el
   * catálogo de StatsBomb, su club y su nombre. Solo si esa temporada viene de
   * StatsBomb (un Excel de Wyscout no tiene partidos que pedir).
   */
  const fuenteDeForma = useMemo(() => fuenteDeFormaDe(filaElegida, temporadaDeReferencia, catalogoSb), [temporadaDeReferencia, filaElegida, catalogoSb]);
  // Las barras conservan una sola marca: la anterior con métricas más reciente de las elegidas.
  const temporadaPrevia = seleccionDeTemporadas.anteriores.find((temporada) => !temporada.aMano) ?? null;
  const aniosDelInforme = seleccionDeTemporadas.anios;
  function cambiarSeleccionDeTemporadas(cambiar: (claves: string[]) => string[]) {
    setSeleccionesPrevias((anteriores) => {
      const siguiente = { ...anteriores, [contextoDeTemporadas]: cambiar(anteriores[contextoDeTemporadas] ?? seleccionDeTemporadas.seleccion) };
      try { window.localStorage.setItem("fos-scout-temporadas-incluidas-v1", JSON.stringify(siguiente)); } catch { /* sigue en esta sesión */ }
      return siguiente;
    });
  }
  function incluirTemporada(clave: string) {
    cambiarSeleccionDeTemporadas((claves) => [...new Set([...claves, clave])]);
  }
  // Excepción puntual, no se recuerda: mezcla temporadas (un 2026/2027 queda fuera de un 2026 por ser el año 2027).
  const [medirTodasLasTemporadas, setMedirTodasLasTemporadas] = useState(false);
  const hayOtrasTemporadas = aniosDelInforme.length > 0 && basesActivas.some((dataset) => !aniosDelInforme.includes(dataset.season));
  const claveDelCruce = hayOtrasTemporadas && !medirTodasLasTemporadas ? aniosDelInforme.join(",") : "";
  const cruceDeTemporadas = useCruceDeAnios(basesActivas, claveDelCruce);
  const indiceEnElCruce = useMemo(() => {
    if (!cruceDeTemporadas || !filaElegida) return -1;
    const nombre = String(filaElegida.Player ?? "");
    const nacimiento = String(filaElegida["Birth date"] ?? "");
    return cruceDeTemporadas.findIndex((fila) => String(fila.Player ?? "") === nombre
      && (!nacimiento || !fila["Birth date"] || String(fila["Birth date"]) === nacimiento));
  }, [cruceDeTemporadas, filaElegida]);
  const filasDelInforme = cruceDeTemporadas && indiceEnElCruce >= 0 ? cruceDeTemporadas : reportRows;
  /*
   * Similitud mide al objetivo con las mismas temporadas que la ficha: el
   * ranking entero se rehace sobre ese período (todos con esas temporadas).
   * Sus temporadas van como fichas; las añadidas a mano salen en gris.
   */
  const origenesDelCruce = useMemo(
    () => (cruceDeTemporadas && procedencias.length > 1 ? origenPorFila(cruceDeTemporadas, procedencias) : null),
    [cruceDeTemporadas, procedencias],
  );
  const periodoDeSimilitud = cruceDeTemporadas && indiceEnElCruce >= 0
    ? { filas: cruceDeTemporadas, indice: indiceEnElCruce, procedencia: origenesDelCruce }
    : null;
  /** "2025 + 2026": con qué temporadas se mide, para la ficha ampliada y Similitud. */
  const textoDelPeriodoDelJugador = medirTodasLasTemporadas ? "" : textoDelPeriodo(temporadasDelPeriodo, periodoDelJugador);
  /** La pregunta de temporadas del jugador principal: la misma en ficha, comparación y ficha ampliada. */
  const preguntaDePeriodo = (donde: string, periodo: Periodo = periodoDelJugador) => temporadaDeReferencia && !medirTodasLasTemporadas
    ? <PeriodoDelJugador jugador={String(filaElegida?.Player ?? "")} temporadas={temporadasDelPeriodo} periodo={periodo}
      respondido={periodoContestado} onCambiar={(periodo) => cambiarPeriodo(claveDelJugador, periodo)} donde={donde} deshabilitado={reportLoading} />
    : null;
  const indiceDelInforme = cruceDeTemporadas && indiceEnElCruce >= 0 ? indiceEnElCruce : selectedPlayer;
  /** Si SkillCorner no publica su liga en la temporada que se mira, o solo sus físicos: la ficha lo dice. */
  const avisoSc = useMemo(() => {
    if (!temporadaDeReferencia) return "";
    const aviso = avisoSkillcorner(basesActivas, temporadaDeReferencia.ligas, temporadaDeReferencia.etiqueta, String(filasDelInforme[indiceDelInforme]?.["Data sources"] ?? ""));
    return aviso ? textoDeAvisoSkillcorner(aviso) : "";
    // lang: el texto cambia de idioma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [temporadaDeReferencia, basesActivas, filasDelInforme, indiceDelInforme, lang]);
  /*
   * La Ficha ampliada, mientras no se conteste la pregunta de temporadas de
   * este jugador, se mide con la media de todas sus temporadas cargadas
   * (ponderada por minutos), y sus mapas suman los partidos de todas: es la
   * hoja para leer su perfil de dos o más temporadas. Contestada, manda la
   * respuesta, igual que en la ficha y en Similitud.
   */
  const ordenados = (anios: number[]) => [...anios].sort((a, b) => a - b);
  const periodoDeLaAmpliada: Periodo = periodoValido
    ?? (aniosConMetricas.length > 1 ? { modo: "media", anios: ordenados(aniosConMetricas) } : periodoDelJugador);
  const aniosDeLaAmpliada = periodoDeLaAmpliada.modo === "media" ? ordenados(periodoDeLaAmpliada.anios) : ordenados(aniosDelInforme);
  const ampliadaComoLaFicha = medirTodasLasTemporadas || aniosDeLaAmpliada.join(",") === ordenados(aniosDelInforme).join(",");
  // Si sus temporadas son todas las cargadas, la base entera ya es esa media.
  // El cruce se hace solo con la hoja abierta (o al imprimirla); mientras
  // tanto, la base entera: son todas sus temporadas, así que su fila ya es la
  // media, y solo el grupo con el que se compara se afina al terminar.
  const claveDeLaAmpliada = !ampliadaComoLaFicha && paginaMontada(SNAPSHOT_PAGE) && basesActivas.some((dataset) => !aniosDeLaAmpliada.includes(dataset.season)) ? aniosDeLaAmpliada.join(",") : "";
  const cruceDeLaAmpliada = useCruceDeAnios(basesActivas, claveDeLaAmpliada);
  const filasDeLaAmpliada = ampliadaComoLaFicha ? null : (claveDeLaAmpliada && cruceDeLaAmpliada) || reportRows;
  const indiceEnLaAmpliada = useMemo(() => {
    if (!filasDeLaAmpliada || !filaElegida) return -1;
    const nombre = String(filaElegida.Player ?? "");
    const nacimiento = String(filaElegida["Birth date"] ?? "");
    return filasDeLaAmpliada.findIndex((fila) => String(fila.Player ?? "") === nombre
      && (!nacimiento || !fila["Birth date"] || String(fila["Birth date"]) === nacimiento));
  }, [filasDeLaAmpliada, filaElegida]);
  // Mientras se cruza la media, la ficha ampliada enseña lo de la ficha y lo dice así.
  const conLaMediaDeLaAmpliada = Boolean(filasDeLaAmpliada) && indiceEnLaAmpliada >= 0;
  const periodoDeLasPiezas = conLaMediaDeLaAmpliada ? periodoDeLaAmpliada : periodoDelJugador;
  const filasDeLasPiezas = conLaMediaDeLaAmpliada && filasDeLaAmpliada ? filasDeLaAmpliada : filasDelInforme;
  const indiceDeLasPiezas = conLaMediaDeLaAmpliada ? indiceEnLaAmpliada : indiceDelInforme;
  const textoDelPeriodoDeLasPiezas = medirTodasLasTemporadas ? "" : textoDelPeriodo(temporadasDelPeriodo, periodoDeLasPiezas);
  // Las temporadas cuyos partidos suman los mapas: las de la media, si la hay.
  const temporadasDeLosMapas = periodoDeLasPiezas.modo === "media" && !medirTodasLasTemporadas
    ? temporadasDeLaFila.filter((temporada) => periodoDeLasPiezas.anios.includes(temporada.anio)).map((temporada) => temporada.etiqueta)
    : [];
  /** Un jugador de las filas de las piezas, en la base entera (para abrir su ficha). */
  const enLaBase = (indice: number) => {
    if (filasDeLasPiezas === reportRows) return indice;
    const fila = filasDeLasPiezas[indice];
    const nombre = String(fila?.Player ?? "");
    const nacimiento = String(fila?.["Birth date"] ?? "");
    return reportRows.findIndex((otra) => String(otra.Player ?? "") === nombre && (!nacimiento || !otra["Birth date"] || String(otra["Birth date"]) === nacimiento));
  };
  /*
   * Contra quién se mide la ficha. Por defecto, contra los de su puesto en su
   * misma liga y temporada: con dieciséis ligas cargadas, un jugador de la CPL
   * cambiaba 6 puntos de media —y hasta 40 en una métrica— según qué más
   * hubiera en la base, y el número dejaba de ser suyo. El nivel de la liga
   * se dice aparte, junto al índice. Con una sola competición cargada las dos
   * opciones son lo mismo y no se ofrece elegir.
   */
  const [medirContra, setMedirContra] = useState<"liga" | "todas">("liga");
  useEffect(() => {
    try { if (window.localStorage.getItem("fos-medir-contra-v1") === "todas") setMedirContra("todas"); } catch { /* preferencia opcional */ }
  }, []);
  function cambiarMedirContra(valor: "liga" | "todas") {
    setMedirContra(valor);
    try { window.localStorage.setItem("fos-medir-contra-v1", valor); } catch { /* preferencia opcional */ }
  }
  const clavesDelInforme = useMemo(() => {
    if (procedencias.length < 2) return null;
    const claves = origenPorFila(filasDelInforme, procedencias).map((origen) => origen.claves);
    return new Set(claves.flat()).size > 1 ? claves : null;
  }, [filasDelInforme, procedencias]);
  // Memorizado: un objeto nuevo en cada render hacía que la hoja de forma
  // volviera a medir todas sus métricas (buildPlayerReport) en cada render.
  const porLiga = useMemo(() => (medirContra === "liga" && clavesDelInforme ? { clavesPorFila: clavesDelInforme } : undefined), [medirContra, clavesDelInforme]);
  // Las ligas de cada fila, se mida como se mida: el Top 10 y los parecidos de
  // la Ficha ampliada, que arma su grupo sobre las filas de la temporada que
  // se mira, se acotan a su liga por defecto.
  const ligasDeLasPiezas = useMemo(
    () => (procedencias.length ? origenPorFila(filasDeLasPiezas, procedencias).map((origen) => origen.claves) : null),
    [procedencias, filasDeLasPiezas],
  );
  const report = useMemo(
    () => {
      // El perfil solo se conoce tras construir el informe, y la selección se
      // guarda por perfil: se resuelve primero el perfil y se rehace únicamente
      // si ese perfil tiene métricas elegidas a mano.
      /*
       * Con `rescate`: en la ficha se mira a una persona, y un jugador con
       * minutos no debe quedarse en blanco por algo que no es suyo —que la
       * base no le registre posición, que nadie de su puesto llegue al
       * mínimo, o que su fila solo traiga físicos—. El informe dice cómo se
       * consiguió el radar y la ficha lo escribe al pie.
       */
      const medir = (lente: string, elegidas?: string[]) => (
        buildPlayerReport(filasDelInforme, indiceDelInforme, minimumMinutes, lente, elegidas, { rescate: true, porLiga })
      );
      let base = medir(cohort);
      let lente = cohort;
      // Una cohorte forzada que no tiene nada que decir de este jugador —se
      // quedó puesta "Porteros" y ahora se mira a un extremo— no debe dejarlo
      // vacío: se vuelve a la automática y se avisa.
      if (base && !base.metrics.length && cohort !== "AUTO") {
        const automatica = medir("AUTO");
        if (automatica?.metrics.length) { base = { ...automatica, cohorteDescartada: cohort }; lente = "AUTO"; }
      }
      const picks = base ? metricPicks[base.cohort] : undefined;
      if (!base || !picks) return base;
      // Lo mismo con las métricas elegidas a mano: se guardan por perfil y
      // sobreviven al cambio de base, así que pueden no existir en la que hay
      // cargada ahora. Si no casa ninguna, manda el set del perfil.
      const conElegidas = medir(lente, picks);
      if (!conElegidas?.metrics.length) return { ...base, seleccionDescartada: true };
      return base.cohorteDescartada ? { ...conElegidas, cohorteDescartada: base.cohorteDescartada } : conElegidas;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filasDelInforme, indiceDelInforme, minimumMinutes, cohort, lang, metricPicks, medirContra, clavesDelInforme],
  );
  /*
   * A quién siguen las Carreras: el jugador del informe en la temporada que
   * se mira, con su club y sus ligas de esa temporada. Se arma con valores
   * sueltos para que la hoja no vuelva a buscar en cada render.
   */
  const jugadorDeCarreras = report?.player ?? "";
  const equipoDeCarreras = temporadaDeReferencia?.equipo || report?.team || "";
  const ligasDeCarreras = (temporadaDeReferencia?.ligas ?? []).join("\n");
  const anioDeCarreras = temporadaDeReferencia?.anio || null;
  const carrerasDelInforme = useMemo<JugadorDelInforme | null>(() => (jugadorDeCarreras
    ? { jugador: jugadorDeCarreras, equipo: equipoDeCarreras, ligas: ligasDeCarreras ? ligasDeCarreras.split("\n") : [], anio: anioDeCarreras }
    : null), [jugadorDeCarreras, equipoDeCarreras, ligasDeCarreras, anioDeCarreras]);
  /*
   * El nivel de la liga donde jugó, junto al índice, y ese índice llevado a la
   * CPL con la regla calibrada en lib/nivelDeLiga. Solo en Cavalry: la mesa de
   * Maldonado tiene su propio descuento. La equivalencia solo se da cuando el
   * índice se midió dentro de su liga; medido contra la mezcla de todas, ya
   * lleva dentro una parte del nivel y ajustarlo otra vez lo contaría dos.
   */
  const [feedOpta, setFeedOpta] = useState<EntradaOpta[] | null>(null);
  useEffect(() => {
    if (espacio !== "cavalry" || feedOpta) return;
    let vivo = true;
    void fetchOptaLeagueMeta().then((feed) => { if (vivo && feed) setFeedOpta(feed); });
    return () => { vivo = false; };
  }, [espacio, feedOpta]);
  const nivelDelRanking = useMemo(() => (espacio === "cavalry" ? { feed: feedOpta, referencia: LIGA_DE_REFERENCIA } : null), [espacio, feedOpta]);
  const nivelDeLaFicha = useMemo(() => {
    if (!report || espacio !== "cavalry") return null;
    const temporadas = temporadasDeFila(filasDelInforme[indiceDelInforme]);
    const tramos = temporadas.flatMap((temporada) => temporada.ligas.map((liga) => ({ liga, minutos: temporada.minutos / temporada.ligas.length })));
    const ligas = [...new Set(tramos.map((tramo) => tramo.liga))];
    const niveles = ligas.map((liga) => nivelDeLiga(feedOpta, liga));
    if (!ligas.length || niveles.some((nivel) => !nivel)) return null;
    const referencia = nivelDeLiga(feedOpta, LIGA_DE_REFERENCIA);
    const rating = ratingDeTramos(tramos, feedOpta);
    const medidoEnSuLiga = clavesDelInforme ? report.frente?.modo === "liga" : true;
    const enLaReferencia = ligas.length === 1 && ligas[0] === LIGA_DE_REFERENCIA;
    const equivalente = referencia && rating !== null && medidoEnSuLiga && !enLaReferencia
      ? indiceANivel(report.score, rating, referencia.rating) : null;
    return {
      niveles: niveles as NonNullable<(typeof niveles)[number]>[],
      referencia,
      equivalente,
      enVivo: niveles.every((nivel) => nivel?.enVivo) && (referencia?.enVivo ?? true),
    };
  }, [report, espacio, filasDelInforme, indiceDelInforme, feedOpta, clavesDelInforme]);
  /*
   * Temporadas anteriores que se pueden cargar de StatsBomb: las de las ligas
   * donde aparece el jugador, más viejas que la de referencia y aún sin
   * cargar. La primera de la liga de la referencia es la recomendada. Para
   * cualquier otra liga está "Añadir otra manualmente", con todo el catálogo.
   */
  const catalogoAnterior = useMemo(() => {
    if (!temporadaDeReferencia || !inicioDeReferencia) return [];
    return catalogoSb
      .filter((competicion) => competicion.hasMatches !== false
        && anioDeInicio(String(competicion.season)) > 0 && anioDeInicio(String(competicion.season)) < inicioDeReferencia
        && !sourceDatasets.some((dataset) => dataset.fileName === `StatsBomb · ${competicion.name} ${competicion.season}`))
      .sort((a, b) => String(b.season).localeCompare(String(a.season), "en", { numeric: true }));
  }, [catalogoSb, temporadaDeReferencia, inicioDeReferencia, sourceDatasets]);
  /** Lo que se puede cargar de StatsBomb y aún no está: Similitud lo ofrece para el comparable. */
  const catalogoSinCargar = useMemo(() => catalogoSb.filter((competicion) => competicion.hasMatches !== false
    && !sourceDatasets.some((dataset) => dataset.fileName === `StatsBomb · ${competicion.name} ${competicion.season}`)), [catalogoSb, sourceDatasets]);
  const [previaManual, setPreviaManual] = useState<{ jugador: string; elegida: string } | null>(null);
  const [pedidaAlCatalogo, setPedidaAlCatalogo] = useState<{ jugador: string; competicion: ApiCompetition } | null>(null);
  const manualAbierto = previaManual?.jugador === claveDelJugador;
  // La que se pidió y se cargó, pero en la que el jugador no sale.
  const pedidaSinJugador = pedidaAlCatalogo?.jugador === claveDelJugador && !reportLoading
    && sourceDatasets.some((dataset) => dataset.fileName === `StatsBomb · ${pedidaAlCatalogo.competicion.name} ${pedidaAlCatalogo.competicion.season}`)
    && !temporadasDeLaFila.some((temporada) => temporada.anio === extractSeason(String(pedidaAlCatalogo.competicion.season))
      && temporada.ligas.includes(pedidaAlCatalogo.competicion.name))
    ? pedidaAlCatalogo.competicion : null;

  /** Añade una temporada de StatsBomb sin reemplazar las que ya estaban elegidas. */
  async function cargarTemporadaAnterior(competicion: ApiCompetition) {
    cambiarPeriodo(claveDelJugador, { modo: "media", anios: [...new Set([...periodoDelJugador.anios, extractSeason(String(competicion.season))])] });
    setPedidaAlCatalogo({ jugador: claveDelJugador, competicion });
    setPreviaManual(null);
    await sumarTemporada(competicion);
  }

  useEffect(() => {
    try {
      const leido = JSON.parse(window.localStorage.getItem(CLAVE_TEMPORADAS_A_MANO) ?? "null") as Record<string, TemporadaAMano[]> | null;
      if (leido && typeof leido === "object") setTemporadasAMano(leido);
    } catch { /* sin nada guardado */ }
  }, []);
  useEffect(() => {
    try {
      const leido: unknown = JSON.parse(window.localStorage.getItem("fos-scout-temporadas-incluidas-v1") ?? "null");
      if (leido && typeof leido === "object" && !Array.isArray(leido)) {
        const validas = Object.entries(leido).filter((entrada): entrada is [string, string[]] =>
          Array.isArray(entrada[1]) && entrada[1].every((clave: unknown) => typeof clave === "string"));
        setSeleccionesPrevias(Object.fromEntries(validas));
      }
    } catch { /* sin selección guardada */ }
  }, []);
  function guardarTemporadasAMano(siguiente: Record<string, TemporadaAMano[]>) {
    setTemporadasAMano(siguiente);
    try { window.localStorage.setItem(CLAVE_TEMPORADAS_A_MANO, JSON.stringify(siguiente)); } catch { /* sigue en memoria esta sesión */ }
  }
  /** Guarda otra etapa y la suma a las elegidas, también al añadir otra liga de un año anterior. */
  function anadirTemporadaAMano(datos: DatosDeTemporada) {
    const nueva = nuevaTemporadaAMano(datos);
    const suyas = (temporadasAMano[claveDelJugador] ?? []).filter((temporada) => temporada.id !== nueva.id);
    guardarTemporadasAMano({ ...temporadasAMano, [claveDelJugador]: [...suyas, nueva] });
    setPreviaManual(null);
    if (anioDeInicio(nueva.etiqueta) === inicioDeReferencia) return;
    incluirTemporada(`mano:${nueva.id}`);
  }
  function quitarTemporadaAMano(id: string) {
    const suyas = (temporadasAMano[claveDelJugador] ?? []).filter((temporada) => temporada.id !== id);
    const { [claveDelJugador]: _quitado, ...resto } = temporadasAMano;
    void _quitado;
    guardarTemporadasAMano(suyas.length ? { ...resto, [claveDelJugador]: suyas } : resto);
    cambiarSeleccionDeTemporadas((claves) => claves.filter((clave) => clave !== `mano:${id}`));
  }
  /*
   * Sugerencias para la liga de una temporada añadida a mano: cualquier liga
   * del mundo. Las del ranking de Opta (454 ligas de 188 países, con su país
   * al lado), más las del catálogo y las del jugador. El campo admite
   * cualquier otra escrita a mano.
   */
  const ligasSugeridas = useMemo(() => {
    const todas = new Map<string, { nombre: string; pais?: string }>();
    const sumar = (nombre: string | undefined, pais?: string) => {
      const limpio = (nombre ?? "").trim();
      if (limpio && !todas.has(`${limpio}|${pais ?? ""}`)) todas.set(`${limpio}|${pais ?? ""}`, { nombre: limpio, pais });
    };
    for (const liga of feedOpta ?? []) sumar(liga.leagueName, liga.countryName);
    const conPais = new Set([...todas.values()].map((liga) => liga.nombre));
    for (const nombre of [...catalogoSb.map((competicion) => competicion.name), ...Object.keys(LIGAS_CON_NIVEL), ...temporadasDeLaFila.flatMap((temporada) => temporada.ligas)]) {
      if (!conPais.has(nombre)) sumar(nombre);
    }
    return [...todas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || (a.pais ?? "").localeCompare(b.pais ?? "", "es"));
  }, [feedOpta, catalogoSb, temporadasDeLaFila]);

  /** Añade temporadas de StatsBomb a la base sin perder al jugador que se está mirando. */
  async function sumarTemporada(...competiciones: ApiCompetition[]) {
    const nombre = String(filaElegida?.Player ?? "");
    const nacimiento = String(filaElegida?.["Birth date"] ?? "");
    const faltan = competiciones.filter((competicion) => !sourceDatasets.some((dataset) => dataset.fileName === `StatsBomb · ${competicion.name} ${competicion.season}`));
    if (!faltan.length) return;
    setReportLoading(true);
    setReportError("");
    try {
      const nuevas = await Promise.all(faltan.map((competicion) => fetchStatsbombDataset(competicion)));
      await applyDatasets([...sourceDatasets, ...nuevas], (filas) => {
        const indice = filas.findIndex((fila) => String(fila.Player ?? "") === nombre
          && (!nacimiento || !fila["Birth date"] || String(fila["Birth date"]) === nacimiento));
        return indice >= 0 ? indice : selectedPlayer;
      });
    } catch (error) {
      setReportError(error instanceof Error ? error.message : String(error));
    } finally {
      setReportLoading(false);
    }
  }
  // Bloques de métricas del desglose: solo las categorías con datos. El número
  // de columnas se ajusta al total para no dejar una categoría suelta al final
  // (5 bloques → 3 arriba y 2 centradas abajo, 6 → 3 y 3).
  /*
   * La marca de la temporada anterior en cada barra del desglose: el
   * percentil que tuvo en la anterior, sola, medido igual —mismo puesto,
   * mismas métricas y el mismo criterio de liga—. Solo con una anterior de
   * la base: las añadidas a mano no traen métricas.
   */
  const anioDeLaPrevia = temporadaPrevia?.anio ?? null;
  const cruceDeLaPrevia = useCruceDeAnios(basesActivas, report && anioDeLaPrevia !== null ? String(anioDeLaPrevia) : "");
  const marcasDeLaPrevia = useMemo(() => {
    if (!report || !cruceDeLaPrevia || !filaElegida) return null;
    const nombre = String(filaElegida.Player ?? "");
    const nacimiento = String(filaElegida["Birth date"] ?? "");
    const indice = cruceDeLaPrevia.findIndex((fila) => String(fila.Player ?? "") === nombre
      && (!nacimiento || !fila["Birth date"] || String(fila["Birth date"]) === nacimiento));
    if (indice < 0) return null;
    const claves = medirContra === "liga" && procedencias.length > 1 ? origenPorFila(cruceDeLaPrevia, procedencias).map((origen) => origen.claves) : null;
    const previo = buildPlayerReport(cruceDeLaPrevia, indice, minimumMinutes, report.cohort, report.metrics.map((metric) => metric.label), {
      rescate: true, porLiga: claves && new Set(claves.flat()).size > 1 ? { clavesPorFila: claves } : undefined,
    });
    return previo?.metrics.length ? new Map(previo.metrics.map((metric) => [metric.key, metric.percentile])) : null;
  }, [report, cruceDeLaPrevia, filaElegida, medirContra, procedencias, minimumMinutes]);

  // Con una sola fuente, el «(SB)» de cada métrica sobra: ya lo dice el pie.
  const metricasDeUnaFuente = report ? unSoloProveedor(report.metrics) : false;
  const metricBreakdown = useMemo(() => {
    if (!report) return [];
    return SIMILARITY_METRIC_GROUPS
      .map((group) => ({ group, metrics: report.metrics.filter((metric) => similarityMetricGroup(metric, report.cohort).id === group.id) }))
      .filter((entry) => entry.metrics.length > 0);
  }, [report]);
  // Los grupos, en columnas parejas: uno de una sola métrica se apila con el de al lado (lib/columnasDelDesglose).
  const columnasDelDesgloseDeLaFicha = useMemo(() => columnasDelDesglose(metricBreakdown.map(({ metrics }) => Math.min(4, metrics.length))), [metricBreakdown]);
  /*
   * Las bases que la ficha firma como "analizadas": las del jugador que se
   * está mirando y solo de las plataformas que su radar dibuja, no todo lo
   * cargado. Con las dieciséis ligas dentro, lo otro rotulaba a un extremo de
   * la CPL como "16 competiciones", que es el fondo contra el que se le mide
   * —eso ya lo dice el pie— y no de dónde salen sus números.
   */
  const basesDeLaFicha = useMemo(() => {
    // La fila que de verdad se mide: con "solo la temporada actual" es la del
    // cruce de una temporada, y la etiqueta debe nombrar esa y no las dos.
    const fuentes = String(filasDelInforme[indiceDelInforme]?.["Data sources"] ?? "");
    if (!report || !fuentes) return null;
    const suyas = basesDelRadar(fuentes, sourceDatasets, report.metrics.map((metric) => metric.source ?? "wyscout"));
    if (!suyas.archivos.length) return null;
    const titulo = suyas.ligas.length <= 2
      ? suyas.ligas.map(({ liga, temporada }) => [liga, temporada].filter(Boolean).join(suyas.ligas.length > 1 ? " " : " · ")).join(" + ")
      : tf("{n} competiciones", { n: suyas.ligas.length });
    return { titulo, plataformas: suyas.plataformas.join(" + "), cuantas: suyas.archivos.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, filasDelInforme, indiceDelInforme, sourceDatasets, lang]);
  /** Por qué el radar está vacío, dicho con la causa y no con una fórmula. */
  const motivoSinRadar = !report || report.metrics.length ? "" : (
    report.minutes <= 0
      ? t("Sin minutos jugados en esta base")
      : t("La base cargada no trae métricas de este jugador")
  );
  /** Lo que el pie de la ficha añade cuando el radar se consiguió por otra vía. */
  // El día con que se lee el contrato: el de abrir la ficha (no cambia en cada render).
  const [hoyDeLaFicha] = useState(() => new Date());
  const notaDeRescate = !report?.rescate ? "" : ({
    "sin-posicion": t("Sin posición registrada en la base: percentiles frente a todos los jugadores de campo."),
    "sin-minimo": tf("Nadie de su posición llega al mínimo de {m}′: percentiles frente a todos los de su posición.", { m: minimumMinutes }),
    "solo-disponibles": t("La base solo trae estas métricas para este jugador."),
  })[report.rescate];
  const dataReady = reportRows.length > 0;
  const profileReady = Boolean(profile.sourceUrl || profile.playerImage || profile.clubLogo || profile.leagueLogo);
  const recipientName = reportRecipientName.trim() || t("Club destinatario");
  const recipientLogoReady = /^https?:\/\/\S+$/i.test(reportRecipientLogoUrl.trim());
  const hayDestinatario = reportRecipientName.trim() !== "";


  const claveFirma: ClaveFirma = firmaTemporal ? "temporal" : espacio;
  const firma = firmas[claveFirma];
  /** Paleta activa: cada cliente la suya, neutra para el trabajo suelto. */
  const paleta = firmaTemporal ? "otros" : espacio;

  function editarFirma(campo: keyof Firma, valor: string) {
    const siguiente = { ...firmas, [claveFirma]: { ...firmas[claveFirma], [campo]: valor } };
    setFirmas(siguiente);
    // Con el escudo dentro puede pesar megas: la imagen va a IndexedDB.
    guardarConImagenes(CLAVE_FIRMAS, siguiente, t("la firma"));
  }
  /** Lo que leen el pie y la marca de agua de cada hoja. */
  const firmaDelInforme = useMemo<FirmaDelInforme>(() => {
    const deClub = claveFirma === "temporal" ? null : ESCUDOS[claveFirma];
    return {
      nombre: firma.nombre || FIRMAS_POR_DEFECTO[claveFirma].nombre,
      cargo: firma.cargo,
      club: deClub?.nombre ?? "",
      escudo: deClub && claveFirma !== "temporal" ? firma.escudo || ESCUDOS_INFORME[claveFirma] : "",
    };
  }, [firma, claveFirma]);

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem("fos-scout-espacio");
      // Restaurar el espacio sin llevar también su página dejaba la ficha de
      // Cavalry abierta dentro de Maldonado, que no tiene barra para salir.
      if (guardado === "maldonado" || guardado === "cavalry") {
        setEspacio(guardado);
        // Al abrir no hay nada que fundir: el cambio va directo.
        setReportPageSinFundido(guardado === "maldonado" ? BOARD_PAGE : CARD_PAGE);
      }
    } catch { /* preferencia opcional */ }
  }, []);

  /**
   * Cambiar de espacio no debe dejarte en una pestaña que allí no existe: se
   * salta a la primera del espacio nuevo. Los datos cargados no se tocan.
   */
  function cambiarEspacio(siguiente: "cavalry" | "maldonado") {
    setEspacio(siguiente);
    setReportPage(siguiente === "maldonado" ? BOARD_PAGE : CARD_PAGE);
    // El informe sale con el color del cliente, como la interfaz. Después se
    // puede elegir otro tema a mano y no se reimpone hasta el próximo cambio.
    if (!firmaTemporal) setReportTheme(CLIENT_THEMES[siguiente]);
    try { window.localStorage.setItem("fos-scout-espacio", siguiente); } catch { /* opcional */ }
  }

  /**
   * Qué plataformas hay en la base. Sale de la columna "Data sources", que es
   * la única traza de origen que sobrevive a la fusión de filas. Sirve para
   * avisar qué pestañas pueden trabajar y cuáles se quedarán vacías.
   */
  const plataformas = useMemo(() => {
    const vistas = new Set<string>();
    for (const fila of reportRows) {
      const origen = String(fila["Data sources"] ?? "").toLowerCase();
      if (origen.includes("statsbomb")) vistas.add("statsbomb");
      if (origen.includes("skillcorner")) vistas.add("skillcorner");
      if (origen && !origen.includes("statsbomb") && !origen.includes("skillcorner")) vistas.add("wyscout");
    }
    return vistas;
  }, [reportRows]);
  const reportExportName = reportExportBaseName({
    recipient: recipientName,
    player: report?.player ?? "",
    position: formatPlayerPositions(report?.position || profile.position || ""),
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem("fos-scout-report-theme-v1");
        if (stored) {
          const guardado = { ...DEFAULT_REPORT_THEME, ...JSON.parse(stored) } as ReportTheme;
          /*
           * Los temas de cliente los manda el código, no la caché. Guardar sus
           * colores hex congelaba la identidad del club en el navegador: al
           * corregir los de Cavalry, la ficha seguía saliendo con el verde
           * militar de antes y no había forma de enterarse. Un tema elegido a
           * mano —Noche, Arena— sí se respeta tal cual: ese es del scout.
           *
           * Uno de la lista también sale del código y no de la mezcla con el
           * predeterminado: "Cavalry claro" no guarda `oscuro`, así que al
           * mezclarlo heredaba el `oscuro` del look Night y la ficha salía con
           * papel claro sobre fondos oscuros.
           */
          const deCliente = Object.values(CLIENT_THEMES).find((tema) => tema.name === guardado.name);
          const deLaLista = REPORT_THEMES.find((tema) => tema.name === guardado.name);
          setReportTheme(deCliente ?? deLaLista ?? guardado);
        }
      } catch { /* El estilo predeterminado sigue disponible si no hay persistencia local. */ }
      setReportThemeLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  // Preferencias de antes, cuando interfaz y hoja iban por separado: si no
  // casan, manda la hoja (es la que se imprime).
  useEffect(() => {
    if (!reportThemeLoaded) return;
    const delTono = reportTheme.oscuro ? "oscuro" : "claro";
    if (tema !== delTono) guardarTema(delTono);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportThemeLoaded]);

  useEffect(() => {
    try {
      const storedLang = window.localStorage.getItem("fos-lang");
      if (storedLang === "en" || storedLang === "es") setLang(storedLang);
      const storedRecipient = window.localStorage.getItem("fos-scout-report-recipient-v1");
      if (storedRecipient) {
        const parsed = JSON.parse(storedRecipient) as { name?: unknown; logoUrl?: unknown };
        if (typeof parsed.name === "string") setReportRecipientName(parsed.name);
        if (typeof parsed.logoUrl === "string") setReportRecipientLogoUrl(parsed.logoUrl);
      }
    } catch { /* Sin persistencia el estudio sigue funcionando. */ }
    setLangLoaded(true);
  }, []);

  useEffect(() => {
    if (!langLoaded) return;
    try { window.localStorage.setItem("fos-lang", lang); } catch { /* Preferencia solo para esta sesión. */ }
    document.documentElement.lang = lang;
  }, [lang, langLoaded]);

  useEffect(() => {
    if (!langLoaded) return;
    try {
      window.localStorage.setItem("fos-scout-report-recipient-v1", JSON.stringify({ name: reportRecipientName, logoUrl: reportRecipientLogoUrl }));
    } catch { /* Sin persistencia el estudio sigue funcionando. */ }
  }, [langLoaded, reportRecipientName, reportRecipientLogoUrl]);

  useEffect(() => {
    if (!printRun) return;
    let cancelled = false;
    document.body.classList.add("print-layout-check");
    const mostrarLoOculto = ocultarComoAlImprimir();
    const salirDeLaMedida = () => { document.body.classList.remove("print-layout-check"); mostrarLoOculto(); };
    // En una pestaña en segundo plano requestAnimationFrame no dispara nunca y
    // la exportación se quedaría esperando para siempre: se corre contra un
    // temporizador para que el flujo siempre avance.
    const siguienteCuadro = () => new Promise<void>((resolve) => {
      let hecho = false;
      const listo = () => { if (!hecho) { hecho = true; resolve(); } };
      window.requestAnimationFrame(() => window.requestAnimationFrame(listo));
      window.setTimeout(listo, 400);
    });
    // Espera fuentes, imágenes y dos ciclos de layout antes de abrir la impresión.
    // Así Chrome no captura una página todavía reordenándose.
    const timer = window.setTimeout(() => {
      void (async () => {
        await Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((resolve) => window.setTimeout(resolve, 3_000))]);
        const images = Array.from(document.querySelectorAll<HTMLImageElement>(".legal-page-shell img, .scout-report img, .visual-report-page img"));
        // Los escudos y logos van con carga diferida: fuera de la vista el
        // navegador no los pide nunca, y esperar su "load" o su decode()
        // dejaba la exportación colgada. Al imprimir se piden todos ya.
        for (const image of images) if (image.loading === "lazy") image.loading = "eager";
        await Promise.all(images.map(async (image) => {
          if (!image.complete) {
            await Promise.race([
              new Promise<void>((resolve) => {
                image.addEventListener("load", () => resolve(), { once: true });
                image.addEventListener("error", () => resolve(), { once: true });
              }),
              new Promise<void>((resolve) => window.setTimeout(resolve, 3_000)),
            ]);
          }
          // Con tope: un decode() que no termina no puede frenar el PDF.
          try { await Promise.race([image.decode(), new Promise<void>((resolve) => window.setTimeout(resolve, 3_000))]); } catch { /* El navegador puede imprimir el fallback ya renderizado. */ }
        }));
        await siguienteCuadro();
        if (cancelled) return;
        // Todas las hojas en Legal, como Ficha y radar: antes una página que
        // cabía en Carta salía en Carta, y el PDF mezclaba dos tamaños de hoja
        // y dos marcos distintos. Lo que sobra de alto lo reparte cada hoja.
        const estiloHoja = document.getElementById("fos-page-size") ?? Object.assign(document.createElement("style"), { id: "fos-page-size" });
        estiloHoja.textContent = "@page { size: legal portrait; margin: 0; }";
        if (!estiloHoja.parentNode) document.head.appendChild(estiloHoja);

        // Ajuste automático a la hoja Legal. En vez de rechazar la exportación
        // por unos milímetros de más, cada página se reduce con una escala
        // uniforme: las proporciones y la maquetación se conservan intactas y,
        // al ser un escalado único, nada puede quedar solapado. Se itera porque
        // ensanchar la caja antes de escalarla vuelve a repartir el texto.
        // Las páginas de análisis y la hoja de similitud entran igual que la
        // ficha: si su contenido pasa del alto de la hoja, se encoge entera.
        const FIT_SELECTOR = ".scout-report, .snap-page, .estilo-page, .rank-page, .pool-page, .runs-page, .scouting-board, .similarity-report-sheet, .similarity-native-block, .similarity-native-content, .similarity-report-main, .similarity-metric-section";
        const MIN_FIT = 0.55;
        const shells = Array.from(document.querySelectorAll<HTMLElement>(".legal-page-shell"));

        const overflowRatio = (shell: HTMLElement) => {
          let worst = 1;
          for (const element of Array.from(shell.querySelectorAll<HTMLElement>(FIT_SELECTOR))) {
            if (element.clientHeight > 0 && element.scrollHeight > element.clientHeight + 2) {
              worst = Math.min(worst, element.clientHeight / element.scrollHeight);
            }
            if (element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 2) {
              worst = Math.min(worst, element.clientWidth / element.scrollWidth);
            }
          }
          // La comparación de similitud recorta por posición, no por scroll: la
          // última métrica puede caer fuera del marco sin que scrollHeight crezca.
          for (const section of Array.from(shell.querySelectorAll<HTMLElement>(".similarity-metric-section"))) {
            const duels = section.querySelectorAll<HTMLElement>(".metric-duel");
            const last = duels.item(duels.length - 1);
            const boundary = section.closest<HTMLElement>(".similarity-native-content");
            if (!last || !boundary) continue;
            const lastRect = last.getBoundingClientRect();
            const frame = boundary.getBoundingClientRect();
            const usado = lastRect.bottom - frame.top;
            if (usado > frame.height + 2 && usado > 0) worst = Math.min(worst, frame.height / usado);
          }
          return worst;
        };

        const escalas = new Map<HTMLElement, number>();
        for (let pasada = 0; pasada < 4; pasada += 1) {
          let ajustada = false;
          for (const shell of shells) {
            const ratio = overflowRatio(shell);
            if (ratio >= 1) continue;
            // Un poco de holgura evita quedarse a un pelo del borde.
            const escala = Math.max(MIN_FIT, (escalas.get(shell) ?? 1) * ratio * 0.995);
            if (Math.abs(escala - (escalas.get(shell) ?? 1)) < 0.002) continue;
            escalas.set(shell, escala);
            shell.style.setProperty("--print-fit", String(escala));
            shell.dataset.printFit = "1";
            ajustada = true;
          }
          if (!ajustada) break;
          await siguienteCuadro();
          if (cancelled) return;
        }

        const irreducible = shells.some((shell) => (escalas.get(shell) ?? 1) <= MIN_FIT && overflowRatio(shell) < 1);
        if (irreducible) {
          for (const shell of shells) { shell.style.removeProperty("--print-fit"); delete shell.dataset.printFit; }
          salirDeLaMedida();
          setPrintLayoutError(t("Una página tiene demasiado contenido para la hoja Legal, incluso reduciéndola. Quita algún bloque o acorta el texto."));
          setPrintRun(null);
          setPrintDialogOpen(true);
          return;
        }
        const limpiarEscala = () => {
          for (const shell of shells) { shell.style.removeProperty("--print-fit"); delete shell.dataset.printFit; }
        };
        // Los degradados transparentes de Chromium generan máscaras de
        // luminosidad que algunos visores (Vista rápida/PDFKit) dibujan como
        // franjas. Solo se aplanan los fondos; texto y gráficos siguen en vector.
        let restaurarFondos: () => void;
        try {
          restaurarFondos = await aplanarFondosDeImpresion(shells);
        } catch {
          limpiarEscala();
          salirDeLaMedida();
          if (!cancelled) {
            setPrintLayoutError(t("No se pudo exportar el reporte. Revisa que las imágenes estén disponibles."));
            setPrintRun(null);
            setPrintDialogOpen(true);
          }
          return;
        }
        if (cancelled) { restaurarFondos(); limpiarEscala(); return; }
        const limpiarExportacion = () => {
          restaurarFondos();
          limpiarEscala();
          window.removeEventListener("afterprint", limpiarExportacion);
        };
        window.addEventListener("afterprint", limpiarExportacion, { once: true });
        const previousTitle = document.title;
        const exportTitle = printFileNameRef.current;
        const restoreTitle = () => {
          window.removeEventListener("afterprint", restoreTitle);
          if (document.title === exportTitle) document.title = previousTitle;
        };
        if (exportTitle) {
          document.title = exportTitle;
          window.addEventListener("afterprint", restoreTitle, { once: true });
        }
        try {
          window.print();
        } catch {
          limpiarExportacion();
          restoreTitle();
          setPrintLayoutError(t("No se pudo exportar el reporte. Revisa que las imágenes estén disponibles."));
          setPrintDialogOpen(true);
        } finally {
          // `afterprint` restaura el título al cerrar el diálogo. El respaldo
          // conserva el nombre el tiempo suficiente en navegadores no bloqueantes.
          window.setTimeout(restoreTitle, 60_000);
        }
        salirDeLaMedida();
        setPrintRun(null);
      })();
    }, 100);
    return () => {
      cancelled = true;
      salirDeLaMedida();
      window.clearTimeout(timer);
    };
  }, [printRun]);

  useEffect(() => {
    // Cada jugador recuerda su lectura rápida editada a mano (si existe).
    // La clave incluye el club para no cruzar homónimos ("S. Dewaele").
    if (!report?.player) { setReadingOverride(""); return; }
    try {
      const key = `fos-scout-reading:${report.player.toLocaleLowerCase("es")}|${report.team.toLocaleLowerCase("es")}`;
      const legacy = `fos-scout-reading:${report.player.toLocaleLowerCase("es")}`;
      setReadingOverride(window.localStorage.getItem(key) ?? window.localStorage.getItem(legacy) ?? "");
    } catch { setReadingOverride(""); }
  }, [report?.player, report?.team]);

  function updateReadingOverride(value: string) {
    setReadingOverride(value);
    if (!report?.player) return;
    try {
      const key = `fos-scout-reading:${report.player.toLocaleLowerCase("es")}|${report.team.toLocaleLowerCase("es")}`;
      if (value.trim()) window.localStorage.setItem(key, value);
      else window.localStorage.removeItem(key);
    } catch { /* Sin persistencia la edición vive durante la sesión. */ }
  }

  function startPrint() {
    const imprimibles = printPages.filter((page) => !paginasVacias.includes(page));
    if (!imprimibles.length) return;
    // El nombre del PDF dice qué lleva: la fecha, el jugador (club, nombre y
    // la posición del conjunto de métricas) y las páginas en su orden, con el
    // comparable de Similitud. Sin páginas del jugador, solo fecha y páginas.
    const enOrden = paginasParaImprimir.filter(({ page }) => imprimibles.includes(page));
    printFileNameRef.current = nombreDelPdf({
      paginas: enOrden.map(({ page, title }) => (page === SIMILARITY_PAGE && comparableDeSimilitud ? tf("Similitud vs {p}", { p: comparableDeSimilitud }) : title)),
      delJugador: enOrden.some(({ page }) => [CARD_PAGE, SIMILARITY_PAGE, SNAPSHOT_PAGE, RUNS_PAGE].includes(page)),
      club: temporadaDeReferencia?.equipo || report?.team,
      jugador: report?.player,
      posicion: report ? selectedCohortPosition(report.cohort, report.position) : "",
    });
    setPrintLayoutError("");
    setPrintDialogOpen(false);
    setImpresoEl(horaActual());
    setPrintRun([...imprimibles].sort((a, b) => a - b));
  }

  function togglePrintPage(page: ReportPage) {
    setPrintPages((current) => current.includes(page) ? current.filter((item) => item !== page) : [...current, page]);
  }

  useEffect(() => {
    try { setAiControlsHidden(window.localStorage.getItem("fos-scout-ai-controls-v2") !== "shown"); } catch { /* preferencia opcional */ }
    try { setConTemporadaAnterior(window.localStorage.getItem("fos-temporada-anterior-v1") !== "no"); } catch { /* preferencia opcional */ }
    try {
      const stored = window.localStorage.getItem("fos-scout-metric-picks-v1");
      if (stored) setMetricPicks(JSON.parse(stored) as Record<string, string[]>);
    } catch { /* preferencia opcional */ }
  }, []);

  useEffect(() => {
    if (!reportThemeLoaded) return;
    try { window.localStorage.setItem("fos-scout-report-theme-v1", JSON.stringify(reportTheme)); } catch { /* El diseño continúa activo durante la sesión. */ }
  }, [reportTheme, reportThemeLoaded]);

  /*
   * Al arrancar se precargan las imágenes guardadas y se mueven a IndexedDB
   * las que seguían dentro de localStorage. Cuando están en memoria se rehace
   * el perfil a la vista: si se abrió antes, salió sin foto.
   */
  const [almacenListo, setAlmacenListo] = useState(false);
  const [avisoDeGuardado, setAvisoDeGuardado] = useState("");
  useEffect(() => {
    const dejarDeOir = alFallarElGuardado((mensaje) => setAvisoDeGuardado(mensaje));
    void precargarImagenes().then(() => {
      migrarImagenesViejas(["fos-transfermarkt:", "fos-scout-page-designer-v1"]);
      setAlmacenListo(true);
    });
    return dejarDeOir;
  }, []);
  useEffect(() => {
    if (!almacenListo) return;
    const leido = leerConImagenes<Partial<Record<ClaveFirma, Firma>>>(CLAVE_FIRMAS);
    if (!leido) return;
    setFirmas((actuales) => ({
      cavalry: { ...actuales.cavalry, ...(leido.cavalry ?? {}) },
      maldonado: { ...actuales.maldonado, ...(leido.maldonado ?? {}) },
      temporal: { ...actuales.temporal, ...(leido.temporal ?? {}) },
    }));
  }, [almacenListo]);
  useEffect(() => {
    if (!almacenListo || !report) return;
    const restored = restoreProfile(report);
    setProfile((actual) => ({ ...restored.profile, ...Object.fromEntries(Object.entries(actual).filter(([, valor]) => Boolean(valor))) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [almacenListo]);

  function restoreProfile(nextReport: PlayerReport | null) {
    const base = profileFromReport(nextReport);
    if (!nextReport?.player) return { profile: base, url: "" };
    const stored = readStoredJson<Partial<TransfermarktProfile>>(
      profileStorageKey(nextReport.player, nextReport.team),
      profileStorageKey(nextReport.player),
    ) ?? {};
    return { profile: { ...base, ...stored }, url: String(stored.sourceUrl ?? "") };
  }

  useEffect(() => {
    if (!report?.player || !profileReady) return;
    // Las imágenes van a IndexedDB; si algo no cabe, `alFallarElGuardado` lo dice.
    guardarConImagenes(profileStorageKey(report.player, report.team), profile, tf("el perfil de {jugador}", { jugador: report.player }));
  }, [profile, profileReady, report?.player, report?.team]);

  /**
   * `seleccion` fuerza qué jugador queda abierto. Sin ella, encadenar
   * applyDatasets con selectPlayer no funciona: selectPlayer lee `reportRows`
   * de su clausura, que todavía tiene la base anterior, y acaba tomando el
   * club y el perfil del jugador equivocado.
   */

  /**
   * Los años que se pueden pedir enteros.
   *
   * Sale del catálogo de StatsBomb, no de una lista escrita a mano, porque
   * las temporadas contratadas cambian. Se ofrecen los cinco últimos con
   * partidos publicados: más atrás la comparación deja de decir gran cosa y
   * la lista se vuelve inmanejable.
   */
  const [aniosParaCargar, setAniosParaCargar] = useState<string[]>([]);
  /** Lo que hay al alcance ahora mismo. La portada lo dice con números del
   *  catálogo de verdad en vez de con adjetivos. */
  const [alcance, setAlcance] = useState<{ competiciones: number; ligas: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    void fetchStatsbombCompetitions().then((comps) => {
      if (!vivo) return;
      setCatalogoSb(comps);
      const anios = [...new Set(comps
        .filter((c) => c.hasMatches !== false)
        .map((c) => String(c.season ?? "").match(/\d{4}/)?.[0])
        .filter(Boolean) as string[])].sort().reverse().slice(0, 5);
      setAniosParaCargar(anios);
      const conPartidos = comps.filter((c) => c.hasMatches !== false);
      setAlcance({ competiciones: conPartidos.length, ligas: new Set(conPartidos.map((c) => c.name)).size });
    }).catch(() => { /* sin puente, no se ofrece cargar por año ni contar */ });
    return () => { vivo = false; };
  }, []);

  function alternarCompeticion(archivos: string[], encender: boolean) {
    const siguiente = encender
      ? ligasApagadas.filter((archivo) => !archivos.includes(archivo))
      : [...new Set([...ligasApagadas, ...archivos])];
    const activos = sourceDatasets.filter((dataset) => !siguiente.includes(dataset.fileName));
    // Apagarlas todas dejaría la plataforma sin nada que mirar.
    if (!activos.length) return;
    setLigasApagadas(siguiente);
    void aplicarActivos(activos).catch((error) => setReportError(error instanceof Error ? error.message : String(error)));
  }

  /**
   * Poner liga y temporada a bases cargadas desde archivo.
   *
   * Se reescribe su nombre en el inventario y se rehace el cruce con las
   * encendidas, como al apagar una liga: así la ficha, los filtros y el panel
   * leen el nombre nuevo, las apagadas siguen apagadas y no vuelve a saltar
   * la oferta de SkillCorner. Se sigue en el mismo jugador.
   */
  async function renombrarBases(archivos: string[], nombre: NombreDeBase) {
    const actual = reportRows[selectedPlayer];
    const jugador = String(actual?.Player ?? "");
    const club = String(actual?.Team ?? "");
    const cambios = new Map<string, string>();
    const inventario = sourceDatasets.map((dataset) => {
      if (!archivos.includes(dataset.fileName)) return dataset;
      guardarNombre(dataset, nombre);
      const renombrada = aplicarNombre(dataset, nombre);
      cambios.set(dataset.fileName, renombrada.fileName);
      return renombrada;
    });
    if (!cambios.size) return;
    const apagadas = ligasApagadas.map((archivo) => cambios.get(archivo) ?? archivo);
    setLigasApagadas(apagadas);
    setSourceDatasets(inventario);
    if (inventario.length === 1) setReportFileName(inventario[0].fileName.replace(/\.(xlsx|xls|csv)$/i, ""));
    const activos = inventario.filter((dataset) => !apagadas.includes(dataset.fileName));
    const turno = ++turnoDelCruce.current;
    const result = await cruzarEnSegundoPlano(activos);
    if (turno !== turnoDelCruce.current) return;
    setReportRows(result.rows);
    setReportSourceCount(activos.length);
    const mismo = result.rows.findIndex((fila) => String(fila.Player ?? "") === jugador && String(fila.Team ?? "") === club);
    const indice = mismo >= 0 ? mismo : result.rows.findIndex((fila) => String(fila.Player ?? "") === jugador);
    const seleccion = indice >= 0 ? { index: indice, team: String(result.rows[indice].Team ?? "") } : firstPlayerSelection(result.rows);
    setSelectedTeam(seleccion.team);
    setSelectedPlayer(seleccion.index);
  }

  /**
   * Las bases de archivo (Wyscout) detrás de una temporada del jugador: las
   * de ese año y esa liga. Las de la API ya traen su nombre y no se tocan:
   * StatsBomb y su capa de SkillCorner tienen que seguir diciendo lo mismo.
   * La ficha solo deja nombrar una fila que sale de un único archivo: dos
   * Excel sin año caen en la misma "temporada" aunque sean dos distintas, y
   * nombrarlos juntos los dejaría así. Uno a uno se hace en Base activa.
   */
  function basesDeArchivoDe(temporada: { anio: number; ligas: string[] } | undefined) {
    if (!temporada || espacio !== "cavalry") return [];
    return sourceDatasets.filter((dataset) => dataset.provider !== "statsbomb" && dataset.provider !== "skillcorner"
      && !ligasApagadas.includes(dataset.fileName)
      // Sin extensión, como la escribe el cruce en el origen de cada fila.
      && dataset.season === temporada.anio && temporada.ligas.includes(ligaYAnioDe(dataset.fileName.replace(/\.(xlsx|xls|csv)$/i, "")).liga));
  }

  /**
   * La temporada anterior de una base de Wyscout, subida a mano: el archivo
   * nuevo entra con la liga y la temporada que se escriban, y la base que ya
   * estaba se renombra si se le cambiaron las suyas. Los dos nombres se
   * recuerdan para la próxima vez que se suban esos mismos archivos.
   */
  async function anadirTemporadaWyscout(archivo: File, anterior: NombreDeBase, nombreDeEsta?: NombreDeBase) {
    const nombre = String(filaElegida?.Player ?? "");
    const nacimiento = String(filaElegida?.["Birth date"] ?? "");
    const deEsta = nombreDeEsta ? basesDeArchivoDe(temporadaDeReferencia ?? undefined).map((dataset) => dataset.fileName) : [];
    setReportLoading(true);
    setReportError("");
    try {
      const leida = await readWorkbook(archivo);
      guardarNombre(leida, anterior);
      const nueva = aplicarNombre(leida, anterior);
      const inventario = sourceDatasets.map((dataset) => {
        if (!nombreDeEsta || !deEsta.includes(dataset.fileName)) return dataset;
        const ahora = nombreActual(dataset);
        if (ahora.liga === nombreDeEsta.liga.trim() && ahora.temporada === nombreDeEsta.temporada.trim().replace(/\s+/g, "")) return dataset;
        guardarNombre(dataset, nombreDeEsta);
        return aplicarNombre(dataset, nombreDeEsta);
      });
      await applyDatasets([...inventario, nueva], (filas) => {
        const indice = filas.findIndex((fila) => String(fila.Player ?? "") === nombre
          && (!nacimiento || !fila["Birth date"] || String(fila["Birth date"]) === nacimiento));
        return indice >= 0 ? indice : 0;
      });
      if (anioDeInicio(anterior.temporada) < inicioDeReferencia) cambiarPeriodo(claveDelJugador, { modo: "media", anios: [...new Set([...periodoDelJugador.anios, nueva.season])] });
    } catch (error) {
      setReportError(error instanceof Error ? error.message : String(error));
    } finally {
      setReportLoading(false);
    }
  }

  /** Rehace el cruce con las bases encendidas, sin tocar el inventario. */
  /**
   * Dónde queda el jugador que se está mirando en unas filas nuevas: por
   * nombre y nacimiento; si no, por nombre; -1 si ya no está. Se captura
   * ANTES de rehacer el cruce, porque después el índice es de otro.
   */
  function buscadorDelJugadorActual() {
    const actual = reportRows[selectedPlayer];
    const nombre = String(actual?.Player ?? "");
    const nacimiento = String(actual?.["Birth date"] ?? "");
    return (filas: DataRow[]) => {
      if (!nombre) return -1;
      const exacto = filas.findIndex((fila) => String(fila.Player ?? "") === nombre
        && (!nacimiento || !fila["Birth date"] || String(fila["Birth date"]) === nacimiento));
      return exacto >= 0 ? exacto : filas.findIndex((fila) => String(fila.Player ?? "") === nombre);
    };
  }

  /*
   * Apagar o encender una liga ya no devuelve la ficha al primer jugador de
   * la lista: se sigue en el mismo, si sigue en la base. Solo si era de la
   * liga que se apagó se pasa al primero.
   */
  async function aplicarActivos(activos: SourceDataset[]) {
    const buscar = buscadorDelJugadorActual();
    const turno = ++turnoDelCruce.current;
    const result = await cruzarEnSegundoPlano(activos);
    if (turno !== turnoDelCruce.current) return;
    setReportRows(result.rows);
    setReportSourceCount(activos.length);
    const mismo = buscar(result.rows);
    const seleccion = mismo >= 0 ? { index: mismo, team: String(result.rows[mismo].Team ?? "") } : firstPlayerSelection(result.rows);
    setSelectedTeam(seleccion.team);
    setSelectedPlayer(seleccion.index);
  }

  /**
   * Quitar una competición de la base activa.
   *
   * Se podían añadir ligas de tres formas y no había ninguna de sacarlas: la
   * única salida era restablecer y volver a montarlo todo. Se quita por
   * archivos —una competición son una o dos bases, la de StatsBomb y su capa
   * de SkillCorner— y se vuelve a cruzar lo que queda, así que los percentiles
   * se recalculan contra el fondo nuevo, que es lo correcto: si sacas la MLS,
   * ya no se compara contra ella.
   */
  function quitarCompeticion(archivos: string[]) {
    const quedan = sourceDatasets.filter((dataset) => !archivos.includes(dataset.fileName));
    if (!quedan.length) { resetReport(); return; }
    setLigasApagadas((apagadas) => apagadas.filter((archivo) => !archivos.includes(archivo)));
    const buscar = buscadorDelJugadorActual();
    void applyDatasets(quedan, (filas) => buscar(filas)).catch((error) => setReportError(error instanceof Error ? error.message : String(error)));
  }

  /**
   * @param nombre el nombre de la base nueva, cuando la acción que la monta lo
   *   sabe. Leerlo del estado no servía: dentro de una carga asíncrona el
   *   estado es el de antes, y el nombre nuevo se pisaba con el viejo.
   */
  async function applyDatasets(entrantes: SourceDataset[], seleccionPedida?: number | ((filas: DataRow[]) => number), nombre?: string) {
    // Una base, una vez. Dos copias del mismo archivo no son dos temporadas:
    // el cruce las sumaba como si lo fueran y todos los minutos salían dobles.
    // Si llega repetida, manda la última, que es la más reciente.
    // Por su archivo original: dos Excel distintos pueden llevar el mismo
    // nombre de liga y temporada (Wyscout parte las exportaciones grandes).
    const datasets = [...new Map(entrantes.map((dataset) => [identidadDeBase(dataset), dataset] as const)).values()];
    // En un Web Worker: con todas las ligas son segundos, y en el hilo de la
    // pantalla la app se quedaba congelada.
    const turno = ++turnoDelCruce.current;
    const result = await cruzarEnSegundoPlano(datasets);
    // Si mientras tanto se pidió otro cruce, manda ese: este llegó tarde.
    if (turno !== turnoDelCruce.current) return result;
    // Una búsqueda, para seguir en el mismo jugador cuando el cruce cambia los índices.
    const seleccion = typeof seleccionPedida === "function" ? seleccionPedida(result.rows) : seleccionPedida;
    // Toda base sin datos físicos dispara la oferta de enlace con SkillCorner;
    // corre en segundo plano y no bloquea la carga del reporte.
    if (datasets.every((dataset) => dataset.provider !== "skillcorner")) void offerSkillcornerLink(datasets);
    else setScLink(null);
    const sourceTitle = datasets.map((dataset) => dataset.fileName.replace(/\.(xlsx|xls|csv)$/i, "")).join(" + ");
    const displayName = datasets.length > 1 ? (nombre ?? combinedBaseName).trim() || "Combinación temporal" : sourceTitle;
    setSourceDatasets(datasets);
    setReportRows(result.rows);
    setReportFileName(displayName);
    setReportSourceCount(datasets.length);
    setAnalysisLabel(datasets.length > 1 ? "BASES ANALIZADAS" : "BASE ANALIZADA");
    // Vacío a propósito: así la ficha cae en el `fallback`, que es la
    // descripción real de la base —qué ligas y qué temporada—. Rellenarlo con
    // el nombre interno era lo que dejaba "Combinación temporal 01" impreso.
    setAnalysisSourceTitle("");
    if (datasets.length > 1) setCombinedBaseName(displayName);
    const initialSelection = seleccion !== undefined && result.rows[seleccion]
      ? { index: seleccion, team: String(result.rows[seleccion].Team ?? "") }
      : firstPlayerSelection(result.rows);
    setSelectedTeam(initialSelection.team);
    setSelectedPlayer(initialSelection.index);
    const restored = restoreProfile(buildPlayerReport(result.rows, initialSelection.index, minimumMinutes, cohort));
    setProfile(restored.profile);
    setTransfermarktUrl(restored.url);
    setBackgroundRemovalStatus("");
    setAssetSourceStatus("");
    return result;
  }

  /**
   * Cargar de una vez todas las ligas de la temporada en curso, con la capa
   * física de SkillCorner encima donde exista.
   *
   * La portada preguntaba qué base usar antes de dejar hacer nada, y con
   * dieciséis competiciones contratadas esa pregunta sobra casi siempre: lo
   * normal es querer trabajar con todo lo que hay. Se cargan de golpe y
   * después ya se elige qué hacer.
   *
   * SkillCorner no es base, se enlaza encima: aporta game intelligence y
   * físico a las ligas que también cubre. La segunda vez es rápido porque el
   * puente guarda en disco las filas ya montadas de cada competición.
   */
  /**
   * @param anioPedido temporada a cargar. Sin él, la que está en curso.
   *   Sirve para traer un año anterior entero y poder comparar a un jugador
   *   con su propia versión de la temporada pasada.
   * @param sumar si es `true`, se añade a lo que ya hay en vez de sustituirlo.
   */
  async function cargarTodasLasLigas(anioPedido?: string, sumar = false) {
    setReportLoading(true);
    setReportError("");
    setCargaTotal(t("Leyendo el catálogo de competiciones…"));
    try {
      const [sb, sc] = await Promise.all([
        fetchStatsbombCompetitions().catch(() => [] as ApiCompetition[]),
        fetchSkillcornerCompetitions().catch(() => [] as ApiCompetition[]),
      ]);
      if (!sb.length) throw new Error(t("El servidor local no respondió. Arranca npm run bg:server y reintenta."));

      // La temporada en curso, no la más reciente del listado: esa es la que
      // viene y aún no se ha jugado. Y de las de este año, solo las que ya
      // tienen partidos publicados: la NCAA arranca en agosto y su curso 2026
      // entraba con cero jugadores sin decirlo, que es peor que no entrar.
      /*
       * Qué temporadas. Con un año pedido, las de ese año: antes se pedía el
       * año pero se cargaba igual la temporada en curso, y al sumarla a la
       * base la misma temporada entraba dos veces y los minutos se doblaban.
       * Sin año, la temporada en curso y, salvo que se haya apagado, la
       * anterior: la ficha mide al jugador con las dos.
       */
      const { elegidas: enCurso, rezagadas } = conTemporadaAnterior ? dosTemporadas(sb) : temporadasUtiles(sb);
      const yaCargadas = new Set(sumar ? sourceDatasets.map((dataset) => dataset.fileName) : []);
      const objetivo = (anioPedido ? temporadasDelAnio(sb, anioPedido) : enCurso)
        .filter((competicion) => !yaCargadas.has(`StatsBomb · ${competicion.name} ${competicion.season}`));
      if (!objetivo.length) throw new Error(anioPedido
        ? tf("No hay competiciones nuevas de {anio} para cargar.", { anio: anioPedido })
        : t("No hay competiciones para la temporada en curso."));

      const sinTildes = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const fallidas: string[] = [];
      // Las que tienen temporada en SkillCorner pero no dieron jugadores (aún
      // no la publica, o falló la descarga). Antes se saltaban en silencio y
      // la liga quedaba sin físicos sin que nada lo dijera.
      const sinFisicos: string[] = [];
      /*
       * De cuatro en cuatro. Con la temporada anterior las descargas se
       * doblan, y una detrás de otra la primera carga tardaba el doble. El
       * puente atiende en paralelo; el orden de las bases se conserva por
       * competición, así que el cruce no depende de cuál termina antes.
       */
      const porCompeticion: SourceDataset[][] = objetivo.map(() => []);
      let listas = 0;
      let siguiente = 0;
      const cargarUna = async (i: number) => {
        const competicion = objetivo[i];
        try {
          porCompeticion[i].push(await fetchStatsbombDataset(competicion));
        } catch {
          fallidas.push(`${competicion.name} ${competicion.season}`);
          return;
        }
        const hermana = sc.find((edicion) => (
          sinTildes(edicion.name ?? "") === sinTildes(competicion.name ?? "")
          && String(edicion.season ?? "") === String(competicion.season ?? "")
        ));
        if (!hermana) return;
        try {
          porCompeticion[i].push(await fetchSkillcornerDataset(hermana));
        } catch {
          // Sin la capa física la liga sigue sirviendo: no se aborta por esto,
          // pero se avisa.
          sinFisicos.push(`${competicion.name} ${competicion.season}`);
        }
      };
      const trabajador = async () => {
        while (siguiente < objetivo.length) {
          const i = siguiente;
          siguiente += 1;
          await cargarUna(i);
          listas += 1;
          setCargaTotal(tf("{n} de {total} · {liga}", { n: listas, total: objetivo.length, liga: `${objetivo[i].name} ${objetivo[i].season}` }));
        }
      };
      setCargaTotal(tf("{n} de {total} · {liga}", { n: 0, total: objetivo.length, liga: objetivo[0].name }));
      await Promise.all(Array.from({ length: Math.min(4, objetivo.length) }, trabajador));
      const datasets = porCompeticion.flat();
      if (!datasets.length) throw new Error(t("Ninguna competición devolvió jugadores."));
      setCargaTotal(t("Cruzando las bases…"));
      const finales = sumar ? [...sourceDatasets, ...datasets] : datasets;
      await applyDatasets(finales, undefined, tf("Todas las ligas · {anio}", { anio: [...new Set(finales.map((d) => d.season).filter(Boolean))].sort().join(" + ") }));
      const avisos = [
        fallidas.length ? tf("No se pudieron cargar: {ligas}.", { ligas: fallidas.join(", ") }) : "",
        sinFisicos.length ? tf("Sin datos físicos de SkillCorner (aún no los publica o falló la descarga; vuelve a cargar más tarde): {ligas}.", { ligas: sinFisicos.join(", ") }) : "",
        rezagadas.length && !anioPedido
          ? tf("Entran con su temporada anterior, porque la de este año aún no tiene partidos publicados: {ligas}.", {
            ligas: rezagadas.map((competicion) => `${competicion.name} ${competicion.season}`).join(", "),
          })
          : "",
      ].filter(Boolean);
      if (avisos.length) setReportError(avisos.join(" "));
    } catch (error) {
      setReportError(error instanceof Error ? error.message : String(error));
    } finally {
      setCargaTotal("");
      setReportLoading(false);
    }
  }

  async function openApiDialog() {
    setApiDialogOpen(true);
    setApiError("");
    setApiStatus(null);
    const status = await fetchSourcesStatus();
    if (!status) { setApiStatus("offline"); return; }
    setApiStatus(status);
    try {
      const [statsbomb, skillcorner] = await Promise.all([
        status.statsbomb ? fetchStatsbombCompetitions() : Promise.resolve([]),
        status.skillcorner ? fetchSkillcornerCompetitions() : Promise.resolve([]),
      ]);
      setApiCompetitions({ statsbomb, skillcorner });
    } catch (error) {
      setApiError(error instanceof Error ? error.message : String(error));
    }
  }

  async function loadApiDataset(platform: "statsbomb" | "skillcorner", mode: "replace" | "append") {
    // Regla de la base: el informe siempre se funda en Wyscout o StatsBomb;
    // SkillCorner solo se enlaza encima como capa física/game intelligence.
    if (platform === "skillcorner" && mode === "replace") return;
    const selection = apiSelection[platform];
    if (!selection) return;
    setApiLoading(true);
    setApiError("");
    try {
      const competition = apiCompetitions[platform][Number(selection)];
      const presentes = new Set((mode === "append" ? sourceDatasets : []).map((base) => base.fileName));
      // Con StatsBomb entra también la temporada anterior de esa liga, si la
      // hay y no está ya en la base. Se pide a la vez que la elegida, que no
      // depende de ella; si falla, se sigue con la elegida.
      const anterior = platform === "statsbomb" && conTemporadaAnterior
        ? temporadaAnterior(apiCompetitions.statsbomb, competition)
        : undefined;
      const previaPendiente = anterior && !presentes.has(`StatsBomb · ${anterior.name} ${anterior.season}`)
        ? fetchStatsbombDataset(anterior).catch(() => null)
        : Promise.resolve(null);
      const dataset = platform === "statsbomb"
        ? await fetchStatsbombDataset(competition)
        : await fetchSkillcornerDataset(competition);
      const previa = await previaPendiente;
      const nuevos = previa ? [dataset, previa] : [dataset];
      await applyDatasets(mode === "append"
        ? [...sourceDatasets, ...nuevos.filter((base) => !presentes.has(base.fileName))]
        : nuevos,
      undefined,
      // Una base nueva con sus dos temporadas se llama por su liga, no con
      // el nombre de la combinación que hubiera antes.
      mode === "replace" && previa ? `${competition.name} · ${anterior?.season} + ${competition.season}` : undefined);
      setApiDialogOpen(false);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : String(error));
    } finally {
      setApiLoading(false);
    }
  }

  // Hechos que se le entregan a Claude: los mismos números que se dibujan en
  // el radar, para que el texto no pueda inventar nada.
  const availableMetrics = useMemo(() => (reportRows.length ? metricCatalogue(reportRows, report?.cohort ?? "OTHER") : []), [reportRows, report?.cohort]);

  function saveMetricPicks(next: Record<string, string[]>) {
    setMetricPicks(next);
    try { window.localStorage.setItem("fos-scout-metric-picks-v1", JSON.stringify(next)); } catch { /* preferencia opcional */ }
  }

  function toggleMetric(label: string) {
    if (!report) return;
    const perfil = report.cohort;
    const porDefecto = report.metrics.map((metric) => metric.label);
    // Actualización funcional: varios clics seguidos se componen sobre el
    // estado real. Con el valor del render se pisaban entre sí y la misma
    // métrica podía acabar repetida en la lista.
    setMetricPicks((current) => {
      const base = [...new Set(current[perfil] ?? porDefecto)];
      const next = base.includes(label) ? base.filter((item) => item !== label) : [...base, label];
      // Sin métricas no hay radar: la última no se puede quitar.
      if (!next.length) return current;
      const updated = { ...current, [perfil]: next };
      try { window.localStorage.setItem("fos-scout-metric-picks-v1", JSON.stringify(updated)); } catch { /* preferencia opcional */ }
      return updated;
    });
  }

  function restoreCohortMetrics() {
    if (!report) return;
    const next = { ...metricPicks };
    delete next[report.cohort];
    saveMetricPicks(next);
  }

  function aiPlayerFacts(source: PlayerReport): AiPlayerFacts {
    const row = reportRows[selectedPlayer] ?? {};
    return {
      name: source.player,
      team: source.team,
      position: source.position,
      cohortLabel: t(cohortLabel(source.cohort)),
      age: String(row.Age ?? ""),
      minutes: String(row["Minutes played"] ?? ""),
      matches: String(row["Matches played"] ?? ""),
      cohortSize: source.cohortSize,
      sources: String(row["Data sources"] ?? reportFileName),
      league: ligaDeFila(selectedPlayer),
      season: (base.procedencia?.[selectedPlayer]?.anios ?? []).join(" · "),
    };
  }

  function aiMetricFacts(source: PlayerReport): AiMetricFact[] {
    return source.metrics.map((metric) => ({ label: t(metric.label), value: metric.value, percentile: metric.percentile, inverse: metric.inverse }));
  }

  async function writeQuickRead() {
    if (!report) return;
    setAiLoading("quick");
    setAiError("");
    try {
      // El jugador entero, no solo la ficha: sus familias y el resto de sus
      // métricas. La IA analiza con todo y escribe lo mismo de largo.
      const contexto = contextoDeLectura(reportRows, selectedPlayer, minimumMinutes, report.cohort,
        report.metrics.map((metric) => metric.label), availableMetrics.map((definition) => definition.label));
      const text = await fetchAiSummary({
        kind: "quick", lang, player: aiPlayerFacts(report), metrics: aiMetricFacts(report),
        families: contexto.familias.map((familia) => ({ ...familia, familia: t(familia.familia) })),
        extraMetrics: contexto.resto.map((metric) => ({ ...metric, label: t(metric.label) })),
      });
      updateReadingOverride(text);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : String(error));
    } finally {
      setAiLoading("");
    }
  }

  async function offerSkillcornerLink(datasets: SourceDataset[]) {
    try {
      const status = await fetchSourcesStatus();
      if (!status?.skillcorner) return;
      const candidates = await fetchSkillcornerCompetitions();
      if (!candidates.length) return;
      // La mejor candidata comparte temporada y nombre con la base. El nombre
      // se compara completo, por palabras y por acrónimo ("CPL 2026.xlsx"
      // debe apuntar a Canadian Premier League); el año exacto pesa más que
      // una temporada que solo lo contiene (2026 vs 2025/2026).
      const baseYears = new Set(datasets.flatMap((dataset) => String(dataset.season ?? "").match(/\d{4}/g) ?? []));
      // Con la temporada anterior cargada hay dos años en la base, y las dos
      // temporadas empataban: ganaba la primera de la lista, la vieja, y los
      // datos físicos iban a la temporada que no se está mirando. La más
      // reciente pesa un punto más.
      const latestYear = String(Math.max(0, ...[...baseYears].map(Number)));
      const baseNames = datasets.map((dataset) => dataset.fileName.toLowerCase());
      let best = 0;
      let bestScore = 0;
      candidates.forEach((competition, index) => {
        let score = 0;
        const seasonText = String(competition.season ?? "").trim();
        const years = seasonText.match(/\d{4}/g) ?? [];
        if (years.some((year) => baseYears.has(year))) score += /^\d{4}$/.test(seasonText) ? 3 : 1;
        if (years.some((year) => year === latestYear)) score += 1;
        const competitionName = (competition.name ?? "").toLowerCase();
        if (competitionName) {
          const words = competitionName.split(/\s+/).filter((word) => word.length >= 4);
          const acronym = competitionName.split(/\s+/).map((word) => word[0] ?? "").join("");
          if (baseNames.some((name) => name.includes(competitionName))) score += 3;
          if (acronym.length >= 3 && baseNames.some((name) => name.includes(acronym))) score += 3;
          score += words.filter((word) => baseNames.some((name) => name.includes(word))).length * 2;
        }
        if (score > bestScore) { bestScore = score; best = index; }
      });
      // Sin señal (el archivo no dice liga ni año) no se adivina: preseleccionar
      // la primera de la lista enlazaba una competición ajena y devolvía cero
      // cruces sin ninguna pista de dónde venía el fallo.
      setScLink({ stage: "offer", candidates, selection: bestScore > 0 ? String(best) : "" });
    } catch { /* Sin puente local no se ofrece el enlace. */ }
  }

  async function confirmSkillcornerLink() {
    if (!scLink || scLink.stage === "loading") return;
    const competition = scLink.candidates[Number(scLink.selection)];
    if (!competition) return;
    const baseCount = reportRows.length;
    setScLink({ ...scLink, stage: "loading", error: "" });
    try {
      const dataset = await fetchSkillcornerDataset(competition);
      const combined = [...sourceDatasets, dataset];
      const scName = dataset.fileName.replace(/\.(xlsx|xls|csv)$/i, "");
      // Un jugador queda "enlazado" cuando sus fuentes incluyen SkillCorner y
      // al menos otra plataforma o archivo.
      // El cruce se hace una vez, en el worker, y de él sale también la cuenta.
      const cruce = await applyDatasets(combined);
      const linked = cruce.rows.filter((row) => {
        const sources = String(row["Data sources"] ?? "");
        return sources.includes(scName) && sources.replace(scName, "").replace(/[,\s]/g, "").length > 0;
      }).length;
      // Una competición puede venir solo con el paquete físico: las columnas de
      // game intelligence llegan vacías. Sin avisar, el jugador queda enlazado
      // pero su radar no muestra ni una métrica de SkillCorner.
      const scColumns = dataset.headers.filter((header) => header.includes("(SC)"));
      const filled = scColumns.filter((header) => dataset.rows.some((row) => row[header] !== "" && row[header] !== null && row[header] !== undefined)).length;
      setScLink({ stage: "done", candidates: scLink.candidates, selection: scLink.selection, linked, total: baseCount, filled, columns: scColumns.length });
    } catch (error) {
      setScLink({ ...scLink, stage: "offer", error: error instanceof Error ? error.message : String(error) });
    }
  }

  /**
   * Los archivos de Wyscout que se elijan, sean uno o varios.
   *
   * Había tres selectores con reglas distintas —uno exigía exactamente un
   * archivo, otro exigía dos o más— y la portada usaba el de uno solo, aunque
   * su propio texto prometiera que podías elegir varios y se combinaban. Las
   * reglas no servían de nada: combinar es lo mismo con uno que con seis, así
   * que ahora hay un solo selector y acepta lo que sea.
   */
  async function onReportFiles(files?: FileList | File[]) {
    if (!files) return;
    const list = [...files].filter((file) => /\.(xlsx|xls|csv)$/i.test(file.name));
    if (!list.length) return;
    setReportLoading(true);
    setReportError("");
    try {
      const datasets = await Promise.all(list.map(readWorkbook));
      await applyDatasets(espacio === "cavalry" ? conNombresGuardados(datasets) : datasets);
    } catch (error) {
      setReportError(error instanceof Error ? error.message : t("No se pudieron leer los archivos."));
    } finally {
      setReportLoading(false);
    }
  }

  async function extractTransfermarktProfile() {
    if (!transfermarktUrl.trim()) {
      setTransfermarktError(t("Pega primero la URL del perfil del jugador."));
      return;
    }
    setTransfermarktLoading(true);
    setTransfermarktError("");
    try {
      const result = await fetchTransfermarktProfile(transfermarktUrl.trim());
      setProfile((current) => {
        const populated = Object.fromEntries(Object.entries(result).filter(([, value]) => value !== "" && value !== undefined));
        return { ...current, ...populated, sourceUrl: transfermarktUrl.trim() };
      });
      setBackgroundRemovalStatus("");
      if (result.playerImage || result.clubLogo || result.leagueLogo) setAssetSourceStatus(t("✓ Imágenes actualizadas desde Transfermarkt."));
    } catch (error) {
      setTransfermarktError(error instanceof Error ? error.message : t("No se pudo leer el perfil."));
    } finally {
      setTransfermarktLoading(false);
    }
  }

  function updateProfile(field: keyof TransfermarktProfile, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  function selectPlayer(index: number) {
    // El club como sale en la lista filtrada —el de esa liga y año—, y si no
    // está en ella, el actual. Con el actual, quien jugó la USL con Loudoun
    // dejaba el selector de club en blanco al filtrar por la USL.
    const option = jugadoresVisibles.find((player) => player.index === index) ?? players.find((player) => player.index === index);
    if (option) setSelectedTeam(option.team);
    setSelectedPlayer(index);
    const restored = restoreProfile(buildPlayerReport(reportRows, index, minimumMinutes, cohort));
    setProfile(restored.profile);
    setTransfermarktUrl(restored.url);
    setTransfermarktError("");
    setBackgroundRemovalStatus("");
    setAssetSourceStatus("");
  }

  function updateAnalysisSourceName(value: string) {
    setAnalysisSourceTitle(value);
    if (reportSourceCount > 1) {
      setCombinedBaseName(value);
      setReportFileName(value.trim() || "Combinación temporal");
    }
  }

  function loadProfileAsset(field: ProfileAssetField, file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateProfile(field, String(reader.result ?? ""));
      const label = PROFILE_ASSETS.find((asset) => asset.field === field)?.label ?? "Imagen";
      setAssetSourceStatus(tf("✓ {label} cargada desde el ordenador.", { label: t(label) }));
      if (field === "playerImage") setBackgroundRemovalStatus(t("Imagen cargada. Puedes quitar el fondo con IA."));
    };
    reader.readAsDataURL(file);
  }

  function applyProfileAssetUrl(field: ProfileAssetField, value: string) {
    const url = value.trim();
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error();
      updateProfile(field, parsed.href);
      const label = PROFILE_ASSETS.find((asset) => asset.field === field)?.label ?? "Imagen";
      setAssetSourceStatus(tf("✓ Link aplicado a {label}.", { label: t(label).toLowerCase() }));
      if (field === "playerImage") setBackgroundRemovalStatus(t("Imagen enlazada. Puedes quitar el fondo con IA."));
    } catch {
      setAssetSourceStatus(t("Ingresa un link de imagen válido que comience con http:// o https://."));
    }
  }

  async function removePlayerBackground() {
    const source = profile.playerImage.trim();
    if (!source) {
      setBackgroundRemovalStatus(t("Primero carga o extrae una foto del jugador."));
      return;
    }
    setBackgroundRemoving(true);
    setBackgroundRemovalStatus(t("Preparando el modelo de IA… La primera vez puede tardar."));
    try {
      const result = await removePlayerImageBackground({
        playerImage: source,
        onProgress: (key, current, total) => {
          const percent = total > 0 ? Math.min(100, Math.round(current / total * 100)) : 0;
          setBackgroundRemovalStatus(percent ? tf("Descargando modelo IA · {p}%", { p: percent }) : tf("Preparando {k}…", { k: t(key) }));
        },
      });
      const dataUrl = await blobToDataUrl(result);
      updateProfile("playerImage", dataUrl);
      setBackgroundRemovalStatus(t("✓ Fondo eliminado. La imagen PNG quedó guardada en esta sesión."));
    } catch {
      setBackgroundRemovalStatus(t("No se pudo eliminar el fondo. Reintenta o utiliza otra imagen."));
    } finally {
      setBackgroundRemoving(false);
    }
  }

  function resetReport() {
    setReportRows([]);
    setReportFileName("Sin datos cargados");
    setReportSourceCount(0);
    setCombinedBaseName("Combinación temporal 01");
    setAnalysisLabel("BASE ANALIZADA");
    setAnalysisSourceTitle("");
    // El club destinatario y su logo se recuerdan entre sesiones y reinicios:
    // son independientes de la base y del jugador cargados.
    setSelectedTeam("");
    setSelectedPlayer(0);
    setMinimumMinutes(500);
    setCohort("AUTO");
    setReportError("");
    setProfile(profileFromReport(null));
    setTransfermarktUrl("");
    setTransfermarktError("");
    setBackgroundRemovalStatus("");
    setAssetSourceStatus("");
  }

  /**
   * El artículo del reporte, aparte del taller de edición que lo rodea (subida
   * de archivos, selector de jugador, Transfermarkt…). Se define una sola vez
   * para poder mostrarlo en dos sitios sin duplicar el JSX: la página 01 del
   * reporte y la vista rápida que se abre desde la mesa de Maldonado. Ambos
   * comparten el mismo estado (report, profile, readingOverride…), así que
   * editar la lectura rápida en una vale también en la otra.
   */
  /*
   * Todas las etapas elegidas, sin límite de filas. Las bases con métricas
   * alimentan el radar; las manuales se suman al resumen visible de la ficha.
   */
  const temporadasDelJugador = report ? temporadasDeFila(filasDelInforme[indiceDelInforme]) : [];
  const temporadasAdicionalesDeLaFicha = seleccionDeTemporadas.adicionales;
  const cantidadDeTemporadasDeLaFicha = 1 + temporadasAdicionalesDeLaFicha.length;
  const minutosTotalesDeLaFicha = (temporadaDeReferencia?.minutos ?? report?.minutes ?? 0)
    + temporadasAdicionalesDeLaFicha.reduce((total, temporada) => total + (Number.isFinite(temporada.minutos) ? temporada.minutos : 0), 0);
  const variasTemporadas = temporadasDelJugador.length > 1;
  const temporadaActual = temporadaDeReferencia;
  // El título de la primera fila de la franja, y las bases de archivo que lo explican.
  const tituloPrincipal = (temporadaActual ? [temporadaActual.ligas.join(" + "), temporadaActual.etiqueta].filter(Boolean).join(" · ") : "")
    || basesDeLaFicha?.titulo || base.descripcion || tDefault(reportFileName);
  const basesPrincipales = basesDeArchivoDe(temporadaDeReferencia ?? undefined);
  const baseConVariasTemporadas = new Set(sourceDatasets.map((dataset) => dataset.season || dataset.fileName)).size > 1;
  const cifra = (valor: number) => (Number.isFinite(valor) ? numberFormat(valor) : "—");
  const otraLigaPara = (temporada: TemporadaEnFicha) => <LigaDelMismoAnio
    key={`${claveDelJugador}|${temporada.aMano?.id ?? `base:${temporada.anio}`}`}
    temporada={{ liga: temporada.ligas[0] ?? "", temporada: temporada.etiqueta }} inicio={inicioDe(temporada)}
    catalogo={catalogoSb.filter((competicion) => competicion.hasMatches !== false
      && anioDeInicio(String(competicion.season)) === inicioDe(temporada)
      && !sourceDatasets.some((dataset) => dataset.fileName === `StatsBomb · ${competicion.name} ${competicion.season}`))}
    ligasSugeridas={ligasSugeridas} manuales={delMismoAnioAMano(temporadasAMano[claveDelJugador] ?? [], inicioDe(temporada))}
    cargando={reportLoading} error={reportError}
    onCargar={(competicion) => inicioDe(temporada) < inicioDeReferencia ? cargarTemporadaAnterior(competicion) : sumarTemporada(competicion)}
    onArchivo={(archivo, nombre) => anadirTemporadaWyscout(archivo, nombre)}
    onManual={anadirTemporadaAMano} onQuitar={quitarTemporadaAMano} />;
  /*
   * Las filas de la franja van por años. La primera de cada año abre su
   * grupo y las otras ligas de ese mismo año cuelgan de ella: sin raya en
   * medio y con un conector, para que no se lean como otra temporada. Antes
   * eran todas iguales, y la otra liga del año actual quedaba debajo de los
   * chips de contexto, lejos de su año. El botón para añadir otra liga del
   * año va una sola vez, al final de su grupo.
   */
  const filasAdicionales: Array<{ temporada: TemporadaEnFicha; cuelga: boolean; cierra: boolean; cabeza: TemporadaEnFicha; ultima: boolean }> = [];
  for (let posicion = 0, cabeza = temporadaDeReferencia; posicion < temporadasAdicionalesDeLaFicha.length; posicion += 1) {
    const temporada = temporadasAdicionalesDeLaFicha[posicion];
    const anterior = posicion === 0 ? inicioDeReferencia : inicioDe(temporadasAdicionalesDeLaFicha[posicion - 1]);
    const siguiente = temporadasAdicionalesDeLaFicha[posicion + 1];
    const cuelga = inicioDe(temporada) === anterior;
    if (!cuelga || !cabeza) cabeza = temporada;
    filasAdicionales.push({ temporada, cuelga, cabeza, cierra: !siguiente || inicioDe(siguiente) !== inicioDe(temporada), ultima: !siguiente });
  }
  // Las que cuelgan de la temporada principal van pegadas a ella, antes del contexto.
  const primeraDeOtroAnio = filasAdicionales.findIndex((fila) => !fila.cuelga);
  const corteDelAnioPrincipal = primeraDeOtroAnio === -1 ? filasAdicionales.length : primeraDeOtroAnio;
  const filaAdicional = ({ temporada, cuelga, cierra, cabeza, ultima }: (typeof filasAdicionales)[number]) => (
    <section className={["dossier-season-strip dossier-season-previa", cuelga ? "dossier-season-misma" : "", cierra ? "" : "dossier-season-con-misma"].filter(Boolean).join(" ")}
      key={temporada.aMano?.id ?? temporada.etiqueta}>
      <div className="season-source">
        <span>{cuelga ? t("OTRA LIGA · MISMO AÑO") : tf("TEMPORADA {s}", { s: temporada.etiqueta })}</span>
        <b>{(() => {
          const texto = [temporada.etiqueta, temporada.ligas.join(" + ")].filter(Boolean).join(" · ");
          const suyas = temporada.aMano ? [] : basesDeArchivoDe(temporada);
          return suyas.length === 1
            ? <EditorDeNombreDeBase actual={nombreActual(suyas[0])} onGuardar={(nombre) => void renombrarBases(suyas.map((dataset) => dataset.fileName), nombre)}>{texto}</EditorDeNombreDeBase>
            : texto;
        })()}</b>
        {/* Sin etiqueta de procedencia («añadida a mano», «de un Excel de
            Wyscout»): la ficha enseña la temporada como las demás. */}
        <small>{temporada.equipo}</small>
        {cierra && otraLigaPara(cabeza)}
      </div>
      <div className="dossier-stat"><strong>{numberFormat(temporada.partidos)}</strong><span>{t("Partidos")}</span></div>
      <div className="dossier-stat"><strong>{numberFormat(temporada.minutos)}</strong><span>{t("Minutos")}</span></div>
      <div className="dossier-stat goals"><strong>{cifra(temporada.goles)}</strong><span>{t("Goles")}</span></div>
      <div className="dossier-stat assists"><strong>{cifra(temporada.asistencias)}</strong><span>{t("Asist.")}</span></div>
      {ultima
        ? <div className="season-radar-note"><span>{t("Radar")}</span><b>{tf("{n} temporadas", { n: cantidadDeTemporadasDeLaFicha })}</b><small>{`${numberFormat(minutosTotalesDeLaFicha)}′`}</small></div>
        : <span />}
    </section>
  );
  /*
   * La cabecera de la ficha lleva el índice como cifra protagonista y, a su
   * lado, el ajustado por la fuerza del club y la tendencia de sus últimos
   * cinco partidos (la misma medida que su hoja de forma reciente).
   */
  const formaDeLaCabecera = useFormaDelJugador(fuenteDeForma, 5);
  const tendenciaDeForma = useMemo(() => {
    const forma = formaDeLaCabecera.forma;
    if (!report || !forma?.partidos.length) return null;
    const comparacion = medirLaForma(filasDelInforme, indiceDelInforme, minimumMinutes, report.cohort, metricPicks[report.cohort],
      medirContra === "liga" && clavesDelInforme ? { clavesPorFila: clavesDelInforme } : undefined, report.metrics, forma.fila);
    const indices = comparacion ? indicesDeLaForma(comparacion.cambios) : null;
    return indices ? { partidos: forma.partidos.length, cambio: Math.round(indices.reciente - indices.temporada) } : null;
  }, [formaDeLaCabecera.forma, report, filasDelInforme, indiceDelInforme, minimumMinutes, metricPicks, medirContra, clavesDelInforme]);
  const fuerzaDelInforme = report && fuerzaDeClubes.fuerzaDe ? fuerzaDelJugador(temporadasDelJugador, fuerzaDeClubes.fuerzaDe) : null;
  // Lo que ⌘K sabe hacer además de buscar: ir a cada página, imprimir, el tema y el idioma.
  const accionesDeLaBarra: AccionDeLaBarra[] = [
    ...([
      [CARD_PAGE, "Ficha y radar", "ficha radar card"],
      [SNAPSHOT_PAGE, "Ficha ampliada", "extended perfil familias mapas"],
      [SIMILARITY_PAGE, "Similitud", "comparar parecidos similarity"],
      [RANK_PAGE, "Ranking", "mejores lista"],
      [SEGUIMIENTO_PAGE, "Seguimiento", "listas watchlist"],
      [STYLE_PAGE, "Estilo de juego", "equipo style"],
      [RUNS_PAGE, "Carreras", "desmarques runs"],
      [DATA_PAGE, "Base activa", "datos bases cargar"],
    ] as Array<[ReportPage, string, string]>).map(([pagina, nombre, palabras]) => ({
      id: `ir-${pagina}`, texto: tf("Ir a {p}", { p: t(nombre) }), palabras: `${t(nombre)} ${palabras}`, hacer: () => setReportPage(pagina),
    })),
    ...(report && dataReady ? [{ id: "imprimir", texto: t("Imprimir / PDF"), palabras: "print pdf exportar", hacer: () => { setPrintLayoutError(""); setPrintDialogOpen(true); } }] : []),
    { id: "tema", texto: tema === "claro" ? t("Pasar a tema oscuro") : t("Pasar a tema claro"), palabras: "tema oscuro claro dark light noche", hacer: () => cambiarTema(tema !== "claro") },
    { id: "apariencia", texto: t("Temas y colores…"), palabras: "apariencia hoja colores tipografia", hacer: () => setAparienciaAbierta(true) },
    { id: "idioma", texto: lang === "es" ? "English" : "Español", palabras: "idioma language ingles espanol", hacer: () => setLang(lang === "es" ? "en" : "es") },
  ];
  // Si un dato de la cabecera existe: un guion o un texto vacío no cuentan.
  const conDato = (valor: string | undefined | null) => Boolean(valor && valor.trim() && valor.trim() !== "—" && valor.trim() !== "-");
  // Sin el escudo de Transfermarkt, el de API-Football (el mismo de los rivales en Forma reciente).
  const escudoDelClub = useEscudo(report && !profile.clubLogo ? report.team : "", temporadaDeReferencia?.ligas[0] || profile.league || "");
  const textoDelAvisoDeContrato = (aviso: AvisoDeContrato) => (aviso.tipo === "terminado" ? t("Contrato terminado: posible agente libre")
    : aviso.meses === 0 ? t("Contrato: acaba este mes") : aviso.meses === 1 ? t("Contrato: acaba en 1 mes") : tf("Contrato: acaba en {n} meses", { n: aviso.meses }));
  const reportArticleNode = report ? (
    <article className="scout-report jordhy-report" data-oscuro={reportTheme.oscuro ? "" : undefined} style={reportThemeStyle(reportTheme)}>
      <header className="dossier-header">
        <div className="dossier-portrait">
          <span className="portrait-glow" />
          {profile.clubLogo || escudoDelClub ? <ReportImage src={profile.clubLogo || escudoDelClub || ""} alt={profile.club || report.team} className="dossier-club-logo" /> : <span className="dossier-club-fallback">{report.team.slice(0, 2).toUpperCase()}</span>}
          {profile.number && <b className="shirt-number">{profile.number}</b>}
          {profile.playerImage ? <ReportImage src={profile.playerImage} alt={report.player} className="dossier-player-image" /> : <div className="dossier-player-fallback">{report.player.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</div>}
        </div>
        <div className="dossier-info">
          <div className="dossier-topline">
            <div className="competition-lockup">
              {profile.leagueLogo && <ReportImage src={profile.leagueLogo} alt={profile.league || t("Liga")} className="dossier-league-logo" />}
              <div className="competition-copy"><span>{temporadaDeReferencia?.ligas[0] || profile.league || t("Competición")}</span><strong>{profile.club || report.team}</strong></div>
            </div>
            {/* Transfermarkt es la fuente, no el protagonista: su marca pequeña y
                en gris (que abre el perfil), y el valor solo si lo hay. */}
            {/* Un «0» (Wyscout lo escribe cuando no sabe el valor) no es un valor: no se enseña. */}
            <div className={hayValorDeMercado(profile.marketValue) ? "market-lockup" : "market-lockup sin-valor"}>
              {hayValorDeMercado(profile.marketValue) && <><small>{t("Valor de mercado")}</small><strong>{profile.marketValue}</strong></>}
              {(() => {
                const enlace = enlaceDeTransfermarkt(profile.sourceUrl, report.player);
                const logo = <ReportImage src={TRANSFERMARKT_LOGO} alt="Transfermarkt" className="market-transfermarkt-logo" />;
                return enlace ? <a className="transfermarkt-enlace" href={enlace.href} target="_blank" rel="noopener noreferrer"
                  title={enlace.esPerfil ? tf("Abrir el perfil de {p} en Transfermarkt", { p: report.player }) : tf("Buscar a {p} en Transfermarkt", { p: report.player })}>{logo}</a> : logo;
              })()}
            </div>
          </div>
          <h2 data-largo={report.player.length > 16 ? "" : undefined}>{report.player}</h2>
          <div className="dossier-indice">
            <div className="score-ring" style={{ "--score": `${report.score * 3.6}deg` } as React.CSSProperties}><b>{report.score}</b><span>{t("Índice")}</span></div>
            <div className="dossier-indice-texto">
              <b>{tf("Percentil medio frente a {n} {c}", { n: report.cohortSize, c: cohortLabel(report.cohort).toLocaleLowerCase(numberLocale()) })}</b>
              {fuerzaDelInforme && <span>{tf("Ajustado por club: {i}", { i: Math.round(report.score + fuerzaDelInforme.ajuste) })}</span>}
              {margenDelIndice(report.minutes) !== null && <span className="margen-del-indice" title={tf("Lo que se mueve de una temporada a otra el número de un jugador con {m}′, medido en doce ligas. Dos jugadores a menos de {n} puntos no se distinguen con estos datos.", { m: numberFormat(report.minutes), n: margenDelIndice(report.minutes) ?? "" })}>{tf("Margen ±{n} entre temporadas", { n: margenDelIndice(report.minutes) ?? "" })}</span>}
              {tendenciaDeForma && <span>{tendenciaDeForma.cambio === 0
                ? tf("Igual en sus últimos {n} partidos", { n: tendenciaDeForma.partidos })
                : tf("{d} en sus últimos {n} partidos", { n: tendenciaDeForma.partidos, d: `${tendenciaDeForma.cambio > 0 ? "+" : "−"}${Math.abs(tendenciaDeForma.cambio)}` })}</span>}
            </div>
          </div>
          {/* La posición con la que se le mide (la de los datos); la de
              Transfermarkt, si dice otra cosa, al lado y en pequeño. Iba al
              revés y la etiqueta decía «pivote» con percentiles de central. */}
          <div className="identity-line"><b>{puestoLegible(selectedCohortPosition(cohort, formatPlayerPositions(report.position || profile.position)))}</b><span className="identity-pais"><Banderas texto={profile.citizenship || report.passport} />{profile.citizenship || report.passport}</span>
            {profile.sourceUrl && profile.position && report.position && formatPlayerPositions(profile.position) !== formatPlayerPositions(report.position)
              && <small className="identity-tm">{tf("Transfermarkt: {p}", { p: profile.position })}</small>}</div>
          {(() => {
            const nacimiento = fechaLegible(profile.birthDate || report.birthDate || "", numberLocale());
            const edad = profile.age || (report.age !== "—" ? report.age : "");
            const contrato = profile.contract || report.contract || "";
            const avisoDelContrato = conDato(contrato) ? avisoDeContrato(contrato, hoyDeLaFicha) : null;
            // Cada dato con su icono y su color (capa-13: .meta-<clave>), para
            // encontrarlo de un vistazo sin leer los rótulos.
            const campos: Array<{ clave: string; etiqueta: string; valor: string; Icono: typeof Pastel; clase?: string; titulo?: string; antes?: React.ReactNode; extra?: React.ReactNode }> = [
              { clave: "nacimiento", etiqueta: t("Nacimiento"), Icono: Pastel, valor: [conDato(nacimiento) ? nacimiento : "", edad ? tf("{age}a", { age: edad }) : ""].filter(Boolean).join(" · ") },
              { clave: "lugar", etiqueta: t("Lugar"), Icono: Ubicacion, valor: profile.birthPlace, clase: "dossier-meta-lugar", titulo: profile.birthPlace },
              { clave: "altura", etiqueta: t("Altura"), Icono: Altura, valor: profile.height },
              { clave: "pie", etiqueta: t("Pie"), Icono: Botin, valor: pieLegible(profile.foot || report.foot) },
              { clave: "contrato", etiqueta: t("Contrato"), Icono: Contrato, valor: conDato(contrato) ? fechaLegible(contrato, numberLocale()) : "",
                // Si acaba pronto (o ya acabó), la fecha va en ámbar como el aviso de abajo.
                ...(avisoDelContrato ? { clase: "aviso", titulo: textoDelAvisoDeContrato(avisoDelContrato) } : {}) },
              { clave: "agente", etiqueta: t("Agente"), Icono: Maletin, valor: profile.agent },
              { clave: "seleccion", etiqueta: t("Selección"), Icono: Bandera, valor: profile.nationalTeam, antes: <Banderas texto={profile.nationalTeam} alto={10} /> },
              { clave: "caps", etiqueta: t("Caps / goles"), Icono: Camiseta, valor: profile.capsGoals },
            ];
            // Los ocho van siempre, también sin dato: así se ve qué falta en
            // Transfermarkt y se completa a mano en «Revisar y editar ficha».
            // Quitar los vacíos dejaba a un juvenil con solo el nacimiento.
            return <div className="dossier-meta-grid">
              {campos.map(({ clave, etiqueta, valor, Icono, clase, titulo, antes, extra }) => {
                const hay = conDato(valor);
                return <div key={clave} className={[`meta-${clave}`, hay ? clase : "vacio"].filter(Boolean).join(" ")}>
                  <span><Icono size={12} />{etiqueta}</span>
                  <b title={hay ? titulo : t("Sin dato. Se completa en «Revisar y editar ficha».")}>{hay ? <>{antes}{valor}</> : "—"}</b>{hay && extra}
                </div>;
              })}
            </div>;
          })()}
        </div>
      </header>

      <section className={filasAdicionales[0]?.cuelga ? "dossier-season-strip dossier-season-con-misma" : "dossier-season-strip"}>
        <div className="season-source"><span><InlineText editKey={`label-${report.player}`} value={ETIQUETAS_DE_BASE.includes(analysisLabel) ? "" : tDefault(analysisLabel)} fallback={!variasTemporadas && (basesDeLaFicha?.cuantas ?? reportSourceCount) > 1 ? t("Bases analizadas") : t("Base analizada")} onCommit={setAnalysisLabel} /></span><b>{basesPrincipales.length === 1 && !analysisSourceTitle.trim()
          ? <EditorDeNombreDeBase actual={nombreActual(basesPrincipales[0])} onGuardar={(nombre) => void renombrarBases(basesPrincipales.map((dataset) => dataset.fileName), nombre)}>{tituloPrincipal}</EditorDeNombreDeBase>
          : <InlineText editKey={`source-${report.player}`} value={tDefault(analysisSourceTitle)} fallback={tituloPrincipal} onCommit={updateAnalysisSourceName} />}</b><small>{basesDeLaFicha?.plataformas ? `${basesDeLaFicha.plataformas} · ` : ""}{temporadasDelJugador.length && (variasTemporadas || baseConVariasTemporadas)
          ? tf("Temporada {s} · cohorte {c} · mín. {m}′", { s: temporadaDeReferencia?.etiqueta ?? "", c: cohortLabel(report.cohort), m: minimumMinutes })
          : tf("Cohorte {c} · mín. {m}′", { c: cohortLabel(report.cohort), m: minimumMinutes })}</small>
          {temporadaDeReferencia && !filasAdicionales[0]?.cuelga && otraLigaPara(temporadaDeReferencia)}
        </div>
        {/* Con varias temporadas, esta fila es la más reciente y las anteriores
            van debajo; el índice es el de todas juntas. */}
        <div className="dossier-stat"><strong>{numberFormat(temporadaActual?.partidos ?? report.matches)}</strong><span>{t("Partidos")}</span></div>
        <div className="dossier-stat"><strong>{numberFormat(temporadaActual?.minutos ?? report.minutes)}</strong><span>{t("Minutos")}</span></div>
        <div className="dossier-stat goals"><strong>{cifra(temporadaActual?.goles ?? report.goals)}</strong><span>{t("Goles")}</span></div>
        <div className="dossier-stat assists"><strong>{cifra(temporadaActual?.asistencias ?? report.assists)}</strong><span>{t("Asist.")}</span></div>
      </section>
      {filasAdicionales.slice(0, corteDelAnioPrincipal).map(filaAdicional)}
      {/* El contexto para leer el índice, en una fila: el nivel de la liga, la
          fuerza de su club, la muestra, el contrato y lo que falta de
          SkillCorner. Lo que pide atención va en ámbar; el detalle, al pasar
          el ratón y en el pie. */}
      {(() => {
        const chips: Array<{ clave: string; texto: string; titulo?: string; aviso?: boolean; sc?: boolean }> = [];
        // El nivel de la liga ya está junto al radar, con su equivalencia: no se repite aquí.
        if (fuerzaDelInforme?.clubes[0]) chips.push({
          clave: "club",
          texto: fuerzaDelInforme.clubes.length > 1
            ? tf("Sus clubes {x} xG/partido", { x: conSigno(fuerzaDelInforme.xgd) })
            : tf("Club {p}º de {n} · {x} xG/partido", { p: fuerzaDelInforme.clubes[0].puesto, n: fuerzaDelInforme.clubes[0].equipos, x: conSigno(fuerzaDelInforme.clubes[0].xgd) }),
          titulo: `${tf("Fuerza del club: {c}.", { c: fuerzaDelInforme.clubes.map((club) => tf("{e} {x} xG/partido ({p}º de {n})", { e: club.equipo, x: conSigno(club.xgd), p: club.puesto, n: club.equipos })).join(" · ") })} ${tf("Índice ajustado por club: {i} ({a}).", { i: Math.round(report.score + fuerzaDelInforme.ajuste), a: conSigno(fuerzaDelInforme.ajuste, 1) })}`,
        });
        if (report.minutes < minimumMinutes) chips.push({ clave: "muestra", aviso: true, texto: tf("{m}′: bajo el mínimo de {n}′", { m: numberFormat(report.minutes), n: minimumMinutes }), titulo: t("Sus percentiles se calculan igual, contra los que sí llegan al mínimo, pero con pocos minutos se mueven mucho.") });
        const avisoContrato = avisoDeContrato(profile.contract || report.contract || "", hoyDeLaFicha);
        if (avisoContrato) chips.push({ clave: "contrato", aviso: true, texto: textoDelAvisoDeContrato(avisoContrato) });
        if (avisoSc) chips.push({ clave: "sc", sc: true, texto: t("SkillCorner: sin datos físicos de esta temporada"), titulo: avisoSc });
        return chips.length > 0 && <ul className="dossier-contexto" aria-label={t("Contexto")}>
          {chips.map((chip) => <li key={chip.clave} className={[chip.aviso ? "aviso" : "", chip.aviso && chip.clave === "contrato" ? "aviso-contrato" : "", chip.sc ? "sc" : ""].filter(Boolean).join(" ") || undefined} title={chip.titulo}>{chip.texto}</li>)}
        </ul>;
      })()}
      {filasAdicionales.slice(corteDelAnioPrincipal).map(filaAdicional)}

      <section className="dossier-radar-row">
        <div className="dossier-radar">{report.metrics.length ? <PizzaRadar metrics={report.metrics} score={report.score} cohort={report.cohort} lang={lang} sinProveedor={metricasDeUnaFuente} colorMode={radarColorMode} oscuro={Boolean(reportTheme.oscuro)} /> : <div className="empty-radar"><BarChart3 size={34} /><b>{motivoSinRadar}</b>{report.minutes > 0 && <span>{t("Prueba con otra cohorte o revisa qué bases están cargadas.")}</span>}</div>}</div>
        <aside className="dossier-reading">
          {report.minutes < MINUTOS_FIABLES && <p className="aviso-pocos-minutos">{margenDelIndice(report.minutes) !== null
            ? tf("Pocos minutos ({m}′): su número puede moverse ±{n} de una temporada a otra.", { m: numberFormat(report.minutes), n: margenDelIndice(report.minutes) ?? "" })
            : tf("Con {m}′ no hay minutos para un número fiable: léelo como una pista, no como una medida.", { m: numberFormat(report.minutes) })}</p>}
          {nivelDeLaFicha && <div className="nivel-de-liga" title={tf("Opta Power Rankings{c}. La equivalencia suma {p} puntos de índice por cada punto de rating de diferencia, calibrado con 112 jugadores que cambiaron de liga entre 2025 y 2026.", { c: nivelDeLaFicha.enVivo ? "" : ` · ${tf("copia del {f}", { f: FECHA_NIVEL_RESPALDO })}`, p: String(PUNTOS_POR_RATING).replace(".", ",") })}>
            <small>{t("Nivel de liga")}</small>
            <b>{nivelDeLaFicha.niveles.map((nivel) => `${nivel.liga} ${nivel.rating.toFixed(1).replace(".", ",")}${nivel.puesto ? ` · #${nivel.puesto}` : ""}`).join(" + ")}</b>
            {nivelDeLaFicha.equivalente !== null && nivelDeLaFicha.referencia && <span>{tf("≈ {n} a nivel {liga}", { n: nivelDeLaFicha.equivalente, liga: nivelDeLaFicha.referencia.corto })}</span>}
          </div>}
          <div className="dossier-legend">{radarColorMode === "platform"
            ? [...new Set(report.metrics.map((metric) => metric.source ?? "wyscout"))].map((source) => <span key={source}><i style={{ background: METRIC_SOURCE_COLORS[source]?.color }} />{METRIC_SOURCE_COLORS[source]?.label ?? source}</span>)
            : SIMILARITY_METRIC_GROUPS.filter((group) => report.metrics.some((metric) => similarityMetricGroup(metric, report.cohort).id === group.id)).map((group) => <span key={group.id}><i style={{ background: group.color }} />{t(group.label)}</span>)}</div>
          <div className="quick-reading"><b>{t("Lectura rápida")}{!aiControlsHidden && <button type="button" className="reading-ai" disabled={aiLoading === "quick"} onClick={() => void writeQuickRead()}><Sparkles size={11} /> {aiLoading === "quick" ? t("Escribiendo…") : t("Escribir con IA")}</button>}{readingOverride.trim() !== "" && <button type="button" className="reading-restore" onClick={() => updateReadingOverride("")}>{t("Usar texto automático")}</button>}</b>{aiError && !aiControlsHidden && <small className="inline-error ai-error"><span>{aiError}</span><button type="button" onClick={() => setAiError("")} aria-label={t("Ocultar aviso")}>×</button></small>}<p className={(readingOverride.trim() || report.reading).length > LECTURA_LARGA ? "larga" : undefined}><InlineText editKey={`reading-${report.player}`} value={readingOverride} fallback={report.reading} onCommit={updateReadingOverride} multiline /></p></div>
        </aside>
      </section>

      <section className="metric-breakdown" style={{ "--metric-columns": columnasDelDesgloseDeLaFicha.length } as React.CSSProperties}>
        {marcasDeLaPrevia && temporadaPrevia && <p className="metric-marca-nota"><u aria-hidden="true" />{tf("Marca: la temporada {s} sola, medida igual", { s: temporadaPrevia.etiqueta })}</p>}
        {columnasDelDesgloseDeLaFicha.map((columna) => <div className="metric-columna" key={columna.join("-")}>{columna.map((indice) => metricBreakdown[indice]).map(({ group, metrics }) => (
          <div className="metric-group" style={{ "--metric-group-color": group.color, "--metric-group-bajo": group.bajo, "--metric-group-alto": group.alto } as React.CSSProperties} key={group.id}>
            <h3>{t(group.label)}</h3>
            {metrics.slice(0, 4).map((metric) => <div className="metric-row" key={metric.key}><div><span>{metricasDeUnaFuente ? sinSufijoDeProveedor(t(metric.label)) : t(metric.label)}</span><b>{formatCell(metric.value)} <small>· P{metric.percentile}</small></b></div><i><em style={{ width: `${metric.percentile}%`, backgroundSize: `${10000 / Math.max(metric.percentile, 2)}% 100%` }} />{marcasDeLaPrevia?.has(metric.key) && <u title={tf("Temporada {s}: P{p}", { s: temporadaPrevia?.etiqueta ?? "", p: marcasDeLaPrevia.get(metric.key)! })} style={{ left: `${marcasDeLaPrevia.get(metric.key)}%` }} />}</i></div>)}
          </div>
        ))}</div>)}
      </section>
      <footer className="dossier-footer">
        <p>{report.frente?.modo === "liga"
          ? tf("Percentiles frente a los de su puesto en {ligas} · mínimo {m}′ · {n} jugadores en la cohorte · datos por 90 minutos.", { ligas: report.frente.claves.join(" + "), m: minimumMinutes, n: report.cohortSize })
          : new Set(base.competiciones.map((c) => c.liga)).size > 1
          ? tf("Percentiles por posición · mínimo {m}′ · {n} jugadores en la cohorte, de {k} competiciones cargadas · datos por 90 minutos.", { m: minimumMinutes, n: report.cohortSize, k: new Set(base.competiciones.map((c) => c.liga)).size })
          : tf("Percentiles por posición · mínimo {m}′ · {n} jugadores en la cohorte · datos por 90 minutos.", { m: minimumMinutes, n: report.cohortSize })}
          {report.frente?.modo === "todas" && ` ${tf("En {ligas} solo hay {n} de su puesto con el mínimo de minutos: no dan para un percentil y se le mide contra todas las cargadas.", { ligas: report.frente.claves.join(" + "), n: report.frente.enSuLiga })}`}
          {variasTemporadas && ` ${tf("Radar e índice con {n} temporadas juntas ({s}), ponderadas por minutos: {m}′ en total.", {
            n: temporadasDelJugador.length,
            s: temporadasDelJugador.map((temporada) => temporada.etiqueta).join(" + "),
            m: numberFormat(report.minutes),
          })}`}
          {notaDeRescate && ` ${notaDeRescate}`}
          {avisoSc && ` ${avisoSc}`}
          {` ${lineaDeDatos({ descripcion: base.descripcion, cargadaEl: base.cargadaEl, generadoEl: impresoEl })}.`}
          {report.metrics.some((metric) => metric.source === "skillcorner") && ` ${t("Los volúmenes de SkillCorner (SC) van por 30 minutos con balón del equipo.")}`}</p>
        <div className="report-signatures">
          <AutorDelInforme />
          {/* Sin destinatario no se imprime nada: «Club destinatario» en el PDF
              era texto de plantilla sin rellenar. En pantalla queda tenue, para
              poder escribirlo ahí mismo. */}
          <div className={hayDestinatario ? "report-recipient" : "report-recipient vacio"}>
            {recipientLogoReady ? <ReportImage src={reportRecipientLogoUrl.trim()} alt={recipientName} className="dossier-footer-club-logo" /> : hayDestinatario && <span className="dossier-footer-club-fallback">{recipientName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>}
            <div><span>{t("REPORTE GENERADO PARA")}</span><b><InlineText editKey="recipient" value={reportRecipientName} fallback={t("Añadir destinatario")} onCommit={setReportRecipientName} /></b></div>
          </div>
        </div>
      </footer>
    </article>
  ) : null;

  // Solo las hojas del espacio activo: en Cavalry no tiene sentido ofrecer la
  // mesa de Maldonado, y al revés igual.
  const paginasParaImprimir: Array<{ page: ReportPage; title: string; hint: string }> = espacio === "maldonado"
    ? [{ page: BOARD_PAGE, title: t("Mesa de detección"), hint: t("Perfiles, once ideal y variación") }]
    : [
      { page: CARD_PAGE, title: t("Ficha y radar"), hint: t("Percentiles del jugador y su forma reciente") },
      { page: SIMILARITY_PAGE, title: t("Similitud"), hint: t("Jugadores comparables") },
      { page: SNAPSHOT_PAGE, title: t("Ficha ampliada"), hint: t("Familias, mapas y parecidos") },
      { page: RUNS_PAGE, title: t("Carreras"), hint: t("Mapa sin balón") },
      { page: RANK_PAGE, title: t("Ranking"), hint: t("Los mejores por puesto") },
      { page: STYLE_PAGE, title: t("Estilo de juego"), hint: t("Cómo juega, el partido y el flujo") },
      { page: SEGUIMIENTO_PAGE, title: t("Seguimiento"), hint: t("Tus listas, con las notas de cada jugador") },
    ];
  const todasMarcadas = paginasParaImprimir.every(({ page }) => printPages.includes(page));
  const paginasQuePidenElegir: ReportPage[] = [RUNS_PAGE, STYLE_PAGE];
  useEffect(() => {
    if (!printDialogOpen) return;
    setPaginasVacias([
      ...[RUNS_PAGE, STYLE_PAGE, RANK_PAGE].filter((page) => (
        (paginasQuePidenElegir.includes(page) && !paginasAbiertas.includes(page))
        || Boolean(document.querySelector(`.hoja-${page} [data-hoja-vacia]`))
      )),
      // Sin jugadores en las listas no hay hoja que sacar.
      ...(leerSeguimiento().entradas.length ? [] : [SEGUIMIENTO_PAGE]),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printDialogOpen]);
  const cuantasImprimibles = printPages.filter((page) => !paginasVacias.includes(page)).length;
  /** Autor y destinatario, de solo lectura: el pie de las hojas que acompañan a la ficha. */
  const firmasDeHoja = <div className="report-signatures">
    <AutorDelInforme />
    {hayDestinatario && <div className="report-recipient">
      {recipientLogoReady ? <ReportImage src={reportRecipientLogoUrl.trim()} alt={recipientName} className="dossier-footer-club-logo" /> : <span className="dossier-footer-club-fallback">{recipientName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>}
      <div><span>{t("REPORTE GENERADO PARA")}</span><b>{recipientName}</b></div>
    </div>}
  </div>;

  return (
    <ProveedorDeBase valor={base}>
    <MomentoDeImpresion.Provider value={impresoEl}>
    <ContextoDeFirma.Provider value={firmaDelInforme}>
    <div className="app-shell no-sidebar" data-paleta={paleta} data-tema={tema} data-informe={reportTheme.oscuro ? "oscuro" : "claro"}>
      <AvisoDeQuitado />
      <main className="main-area">
        {/* La barra de navegación, al modo de iOS: una guía a la izquierda,
            el título de la sección, y UNA acción principal a la derecha.

            Antes esto eran ocho grupos en una sola fila —marca, menú,
            espacios, un asistente de tres pasos, dos interruptores, una
            píldora de privacidad y dos botones—, todos con el mismo peso.
            Lo que se usa cada día pesaba lo mismo que lo que se toca una vez
            al mes, y con la ventana estrecha se amontonaba. Ahora el idioma,
            el tema, el aviso de privacidad y el restablecer viven en el menú
            de la derecha: siguen a un clic, pero ya no compiten. */}
        <header className="topbar studio-topbar">
          <div className="nav-guia">
            <button type="button" className="menu-boton" aria-expanded={menuAbierto}
              aria-label={t("Secciones")} onClick={() => setMenuAbierto(true)}>
              <Menu size={18} />
            </button>

            {/* Dos encargos, dos flujos. El dato cargado es el mismo.
                Era un par de botones siempre visibles; como es una elección
                de contexto y no una acción, pasa a botón desplegable: se ve
                en cuál estás sin ocupar sitio con el que no. */}
            <MenuFlotante
              className="espacio-menu"
              alineado="izquierda"
              etiqueta={t("Espacio de trabajo")}
              icono={<>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ESCUDOS[espacio].src} width={ESCUDOS[espacio].ancho * 17 / ESCUDOS[espacio].alto} height={17} alt="" />
                <b>{espacio === "cavalry" ? t("Cavalry") : t("Maldonado")}</b>
                <ChevronDown size={13} aria-hidden="true" />
              </>}
            >
              <GrupoDeMenu titulo={t("Espacio de trabajo")}>
                {(["cavalry", "maldonado"] as const).map((id) => (
                  <FilaDeMenu key={id} activo={espacio === id} onClick={() => cambiarEspacio(id)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ESCUDOS[id].src} width={ESCUDOS[id].ancho * 18 / ESCUDOS[id].alto} height={18} alt="" />
                    <span>{id === "cavalry" ? t("Cavalry") : t("Maldonado")}</span>
                    {espacio === id && <Check size={14} aria-hidden="true" />}
                  </FilaDeMenu>
                ))}
              </GrupoDeMenu>
            </MenuFlotante>
          </div>

          <h1 className="nav-titulo">
            {dataReady ? t(NOMBRE_DE_SECCION[reportPage] ?? "Ficha y radar") : t("Reportes de scouting")}
          </h1>

          <div className="top-actions">
            <button className="button primary compact" aria-label={t("Imprimir / PDF")} onClick={() => { setPrintLayoutError(""); setPrintDialogOpen(true); }} disabled={!report || !dataReady}><Printer size={15} /> <span className="top-actions-texto">{t("Imprimir / PDF")}</span></button>
            <MenuFlotante etiqueta={t("Ajustes")} icono={<MoreHorizontal size={18} />}>
              <GrupoDeMenu titulo={t("Idioma")}>
                <FilaDeMenu>
                  <span>{t("Idioma del estudio y del reporte")}</span>
                  <Interruptor
                    activo={lang === "en"}
                    onCambio={(ingles) => setLang(ingles ? "en" : "es")}
                    etiquetaApagado="ES"
                    etiquetaEncendido="EN"
                    titulo={t("Idioma del estudio y del reporte")}
                  />
                </FilaDeMenu>
              </GrupoDeMenu>
              <GrupoDeMenu titulo={t("Apariencia")}>
                <FilaDeMenu>
                  <span>{t("Tema claro u oscuro")}</span>
                  <Interruptor
                    activo={tema === "claro"}
                    onCambio={cambiarTema}
                    etiquetaApagado="☾"
                    etiquetaEncendido="☀"
                    titulo={t("Tema claro u oscuro")}
                  />
                </FilaDeMenu>
                <FilaDeMenu onClick={() => setAparienciaAbierta(true)}>
                  <Palette size={14} aria-hidden="true" />
                  <span>{t("Temas y colores…")}</span>
                </FilaDeMenu>
              </GrupoDeMenu>
              <GrupoDeMenu>
                <FilaDeMenu>
                  <LockKeyhole size={14} aria-hidden="true" />
                  <span>{t("Los datos nunca salen del navegador")}</span>
                </FilaDeMenu>
                {dataReady && <FilaDeMenu peligro onClick={resetReport}>
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>{t("Restablecer")}</span>
                </FilaDeMenu>}
              </GrupoDeMenu>
            </MenuFlotante>
          </div>
        </header>
        {avisoDeGuardado && <div className="aviso-guardado" role="alert">
          <span>{avisoDeGuardado}</span>
          <button type="button" onClick={() => setAvisoDeGuardado("")} aria-label={t("Ocultar aviso")}>×</button>
        </div>}
        {dataReady && reportPage !== DATA_PAGE && <BarraDelJugador
          jugadores={jugadoresDeLaBarra}
          elegido={jugadorPorIndice.get(selectedPlayer) ?? null}
          base={{
            texto: base.descripcion || tDefault(reportFileName),
            detalle: tf("{n} jugadores", { n: reportRows.length }),
            logos: <span className="barra-jugador-logos">{(["wyscout", "statsbomb", "skillcorner"] as const).filter((plataforma) => plataformas.has(plataforma)).map((plataforma) => <LogoPlataforma key={plataforma} plataforma={plataforma} alto={12} conTexto={false} />)}</span>,
            onCambiar: () => setReportPage(DATA_PAGE),
          }}
          club={temporadaDeReferencia?.equipo ?? jugadorPorIndice.get(selectedPlayer)?.team ?? ""}
          periodo={medirTodasLasTemporadas ? t("Todas las temporadas cargadas") : periodoDelJugador.anios.length > 1
            ? tf("Media de {t}", { t: textoDelPeriodoDelJugador }) : textoDelPeriodoDelJugador ? tf("Temporada {t}", { t: textoDelPeriodoDelJugador }) : ""}
          recientes={recientes.slice(1).map((clave) => indicePorClave.get(clave)).filter((indice): indice is number => indice !== undefined).map((indice) => jugadorPorIndice.get(indice)).filter((jugador): jugador is (typeof players)[number] => Boolean(jugador))}
          onElegir={selectPlayer}
          historial={historial}
          acciones={accionesDeLaBarra}
          siguiendo={siguiendoAlElegido}
          onSeguir={() => siguiendoAlElegido ? quitarDelSeguimiento(claveDelJugador) : cambiarSeguimiento((actual) => seguir(actual, {
              clave: claveDelJugador, nombre: String(filaElegida?.Player ?? ""), equipo: temporadaDeReferencia?.equipo ?? String(filaElegida?.Team ?? ""),
              posicion: report?.position ?? "", edad: report?.age ? String(report.age) : "", ligas: temporadaDeReferencia?.ligas ?? [],
              periodo: medirTodasLasTemporadas ? t("Todas las temporadas cargadas") : periodoDelJugador.anios.length > 1 ? tf("Media de {t}", { t: textoDelPeriodoDelJugador }) : tf("Temporada {t}", { t: textoDelPeriodoDelJugador }),
              indice: report?.score ?? null,
            }))} />}

        {/* El asistente de tres pasos vivía en la barra, donde estorbaba lo que
            se usa a diario. Baja al contenido y solo mientras hace falta: en
            cuanto hay datos y jugador ya no dice nada que la propia pantalla
            no diga. */}
        {espacio === "cavalry" && !report && <ol className="studio-flow" aria-label={t("Flujo del reporte")}>
          <li className={dataReady ? "done" : "current"}><span>{dataReady ? <Check size={13} /> : "1"}</span><div><b>{t("Cargar datos")}</b><small>{dataReady ? tDefault(reportFileName) : t("Excel o CSV")}</small></div></li>
          <li className={dataReady ? "current" : ""}><span>2</span><div><b>{t("Elegir jugador")}</b><small>{t("Equipo y jugador")}</small></div></li>
          <li><span>3</span><div><b>{t("Construir reporte")}</b><small>{t("Ficha, similitud y carreras")}</small></div></li>
        </ol>}

        <div className="page-content reports-page">
            <input ref={reportInputRef} type="file" accept=".xlsx,.xls,.csv" multiple hidden onChange={(event) => { if (event.target.files) void onReportFiles(event.target.files); event.target.value = ""; }} />

            {aparienciaAbierta && <AparienciaPanel tema={tema} onTema={cambiarTema} reportTheme={reportTheme} onReportTheme={elegirHoja}
              radarColorMode={radarColorMode} onRadarColorMode={setRadarColorMode} tipografia={tipografia} onTipografia={setTipografia} retrato={retrato} onRetrato={setRetrato} onCerrar={() => setAparienciaAbierta(false)} />}
            {apiDialogOpen && <div ref={dialogoApi} className="print-dialog-overlay" role="dialog" aria-modal="true" aria-label={t("Conectar plataformas de datos")} onClick={() => setApiDialogOpen(false)}>
                <div className="print-dialog api-dialog" onClick={(event) => event.stopPropagation()}>
                  <h3>{t("Conectar plataformas de datos")}</h3>
                  {apiStatus === null && <p>{t("Comprobando el servidor local…")}</p>}
                  {apiStatus === "offline" && <p className="inline-error">{t("El servidor local no está corriendo. Arranca npm run bg:server y reintenta.")}</p>}
                  {apiStatus && apiStatus !== "offline" && (["statsbomb", "skillcorner"] as const).map((platform) => <div key={platform} className="api-platform-row" style={{ "--platform-color": METRIC_SOURCE_COLORS[platform].color } as React.CSSProperties}>
                    <div className="api-platform-head"><LogoPlataforma plataforma={platform} alto={19} conTexto /><b>{METRIC_SOURCE_COLORS[platform].label}</b><small>{apiStatus[platform] ? `${apiCompetitions[platform].length} ${t("competiciones disponibles")}` : t("Sin credenciales")}</small></div>
                    {apiStatus[platform] ? <>
                      <MenuDeCompeticiones lista={apiCompetitions[platform]} elegida={apiSelection[platform]}
                        onElegir={(indice) => setApiSelection((current) => ({ ...current, [platform]: indice }))} />
                      <div className="api-platform-actions">
                        {platform === "statsbomb" && <button className="button primary" disabled={apiLoading || !apiSelection[platform]} onClick={() => void loadApiDataset(platform, "replace")}>{apiLoading ? t("Cargando datos de la plataforma…") : t("Usar como base")}</button>}
                        {dataReady && <button className={platform === "statsbomb" ? "button secondary" : "button primary"} disabled={apiLoading || !apiSelection[platform]} onClick={() => void loadApiDataset(platform, "append")}>{apiLoading ? t("Cargando datos de la plataforma…") : t("Añadir a la base actual")}</button>}
                        {platform === "skillcorner" && !dataReady && <p className="api-credentials-hint">{t("SkillCorner no se usa como base: carga primero Wyscout o StatsBomb y la capa física se enlaza encima.")}</p>}
                      </div>
                    </> : <p className="api-credentials-hint">{t("Sin credenciales: agrega las llaves en ~/.fos-scouting/credentials.json (o variables de entorno) y reinicia el servidor local.")}</p>}
                  </div>)}
                  {apiError && <p className="inline-error">{apiError}</p>}
                  <div className="print-dialog-actions"><button className="button secondary" onClick={() => setApiDialogOpen(false)}>{t("Cancelar")}</button></div>
                </div>
              </div>}

            {scLink && <div ref={dialogoSkillcorner} className="print-dialog-overlay" role="dialog" aria-modal="true" aria-label={t("¿Enlazar datos físicos de SkillCorner?")} onClick={() => { if (scLink.stage !== "loading") setScLink(null); }}>
                <div className="print-dialog api-dialog sc-link-dialog" onClick={(event) => event.stopPropagation()}>
                  {scLink.stage === "done" ? <>
                    <h3>{scLink.linked ? t("Datos físicos enlazados") : t("No coincidió ningún jugador")}</h3>
                    <p>{scLink.linked
                      ? tf("{n} de {m} jugadores de la base quedaron enlazados con SkillCorner.", { n: scLink.linked ?? 0, m: scLink.total ?? 0 })
                      : t("Revisa que la competición elegida sea la misma temporada y liga de la base: se cruzan por nombre, club y edad.")}</p>
                    {Boolean(scLink.linked) && (scLink.filled ?? 0) < (scLink.columns ?? 0) && <p className="api-credentials-hint">{tf("Esta competición trae {n} de {m} métricas de SkillCorner: el resto no está en tu suscripción para esta liga, así que no aparecerán en el radar.", { n: scLink.filled ?? 0, m: scLink.columns ?? 0 })}</p>}
                    <div className="print-dialog-actions"><button className="button primary" onClick={() => setScLink(null)}>{t("Entendido")}</button></div>
                  </> : <>
                    <h3>{t("¿Enlazar datos físicos de SkillCorner?")}</h3>
                    <p>{t("Cruzamos los jugadores por nombre, club y edad; los que coincidan suman sus métricas físicas al radar como porciones verdes.")}</p>
                    <div className="api-platform-row" style={{ "--platform-color": METRIC_SOURCE_COLORS.skillcorner.color } as React.CSSProperties}>
                      <div className="api-platform-head"><i /><b>{METRIC_SOURCE_COLORS.skillcorner.label}</b><small>{`${scLink.candidates.length} ${t("competiciones disponibles")}`}</small></div>
                      <select value={scLink.selection} onChange={(event) => setScLink({ ...scLink, selection: event.target.value })} disabled={scLink.stage === "loading"}>
                        <option value="">{t("Elegir competición")}…</option>
                        {scLink.candidates.map((competition, index) => <option key={index} value={index}>{competition.name} · {competition.season}</option>)}
                      </select>
                      {!scLink.selection && <p className="api-credentials-hint">{t("Elige la competición que corresponde a esta base: el archivo no dice de cuál es.")}</p>}
                    </div>
                    {scLink.error && <p className="inline-error">{scLink.error}</p>}
                    <div className="print-dialog-actions">
                      <button className="button secondary" disabled={scLink.stage === "loading"} onClick={() => setScLink(null)}>{t("Ahora no")}</button>
                      <button className="button primary" disabled={scLink.stage === "loading"} onClick={() => void confirmSkillcornerLink()}>{scLink.stage === "loading" ? t("Enlazando datos físicos…") : t("Enlazar")}</button>
                    </div>
                  </>}
                </div>
              </div>}

            {!dataReady ? (
              <section className="portada">
                {/* La portada, como la primera pantalla de una app de Apple.

                    Era una tarjeta con borde y degradado de 1.150 px de alto:
                    quién, una pregunta y tres tarjetas grandes con etiquetas en
                    mayúsculas —«RECOMENDADO», «EXCEL», «UNA LIGA»— que repetían
                    lo que ya decía el título de cada una. Ahora va sobre el
                    fondo, en una sola columna: quién es la mesa, las cifras del
                    catálogo en una tarjeta como la de Base activa, y las tres
                    entradas como filas de una lista, la recomendada primero y
                    en el color del espacio. Son las mismas filas que «Añadir
                    datos» en Base activa: lo que hace lo mismo se ve igual. */}
                <div className="portada-marca">
                  {/* El nombre manda: es su mesa. Los clubes salen de aquí a
                      petición suya —son encargos, no identidad— y el hueco lo
                      ocupan cifras del catálogo real, que dicen más de lo que
                      hay detrás que cualquier adjetivo. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="portada-retrato" src={RETRATO} width={88} height={88} alt="" />
                  <h1>Felipe Ormazabal</h1>
                  <p className="portada-oficio">{t("Analista de datos de fútbol y scout")}</p>
                  <p className="portada-lema">{t("Analítica · Ingeniería de datos · Scouting")}</p>
                  <div className="portada-plataformas">
                    {(["statsbomb", "skillcorner", "wyscout"] as const).map((plataforma) => (
                      <LogoPlataforma key={plataforma} plataforma={plataforma} alto={17} />
                    ))}
                  </div>
                </div>

                {alcance && <div className="portada-cifras">
                  <span><b>{alcance.ligas}</b><small>{t("ligas")}</small></span>
                  <span><b>{alcance.competiciones}</b><small>{t("temporadas al alcance")}</small></span>
                  <span><b>3</b><small>{t("proveedores")}</small></span>
                </div>}

                <div className="portada-empezar">
                  <h2>{t("¿Qué quieres hacer?")}</h2>
                  <div className="portada-opciones">
                    <button type="button" className="portada-opcion destacada" onClick={() => void cargarTodasLasLigas()} disabled={reportLoading}>
                      <span className="portada-opcion-icono"><Sparkles size={18} /></span>
                      <span className="portada-opcion-texto">
                        <b>{t("Trabajar con todas las ligas")} <em>{t("Recomendado")}</em></b>
                        <small>{conTemporadaAnterior
                          ? t("Todas las competiciones de la temporada en curso y de la anterior, con los datos físicos de SkillCorner encima donde existan.")
                          : t("Todas las competiciones de la temporada en curso, con los datos físicos de SkillCorner encima donde existan.")}</small>
                      </span>
                      {reportLoading ? <span className="portada-opcion-estado">{t("Cargando…")}</span> : <ChevronRight size={16} className="portada-opcion-galon" />}
                    </button>
                    <button type="button" className="portada-opcion" onClick={() => void openApiDialog()} disabled={reportLoading}>
                      <span className="portada-opcion-icono"><Search size={18} /></span>
                      <span className="portada-opcion-texto">
                        <b>{t("Elegir una competición")}</b>
                        <small>{t("Cuando solo interesa una liga y una temporada concretas.")}</small>
                      </span>
                      <ChevronRight size={16} className="portada-opcion-galon" />
                    </button>
                    <button type="button" className="portada-opcion" onClick={() => reportInputRef.current?.click()} disabled={reportLoading}>
                      <span className="portada-opcion-icono"><FileSpreadsheet size={18} /></span>
                      <span className="portada-opcion-texto">
                        <b>{t("Subir archivos de Wyscout")}</b>
                        <small>{t("Para las ligas que no están en la API. Puedes elegir varios y se combinan solos.")}</small>
                      </span>
                      <ChevronRight size={16} className="portada-opcion-galon" />
                    </button>
                  </div>
                  {cargaTotal && <div className="carga-total" aria-live="polite">{cargaTotal}</div>}
                  {reportError && <div className="inline-error">{reportError}</div>}
                  <p className="portada-pie">{t("Lo habitual es trabajar con todo lo contratado a la vez. Las ligas de Wyscout que no están en la API —las de Maldonado, por ejemplo— siguen entrando por archivo.")}</p>
                  <p className="portada-pie">{t(".XLSX, .XLS o .CSV · primera hoja · clave: nombre + edad + club · procesamiento local")}</p>
                </div>
              </section>
            ) : <>
              {/* Qué datos hay cargados y de dónde. Varias pestañas solo
                  funcionan con una plataforma concreta, así que conviene
                  verlo antes de entrar y no descubrirlo con la hoja vacía. */}
              {/* La base en una línea de estado, no en una tarjeta. Ocupaba una
                  franja entera encima de cada página —título "Datos", las tres
                  plataformas en píldoras aunque no estuvieran, "N plataformas
                  enlazadas" y un botón—, y lo único que no decía era QUÉ base
                  es. Ahora dice la competición y la temporada, enseña solo las
                  plataformas cargadas, y "Cambiar" lleva a Base activa. */}


              {/* En Maldonado hay un solo destino: una barra con una pestaña
                  ya activa es ruido, así que la mesa ocupa la pantalla. */}
              {espacio === "cavalry" && menuAbierto && <div className="menu-velo" onClick={() => setMenuAbierto(false)} aria-hidden="true" />}
              {/* El panel de secciones, como una lista agrupada de iOS.

                  Los grupos llevaban número ("1 · Datos", "2 · Explorar"…), que
                  sugiere un orden obligatorio que no existe: se salta de
                  Ranking a Similitud sin pasar por Contexto. Ahora cada grupo
                  es una tarjeta con su nombre, y las acciones —agregar o
                  quitar una página— son filas de texto en color dentro del
                  grupo al que afectan, no botones con borde metidos entre los
                  destinos. */}
              {espacio === "cavalry" && <nav className={menuAbierto ? "secciones-panel abierto" : "secciones-panel"} aria-label={t("Secciones")} onClick={(evento) => { if ((evento.target as HTMLElement).closest("button")) setMenuAbierto(false); }}>
                <header className="secciones-cabecera">
                  <h2>{t("Secciones")}</h2>
                  <button type="button" className="menu-cerrar" aria-label={t("Cerrar")} onClick={() => setMenuAbierto(false)}><X size={15} /></button>
                </header>

                <section className="seccion-grupo" data-tono="datos">
                  <h3 className="seccion-grupo-titulo">{t("Datos")}</h3>
                  <div className="seccion-lista">
                    <FilaSeccion activa={reportPage === DATA_PAGE} onClick={() => setReportPage(DATA_PAGE)}
                      icono={<Database size={16} />} titulo={t("Base activa")} detalle={tf("{n} jugadores", { n: reportRows.length })} />
                  </div>
                </section>

                <section className="seccion-grupo" data-tono="explorar">
                  <h3 className="seccion-grupo-titulo">{t("Explorar")}</h3>
                  <div className="seccion-lista">
                    <FilaSeccion activa={reportPage === RANK_PAGE} onClick={() => setReportPage(RANK_PAGE)}
                      icono={<Trophy size={16} />} titulo={t("Ranking")} detalle={t("Los mejores por puesto")} />
                    <FilaSeccion activa={reportPage === SEGUIMIENTO_PAGE} onClick={() => setReportPage(SEGUIMIENTO_PAGE)}
                      icono={<Estrella size={16} />} titulo={t("Seguimiento")} detalle={(() => {
                        const cuantos = jugadoresSeguidos;
                        return cuantos === 0 ? t("Tus listas de jugadores") : cuantos === 1 ? t("1 jugador en tus listas") : tf("{n} jugadores en tus listas", { n: cuantos });
                      })()} />
                    <FilaSeccion activa={reportPage === STYLE_PAGE} onClick={() => setReportPage(STYLE_PAGE)}
                      icono={<ShieldCheck size={16} />} titulo={t("Estilo de juego")} detalle={t("Cómo juega, el partido y el flujo")} api />
                  </div>
                </section>

                <section className="seccion-grupo" data-tono="reporte">
                  <h3 className="seccion-grupo-titulo">{t("Reporte")}</h3>
                  <div className="seccion-lista">
                    <FilaSeccion activa={reportPage === CARD_PAGE} onClick={() => setReportPage(CARD_PAGE)}
                      icono={<RadarChart size={16} />} titulo={t("Ficha y radar")} detalle={t("Percentiles del jugador")} />
                    <FilaSeccion activa={reportPage === SIMILARITY_PAGE} onClick={() => setReportPage(SIMILARITY_PAGE)}
                      icono={<Sparkles size={16} />} titulo={t("Similitud")} detalle={t("Jugadores comparables")} />
                    <FilaSeccion activa={reportPage === SNAPSHOT_PAGE} onClick={() => setReportPage(SNAPSHOT_PAGE)}
                      icono={<LayoutDashboard size={16} />} titulo={t("Ficha ampliada")} detalle={t("Familias, mapas y parecidos")} api />
                    <FilaSeccion activa={reportPage === RUNS_PAGE} onClick={() => setReportPage(RUNS_PAGE)}
                      icono={<Route size={16} />} titulo={t("Carreras")} detalle={t("Mapa sin balón")} api />
                  </div>
                </section>

              </nav>}

              {(printRun ? printRun.includes(1) : reportPage === 1) ? <div className="report-workspace">
                {/* Lo secundario de la ficha, en un panel que se abre desde la
                    derecha: temporadas que no están en las bases, qué métricas
                    entran, cómo sale el informe y de dónde salen sus imágenes.
                    Era una columna fija de 2.170 px con 106 controles junto a la
                    hoja; ahora la hoja ocupa todo el ancho, lo que decide la
                    medición está en la barra de encima y esto se abre cuando
                    hace falta. El jugador se elige en la barra de arriba. */}
                <aside ref={cajonDeAjustes} id="ajustes-de-la-ficha" className={ajustesAbiertos ? "control-panel enrichment-controls cajon-ajustes abierto" : "control-panel enrichment-controls cajon-ajustes"}
                  aria-label={t("Personalizar la ficha")} aria-hidden={!ajustesAbiertos} inert={!ajustesAbiertos}>
                  <header className="cajon-cabecera">
                    <h2>{t("Personalizar la ficha")}</h2>
                    <button type="button" className="menu-cerrar" aria-label={t("Cerrar")} onClick={() => setAjustesAbiertos(false)}><X size={15} /></button>
                  </header>
                  <div className="panel-seccion" id="ajustes-temporadas">
                    <span className="panel-seccion-titulo">{t("Temporadas fuera de las bases")}</span>
                  {/* Qué temporadas entran se contesta junto a la ficha (y en
                      Similitud y la ficha ampliada). Aquí, solo añadir otras. */}
                  {report && temporadaDeReferencia && (() => {
                    const deArchivo = basesDeArchivoDe(temporadaDeReferencia);
                    const hayOpciones = seleccionDeTemporadas.opciones.length > 0 || catalogoAnterior.length > 0;
                    const temporadaPropuesta = temporadaAnteriorDe(seleccionDeTemporadas.anteriores.at(-1)?.etiqueta ?? temporadaDeReferencia.etiqueta);
                    const verManual = manualAbierto || !hayOpciones;
                    return <div className="field-group temporada-previa">
                      <SelectorTemporadas opciones={seleccionDeTemporadas.opciones.filter((opcion) => opcion.temporada.aMano)} seleccion={seleccionDeTemporadas.seleccion} deshabilitado={reportLoading}
                        onAlternar={(clave) => cambiarSeleccionDeTemporadas((claves) => claves.includes(clave) ? claves.filter((actual) => actual !== clave) : [...claves, clave])}
                        onQuitar={quitarTemporadaAMano}
                        onAnadir={() => setPreviaManual({ jugador: claveDelJugador, elegida: "" })} />
                      {pedidaSinJugador && <small className="temporada-previa-nota aviso">{tf("No aparece en {liga} {s}: si jugó en otra liga, añádela manualmente.", { liga: pedidaSinJugador.name, s: pedidaSinJugador.season })}</small>}
                      {verManual && <div className="previa-manual">
                        {!hayOpciones && <small className="temporada-previa-nota">{t("No hay otra temporada de este jugador disponible. Añádela manualmente:")}</small>}
                        {catalogoAnterior.length > 0 && <div className="previa-via">
                          <span className="previa-via-titulo">{t("De StatsBomb")}</span>
                          <MenuDeCompeticiones lista={catalogoAnterior} elegida={manualAbierto ? previaManual.elegida : ""} onElegir={(elegida) => setPreviaManual({ jugador: claveDelJugador, elegida })} />
                          <button type="button" className="button secondary compact" disabled={reportLoading || !(manualAbierto && previaManual.elegida)}
                            onClick={() => { const competicion = manualAbierto ? catalogoAnterior[Number(previaManual.elegida)] : undefined; if (competicion) void cargarTemporadaAnterior(competicion); }}>
                            <Plus size={13} />{t("Cargar esta temporada")}
                          </button>
                        </div>}
                        <div className="previa-via">
                          <span className="previa-via-titulo">{t("Desde un Excel de Wyscout")}</span>
                          {deArchivo.length > 0 ? <>
                            <small className="temporada-previa-nota">{t("El archivo entra entero como base y suma al radar. Escribe su liga y su temporada.")}</small>
                            <AnadirTemporadaWyscout actual={nombreActual(deArchivo[0])} deshabilitado={reportLoading} onAnadir={anadirTemporadaWyscout} />
                          </> : <>
                            <small className="temporada-previa-nota">{t("De cualquier liga: eliges su fila y se toman sus números de temporada (club, partidos, minutos, goles y asistencias).")}</small>
                            <TemporadaDesdeWyscout key={claveDelJugador} jugador={String(filaElegida?.Player ?? "")} inicioDeReferencia={inicioDeReferencia} temporadaPropuesta={temporadaPropuesta}
                              ligasSugeridas={ligasSugeridas} deshabilitado={reportLoading} onAnadir={anadirTemporadaAMano} />
                          </>}
                        </div>
                        <div className="previa-via">
                          <span className="previa-via-titulo">{t("Escribiendo los datos")}</span>
                          <small className="temporada-previa-nota">{t("Cualquier liga del mundo y cualquier año, también juveniles o reservas: escribe el nombre tal cual o elígelo de la lista.")}</small>
                          <TemporadaEscrita key={claveDelJugador} inicioDeReferencia={inicioDeReferencia} temporadaPropuesta={temporadaPropuesta}
                            ligasSugeridas={ligasSugeridas} deshabilitado={reportLoading} onAnadir={anadirTemporadaAMano} />
                        </div>
                      </div>}
                    </div>;
                  })()}
                  </div>
                  <div className="panel-seccion" id="ajustes-metricas">
                    <span className="panel-seccion-titulo">{t("Métricas del radar")}</span>
                  {report && availableMetrics.length > 0 && <details className="profile-details metric-picker" open>
                    <summary>{t("Añadir o quitar métricas")} <b>{report.metrics.length}</b></summary>
                    <p className="metric-picker-hint">{t("Marca las que quieres ver. El percentil siempre se calcula contra los jugadores de su posición.")}</p>
                    {SIMILARITY_METRIC_GROUPS.map((group) => {
                      const delGrupo = availableMetrics.filter((definition) => similarityMetricGroup(definition, report.cohort).id === group.id);
                      if (!delGrupo.length) return null;
                      const activas = new Set(report.metrics.map((metric) => metric.label));
                      return <div key={group.id} className="metric-picker-group">
                        <span style={{ "--group-color": group.color } as React.CSSProperties}><i />{t(group.label)}</span>
                        {delGrupo.map((definition) => <label key={definition.label}>
                          <input type="checkbox" checked={activas.has(definition.label)} onChange={() => toggleMetric(definition.label)} />
                          <span>{t(definition.label)}</span>
                        </label>)}
                      </div>;
                    })}
                    {metricPicks[report.cohort] && <button type="button" className="button secondary compact" onClick={restoreCohortMetrics}>{t("Volver al set del perfil")}</button>}
                  </details>}
                  </div>
                  <div className="panel-seccion">
                    <span className="panel-seccion-titulo">{t("Informe")}</span>
                  {report && report.metrics.some((metric) => metric.source && metric.source !== "wyscout") && <div className="radar-color-toggle"><span className="field-label">{t("Color del radar")}</span><div className="segmented"><button className={radarColorMode === "groups" ? "active" : ""} onClick={() => setRadarColorMode("groups")}>{t("Por grupo")}</button><button className={radarColorMode === "platform" ? "active" : ""} onClick={() => setRadarColorMode("platform")}>{t("Por plataforma")}</button></div></div>}
                  <div className="radar-color-toggle"><span className="field-label">{t("Textos con IA")}</span><div className="segmented"><button className={!aiControlsHidden ? "active" : ""} onClick={() => { setAiControlsHidden(false); try { window.localStorage.setItem("fos-scout-ai-controls-v2", "shown"); } catch { /* opcional */ } }}>{t("Mostrar")}</button><button className={aiControlsHidden ? "active" : ""} onClick={() => { setAiControlsHidden(true); setAiError(""); try { window.localStorage.setItem("fos-scout-ai-controls-v2", "hidden"); } catch { /* opcional */ } }}>{t("Ocultar")}</button></div></div>
                  <p className="inline-edit-hint">{t("Los textos del informe (etiqueta de la base, lectura rápida, club destinatario) se editan con un clic directamente sobre la vista previa.")}</p>
                  <details className="profile-details report-recipient-editor">
                    <summary>{t("Tu firma")}</summary>
                    <p className="firma-nota">{tf("Se guarda una firma por encargo. Estás editando la de {cual}.", {
                      cual: claveFirma === "temporal" ? t("un trabajo suelto") : claveFirma === "maldonado" ? "Maldonado" : "Cavalry",
                    })}</p>
                    <label><small>{t("Nombre")}</small>
                      <input value={firma.nombre} maxLength={60} onChange={(event) => editarFirma("nombre", event.target.value)} />
                    </label>
                    <label className="firma-temporal">
                      <input type="checkbox" checked={firmaTemporal} onChange={(event) => { setFirmaTemporal(event.target.checked); setReportTheme(event.target.checked ? CLIENT_THEMES.otros : CLIENT_THEMES[espacio]); }} />
                      <span><b>{t("Usar firma temporal")}</b><small>{t("Para un informe que no es de Cavalry ni de Maldonado. Cambia también a los colores neutros.")}</small></span>
                    </label>
                  </details>

                  <details className="profile-details report-recipient-editor">
                    <summary>{t("Reporte generado para")}</summary>
                    <label><small>{t("Nombre del club destinatario")}</small><input value={reportRecipientName} maxLength={80} placeholder={t("Ej. Club Deportivo…")} onChange={(event) => setReportRecipientName(event.target.value)} /></label>
                    <label><small>{t("Link del logo destinatario")}</small><input type="url" inputMode="url" value={reportRecipientLogoUrl} placeholder="https://sitio.com/logo.png" aria-invalid={Boolean(reportRecipientLogoUrl) && !recipientLogoReady} onChange={(event) => setReportRecipientLogoUrl(event.target.value)} /></label>
                    <p className={reportRecipientLogoUrl && !recipientLogoReady ? "recipient-link-status invalid" : "recipient-link-status"}>{recipientLogoReady ? t("✓ Logo destinatario aplicado al pie del reporte.") : t("Pega un link directo http:// o https://. No se utilizará el escudo del jugador.")}</p>
                  </details>

                  </div>
                  <div className="panel-seccion">
                  <div className="panel-title enrichment-title"><div><span className="mini-icon transfermarkt-panel-logo"><ReportImage src={TRANSFERMARKT_LOGO} alt="Transfermarkt" className="transfermarkt-logo-image" /></span><div><h2>{t("Transfermarkt e imágenes")}</h2><p>{t("Datos biográficos, logos y retrato")}</p></div></div><span className={profileReady ? "tiny-state ready-state" : "tiny-state"}>{profileReady ? t("CARGADO") : t("PENDIENTE")}</span></div>
                  <label className="field-group transfermarkt-url"><FieldLabel>{t("URL del perfil")}</FieldLabel><input className="text-input" type="url" placeholder="https://www.transfermarkt.com/.../profil/spieler/..." value={transfermarktUrl} onChange={(event) => setTransfermarktUrl(event.target.value)} /></label>
                  <button className="button primary extract-button" onClick={extractTransfermarktProfile} disabled={transfermarktLoading}><Sparkles size={15} /> {transfermarktLoading ? t("Extrayendo perfil…") : t("Extraer datos, logos y foto")}</button>
                  {/* Transfermarkt pide verificación humana desde septiembre de 2026, así
                      que la lectura automática ya no pasa. Desde aquí se abre la ficha en
                      el navegador, donde la prueba sí se resuelve, para copiar el link de
                      la foto y pegarlo abajo. */}
                  {/^https?:\/\//i.test(transfermarktUrl.trim()) && <a className="button secondary compact abrir-ficha" href={transfermarktUrl.trim()} target="_blank" rel="noreferrer">{t("Abrir la ficha")}</a>}
                  {transfermarktError && <div className="inline-error">{transfermarktError}</div>}
                  <div className="asset-grid">
                    {PROFILE_ASSETS.map(({ field, linkLabel }) => {
                      const src = profile[field];
                      return <div className={`asset-upload ${src ? "has-asset" : ""}`} key={field}>
                        {src ? <ReportImage src={src} alt={t(linkLabel)} className="asset-preview" /> : <ImageIcon size={21} />}
                        <span>{t(linkLabel)}</span><small>{src ? t("Vista previa") : t("Sin imagen")}</small>
                      </div>;
                    })}
                  </div>
                  <div className="asset-source-editor">
                    <div className="asset-source-heading"><b>{t("Reemplazar imágenes")}</b><small>{t("Pega un link directo o carga un archivo desde tu ordenador.")}</small></div>
                    {PROFILE_ASSETS.map(({ field, label, linkLabel }) => {
                      const src = profile[field];
                      const remoteSource = /^https?:\/\//i.test(src) ? src : "";
                      return <form className="asset-source-row" key={field} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); applyProfileAssetUrl(field, String(data.get("assetUrl") ?? "")); }}>
                        <span className="asset-source-name">{t(linkLabel)}</span>
                        <div className="asset-source-actions">
                          <input key={`${report?.player ?? "jugador"}-${field}-${remoteSource || "local"}`} name="assetUrl" type="url" inputMode="url" defaultValue={remoteSource} placeholder="https://imagen..." aria-label={tf("Link para {label}", { label: t(label).toLowerCase() })} required />
                          <button type="submit">{t("Usar link")}</button>
                          <label><Upload size={13} /><span>{t("Ordenador")}</span><input type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={(event) => { loadProfileAsset(field, event.target.files?.[0]); event.target.value = ""; }} /></label>
                        </div>
                      </form>;
                    })}
                  </div>
                  {assetSourceStatus && <div className={`background-status asset-source-status ${assetSourceStatus.startsWith("✓") ? "success" : ""}`} aria-live="polite">{assetSourceStatus}</div>}
                  <button className="remove-bg-button" onClick={removePlayerBackground} disabled={backgroundRemoving || !profile.playerImage}><Sparkles size={15} /> {backgroundRemoving ? t("Quitando fondo…") : t("Quitar fondo solo a la foto")}</button>
                  {backgroundRemovalStatus && <div className={`background-status ${backgroundRemovalStatus.startsWith("✓") ? "success" : ""}`} aria-live="polite">{backgroundRemovalStatus}</div>}
                  <p className="asset-help"><b>{t("Solo se procesa la foto del jugador.")}</b> {t("Los escudos de clubes, logos de ligas y logo del destinatario conservan siempre su fondo original.")}</p>

                  <details className="profile-details">
                    <summary>{t("Revisar y editar ficha")}</summary>
                    <div className="profile-field-grid">
                      {([['number', 'Dorsal'], ['league', 'Liga'], ['club', 'Club'], ['marketValue', 'Valor mercado'], ['birthDate', 'Nacimiento'], ['birthPlace', 'Lugar'], ['height', 'Altura'], ['position', 'Posiciones'], ['foot', 'Pie'], ['contract', 'Contrato'], ['agent', 'Agente'], ['nationalTeam', 'Selección'], ['capsGoals', 'Caps / goles']] as Array<[keyof TransfermarktProfile, string]>).map(([field, label]) => <label key={field}><span>{t(label)}</span><input value={profile[field]} onChange={(event) => updateProfile(field, event.target.value)} /></label>)}
                    </div>
                  </details>
                  </div>

                </aside>

                <section className="report-preview-wrap">
                  {/* Lo que decide la medición, encima de la hoja y a la vista. */}
                  <div className="filtros-barra ajustes-ficha" role="toolbar" aria-label={t("Cómo se mide la ficha")}>
                    <div className="filtros-chips">
                      <Desplegable etiqueta={t("Cohorte")} valor={t(OPCIONES_DE_COHORTE.find(([valor]) => valor === cohort)?.[1] ?? "Automática")} activo={cohort !== "AUTO"}>
                        <select aria-label={t("Cohorte")} value={cohort} onChange={(evento) => setCohort(evento.target.value)}>
                          {OPCIONES_DE_COHORTE.map(([valor, nombre]) => <option key={valor} value={valor}>{t(nombre)}</option>)}
                        </select>
                      </Desplegable>
                      {clavesDelInforme && <Desplegable etiqueta={t("Comparar con")} valor={medirContra === "liga" ? t("Su liga y temporada") : t("Todas las ligas")} activo={medirContra !== "liga"}
                        aviso={medirContra === "liga" ? t("Cada jugador se mide contra los de su puesto en su liga; el nivel de la liga va aparte, junto al índice.") : t("Mezcla ligas de distinto nivel: el percentil cambia según qué más haya cargado.")}>
                        <select aria-label={t("Comparar con")} value={medirContra} onChange={(evento) => cambiarMedirContra(evento.target.value === "todas" ? "todas" : "liga")}>
                          <option value="liga">{t("Su liga y temporada (recomendado)")}</option>
                          <option value="todas">{t("Todas las ligas cargadas")}</option>
                        </select>
                      </Desplegable>}
                      <Desplegable etiqueta={t("Mín. minutos")} valor={`${minimumMinutes}′`} activo={minimumMinutes !== 500}>
                        <select aria-label={t("Mínimo de minutos")} value={minimumMinutes} onChange={(evento) => setMinimumMinutes(Number(evento.target.value))}>
                          {[...new Set([0, 300, 450, 500, 600, 900, 1200, 1500, minimumMinutes])].sort((a, b) => a - b).map((minutos) => <option key={minutos} value={minutos}>{`${minutos}′`}</option>)}
                        </select>
                      </Desplegable>
                      {(hayOtrasTemporadas || medirTodasLasTemporadas) && <Desplegable etiqueta={t("Bases")} valor={medirTodasLasTemporadas ? t("Todas las cargadas") : t("Su temporada")} activo={medirTodasLasTemporadas}
                        aviso={medirTodasLasTemporadas ? t("Incluye bases de otras temporadas, como un 2026/2027 junto a un 2026. Mezcla temporadas distintas.") : t("Hoy se mide solo contra las bases de su misma temporada. Actívalo si tu jugador queda solo en su grupo.")}>
                        <select aria-label={t("Medir contra todas las bases cargadas")} value={medirTodasLasTemporadas ? "todas" : "suya"} onChange={(evento) => setMedirTodasLasTemporadas(evento.target.value === "todas")}>
                          <option value="suya">{t("Su temporada")}</option>
                          <option value="todas">{t("Todas las cargadas")}</option>
                        </select>
                      </Desplegable>}
                      {report && availableMetrics.length > 0 && <button type="button" className="filtro-chip" onClick={() => abrirAjustes("ajustes-metricas")} aria-controls="ajustes-de-la-ficha">
                        <span>{t("Métricas")}</span><b>{report.metrics.length}</b>
                      </button>}
                    </div>
                    {report && <small className="ajustes-ficha-cohorte">{tf("{n} en su grupo", { n: report.cohortSize })}</small>}
                    <button type="button" className="button secondary compact ajustes-ficha-personalizar" onClick={() => abrirAjustes()} aria-controls="ajustes-de-la-ficha" aria-expanded={ajustesAbiertos}>
                      <Sparkles size={14} />{t("Personalizar")}
                    </button>
                  </div>
                  {reportError && <div className="inline-error">{reportError}</div>}
                  {report?.cohorteDescartada && <div className="inline-error">{tf("La cohorte elegida ({c}) no tiene métricas para este jugador: se muestra con su cohorte automática.", { c: cohortLabel(report.cohorteDescartada) })}</div>}
                  {report?.seleccionDescartada && <div className="inline-error">{t("Las métricas elegidas a mano para este perfil no existen en la base cargada: se muestra el set del perfil.")}</div>}
                  {report && report.cohortSize < 5 && <div className="inline-error">{report.cohortSize === 0 ? t("No hay jugadores de esta posición con el mínimo de minutos: baja el mínimo o carga más datos.") : (report.cohortSize === 1 ? t("Cohorte de 1 jugador: percentiles poco fiables. Baja el mínimo de minutos o carga más datos.") : tf("Cohorte de {n} jugadores: percentiles poco fiables. Baja el mínimo de minutos o carga más datos.", { n: report.cohortSize }))}
                    {hayOtrasTemporadas && !medirTodasLasTemporadas && ` ${t("Hay bases de otras temporadas cargadas: elige «Bases: Todas las cargadas».")}`}</div>}
                  {reportArticleNode && preguntaDePeriodo(t("el radar y la ficha"))}
                  {reportArticleNode ? <div className="legal-page-shell">{reportArticleNode}</div> : <div className="empty-preview">{t("Selecciona un jugador para generar el informe.")}</div>}
                  {/* La forma reciente: su propia hoja, con el ancho y el tema de
                      la ficha; en el PDF sale justo detrás de ella. */}
                  {report && fuenteDeForma && <FormaReciente informe={report} filas={filasDelInforme} indice={indiceDelInforme}
                    minutosMin={minimumMinutes} elegidas={metricPicks[report.cohort]} porLiga={porLiga} fuente={fuenteDeForma} conMedia={periodoDelJugador.anios.length > 1}
                    estilo={reportThemeStyle(reportTheme)} oscuro={Boolean(reportTheme.oscuro)}
                    notaDeDatos={`${lineaDeDatos({ descripcion: base.descripcion, cargadaEl: base.cargadaEl, generadoEl: impresoEl })}.`}
                    firmas={firmasDeHoja} />}
                </section>
              </div> : null}
              {/* La similitud vive montada siempre: filtros, pesos y candidato
                  sobreviven al cambiar de página del reporte. */}
              <div className={`similarity-page-host ${(printRun ? printRun.includes(SIMILARITY_PAGE) : reportPage === SIMILARITY_PAGE) ? "" : "is-hidden"}`}>
                <SimilarityStudio
                  aiControlsHidden={aiControlsHidden}
                  fuerzaDe={fuerzaDeClubes.fuerzaDe}
                  catalogoSb={catalogoSb}
                  onComparable={setComparableDeSimilitud}
                  procedenciaPorFila={origenes}
                  feedOpta={feedOpta}
                  medirEnSuLiga={medirContra === "liga"}
                  conEncaje={espacio === "cavalry" && (reportPage === SIMILARITY_PAGE || Boolean(printRun?.includes(SIMILARITY_PAGE)))}
                  metricLabels={report ? metricPicks[report.cohort] ?? null : null}
                  minimumMinutes={minimumMinutes}
                  onMinimumMinutes={setMinimumMinutes}
                  rows={reportRows}
                  selectedIndex={selectedPlayer}
                  // Qué ligas y qué temporada, en vez de "Combinación
                  // temporal 01": ese nombre no dice nada de lo que se está
                  // mirando y acaba impreso en un informe.
                  sourceName={base.descripcion || reportFileName}
                  lang={lang}
                  reportCohort={cohort}
                  theme={reportTheme}
                  targetProfile={profile}
                  recipientName={reportRecipientName}
                  recipientLogoUrl={reportRecipientLogoUrl}
                  onTargetProfileChange={(nextProfile) => { setProfile(nextProfile); setTransfermarktUrl(nextProfile.sourceUrl); }}
                  onRecipientNameChange={setReportRecipientName}
                  onRecipientLogoChange={setReportRecipientLogoUrl}
                  onOpenReports={() => setReportPage(CARD_PAGE)}
                  periodo={periodoDeSimilitud}
                  periodoPendiente={Boolean(claveDelCruce) && !cruceDeTemporadas}
                  aniosDelPeriodo={claveDelCruce ? aniosDelInforme : null}
                  preguntaDelObjetivo={preguntaDePeriodo(t("la comparación"))}
                  temporadasDelObjetivoEnLaHoja={textoDelPeriodoDelJugador}
                  basesActivas={basesActivas}
                  procedencias={procedencias}
                  catalogoParaCargar={catalogoSinCargar}
                  cargando={reportLoading}
                  onCargarCompeticion={(competicion) => sumarTemporada(competicion)}
                  onCargarParaElObjetivo={(competicion) => {
                    cambiarPeriodo(claveDelJugador, { modo: "media", anios: [...new Set([...periodoDelJugador.anios, extractSeason(String(competicion.season))])] });
                    void sumarTemporada(competicion);
                  }}
                />
              </div>

              {/* Las hojas van en el mismo orden que la lista del diálogo de
                  imprimir: el PDF sale en el orden del DOM, no en el de la
                  lista, y antes la Ficha ampliada salía al final aunque el
                  diálogo la pusiera tercera. Lo vigila
                  tests/orden-del-pdf.test.mjs. */}
              {espacio === "cavalry" && report && paginaMontada(SNAPSHOT_PAGE) && (
                <SnapshotPage rows={filasDeLasPiezas} indice={indiceDeLasPiezas} informe={report} perfilTm={profile} minutosMin={minimumMinutes} claseHoja={claseHoja(SNAPSHOT_PAGE)} temporada={temporadaDeReferencia?.etiqueta}
                  temporadasDelPeriodo={textoDelPeriodoDeLasPiezas} temporadasDeLosMapas={temporadasDeLosMapas}
                  periodo={!printRun ? <div className="periodo-host">{preguntaDePeriodo(t("la ficha ampliada"), periodoDeLasPiezas)}</div> : null}
                  clavesPorFila={ligasDeLasPiezas} ligasDeFila={ligasDeLasPiezas} feedOpta={feedOpta} avisoSkillcorner={avisoSc}
                  destinatario={reportRecipientName} logoDestinatario={reportRecipientLogoUrl} onAbrirJugador={(indice) => { const enBase = enLaBase(indice); if (enBase >= 0) selectPlayer(enBase); }} />
              )}
              {paginaMontada(RUNS_PAGE) && (
                <div className={claseHoja(RUNS_PAGE)}><RunsPage destinatario={reportRecipientName} logoDestinatario={reportRecipientLogoUrl} delInforme={carrerasDelInforme} activa={reportPage === RUNS_PAGE} /></div>
              )}
              {/* Ranking, Entre ligas, Estilo de juego, Flujo de posesión y Ficha ampliada —con el
                  encaje de equipo— son de Cavalry: en el espacio Maldonado no
                  se montan aunque la página quede recordada o llegue por un
                  enlace. Allí se trabaja con la mesa y nada más. */}
              {espacio === "cavalry" && report && paginaMontada(RANK_PAGE) && (
                <div className={claseHoja(RANK_PAGE)}><RankingPage onSelectPlayer={(indice) => { const enBase = base.vista.alBase(indice); if (enBase >= 0) { selectPlayer(enBase); setReportPage(CARD_PAGE); } }} fuerzaDe={fuerzaDeClubes.fuerzaDe} cargandoFuerza={fuerzaDeClubes.cargando} destinatario={reportRecipientName} logoDestinatario={reportRecipientLogoUrl}
                  medirEnSuLiga={medirContra === "liga"} nivel={nivelDelRanking} /></div>
              )}
              {espacio === "cavalry" && paginaMontada(STYLE_PAGE) && (
                <EstiloPage claseHoja={claseHoja(STYLE_PAGE)} destinatario={reportRecipientName} logoDestinatario={reportRecipientLogoUrl} />
              )}
              {report && paginaMontada(BOARD_PAGE) && (
                <div className={claseHoja(BOARD_PAGE)}><ScoutingBoard rows={base.vista.rows} minimumMinutes={minimumMinutes} onSelectPlayer={(indice) => { const enBase = base.vista.alBase(indice); if (enBase >= 0) { selectPlayer(enBase); setBoardPreviewOpen(true); } }} destinatario={reportRecipientName} logoDestinatario={reportRecipientLogoUrl} /></div>
              )}
              {/* Seguimiento es una página de trabajo; sus hojas para el staff
                  son .legal-page-shell propias, así que el anfitrión no lo es. */}
              {paginaMontada(SEGUIMIENTO_PAGE) && (
                <div className={`seguimiento-host hoja-${SEGUIMIENTO_PAGE}${paginaVisible(SEGUIMIENTO_PAGE) ? "" : " is-hidden"}`}><SeguimientoPage
                  estilo={reportThemeStyle(reportTheme)} oscuro={Boolean(reportTheme.oscuro)} firmas={firmasDeHoja}
                  onImprimir={() => { setPrintPages([SEGUIMIENTO_PAGE]); setPrintDialogOpen(true); }}
                  estaEnLaBase={(clave) => indicePorClave.has(clave)}
                  onAbrir={(clave) => { const indice = indicePorClave.get(clave); if (indice !== undefined) { selectPlayer(indice); setReportPage(CARD_PAGE); } }}
                  onComparar={(clave) => { const indice = indicePorClave.get(clave); if (indice !== undefined) { selectPlayer(indice); setReportPage(SIMILARITY_PAGE); } }} /></div>
              )}
              {paginaMontada(DATA_PAGE) && (
                <div className={claseHoja(DATA_PAGE)}><DatosPage
                  cargando={reportLoading}
                  onQuitarCompeticion={quitarCompeticion}
                  apagadas={ligasApagadas}
                  onRenombrar={espacio === "cavalry" ? renombrarBases : undefined}
                  onAlternarCompeticion={alternarCompeticion}
                  onCargarTodo={() => void cargarTodasLasLigas()}
                  onCargarAnio={(anio) => void cargarTodasLasLigas(anio, true)}
                  aniosDisponibles={aniosParaCargar}
                  onSubirArchivo={() => reportInputRef.current?.click()}
                  onConectarApi={() => void openApiDialog()}
                  conTemporadaAnterior={conTemporadaAnterior}
                  onTemporadaAnterior={cambiarTemporadaAnterior}
                /></div>
              )}
              {boardPreviewOpen && (
                <div ref={dialogoVistaRapida} className="board-preview-overlay" role="dialog" aria-modal="true" aria-label={t("Vista rápida del reporte")} onClick={() => setBoardPreviewOpen(false)}>
                  <div className="board-preview-dialog" onClick={(event) => event.stopPropagation()}>
                    <div className="board-preview-bar">
                      <span>{t("Vista rápida · vuelve a la mesa sin perder el filtro")}</span>
                      <div className="board-preview-bar-actions">
                        <button type="button" className="button secondary compact" onClick={() => { setBoardPreviewOpen(false); setReportPage(CARD_PAGE); }}>{t("Abrir como página completa")}</button>
                        <button type="button" className="board-preview-close" onClick={() => setBoardPreviewOpen(false)} aria-label={t("Cerrar")}>×</button>
                      </div>
                    </div>
                    <div className="board-preview-body">
                      {reportArticleNode ?? <div className="empty-preview">{t("Selecciona un jugador para generar el informe.")}</div>}
                    </div>
                  </div>
                </div>
              )}

              {printDialogOpen && <div ref={dialogoImprimir} className="print-dialog-overlay" role="dialog" aria-modal="true" aria-label={t("¿Qué páginas quieres incluir en el PDF?")} onClick={() => setPrintDialogOpen(false)}>
                {/* La hoja de imprimir, como una de iOS.

                    Eran casillas con borde propio, una debajo de otra, y los
                    botones al final a la derecha: con siete páginas había que
                    bajar para encontrar «Generar». Ahora las páginas son una
                    lista agrupada con el círculo de selección de iOS y un atajo
                    para marcarlas todas; el nombre del archivo va al pie, y la
                    acción principal ocupa el ancho entero. */}
                <div className="print-dialog hoja-impresion" onClick={(event) => event.stopPropagation()}>
                  <header className="impresion-cabecera">
                    <button type="button" className="impresion-cancelar" onClick={() => setPrintDialogOpen(false)}>{t("Cancelar")}</button>
                    <h3>{t("Imprimir / PDF")}</h3>
                    <span aria-hidden="true" />
                  </header>
                  <p className="impresion-intro">{t("Cada página seleccionada sale en su propia hoja tamaño legal.")}</p>
                  <div className="impresion-seccion">
                    <h4>{t("Páginas")}</h4>
                    {paginasParaImprimir.length > 1 && <button type="button" onClick={() => setPrintPages(todasMarcadas ? [] : paginasParaImprimir.map(({ page }) => page))}>
                      {todasMarcadas ? t("Ninguna") : t("Todas")}
                    </button>}
                  </div>
                  <div className="impresion-lista">
                    {paginasParaImprimir.map(({ page, title, hint }) => {
                      const vacia = paginasVacias.includes(page);
                      const elegida = printPages.includes(page) && !vacia;
                      const fila = <label key={page} className={vacia ? "impresion-fila vacia" : elegida ? "impresion-fila elegida" : "impresion-fila"}>
                        <input type="checkbox" className="impresion-casilla" checked={elegida} disabled={vacia} onChange={() => togglePrintPage(page)} />
                        <span className="impresion-marca" aria-hidden="true">{elegida && <Check size={14} />}</span>
                        <span className="impresion-fila-texto"><b>{title}</b><small>{vacia
                          ? t("Vacía ahora: ábrela y elige qué mostrar para que salga en el PDF.")
                          : page === SNAPSHOT_PAGE ? t("1 hoja: familias, acciones y mapas")
                          : hint}</small></span>
                      </label>;
                      return fila;
                    })}
                  </div>
                  {/* El aspecto del PDF. Se elegía en el panel de Visuales; sin
                      Visuales, se elige donde se decide cómo sale el informe. */}
                  <div className="impresion-seccion impresion-aspecto">
                    <h4>{t("Aspecto")}</h4>
                  </div>
                  <div className="impresion-temas" role="radiogroup" aria-label={t("Aspecto del informe")} onKeyDown={moverEnRadios}>
                    {REPORT_THEMES.map((opcion, i) => (
                      <button key={opcion.name} type="button" role="radio" aria-checked={reportTheme.name === opcion.name}
                        tabIndex={tabDeRadio(reportTheme.name === opcion.name, i === 0, REPORT_THEMES.some((otra) => otra.name === reportTheme.name))}
                        className={reportTheme.name === opcion.name ? "activo" : undefined} onClick={() => elegirHoja(opcion)}>
                        <i style={{ background: opcion.oscuro ? opcion.surface : opcion.paper }} aria-hidden="true"><b style={{ background: opcion.accent }} /></i>
                        <span>{opcion.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="impresion-archivo">
                    <span>{t("Nombre sugerido")}</span>
                    <b>{reportExportName}.pdf</b>
                  </div>
                  <button type="button" className="impresion-accion" onClick={startPrint} disabled={!cuantasImprimibles}><Printer size={16} /> {t("Generar PDF / Imprimir")}</button>
                  {!cuantasImprimibles && <small className="print-dialog-note">{t("Selecciona al menos una página.")}</small>}
                  {printLayoutError && <small className="print-dialog-note">{t(printLayoutError)}</small>}
                </div>
              </div>}
            </>}
          </div>
      </main>
    </div>
    </ContextoDeFirma.Provider>
    </MomentoDeImpresion.Provider>
    </ProveedorDeBase>
  );
}
