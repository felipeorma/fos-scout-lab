"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { candidatosParaEquipo, frenteDePareto, nivelDeFila, rankingDeCohorte, type Candidato, type FilaRanking, type OpcionesDeRanking } from "@/lib/ranking";
import { PUNTOS_POR_RATING_INDICE, nivelDeLiga, type EntradaOpta } from "@/lib/nivelDeLiga";
import { MINUTOS_FIABLES, margenDelIndice } from "@/lib/fiabilidad";
import { PERFILES } from "@/lib/perfiles";
import { useBaseActiva } from "./BaseActiva";
import { PieDeReporte } from "./PieDeReporte";
import { BarraDeFiltros, Desplegable } from "./BarraDeFiltros";
import { PeriodoDeLista, TextoDelPeriodoDeLista } from "./PeriodoDeLista";
import { ChevronDown, ChevronRight, Estrella, EstrellaLlena, X } from "./Icons";
import { cambiarSeguimiento, quitarDelSeguimiento, useClavesSeguidas } from "./useSeguimiento";
import { seguir } from "@/lib/seguimiento";
import { BotonExportar } from "./BotonExportar";
import { numberLocale, t, tf } from "@/lib/i18n";
import { headersOf, temporadasDeFila } from "@/lib/scouting";
import { conSigno as firmado, fuerzaDelJugador, type FuerzaDelJugador } from "@/lib/fuerzaDelClub";
import type { BuscadorDeFuerza } from "./useFuerzaDeClubes";
import { contratoCorto, cortesDeContrato, pasaMercado, valorCorto, type FiltroDeMercado } from "@/lib/mercado";
import { useMercado, type FilaDeMercado } from "./useMercado";
import { rankingPorArquetipo } from "@/lib/arquetipos";
import { EQUIPO_PROPIO, crearEncaje, mismoEquipo, perfilesDeEstilo } from "@/lib/estiloEquipo";
import { useEstilos } from "./useEstilos";
import { CeldaEncaje } from "./CeldaEncaje";
import { CeldaEncajeEquipo } from "./CeldaEncajeEquipo";
import { Escudo } from "./Escudo";
import { equiposParaEncaje, useEncajeDeLista } from "./useEncajeDeLista";
import { useRefuerzos } from "./useAjustesDeEncaje";
import { nombreDeDimension } from "./EncajeEquipo";

/**
 * Ranking de la base por posición.
 *
 * La página de contexto responde "¿cómo está este jugador?"; esta responde la
 * pregunta de antes: "¿quién es el mejor de cada puesto en lo que tengo
 * cargado?". Por eso no depende del jugador seleccionado —se elige la posición
 * y punto— y por eso convive el índice global con los arquetipos: el índice
 * ordena por nivel, el arquetipo ordena por tipo de jugador.
 *
 * No sustituye a la mesa de Maldonado: aquella usa el mapa de posiciones del
 * club y su propia detección de liga. Esta es genérica y sirve para cualquier
 * base cargada.
 */



/**
 * Cuántos pares hacen falta para que un percentil signifique algo.
 *
 * Con diez jugadores en la posición, cada uno queda a diez puntos de
 * percentil del siguiente por pura aritmética: el número separa por el
 * tamaño de la muestra, no por el rendimiento. Por debajo de cinco deja de
 * informar del todo — un percentil 25 con cuatro jugadores solo dice "es el
 * penúltimo".
 *
 * No se ocultan los números: en una liga chica a veces son lo único que hay,
 * y esconderlos rompería un flujo real. Se avisa de lo que valen.
 */
const COHORTE_FIABLE = 10;
const COHORTE_MINIMA = 5;

// Los topes de valor que se ofrecen, en euros: del juvenil de la CPL al titular de la MLS.
const CLAVE_AJUSTE_CLUB = "fos-ranking-ajuste-club-v1";
const TOPES_DE_VALOR = [50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000];

/*
 * Los rankings ya hechos, por base, opciones, puesto y minutos. Calcular uno
 * cuesta de 50 a 290 ms según el puesto; volver a un puesto ya visto, nada.
 * Se olvidan solos al cambiar de base (WeakMap sobre las filas).
 */
const rankingsHechos = new WeakMap<object, WeakMap<object, Map<string, FilaRanking[]>>>();
function rankingConMemoria(rows: Parameters<typeof rankingDeCohorte>[0], perfil: string, minutosMin: number, opciones: OpcionesDeRanking) {
  let porOpciones = rankingsHechos.get(rows);
  if (!porOpciones) rankingsHechos.set(rows, (porOpciones = new WeakMap()));
  let porClave = porOpciones.get(opciones);
  if (!porClave) porOpciones.set(opciones, (porClave = new Map()));
  const clave = `${perfil}|${minutosMin}`;
  let hecho = porClave.get(clave);
  if (!hecho) porClave.set(clave, (hecho = rankingDeCohorte(rows, perfil, minutosMin, opciones)));
  return hecho;
}

/** «Pases progresivos (SB)» → nombre y fuente aparte: la fuente es contexto, no parte del nombre. */
const FUENTE_DE_METRICA = /^(.*?)\s*\((SB|SC|WY|Opta)\)$/;
function ChipDeMetrica({ etiqueta, percentil }: { etiqueta: string; percentil: number }) {
  const texto = t(etiqueta);
  const [, nombre, fuente] = texto.match(FUENTE_DE_METRICA) ?? [null, texto, ""];
  return <em>{nombre}{fuente && <i>{fuente}</i>} <u>P{percentil}</u></em>;
}

/** Minutos con el separador de miles del idioma: 2.340′ y no 2340′. */
const minutosEnTexto = (minutos: number) => `${Math.round(minutos).toLocaleString(numberLocale())}′`;


