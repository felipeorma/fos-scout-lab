/**
 * Listas de seguimiento: los jugadores que se están siguiendo, con su nota.
 *
 * Funciones puras sobre un estado que la app guarda en el navegador y, con
 * el puente, en un archivo compartido entre computadores (iCloud Drive). Un
 * jugador se identifica por nombre y nacimiento, como en el resto de la
 * plataforma; puede estar en varias listas a la vez ("Laterales", "Para enero").
 *
 * Para sincronizar, cada cambio lleva su hora y cada borrado deja una marca
 * (`borrados`): al juntar dos copias gana lo más reciente, y un jugador quitado
 * en un computador no vuelve desde el otro.
 */

export type EntradaDeSeguimiento = {
  /** "Nombre|nacimiento". */
  clave: string;
  nombre: string;
  equipo: string;
  posicion: string;
  edad: string;
  ligas: string[];
  /** Con qué se le midió al añadirle: "Temporada 2026", "Media de 2025 + 2026". */
  periodo: string;
  /** Su índice entonces, para ver si se mueve. */
  indice: number | null;
  nota: string;
  lista: string;
  /** Cuándo se añadió (ms). */
  anadido: number;
  /** El último cambio (ms): nota, lista, medida. Sin él, cuenta `anadido`. */
  modificado?: number;
};

export type EstadoDeSeguimiento = {
  version: 1;
  listas: string[];
  entradas: EntradaDeSeguimiento[];
  /** Cuándo se quitó cada cosa: "e|lista|clave" un jugador de una lista, "l|lista" una lista. */
  borrados?: Record<string, number>;
  /** Cuándo se creó (o se renombró a ese nombre) cada lista. */
  listasDesde?: Record<string, number>;
};

export const LISTA_POR_DEFECTO = "Seguimiento";
export const ESTADO_VACIO: EstadoDeSeguimiento = { version: 1, listas: [LISTA_POR_DEFECTO], entradas: [] };

const limpio = (texto: string) => texto.trim().replace(/\s+/g, " ");
const marcaDeEntrada = (lista: string, clave: string) => `e|${lista}|${clave}`;
const marcaDeLista = (lista: string) => `l|${lista}`;
const cuando = (entrada: EntradaDeSeguimiento) => entrada.modificado ?? entrada.anadido;
/** Deja constancia de lo que se quita, para que al sincronizar no vuelva. */
function marcarBorrados(estado: EstadoDeSeguimiento, quitadas: EntradaDeSeguimiento[], ahora: number, listas: string[] = []): EstadoDeSeguimiento {
  if (!quitadas.length && !listas.length) return estado;
  const borrados = { ...estado.borrados };
  for (const e of quitadas) borrados[marcaDeEntrada(e.lista, e.clave)] = ahora;
  for (const lista of listas) borrados[marcaDeLista(lista)] = ahora;
  return { ...estado, borrados };
}
const conLista = (estado: EstadoDeSeguimiento, lista: string, ahora: number): EstadoDeSeguimiento => (estado.listas.includes(lista)
  ? estado
  : { ...estado, listas: [...estado.listas, lista], listasDesde: { ...estado.listasDesde, [lista]: ahora } });

/** Añade (o actualiza, si ya está en esa lista) a un jugador. Conserva su nota y cuándo se añadió. */
export function seguir(estado: EstadoDeSeguimiento, entrada: Omit<EntradaDeSeguimiento, "nota" | "anadido" | "lista"> & { lista?: string; nota?: string }, ahora = Date.now()): EstadoDeSeguimiento {
  const lista = limpio(entrada.lista ?? LISTA_POR_DEFECTO) || LISTA_POR_DEFECTO;
  const previa = estado.entradas.find((e) => e.clave === entrada.clave && e.lista === lista);
  const nueva: EntradaDeSeguimiento = { ...entrada, lista, nota: entrada.nota ?? previa?.nota ?? "", anadido: previa?.anadido ?? ahora, modificado: ahora };
  const conElla = conLista(estado, lista, ahora);
  return { ...conElla, entradas: previa ? conElla.entradas.map((e) => (e === previa ? nueva : e)) : [...conElla.entradas, nueva] };
}

/** Lo quita de una lista, o de todas si no se dice cuál. */
export function dejarDeSeguir(estado: EstadoDeSeguimiento, clave: string, lista?: string, ahora = Date.now()): EstadoDeSeguimiento {
  const quitar = (e: EntradaDeSeguimiento) => e.clave === clave && (lista === undefined || e.lista === lista);
  return marcarBorrados({ ...estado, entradas: estado.entradas.filter((e) => !quitar(e)) }, estado.entradas.filter(quitar), ahora);
}

export const sigue = (estado: EstadoDeSeguimiento, clave: string) => estado.entradas.some((e) => e.clave === clave);

/**
 * Deshace un quitar: vuelve a poner a esos jugadores en su lista, con su nota
 * y su fecha de alta. Cuentan como cambiados ahora, después de la marca de
 * borrado, así que al sincronizar vuelven también en los otros computadores.
 * Si alguno ya volvió a esa lista entre medio, se queda el que hay.
 */
