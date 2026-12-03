import assert from "node:assert/strict";
import test from "node:test";
import { ESTADO_VACIO, LISTA_POR_DEFECTO, anotar, borrarLista, crearLista, dejarDeSeguir, devolver, juntar, leerEstado, mismoSeguimiento, mover, renombrarLista, seguir, sigue, sincronizar } from "../lib/seguimiento.ts";

const jugador = (nombre, extra = {}) => ({
  clave: `${nombre}|2005-04-05`, nombre, equipo: "Cavalry FC", posicion: "Lateral", edad: "21", ligas: ["CPL"],
  periodo: "Temporada 2026", indice: 58, ...extra,
});

test("seguir añade a la lista por defecto, y volver a seguir actualiza sin perder la nota", () => {
  let estado = seguir(ESTADO_VACIO, jugador("Adam Pearlman"), 1000);
  assert.equal(estado.entradas.length, 1);
  assert.equal(estado.entradas[0].lista, LISTA_POR_DEFECTO);
  estado = anotar(estado, "Adam Pearlman|2005-04-05", LISTA_POR_DEFECTO, "Lateral que crea; poco volumen defensivo.");
  estado = seguir(estado, jugador("Adam Pearlman", { indice: 61, periodo: "Media de 2025 + 2026" }), 5000);
  assert.equal(estado.entradas.length, 1);
  assert.equal(estado.entradas[0].indice, 61);
  assert.equal(estado.entradas[0].nota, "Lateral que crea; poco volumen defensivo.");
  assert.equal(estado.entradas[0].anadido, 1000);
  assert.ok(sigue(estado, "Adam Pearlman|2005-04-05"));
});

test("un jugador puede estar en dos listas, y dejar de seguir sin lista lo quita de todas", () => {
  let estado = seguir(ESTADO_VACIO, jugador("Theo Vorenkamp"));
  estado = seguir(estado, { ...jugador("Theo Vorenkamp"), lista: "Para enero" });
  assert.equal(estado.entradas.length, 2);
  assert.deepEqual(estado.listas, [LISTA_POR_DEFECTO, "Para enero"]);
  assert.equal(dejarDeSeguir(estado, "Theo Vorenkamp|2005-04-05", "Para enero").entradas.length, 1);
  assert.equal(dejarDeSeguir(estado, "Theo Vorenkamp|2005-04-05").entradas.length, 0);
});

test("mover, crear, renombrar y borrar listas", () => {
  let estado = seguir(ESTADO_VACIO, jugador("A"));
  estado = crearLista(estado, "  Laterales  ");
  assert.ok(estado.listas.includes("Laterales"));
  estado = mover(estado, "A|2005-04-05", LISTA_POR_DEFECTO, "Laterales");
  assert.equal(estado.entradas[0].lista, "Laterales");
  estado = renombrarLista(estado, "Laterales", "Laterales derechos");
  assert.ok(!estado.listas.includes("Laterales"));
  assert.equal(estado.entradas[0].lista, "Laterales derechos");
  estado = borrarLista(estado, "Laterales derechos");
  assert.equal(estado.entradas.length, 0);
  // La por defecto se vacía, no se borra.
  estado = borrarLista(seguir(estado, jugador("B")), LISTA_POR_DEFECTO);
  assert.ok(estado.listas.includes(LISTA_POR_DEFECTO));
  assert.equal(estado.entradas.length, 0);
});

test("leer una copia descarta lo que no tiene forma, e importar nunca borra", () => {
  assert.equal(leerEstado("hola"), null);
  assert.equal(leerEstado({ listas: [] }), null);
  const copia = leerEstado({ listas: ["Para enero"], entradas: [{ clave: "X|1", nombre: "X", lista: "Para enero", nota: "ver en vídeo" }, { nada: 1 }, null] });
  assert.equal(copia.entradas.length, 1);
  assert.deepEqual(copia.listas, [LISTA_POR_DEFECTO, "Para enero"]);
  const actual = seguir(ESTADO_VACIO, jugador("Y"));
  const junto = juntar(actual, copia);
  assert.equal(junto.entradas.length, 2);
  assert.equal(junto.entradas.find((e) => e.clave === "X|1").nota, "ver en vídeo");
});