export function RankingPage({ onSelectPlayer, destinatario = "", logoDestinatario = "", medirEnSuLiga = true, nivel = null, fuerzaDe = null, cargandoFuerza = false }: {
  onSelectPlayer?: (indice: number) => void;
  /** La fuerza del club de cada liga y temporada cargada, para ajustar el índice. */
  fuerzaDe?: BuscadorDeFuerza | null;
  cargandoFuerza?: boolean;
  /** Medir a cada uno contra su liga y temporada (la preferencia de "Comparar con" de la ficha). */
  medirEnSuLiga?: boolean;
  /** Llevar los índices a una liga de referencia con el nivel de Opta; null en Maldonado. */
  nivel?: { feed: EntradaOpta[] | null; referencia: string } | null;
  /** Club destinatario del PDF, para firmar la hoja como las de diseño. */
  destinatario?: string;
  logoDestinatario?: string;
}) {
  /*
   * El puesto y la vista que se eligen responden en el acto; la lista se
   * calcula con su versión diferida. Cambiar de puesto congelaba la pantalla
   * hasta 290 ms con el desplegable todavía abierto: ahora se ve la elección
   * enseguida y la lista anterior, atenuada, hasta que llega la nueva.
   */
  const [perfilElegido, setPerfil] = useState("CF");
  const perfil = useDeferredValue(perfilElegido);
  const [vistaElegida, setVista] = useState<"indice" | "arquetipos" | "equipo">("indice");
  const vista = useDeferredValue(vistaElegida);
  const calculando = perfil !== perfilElegido || vista !== vistaElegida;
  const [soloPareto, setSoloPareto] = useState(false);
  /*
   * Los filtros vienen de la barra compartida: liga, año, club, pasaporte,
   * edad y minutos son los mismos en toda la plataforma, y lo que elijas aquí
   * sigue puesto al cambiar de pestaña. El puesto se queda local porque en
   * esta pantalla no acota: decide QUÉ ranking se calcula.
   */
  /*
   * Las filas son las del período elegido (una temporada o la media de
   * varias), no la base entera: allí cada jugador junta todas sus temporadas
   * cargadas, y el filtro de año solo decidía quién aparecía.
   */
  const { vista: periodoDeLaLista, filtros, competiciones } = useBaseActiva();
  const { rows, pasaFiltros, procedencia } = periodoDeLaLista;
  const minutosMin = filtros.minutosMin;

  // El informe completo es caro: se calcula una vez por perfil y minutos, y
  // los filtros de mercado se aplican después sobre el resultado.
  /*
   * Con varias ligas cargadas, cada uno se mide contra los de su puesto en su
   * liga y temporada, y la lista se ordena por ese índice llevado a la liga
   * de referencia con el nivel de Opta: así un P90 de la MLS Next Pro no pasa
   * por delante de un P85 de la MLS solo porque su liga es más floja.
   */
  const clavesPorFila = useMemo(() => {
    const claves = procedencia?.map((origen) => origen.claves) ?? null;
    return claves && new Set(claves.flat()).size > 1 ? claves : null;
  }, [procedencia]);
  const opcionesDeRanking = useMemo((): OpcionesDeRanking => (
    medirEnSuLiga && clavesPorFila ? { porLiga: { clavesPorFila }, ...(nivel ? { nivel } : {}) } : {}
  ), [medirEnSuLiga, clavesPorFila, nivel]);
  const todos = useMemo(() => rankingConMemoria(rows, perfil, minutosMin, opcionesDeRanking), [rows, perfil, minutosMin, opcionesDeRanking]);
  const referencia = opcionesDeRanking.nivel ? nivelDeLiga(opcionesDeRanking.nivel.feed, opcionesDeRanking.nivel.referencia) : null;
  const ordenaANivel = Boolean(referencia) && todos.some((fila) => fila.aNivel !== null);

  /*
   * Ajuste por la fuerza del club (lib/fuerzaDelClub): un jugador de un
   * equipo que domina sale algo mejor de lo que es, y uno de un equipo que
   * sufre, peor. Medido con los que cambiaron de club: 3,6 puntos de índice
   * por cada +1 de xGD por partido de su equipo. Es opcional y se dice; se
   * recuerda en este navegador.
   */
  // Se lee al montar y no después: la lista ya sale ordenada como la dejaste,
  // sin ordenarse dos veces. La página se monta al abrirla, nunca en el servidor.
  const [ajustarPorClub, setAjustarPorClub] = useState(() => {
    try { return typeof window !== "undefined" && window.localStorage.getItem(CLAVE_AJUSTE_CLUB) === "si"; } catch { return false; }
  });
  // El panel "Más filtros" (equipo, pasaporte, mercado, encaje).
  const [masFiltrosAbierto, setMasFiltrosAbierto] = useState(false);
  const cajonMasFiltros = useRef<HTMLElement>(null);
  const botonMasFiltros = useRef<HTMLButtonElement>(null);
  /* Al abrirlo, el foco entra en el panel; al cerrarlo, vuelve al botón.
     Antes se quedaba fuera y con el teclado había que recorrer toda la página
     para llegar a lo que acababa de abrirse. */
  const cerrarMasFiltros = () => { setMasFiltrosAbierto(false); botonMasFiltros.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!masFiltrosAbierto) return;
    cajonMasFiltros.current?.querySelector<HTMLElement>("button, select, input")?.focus({ preventScroll: true });
    const alPulsar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      setMasFiltrosAbierto(false);
      botonMasFiltros.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [masFiltrosAbierto]);
  const cambiarAjusteDeClub = (activo: boolean) => {
    setAjustarPorClub(activo);
    try { window.localStorage.setItem(CLAVE_AJUSTE_CLUB, activo ? "si" : "no"); } catch { /* preferencia opcional */ }
  };
  const fuerzas = useMemo(() => {
    const mapa = new Map<number, FuerzaDelJugador>();
    if (!fuerzaDe) return mapa;
    for (const fila of todos) {
      const fuerza = fuerzaDelJugador(temporadasDeFila(rows[fila.indice]), fuerzaDe);
      if (fuerza) mapa.set(fila.indice, fuerza);
    }
    return mapa;
  }, [todos, rows, fuerzaDe]);
  const todosConClub = useMemo(() => {
    if (!ajustarPorClub || !fuerzas.size) return todos;
    return todos
      .map((fila) => {
        const fuerza = fuerzas.get(fila.indice);
        return fuerza ? { ...fila, puntuacion: Math.round(fila.puntuacion + fuerza.ajuste) } : fila;
      })
      .sort((a, b) => b.puntuacion - a.puntuacion || b.metricas - a.metricas);
  }, [todos, fuerzas, ajustarPorClub]);

  const visibles = useMemo(
    () => todosConClub.filter((fila) => pasaFiltros(fila.indice)),
    [todosConClub, pasaFiltros],
  );

  /*
   * Valor de mercado y fin de contrato, de Transfermarkt. Son de esta
   * pantalla y no de la barra compartida porque cuestan: la primera vez, cada
   * liga es un minuto de llamadas. Por eso no se pide nada hasta que se toca
   * una de las dos fichas ("ver" trae los datos sin poner tope).
   */
  const [valorElegido, setValorElegido] = useState("");
  const [contratoHasta, setContratoHasta] = useState("");
  const mercadoActivo = valorElegido !== "" || contratoHasta !== "";
  const filtroMercado: FiltroDeMercado = { valorMax: Number(valorElegido) || 0, contratoHasta };
  const columnaNacimiento = useMemo(
    () => headersOf(rows).find((cabecera) => /^(birth ?date|date of birth|birthday|fecha de nacimiento)$/i.test(cabecera.trim())) ?? "",
    [rows],
  );
  const filasDeMercado = useMemo(() => {
    const mapa = new Map<number, FilaDeMercado>();
    if (!mercadoActivo) return mapa;
    const ligaUnica = competiciones.length === 1 ? [competiciones[0].liga] : [];
    for (const fila of visibles) {
      mapa.set(fila.indice, {
        indice: fila.indice, nombre: fila.jugador,
        nacimiento: columnaNacimiento ? rows[fila.indice]?.[columnaNacimiento] : "",
        ligas: procedencia?.[fila.indice]?.ligas ?? ligaUnica,
      });
    }
    return mapa;
  }, [mercadoActivo, visibles, rows, columnaNacimiento, procedencia, competiciones]);
  const listaDeMercado = useMemo(() => [...filasDeMercado.values()], [filasDeMercado]);
  const mercado = useMercado(mercadoActivo, listaDeMercado);
  const mercadoDe = (indice: number) => {
    const fila = filasDeMercado.get(indice);
    return fila ? mercado.dato(fila) : null;
  };
  const cortes = useMemo(() => cortesDeContrato(new Date()), []);
  // Lo que se lista: lo que pasa los filtros de siempre y, si los hay, los de mercado.
  const listados = mercadoActivo ? visibles.filter((fila) => pasaMercado(mercadoDe(fila.indice), filtroMercado)) : visibles;
  const conDatoDeMercado = mercadoActivo ? visibles.filter((fila) => mercadoDe(fila.indice)).length : 0;

  /*
   * Encaje de estilo: cuánto se parece cómo juega el club de cada jugador a
   * cómo juega el nuestro. Las estadísticas de equipo llegan aparte y más
   * tarde que la lista; mientras tanto, y para las ligas sin datos de equipo,
   * la columna dice "—" en vez de inventar un número.
   */
  const estilos = useEstilos();
  const perfilesDeEquipo = useMemo(() => (estilos.filas ? perfilesDeEstilo(estilos.filas) : []), [estilos.filas]);
  const encaje = useMemo(() => crearEncaje(perfilesDeEquipo, EQUIPO_PROPIO), [perfilesDeEquipo]);

  /*
   * Encaje con un equipo, opcional: por defecto no se muestra. Al elegir un
   * equipo aparece una columna con lo que ese equipo pide en el puesto, el
   * lugar que ocuparía en su plantilla y si usa ese puesto.
   */
  const [equipoEncaje, setEquipoEncaje] = useState("");
  const equiposEncaje = useMemo(() => equiposParaEncaje(rows), [rows]);
  const encajeEquipo = useEncajeDeLista(rows, minutosMin, equipoEncaje);
  // Si el scout marcó en la ficha qué necesita ese puesto, la columna ya lo
  // aplica; aquí se dice cuál es y se puede quitar.
  const ajusteDelPuesto = useRefuerzos(equipoEncaje, perfil);

  /*
   * Candidatos para un equipo: ordenados por cuánto mejoran a su titular en
   * el puesto, no por el índice a secas. El equipo es el de "Encaje con"; al
   * abrir esta vista sin ninguno elegido, el nuestro.
   */
  const destino = equipoEncaje;
  const elegirVista = (nueva: typeof vista) => {
    if (nueva === "equipo" && !equipoEncaje) setEquipoEncaje(equiposEncaje.find((equipo) => mismoEquipo(equipo, EQUIPO_PROPIO)) ?? equiposEncaje[0] ?? "");
    setVista(nueva);
  };
  const paraElEquipo = useMemo(
    () => (vista === "equipo" && destino ? candidatosParaEquipo(todos, (fila) => mismoEquipo(fila.equipo, destino), margenDelIndice) : null),
    [vista, destino, todos],
  );
  const encajeConDestino = useMemo(() => crearEncaje(perfilesDeEquipo, destino || EQUIPO_PROPIO), [perfilesDeEquipo, destino]);

  // De qué puesto es esta hoja, para que la firma lo diga en el PDF.
  const nombreDelPuesto = t(PERFILES.find((item) => item.id === perfil)?.nombre ?? perfil);

  const arquetipos = useMemo(
    () => (vista === "arquetipos" ? rankingPorArquetipo(rows, perfil, minutosMin) : []),
    [vista, rows, perfil, minutosMin],
  );

  const maximo = listados[0]?.puntuacion ?? 100;

  const candidatosListados = useMemo(() => {
    if (!paraElEquipo) return [] as Candidato[];
    return paraElEquipo.candidatos.filter((fila) => pasaFiltros(fila.indice) && (!mercadoActivo || pasaMercado(mercadoDe(fila.indice), filtroMercado)));
    // mercadoDe y filtroMercado se rehacen cada render; dependen de lo listado aquí.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paraElEquipo, pasaFiltros, mercadoActivo, valorElegido, contratoHasta, mercado]);
  /*
   * El frente de Pareto: los que nadie supera a la vez en mejora, encaje de
   * estilo con el equipo, encaje con lo que pide el puesto y juventud. Una
   * lista corta sin decidir cuánto vale cada cosa.
   */
  const frente = useMemo(() => frenteDePareto(candidatosListados, [
    (c) => nivelDeFila(c),
    (c) => encajeConDestino(c.equipo)?.valor ?? Number.NaN,
    (c) => encajeEquipo.para(c.indice, perfil)?.puesto ?? Number.NaN,
    (c) => (Number.isFinite(c.edad) ? -c.edad : Number.NaN),
  ]), [candidatosListados, encajeConDestino, encajeEquipo, perfil]);
  const candidatosVisibles = soloPareto ? candidatosListados.filter((c) => frente.has(c)) : candidatosListados;
  /* El aviso solo cuando la cobertura es desigual de verdad: si toda la base
     viene de la misma plataforma, el ajuste no mueve a nadie y explicarlo
     sería ruido. */
  const hayCoberturaDesigual = useMemo(() => {
    if (todos.length < 2) return false;
    const metricas = todos.map((fila) => fila.metricas);
    return Math.max(...metricas) - Math.min(...metricas) >= 3;
  }, [todos]);

  const nombreDelPerfil = t(PERFILES.find((x) => x.id === perfil)?.nombre ?? perfil);
  // La estrella de cada fila: seguirle sin salir de la lista.
  // Solo quién está: una nota escrita en Seguimiento no repinta esta lista.
  const seguidos = useClavesSeguidas();
  const claveDe = (indice: number) => `${String(rows[indice]?.Player ?? "")}|${String(rows[indice]?.["Birth date"] ?? "")}`;
  const alternarSeguimiento = (fila: (typeof todos)[number]) => {
    const clave = claveDe(fila.indice);
    // Quitarle deja unos segundos para deshacer: se lleva su nota y sus listas.
    if (seguidos.has(clave)) { quitarDelSeguimiento(clave); return; }
    cambiarSeguimiento((actual) => seguir(actual, {
      clave, nombre: fila.jugador, equipo: fila.equipo, posicion: nombreDelPerfil, edad: Number.isFinite(fila.edad) ? String(fila.edad) : "",
      ligas: procedencia?.[fila.indice]?.ligas ?? [], periodo: periodoDeLaLista.texto, indice: fila.puntuacion,
    }));
  };
  /*
   * Cada fila se abre con su nombre, que es un botón de verdad: el teclado y
   * el lector de pantalla llegan a él y, aparte, a la estrella. La fila entera
   * era un «botón» con otro botón dentro, y así no se puede anunciar ni
   * manejar bien. El clic en cualquier otro sitio de la fila sigue abriendo
   * (es un atajo del ratón, no el único camino).
   */
  const abrirDesdeLaFila = (evento: MouseEvent, indice: number) => {
    if (!onSelectPlayer || (evento.target as HTMLElement).closest("button, a, input, select, label")) return;
    onSelectPlayer(indice);
  };
  const nombreQueAbre = (nombre: string, indice: number) => (onSelectPlayer
    ? <button type="button" className="rank-abrir" onClick={() => onSelectPlayer(indice)}>{nombre}</button>
    : nombre);

  const sinNadaQueImprimir = vista === "indice" ? !listados.length : vista === "equipo" ? !candidatosVisibles.length : !arquetipos.length;
  // Cuántos de los de "Más filtros" están puestos, para decirlo en el botón.
  const masFiltrosActivos = [filtros.equipo !== "TODOS", filtros.pasaporte !== "TODOS", Number(valorElegido) > 0, Boolean(contratoHasta), Boolean(equipoEncaje)].filter(Boolean).length;
  return <section className="rank-page" data-hoja-vacia={sinNadaQueImprimir ? "" : undefined} aria-busy={calculando || undefined}>
    {/* La cabecera dice qué es la pantalla y nada más. La explicación del
        índice ocupaba tres líneas encima de todo, y se lee una vez: pasa a un
        desplegable, un nivel más abajo, igual que el aviso de cobertura. */}
    <header>
      <div>
        {/* El título dice lo que se ve (y se imprime así): el puesto y su período. */}
        <h2>{tf("Los mejores · {puesto}", { puesto: nombreDelPerfil })}</h2>
        <p className="periodo-de-lista-linea"><TextoDelPeriodoDeLista /></p>
        <details className="como-se-calcula">
          <summary><ChevronDown size={13} />{t("Cómo se calcula el índice")}</summary>
          <p>{t("El índice parte del percentil medio contra los jugadores de su misma posición y lo acerca a sus tres mejores métricas: destacar en algo cuenta, y no solo ser correcto en todo.")}</p>
          {opcionesDeRanking.porLiga && <p>{ordenaANivel && referencia
            ? tf("Con varias ligas cargadas, cada jugador se mide contra los de su puesto en su liga y temporada, y su índice se lleva a la {liga} con el nivel de su liga en los Opta Power Rankings: {p} puntos por cada punto de rating, calibrado con 112 jugadores que cambiaron de liga entre 2025 y 2026. Ordena ese número; el pequeño de al lado es su índice dentro de su liga.", { liga: referencia.corto, p: String(PUNTOS_POR_RATING_INDICE).replace(".", ",") })
            : t("Con varias ligas cargadas, cada jugador se mide contra los de su puesto en su liga y temporada.")}</p>}
          {hayCoberturaDesigual && <p>{t("El índice está corregido por cobertura: no todas las ligas traen las mismas métricas —sólo algunas tienen SkillCorner encima— y quien se mide con menos da un número más inestable, que asomaba en la cima más de lo que le tocaba. El ajuste acerca a la media a quien se apoya en poco, hasta que haya con qué separarlo de ella. El número pequeño de al lado es el índice sin corregir.")}</p>}
        </details>
      </div>
    </header>

    {/* Qué ranking miras: la posición como ficha y el orden como control
        segmentado, en una sola fila. Eran dos cajas con rótulo de paso para
        una decisión de dos toques. El puesto sigue yendo primero, porque
        primero eliges qué ranking y solo después lo estrechas.

        Esta fila tenía además un fallo de maquetación: su contenedor se
        llamaba "rank-barra", igual que la barrita de puntuación de cada
        fila, y heredaba su "height: 7px". Los filtros desbordaban de una caja
        de siete píxeles. */}
    <div className="filtros-barra rank-herramientas" role="group" aria-label={t("Qué puesto miras")}>
      <div className="filtros-chips">
        <PeriodoDeLista />
        <Desplegable etiqueta={t("Club")} valor={ajustarPorClub ? t("Ajustado por fuerza") : t("Sin ajustar")} activo={ajustarPorClub}
          apagado={!fuerzaDe} aviso={!fuerzaDe ? (cargandoFuerza ? t("Cargando la fuerza de los clubes…") : t("Sin estadísticas de equipo de StatsBomb para estas ligas.")) : undefined}>
          <select aria-label={t("Ajustar el índice por la fuerza del club")} value={ajustarPorClub ? "si" : "no"} disabled={!fuerzaDe} onChange={(evento) => cambiarAjusteDeClub(evento.target.value === "si")}>
            <option value="no">{t("Sin ajustar")}</option>
            <option value="si">{t("Ajustado por fuerza del club")}</option>
          </select>
        </Desplegable>
        <Desplegable etiqueta={t("Posición")} valor={t(PERFILES.find((x) => x.id === perfilElegido)?.nombre ?? perfilElegido)} activo={false}>
          <select aria-label={t("Posición")} value={perfilElegido} onChange={(event) => setPerfil(event.target.value)}>
            {PERFILES.map((item) => <option key={item.id} value={item.id}>{t(item.nombre)}</option>)}
          </select>
        </Desplegable>
      </div>
      <div className="rank-tabs" role="group" aria-label={t("Cómo ordenar")}>
        <button type="button" className={vistaElegida === "indice" ? "on" : ""} aria-pressed={vistaElegida === "indice"} onClick={() => elegirVista("indice")}>{t("Por índice")}</button>
        <button type="button" className={vistaElegida === "arquetipos" ? "on" : ""} aria-pressed={vistaElegida === "arquetipos"} onClick={() => elegirVista("arquetipos")}>{t("Por arquetipo")}</button>
        <button type="button" className={vistaElegida === "equipo" ? "on" : ""} aria-pressed={vistaElegida === "equipo"} onClick={() => elegirVista("equipo")}>{t("Para un equipo")}</button>
      </div>
    </div>

    {/* Lo que estrecha la lista y se usa menos: equipo, pasaporte, mercado y
        encaje con un equipo. En un panel que se abre desde la derecha, como
        "Personalizar" en la ficha; la fila de arriba queda para lo de siempre. */}
    <aside ref={cajonMasFiltros} id="mas-filtros-del-ranking" className={masFiltrosAbierto ? "control-panel cajon-ajustes abierto" : "control-panel cajon-ajustes"}
      aria-label={t("Más filtros")} aria-hidden={!masFiltrosAbierto} inert={!masFiltrosAbierto}>
      <header className="cajon-cabecera">
        <h2>{t("Más filtros")}</h2>
        <button type="button" className="menu-cerrar" aria-label={t("Cerrar")} onClick={cerrarMasFiltros}><X size={15} /></button>
      </header>
      <div className="panel-seccion">
        <span className="panel-seccion-titulo">{t("Quiénes")}</span>
        <BarraDeFiltros campos={["equipo", "pasaporte"]} />
      </div>
      <div className="panel-seccion">
        <span className="panel-seccion-titulo">{t("Mercado (Transfermarkt)")}</span>
        <div className="filtros-barra"><div className="filtros-chips">
          <Desplegable etiqueta={t("Valor máx.")} activo={Number(valorElegido) > 0}
            valor={valorElegido === "" ? t("Cualquiera") : valorElegido === "ver" ? t("Sin tope") : valorCorto(Number(valorElegido), numberLocale())}>
            <select aria-label={t("Valor de mercado máximo (Transfermarkt)")} value={valorElegido} onChange={(event) => setValorElegido(event.target.value)}>
              <option value="">{t("Cualquiera")}</option>
              <option value="ver">{t("Sin tope · ver valores")}</option>
              {TOPES_DE_VALOR.map((tope) => <option key={tope} value={tope}>{tf("Hasta {valor}", { valor: valorCorto(tope, numberLocale()) })}</option>)}
            </select>
          </Desplegable>
          <Desplegable etiqueta={t("Contrato hasta")} activo={Boolean(contratoHasta)}
            valor={contratoHasta ? contratoCorto(contratoHasta) : t("Cualquiera")}>
            <select aria-label={t("Contrato que vence como muy tarde (Transfermarkt)")} value={contratoHasta} onChange={(event) => setContratoHasta(event.target.value)}>
              <option value="">{t("Cualquiera")}</option>
              {cortes.map((corte) => <option key={corte} value={corte}>{tf("Vence hasta {fecha}", { fecha: contratoCorto(corte) })}</option>)}
            </select>
          </Desplegable>
        </div></div>
        <small className="temporadas-chips-nota">{t("La primera vez, cada liga tarda un minuto en traer valores y contratos.")}</small>
      </div>
      <div className="panel-seccion">
        <span className="panel-seccion-titulo">{t("Encaje con un equipo")}</span>
        <div className="filtros-barra"><div className="filtros-chips">
          <Desplegable etiqueta={t("Encaje con")} valor={equipoEncaje || t("No mostrar")} activo={Boolean(equipoEncaje)}>
            <select aria-label={t("Encaje con un equipo")} value={equipoEncaje} onChange={(event) => setEquipoEncaje(event.target.value)}>
              <option value="">{t("No mostrar")}</option>
              {equiposEncaje.map((equipo) => <option key={equipo} value={equipo}>{equipo}</option>)}
            </select>
          </Desplegable>
        </div></div>
        <small className="temporadas-chips-nota">{t("Añade una columna con lo que ese equipo pide en el puesto y el lugar que ocuparía en su plantilla.")}</small>
      </div>
    </aside>

    {/* Exportar va al final de la fila de filtros, junto al recuento: se lee
        como "baja estos N". La lista de pantalla se corta en cuarenta; el CSV
        lleva todas las que pasan los filtros, con sus métricas destacadas. */}
    <BarraDeFiltros campos={["liga", "minutos", "edad"]} resultado={listados.length} extra={
      <button ref={botonMasFiltros} type="button" className={masFiltrosActivos ? "filtro-chip activo rank-mas-filtros" : "filtro-chip rank-mas-filtros"}
        onClick={() => setMasFiltrosAbierto(true)} aria-controls="mas-filtros-del-ranking" aria-expanded={masFiltrosAbierto}>
        <span>{t("Más filtros")}</span>{masFiltrosActivos > 0 && <b>{masFiltrosActivos}</b>}
      </button>
    } accesorio={
      <BotonExportar
        nombre={[t("ranking"), nombreDelPerfil, filtros.liga !== "TODAS" ? filtros.liga : null, periodoDeLaLista.clave || null]}
        columnas={[t("#"), t("Jugador"), t("Equipo"), t("Liga"), t("Año"), t("Edad"), t("Min"), t("Índice"), t("Índice sin corregir"), t("Métricas"), tf("Encaje de estilo con {equipo}", { equipo: EQUIPO_PROPIO }),
          ...(equipoEncaje ? [tf("Encaje con {equipo}: puesto", { equipo: equipoEncaje }), tf("Encaje con {equipo}: lugar en la plantilla", { equipo: equipoEncaje }), tf("Encaje con {equipo}: % de partidos con su puesto", { equipo: equipoEncaje })] : []),
          ...(mercadoActivo ? [t("Valor de mercado (€, Transfermarkt)"), t("Contrato hasta (Transfermarkt)"), t("Club actual (Transfermarkt)")] : []),
          t("Pasaportes"), t("Destacadas")]}
        cuantas={listados.length}
        filas={() => listados.map((fila, posicion) => {
          const origen = procedencia?.[fila.indice];
          const suMercado = mercadoActivo ? mercadoDe(fila.indice) : null;
          return [
            posicion + 1, fila.jugador, fila.equipo,
            origen?.ligas.join(" · ") ?? "", origen?.anios.join(" · ") ?? "",
            Number.isFinite(fila.edad) ? fila.edad : null,
            Math.round(fila.minutos), fila.puntuacion, fila.puntuacionCruda, fila.metricas,
            encaje(fila.equipo)?.valor ?? null,
            ...(equipoEncaje ? (() => {
              const suyo = encajeEquipo.para(fila.indice, perfil);
              return [suyo?.puesto ?? null, suyo?.lugar ? `${suyo.lugar.lugar}/${suyo.lugar.de}` : null, suyo?.sitio ?? null];
            })() : []),
            ...(mercadoActivo ? [suMercado?.valor ?? null, suMercado?.contrato ?? "", suMercado?.club ?? ""] : []),
            fila.pasaportes.join(" · "),
            fila.destacadas.map((m) => `${t(m.label)} P${m.percentile}`).join(" · "),
          ];
        })}
      />
    } />

    {/* Qué se sabe de Transfermarkt: cuánto falta por bajar, cuántos tienen
        dato y qué pasa con los que no. Sin esto, una lista que se queda corta
        al poner un tope parecería un fallo. */}
    {mercadoActivo && <p className="rank-ajuste rank-mercado" role="status">
      {mercado.cargando.length > 0
        ? tf("Transfermarkt: leyendo {liga}… ({n} de {total} ligas listas). La primera vez tarda un minuto por liga.", { liga: mercado.cargando[0], n: mercado.total - mercado.cargando.length, total: mercado.total })
        : mercado.porBuscar > 0
          ? tf("Transfermarkt: buscando por nombre a quienes ya no están en la plantilla de su club ({n})…", { n: mercado.porBuscar })
          : tf("Transfermarkt: {con} de {total} con dato.", { con: conDatoDeMercado, total: visibles.length })}
      {!mercado.cargando.length && !mercado.porBuscar && conDatoDeMercado < visibles.length && (Number(valorElegido) > 0 || contratoHasta)
        && ` ${tf("Los {n} sin dato no entran con estos filtros.", { n: visibles.length - conDatoDeMercado })}`}
      {mercado.sinCobertura.length > 0 && ` ${tf("Sin cobertura en Transfermarkt: {ligas}.", { ligas: mercado.sinCobertura.join(", ") })}`}
      {mercado.conError.length > 0 && ` ${tf("No se pudo leer: {ligas}.", { ligas: mercado.conError.join(", ") })}`}
      <button type="button" onClick={() => { setValorElegido(""); setContratoHasta(""); }}>{t("Quitar valor y contrato")}</button>
    </p>}

    {equipoEncaje && ajusteDelPuesto.refuerzos.length > 0 && <p className="rank-ajuste">
      {tf("El encaje con {equipo} aplica lo que marcaste que necesita el puesto: se refuerza {lista}.", {
        equipo: equipoEncaje, lista: ajusteDelPuesto.refuerzos.map(nombreDeDimension).join(", ").toLowerCase(),
      })}
      {ajusteDelPuesto.refuerzos.some((id) => id.startsWith("rol:")) && ` ${t("Los roles en la secuencia solo cuentan en la ficha ampliada.")}`}
      <button type="button" onClick={ajusteDelPuesto.limpiar}>{t("Quitar el ajuste")}</button>
    </p>}

    {todos.length > 0 && todos.length < COHORTE_FIABLE && (
      <p className={todos.length < COHORTE_MINIMA ? "rank-muestra grave" : "rank-muestra"}>
        {todos.length < COHORTE_MINIMA
          ? tf("Solo {n} jugadores de esta posición pasan el filtro de minutos. Los percentiles no dicen nada con una muestra así: el índice ordena, pero no mide. Baja el mínimo de minutos o carga más ligas.", { n: todos.length })
          : tf("{n} jugadores en esta posición. Con menos de diez, cada uno queda a diez puntos de percentil del siguiente por aritmética, no por rendimiento: sirve para ordenar, no para comparar con otra base.", { n: todos.length })}
      </p>
    )}

    {!visibles.length && <p className="rank-empty">
      {t("Ningún jugador de esa posición pasa los filtros. Baja el mínimo de minutos o quita el tope de edad.")}
    </p>}
    {visibles.length > 0 && !listados.length && !mercado.cargando.length && !mercado.porBuscar && <p className="rank-empty">
      {t("Ningún jugador pasa el tope de valor o de contrato. Sube el tope o alarga la fecha.")}
    </p>}

    {/* La lista, como una tarjeta agrupada de iOS. Cada fila tenía cinco
        columnas en fila —puesto, nombre, barra, índice y tres métricas— y las
        métricas se comían el ancho: con la ventana estrecha una fila medía
        138 px. Ahora el nombre manda, la barra y las métricas van debajo de
        él, y el índice se lee grande a la derecha, que es donde se busca un
        número. */}
    {vista === "indice" && listados.length > 0 && <>
      {/* Qué es cada columna: antes había que deducir que el número grande es
          el índice y el pequeño otro índice, y que la cifra de la izquierda
          era el encaje con el equipo. */}
      <div className={encajeEquipo.activo ? "rank-list-cabecera con-encaje con-encaje-equipo" : "rank-list-cabecera con-encaje"} aria-hidden="true">
        <span>#</span>
        <span>{t("Jugador")}</span>
        <span title={tf("Cuánto se parece el estilo de su club al de {equipo}", { equipo: EQUIPO_PROPIO })}>{t("Encaje")}</span>
        {encajeEquipo.activo && <span>{equipoEncaje}</span>}
        <span>{ordenaANivel && referencia ? tf("Índice ({liga})", { liga: referencia.corto }) : t("Índice")}</span>
        <span />
      </div>
      <ol className={encajeEquipo.activo ? "rank-list con-encaje con-encaje-equipo" : "rank-list con-encaje"}>
        {listados.slice(0, 40).map((fila, posicion) => {
          const suMercado = mercadoActivo ? mercadoDe(fila.indice) : null;
          return <li
            key={fila.indice}
            className={onSelectPlayer ? "clicable" : ""}
            onClick={(evento) => abrirDesdeLaFila(evento, fila.indice)}
          >
            <span className={posicion < 3 ? "rank-pos podio" : "rank-pos"}>{posicion + 1}</span>
            <span className="rank-cuerpo">
              <span className="rank-nombre">
                {nombreQueAbre(fila.jugador, fila.indice)}
                {(() => {
                  const siguiendo = seguidos.has(claveDe(fila.indice));
                  return <button type="button" className={siguiendo ? "rank-seguir on" : "rank-seguir"} aria-pressed={siguiendo}
                    aria-label={siguiendo ? tf("Dejar de seguir a {p}", { p: fila.jugador }) : tf("Seguir a {p}", { p: fila.jugador })}
                    onClick={() => alternarSeguimiento(fila)}>{siguiendo ? <EstrellaLlena size={13} /> : <Estrella size={13} />}</button>;
                })()}
                <small><Escudo equipo={fila.equipo} liga={procedencia?.[fila.indice]?.ligas.join("|") ?? ""} tamano={13} />{fila.equipo}{Number.isFinite(fila.edad) ? ` · ${fila.edad}` : ""}{fila.minutos ? <span className={fila.minutos < MINUTOS_FIABLES ? "rank-pocos-minutos" : undefined} title={fila.minutos < MINUTOS_FIABLES ? (margenDelIndice(fila.minutos) !== null ? tf("Pocos minutos: su número puede moverse ±{n} de una temporada a otra.", { n: margenDelIndice(fila.minutos) ?? "" }) : t("Muy pocos minutos para un número fiable.")) : undefined}>{` · ${minutosEnTexto(fila.minutos)}`}</span> : ""}
                  {ajustarPorClub && fuerzas.get(fila.indice) && <span className="rank-club" title={tf("Su club: {x} de xG por partido, {p}º de {n} en su liga. Ajuste del índice: {a}.", {
                    x: firmado(fuerzas.get(fila.indice)!.xgd), p: fuerzas.get(fila.indice)!.clubes[0]?.puesto ?? "—", n: fuerzas.get(fila.indice)!.clubes[0]?.equipos ?? "—", a: firmado(fuerzas.get(fila.indice)!.ajuste, 1),
                  })}>{` · ${tf("club {x}", { x: firmado(fuerzas.get(fila.indice)!.xgd) })}`}</span>}
                  {suMercado && <span className="rank-mercado-dato" title={suMercado.club ? tf("Transfermarkt · club actual: {club}", { club: suMercado.club }) : t("Transfermarkt")}>
                    {suMercado.valor != null ? ` · ${valorCorto(suMercado.valor, numberLocale())}` : ""}
                    {suMercado.contrato ? ` · ${tf("contrato {fecha}", { fecha: contratoCorto(suMercado.contrato) })}` : ""}
                  </span>}
                </small>
              </span>
              <i className="rank-progreso" aria-hidden="true"><em style={{ width: `${Math.max(2, (fila.puntuacion / maximo) * 100)}%` }} /></i>
              {fila.destacadas.length > 0 && <span className="rank-flags">
                {fila.destacadas.map((metrica) => <ChipDeMetrica key={metrica.label} etiqueta={metrica.label} percentil={metrica.percentile} />)}
              </span>}
            </span>
            <CeldaEncaje encaje={encaje(fila.equipo)} cargando={estilos.cargando} />
            {encajeEquipo.activo && <CeldaEncajeEquipo encaje={encajeEquipo.para(fila.indice, perfil)} cargandoSitio={encajeEquipo.cargandoSitio} />}
            <b className={ordenaANivel && fila.aNivel === null ? "rank-indice sin-nivel" : "rank-indice"}>{fila.puntuacion}<u title={ordenaANivel && referencia
              ? (fila.aNivel !== null
                ? tf("En su liga: {c} · a nivel {liga}: {n} · calculado con {m} métricas", { c: fila.puntuacionCruda, liga: referencia.corto, n: fila.aNivel, m: fila.metricas })
                : tf("En su liga: {c} · su liga no tiene nivel de Opta y no se lleva a la {liga} · calculado con {m} métricas", { c: fila.puntuacionCruda, liga: referencia.corto, m: fila.metricas }))
              : tf("Índice sin corregir: {c} · calculado con {m} métricas", { c: fila.puntuacionCruda, m: fila.metricas })}>
              {fila.puntuacionCruda !== fila.puntuacion ? (ordenaANivel && referencia ? tf("su liga {c}", { c: fila.puntuacionCruda }) : tf("bruto {c}", { c: fila.puntuacionCruda })) : ""}</u></b>
            {onSelectPlayer ? <ChevronRight size={14} className="rank-chevron" /> : <span />}
          </li>;
        })}
      </ol>
      {ordenaANivel && referencia && <p className="rank-pie">{tf("Ordenado a nivel {liga}: cada uno medido en su liga y llevado a la {liga} por el nivel de Opta. El número pequeño es su índice en su liga; en gris, ligas sin nivel de Opta, sin llevar.", { liga: referencia.corto })}</p>}
      {hayCoberturaDesigual && <p className="rank-pie">{ordenaANivel
        ? t("El número grande está además corregido por cobertura: acerca a la media a quien se mide con pocas métricas.")
        : t("Índice corregido por cobertura: el número pequeño es el índice sin corregir.")}</p>}
    </>}

    {vista === "equipo" && paraElEquipo && <div className="rank-para-equipo">
      <div className="rank-titular">
        {paraElEquipo.titular ? <>
          <span>{tf("Titular de {equipo} · {puesto}", { equipo: destino, puesto: nombreDelPerfil })}</span>
          <b>{paraElEquipo.titular.jugador}<em>{tf("índice {n} · {m}", { n: nivelDeFila(paraElEquipo.titular), m: minutosEnTexto(paraElEquipo.titular.minutos) })}</em></b>
          {paraElEquipo.plantilla.length > 1 && <small>{tf("Detrás: {lista}", { lista: paraElEquipo.plantilla.slice(1, 4).map((f) => `${f.jugador} (${nivelDeFila(f)}, ${minutosEnTexto(f.minutos)})`).join(" · ") })}</small>}
        </> : <span>{tf("{equipo} no tiene a nadie de este puesto con minutos en la base: la lista va por índice.", { equipo: destino })}</span>}
        <label className="rank-pareto">
          <input type="checkbox" checked={soloPareto} onChange={(evento) => setSoloPareto(evento.target.checked)} />
          <span><b>{t("Solo los que nadie supera en todo")}</b><small>{t("Rendimiento, encaje de estilo, lo que pide el puesto y edad: fuera queda quien tiene a otro igual o mejor en las cuatro.")}</small></span>
        </label>
      </div>
      {candidatosVisibles.length > 0 ? <ol className="rank-list con-encaje con-encaje-equipo rank-candidatos">
        {candidatosVisibles.slice(0, 40).map((fila, posicion) => <li key={fila.indice}
          className={onSelectPlayer ? "clicable" : ""}
          onClick={(evento) => abrirDesdeLaFila(evento, fila.indice)}>
          <span className={posicion < 3 ? "rank-pos podio" : "rank-pos"}>{posicion + 1}</span>
          <span className="rank-cuerpo">
            <span className="rank-nombre">
              {nombreQueAbre(fila.jugador, fila.indice)}{frente.has(fila) && !soloPareto && <i className="rank-pareto-marca" role="img" aria-label={t("Nadie le supera a la vez en rendimiento, encaje, puesto y edad")} title={t("Nadie le supera a la vez en rendimiento, encaje, puesto y edad")}>◆</i>}
              <small><Escudo equipo={fila.equipo} liga={procedencia?.[fila.indice]?.ligas.join("|") ?? ""} tamano={13} />{fila.equipo}{procedencia?.[fila.indice]?.ligas[0] ? ` · ${procedencia[fila.indice].ligas[0]}` : ""}{Number.isFinite(fila.edad) ? ` · ${fila.edad}` : ""}{` · ${minutosEnTexto(fila.minutos)}`}</small>
            </span>
            {fila.destacadas.length > 0 && <span className="rank-flags">
              {fila.destacadas.map((metrica) => <ChipDeMetrica key={metrica.label} etiqueta={metrica.label} percentil={metrica.percentile} />)}
            </span>}
          </span>
          <CeldaEncaje encaje={encajeConDestino(fila.equipo)} cargando={estilos.cargando} />
          <CeldaEncajeEquipo encaje={encajeEquipo.para(fila.indice, perfil)} cargandoSitio={encajeEquipo.cargandoSitio} />
          <b className={`rank-mejora ${fila.mejora === null ? "" : fila.clara ? "clara" : fila.mejora > 0 ? "dudosa" : "negativa"}`}
            title={fila.mejora === null ? t("Sin titular con el que comparar") : fila.margen === null
              ? t("Muy pocos minutos para separar la mejora del ruido")
              : fila.clara ? tf("Mejora al titular por más que su margen (±{m})", { m: fila.margen }) : tf("Dentro del margen de los minutos (±{m}): no se distingue del titular", { m: fila.margen })}>
            {fila.mejora === null ? nivelDeFila(fila) : `${fila.mejora > 0 ? "+" : fila.mejora < 0 ? "−" : "±"}${Math.abs(fila.mejora)}`}
            <u>{fila.margen !== null ? `±${fila.margen}` : t("pocos min.")}</u>
          </b>
          {onSelectPlayer ? <ChevronRight size={14} className="rank-chevron" /> : <span />}
        </li>)}
      </ol> : <p className="rank-empty">{t("Ningún candidato pasa los filtros.")}</p>}
      <p className="rank-pie">{tf("Ordenados por cuánto mejoran al titular de {equipo}: la diferencia de índices al mismo nivel de liga (Opta). En verde, la que supera el margen de los minutos de los dos; en gris, la que todavía no se distingue de cero. Encaje: cuánto se parece el estilo de su club al de {equipo}; la otra columna, cuánto se parece a lo que {equipo} pide en el puesto.", { equipo: destino })}</p>
      <p className="rank-pie">{t("El encaje no ordena: con 252 jugadores que cambiaron de club entre 2025 y 2026, el parecido de estilo entre su club de origen y el de destino no predijo cómo rindieron al año siguiente. Sirve para decidir entre candidatos parecidos, no para ponerlos por delante.")}</p>
    </div>}

    {vista === "arquetipos" && (arquetipos.length > 0 ? <div className="rank-arq-grid">
      {arquetipos.map((ranking) => (
        <div key={ranking.arquetipo.id} className="rank-arq-card">
          <h3>{t(ranking.arquetipo.nombre)}</h3>
          <p>{t(ranking.arquetipo.resumen)}</p>
          <ol>
            {ranking.jugadores
              .filter((jugador) => pasaFiltros(jugador.indice) && (!mercadoActivo || pasaMercado(mercadoDe(jugador.indice), filtroMercado)))
              .slice(0, 10)
              .map((jugador, posicion) => (
                <li key={jugador.indice} onClick={(evento) => abrirDesdeLaFila(evento, jugador.indice)}
                  title={jugador.detalle.map((d) => `${t(d.etiqueta)}: P${d.percentil}`).join("\n")}>
                  <span className="rank-pos">{posicion + 1}</span>
                  <span className="rank-nombre">{nombreQueAbre(jugador.nombre, jugador.indice)}<small>{jugador.equipo}{Number.isFinite(jugador.edad) ? ` · ${jugador.edad}` : ""}</small></span>
                  <i className="rank-progreso" aria-hidden="true"><em style={{ width: `${Math.max(2, jugador.ajuste)}%` }} /></i>
                  <b>{jugador.ajuste}</b>
                </li>
              ))}
          </ol>
          <small className="rank-arq-metricas">
            {tf("Mide: {lista}.", { lista: ranking.disponibles.map((etiqueta) => t(etiqueta).toLowerCase()).join(", ") })}
          </small>
        </div>
      ))}
    </div> : <p className="rank-empty">
      {t("Esta posición no tiene arquetipos, o la base no trae las métricas de SkillCorner que necesitan. Carga datos de SkillCorner desde Conectar API para verlos.")}
    </p>)}
    {/* La misma firma que las hojas de diseño: en el PDF conviven páginas de
        las dos clases y no debería notarse cuál viene de dónde. */}
    <PieDeReporte asunto={`${t("Ranking")} · ${nombreDelPuesto}`} destinatario={destinatario} logo={logoDestinatario} />

  </section>;
}