export function devolver(estado: EstadoDeSeguimiento, quitadas: EntradaDeSeguimiento[], ahora = Date.now()): EstadoDeSeguimiento {
  let siguiente = estado;
  for (const entrada of quitadas) {
    if (siguiente.entradas.some((e) => e.clave === entrada.clave && e.lista === entrada.lista)) continue;
    const conElla = conLista(siguiente, entrada.lista, ahora);
    siguiente = { ...conElla, entradas: [...conElla.entradas, { ...entrada, modificado: ahora }] };
  }
  return siguiente;
}

export function anotar(estado: EstadoDeSeguimiento, clave: string, lista: string, nota: string, ahora = Date.now()): EstadoDeSeguimiento {
  return { ...estado, entradas: estado.entradas.map((e) => (e.clave === clave && e.lista === lista ? { ...e, nota, modificado: ahora } : e)) };
}

/** Lo pasa a otra lista; si ya estaba allí, se queda la entrada de allí con la nota más larga. */
export function mover(estado: EstadoDeSeguimiento, clave: string, de: string, a: string, ahora = Date.now()): EstadoDeSeguimiento {
  const destino = limpio(a);
  if (!destino || destino === de) return estado;
  const origen = estado.entradas.find((e) => e.clave === clave && e.lista === de);
  if (!origen) return estado;
  const yaEsta = estado.entradas.find((e) => e.clave === clave && e.lista === destino);
  const sinOrigen = estado.entradas.filter((e) => e !== origen);
  const entradas = yaEsta
    ? sinOrigen.map((e) => (e === yaEsta && origen.nota.length > yaEsta.nota.length ? { ...yaEsta, nota: origen.nota, modificado: ahora } : e))
    : [...sinOrigen, { ...origen, lista: destino, modificado: ahora }];
  return marcarBorrados({ ...conLista(estado, destino, ahora), entradas }, [origen], ahora);
}

export function crearLista(estado: EstadoDeSeguimiento, nombre: string, ahora = Date.now()): EstadoDeSeguimiento {
  const lista = limpio(nombre);
  return !lista ? estado : conLista(estado, lista, ahora);
}

export function renombrarLista(estado: EstadoDeSeguimiento, de: string, a: string, ahora = Date.now()): EstadoDeSeguimiento {
  const nombre = limpio(a);
  if (!nombre || nombre === de || !estado.listas.includes(de)) return estado;
  // Si el nombre nuevo ya existe, se juntan.
  let siguiente: EstadoDeSeguimiento = estado.listas.includes(nombre)
    ? estado
    : { ...estado, listas: estado.listas.map((l) => (l === de ? nombre : l)), listasDesde: { ...estado.listasDesde, [nombre]: ahora } };
  for (const entrada of estado.entradas.filter((e) => e.lista === de)) siguiente = mover(siguiente, entrada.clave, de, nombre, ahora);
  return marcarBorrados({ ...siguiente, listas: siguiente.listas.filter((l) => l !== de || l === nombre) }, [], ahora, [de]);
}

/** Borra una lista y lo que tenga dentro. La por defecto no se borra: se vacía. */
export function borrarLista(estado: EstadoDeSeguimiento, lista: string, ahora = Date.now()): EstadoDeSeguimiento {
  const entradas = estado.entradas.filter((e) => e.lista !== lista);
  const listas = lista === LISTA_POR_DEFECTO ? estado.listas : estado.listas.filter((l) => l !== lista);
  return marcarBorrados({ ...estado, listas, entradas }, estado.entradas.filter((e) => e.lista === lista), ahora, lista === LISTA_POR_DEFECTO ? [] : [lista]);
}

/**
 * Lee un estado guardado o importado sin fiarse de él: lo que no tenga forma
 * de entrada se descarta. Devuelve null si no es una copia de seguimiento.
 */
export function leerEstado(valor: unknown): EstadoDeSeguimiento | null {
  if (!valor || typeof valor !== "object") return null;
  const bruto = valor as { listas?: unknown; entradas?: unknown };
  if (!Array.isArray(bruto.entradas)) return null;
  const texto = (v: unknown) => (typeof v === "string" ? v : "");
  const entradas: EntradaDeSeguimiento[] = bruto.entradas.flatMap((e) => {
    if (!e || typeof e !== "object") return [];
    const x = e as Record<string, unknown>;
    if (!texto(x.clave) || !texto(x.nombre)) return [];
    return [{
      clave: texto(x.clave), nombre: texto(x.nombre), equipo: texto(x.equipo), posicion: texto(x.posicion), edad: texto(x.edad),
      ligas: Array.isArray(x.ligas) ? x.ligas.filter((l): l is string => typeof l === "string") : [],
      periodo: texto(x.periodo), indice: typeof x.indice === "number" && Number.isFinite(x.indice) ? x.indice : null,
      nota: texto(x.nota), lista: limpio(texto(x.lista)) || LISTA_POR_DEFECTO,
      anadido: typeof x.anadido === "number" && Number.isFinite(x.anadido) ? x.anadido : 0,
      ...(typeof x.modificado === "number" && Number.isFinite(x.modificado) ? { modificado: x.modificado } : {}),
    }];
  });
  const horas = (valor: unknown) => Object.fromEntries(Object.entries(valor && typeof valor === "object" ? valor as Record<string, unknown> : {})
    .filter((par): par is [string, number] => typeof par[1] === "number" && Number.isFinite(par[1])));
  const extra = valor as { borrados?: unknown; listasDesde?: unknown };
  const listas = [...new Set([
    LISTA_POR_DEFECTO,
    ...(Array.isArray(bruto.listas) ? bruto.listas.filter((l): l is string => typeof l === "string").map(limpio).filter(Boolean) : []),
    ...entradas.map((e) => e.lista),
  ])];
  const borrados = horas(extra.borrados);
  const listasDesde = horas(extra.listasDesde);
  return {
    version: 1, listas, entradas,
    ...(Object.keys(borrados).length ? { borrados } : {}),
    ...(Object.keys(listasDesde).length ? { listasDesde } : {}),
  };
}

