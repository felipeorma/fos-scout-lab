import { test } from "node:test";
import assert from "node:assert/strict";
import { columnasDelDesglose } from "../lib/columnasDelDesglose.ts";

test("un grupo de una métrica no se queda solo en su columna: se apila con el siguiente", () => {
  // Creación 1 · Pase 4 · Defensa 4 (Kass Kawo): antes tres columnas, la primera con una barra.
  assert.deepEqual(columnasDelDesglose([1, 4, 4]), [[0, 1], [2]]);
  const enMedio = columnasDelDesglose([4, 1, 4]);
  assert.equal(enMedio.length, 2);
  assert.equal(enMedio.find((columna) => columna.includes(1)).length, 2);
});

test("dos grupos pequeños comparten columna sin alargar el desglose", () => {
  assert.deepEqual(columnasDelDesglose([1, 1, 4, 4]), [[0, 1], [2], [3]]);
});

test("grupos parejos: una columna cada uno", () => {
  assert.deepEqual(columnasDelDesglose([4, 4, 4]), [[0], [1], [2]]);
  assert.deepEqual(columnasDelDesglose([3, 3, 4, 2]), [[0], [1], [2], [3]]);
  assert.deepEqual(columnasDelDesglose([4, 4]), [[0], [1]]);
});

test("un grupo solo, una columna; nunca más de cuatro", () => {
  assert.deepEqual(columnasDelDesglose([3]), [[0]]);
  assert.ok(columnasDelDesglose([4, 4, 4, 4, 4, 4]).length <= 4);
  assert.deepEqual(columnasDelDesglose([4, 4, 4, 4, 4, 4]).flat(), [0, 1, 2, 3, 4, 5]);
});