test("sincronizar dos computadores: gana lo más reciente y lo quitado no vuelve", () => {
  // Los dos parten de la misma copia.
  const comun = seguir(seguir(ESTADO_VACIO, jugador("A"), 100), jugador("B"), 100);
  // En la oficina se anota a A y se quita a B; en casa se añade a C y se anota a A antes.
  let oficina = anotar(comun, "A|2005-04-05", LISTA_POR_DEFECTO, "nota de la oficina", 300);
  oficina = dejarDeSeguir(oficina, "B|2005-04-05", undefined, 310);
  let casa = anotar(comun, "A|2005-04-05", LISTA_POR_DEFECTO, "nota de casa", 200);
  casa = seguir(casa, jugador("C"), 250);
  const junto = sincronizar(oficina, casa);
  assert.deepEqual(junto.entradas.map((e) => e.nombre).sort(), ["A", "C"]);
  assert.equal(junto.entradas.find((e) => e.nombre === "A").nota, "nota de la oficina");
  // Da lo mismo el orden, y volver a juntar no cambia nada.
  assert.ok(mismoSeguimiento(junto, sincronizar(casa, oficina)));
  assert.ok(mismoSeguimiento(sincronizar(junto, casa), junto));
  // Seguirle otra vez después de quitarle sí cuenta.
  const deNuevo = sincronizar(junto, seguir(casa, jugador("B"), 400));
  assert.ok(sigue(deNuevo, "B|2005-04-05"));
});

test("sincronizar listas: borrar, renombrar y mover viajan; una lista tocada después de borrarla vuelve", () => {
  let base = seguir(ESTADO_VACIO, { ...jugador("A"), lista: "Laterales" }, 100);
  base = seguir(base, { ...jugador("B"), lista: "Para enero" }, 100);
  const renombrada = renombrarLista(base, "Laterales", "Laterales derechos", 200);
  const borrada = borrarLista(base, "Para enero", 210);
  const junto = sincronizar(renombrada, borrada);
  assert.deepEqual(junto.listas, [LISTA_POR_DEFECTO, "Laterales derechos"]);
  assert.deepEqual(junto.entradas.map((e) => `${e.lista}:${e.nombre}`), ["Laterales derechos:A"]);
  // Alguien añadió a «Para enero» después de que la borraran en el otro: vuelve, solo con lo nuevo.
  const tarde = seguir(base, { ...jugador("C"), lista: "Para enero" }, 300);
  const conTarde = sincronizar(junto, tarde);
  assert.ok(conTarde.listas.includes("Para enero"));
  assert.deepEqual(conTarde.entradas.filter((e) => e.lista === "Para enero").map((e) => e.nombre), ["C"]);
  // Mover deja marca en el origen: el otro computador no lo duplica.
  const movido = mover(base, "A|2005-04-05", "Laterales", LISTA_POR_DEFECTO, 400);
  assert.deepEqual(sincronizar(base, movido).entradas.filter((e) => e.nombre === "A").map((e) => e.lista), [LISTA_POR_DEFECTO]);
  // Las marcas se leen de vuelta desde el archivo.
  assert.deepEqual(leerEstado(JSON.parse(JSON.stringify(junto))).borrados, junto.borrados);
});

test("deshacer un quitar devuelve al jugador con su nota, también al sincronizar con el otro computador", () => {
  let estado = seguir(ESTADO_VACIO, { ...jugador("D"), lista: "Para enero" }, 100);
  estado = anotar(estado, "D|2005-04-05", "Para enero", "ver los duelos", 150);
  const otro = estado;
  const sinEl = dejarDeSeguir(estado, "D|2005-04-05", "Para enero", 200);
  const quitado = estado.entradas.filter((e) => e.clave === "D|2005-04-05");
  // Mientras tanto se borró la lista: vuelve con él.
  const devuelto = devolver(borrarLista(sinEl, "Para enero", 210), quitado, 220);
  assert.equal(devuelto.entradas.length, 1);
  assert.equal(devuelto.entradas[0].nota, "ver los duelos");
  assert.equal(devuelto.entradas[0].anadido, 100);
  assert.ok(devuelto.listas.includes("Para enero"));
  // El otro computador aún lo tenía y vio el borrado: al juntar, gana el deshacer.
  assert.ok(sigue(sincronizar(devuelto, dejarDeSeguir(otro, "D|2005-04-05", "Para enero", 200)), "D|2005-04-05"));
  // Si ya estaba otra vez en esa lista, no se duplica.
  assert.equal(devolver(devuelto, quitado, 300).entradas.length, 1);
});