/**
 * Junta dos copias del mismo seguimiento —la de este computador y la
 * compartida— sin perder cambios de ninguna: de cada jugador en cada lista
 * gana la versión más reciente; lo quitado después de su último cambio no
 * vuelve; una lista borrada después de crearse y de su último movimiento,
 * tampoco. Conmutativa: da lo mismo cuál se pase primero (salvo el orden de
 * las listas, que respeta el de `a`).
 */
export function sincronizar(a: EstadoDeSeguimiento, b: EstadoDeSeguimiento): EstadoDeSeguimiento {
  const borrados: Record<string, number> = { ...a.borrados };
  for (const [marca, hora] of Object.entries(b.borrados ?? {})) borrados[marca] = Math.max(borrados[marca] ?? 0, hora);
  const listasDesde: Record<string, number> = { ...a.listasDesde };
  for (const [lista, hora] of Object.entries(b.listasDesde ?? {})) listasDesde[lista] = Math.max(listasDesde[lista] ?? 0, hora);

  const porMarca = new Map<string, EntradaDeSeguimiento>();
  for (const entrada of [...a.entradas, ...b.entradas]) {
    const marca = marcaDeEntrada(entrada.lista, entrada.clave);
    const otra = porMarca.get(marca);
    if (!otra || cuando(entrada) > cuando(otra)) porMarca.set(marca, entrada);
  }
  const entradas = [...porMarca.entries()].filter(([marca, e]) => (borrados[marca] ?? -1) < cuando(e)).map(([, e]) => e);

  // Una lista sigue si se tocó después de borrarla: se creó otra vez o le entró alguien.
  const ultimaVez = (lista: string) => Math.max(listasDesde[lista] ?? 0, ...entradas.filter((e) => e.lista === lista).map(cuando));
  const listas = [...new Set([LISTA_POR_DEFECTO, ...a.listas, ...b.listas, ...entradas.map((e) => e.lista)])]
    .filter((lista) => lista === LISTA_POR_DEFECTO || (borrados[marcaDeLista(lista)] ?? -1) < ultimaVez(lista));
  const vivas = new Set(listas);
  return {
    version: 1,
    listas,
    entradas: entradas.filter((e) => vivas.has(e.lista)),
    ...(Object.keys(borrados).length ? { borrados } : {}),
    ...(Object.keys(listasDesde).length ? { listasDesde } : {}),
  };
}

/** Si dos copias dicen lo mismo (para no reescribir el archivo compartido sin motivo). */
export function mismoSeguimiento(a: EstadoDeSeguimiento, b: EstadoDeSeguimiento) {
  const canonico = (estado: EstadoDeSeguimiento) => {
    const limpio = sincronizar(estado, estado);
    const ordenado = (horas: Record<string, number> = {}) => Object.keys(horas).sort().map((clave) => [clave, horas[clave]]);
    return JSON.stringify([
      limpio.listas,
      [...limpio.entradas].sort((x, y) => marcaDeEntrada(x.lista, x.clave).localeCompare(marcaDeEntrada(y.lista, y.clave))),
      ordenado(limpio.borrados), ordenado(limpio.listasDesde),
    ]);
  };
  return canonico(a) === canonico(b);
}

/** Junta una copia importada con lo que ya hay: lo de la copia manda en notas vacías, nunca borra. */
export function juntar(actual: EstadoDeSeguimiento, importado: EstadoDeSeguimiento): EstadoDeSeguimiento {
  let siguiente: EstadoDeSeguimiento = { ...actual, listas: [...new Set([...actual.listas, ...importado.listas])] };
  for (const entrada of importado.entradas) {
    const previa = siguiente.entradas.find((e) => e.clave === entrada.clave && e.lista === entrada.lista);
    if (!previa) siguiente = { ...siguiente, entradas: [...siguiente.entradas, entrada] };
    else if (!previa.nota && entrada.nota) siguiente = anotar(siguiente, entrada.clave, entrada.lista, entrada.nota);
  }
  return siguiente;
}
