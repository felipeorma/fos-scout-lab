import assert from "node:assert/strict";
import test from "node:test";
import { repartirEnFilas } from "../lib/overlap.ts";

test("los marcadores lejanos comparten fila", () => {
  const r = repartirEnFilas([{ percentil: 10 }, { percentil: 40 }, { percentil: 90 }], 7);
  assert.deepEqual(r.map((x) => x.fila), [0, 0, 0]);
});

test("los que chocan se apilan sin tapar a nadie", () => {
  const r = repartirEnFilas([{ percentil: 50 }, { percentil: 52 }, { percentil: 55 }, { percentil: 80 }], 7);
  assert.deepEqual(r.map((x) => x.fila), [0, 1, 2, 0]);
  for (const a of r) for (const b of r) if (a !== b && a.fila === b.fila) assert.ok(Math.abs(a.percentil - b.percentil) >= 7);
});

test("no depende del orden de entrada y no modifica la lista", () => {
  const entrada = [{ percentil: 55 }, { percentil: 50 }];
  const r = repartirEnFilas(entrada, 7);
  assert.deepEqual(r.map((x) => x.percentil), [50, 55]);
  assert.equal(entrada[0].percentil, 55);
});
