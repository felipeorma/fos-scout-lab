import assert from "node:assert/strict";
import test from "node:test";
import { avisoDeContrato, leerFechaDeContrato } from "../lib/contrato.ts";

test("lee las fechas de contrato en los formatos de Transfermarkt y de las bases", () => {
  const dia = (fecha) => fecha && [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()].join("-");
  assert.equal(dia(leerFechaDeContrato("30/11/2026")), "2026-11-30");
  assert.equal(dia(leerFechaDeContrato("2027-06-30")), "2027-6-30");
  assert.equal(dia(leerFechaDeContrato("30.06.2027")), "2027-6-30");
  assert.equal(dia(leerFechaDeContrato("Jun 30, 2027")), "2027-6-30");
  assert.equal(dia(leerFechaDeContrato("30 de junio de 2027")), "2027-6-30");
  assert.equal(leerFechaDeContrato("—"), null);
  assert.equal(leerFechaDeContrato("31/02/2027"), null);
});

test("avisa si el contrato terminó o acaba en seis meses o menos", () => {
  const hoy = new Date(2026, 11, 1);
  assert.deepEqual(avisoDeContrato("30/11/2026", hoy), { tipo: "terminado" });
  assert.deepEqual(avisoDeContrato("01/12/2026", hoy), { tipo: "pronto", meses: 0 });
  assert.deepEqual(avisoDeContrato("30/06/2027", hoy), { tipo: "pronto", meses: 6 });
  assert.equal(avisoDeContrato("31/12/2027", hoy), null);
  assert.equal(avisoDeContrato("", hoy), null);
});
