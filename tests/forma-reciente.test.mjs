import assert from "node:assert/strict";
import test from "node:test";
import { compararForma, filaConLaForma, formaFrenteAlRival, indicesDeLaForma, nivelDelRival } from "../lib/formaReciente.ts";
import { PUNTOS_POR_XGD } from "../lib/fuerzaDelClub.ts";

test("la fila de la forma sustituye las métricas y deja vacías las que no hay por partido", () => {
  const original = { Player: "Adam Pearlman", "Minutes played": 2552, "Pass OBV (SB)": 0.24, "PAdj tackles interceptions (SB)": 3.1, "PSV-99 (SC)": 30.3 };
  const reciente = filaConLaForma(original, { "Pass OBV (SB)": 0.21 });
  assert.equal(reciente["Pass OBV (SB)"], 0.21);
  assert.equal(reciente["PAdj tackles interceptions (SB)"], "");
  assert.equal(reciente["PSV-99 (SC)"], "");
  // Lo que no es una métrica (nombre, minutos) se queda como estaba.
  assert.equal(reciente.Player, "Adam Pearlman");
  assert.equal(reciente["Minutes played"], 2552);
  assert.equal(original["Pass OBV (SB)"], 0.24);
});

test("compara métrica a métrica, de lo que más sube a lo que más baja, y cuenta las que faltan", () => {
  const m = (key, percentile, value = 1) => ({ key, label: key, value, percentile, group: 1 });
  const { cambios, sinDato } = compararForma(
    [m("a", 50), m("b", 80), m("c", 30), m("d", 60)],
    [m("a", 70), m("b", 60), m("c", 30), m("d", 0, Number.NaN)],
  );
  assert.deepEqual(cambios.map((c) => [c.key, c.cambio]), [["a", 20], ["c", 0], ["b", -20]]);
  assert.equal(sinDato, 1);
});

test("frente al rival: compara sus rivales con un calendario normal y devuelve los puntos al índice", () => {
  const liga = new Map([
    ["Cavalry FC", { xgd: 0.9, puesto: 1, equipos: 4 }],
    ["Forge FC", { xgd: 0.5, puesto: 2, equipos: 4 }],
    ["Atlético Ottawa", { xgd: -0.6, puesto: 3, equipos: 4 }],
    ["Inter Toronto FC", { xgd: -0.8, puesto: 4, equipos: 4 }],
  ]);
  // El rival normal de Cavalry es la media de los otros tres: −0,3.
  const forma = formaFrenteAlRival([
    { rival: "Forge FC", minutos: 90 },
    { rival: "Atletico Ottawa", minutos: 90 }, // sin tilde: se encuentra igual
    { rival: "Un equipo de copa", minutos: 90 },
  ], liga, "Cavalry FC");
  assert.equal(forma.conDato, 2);
  assert.equal(forma.rivales[2], null);
  assert.ok(Math.abs(forma.base - -0.3) < 1e-9);
  assert.ok(Math.abs(forma.media - -0.05) < 1e-9);
  // Rivales más duros que lo normal: el índice se ajusta hacia arriba.
  assert.ok(Math.abs(forma.ajuste - PUNTOS_POR_XGD * 0.25) < 1e-9);
  // Los minutos pesan: 10′ ante el líder cuentan poco.
  const corta = formaFrenteAlRival([{ rival: "Forge FC", minutos: 10 }, { rival: "Inter Toronto FC", minutos: 90 }], liga, "Cavalry FC");
  assert.ok(Math.abs(corta.media - (0.5 * 10 - 0.8 * 90) / 100) < 1e-9);
  assert.equal(formaFrenteAlRival([{ rival: "Nadie", minutos: 90 }], liga, "Cavalry FC"), null);
});

test("nivel del rival por tercios de la tabla, e índices sobre las mismas métricas", () => {
  assert.deepEqual([1, 3, 4, 5, 6, 8].map((puesto) => nivelDelRival({ xgd: 0, puesto, equipos: 8 })), ["duro", "duro", "medio", "medio", "flojo", "flojo"]);
  assert.deepEqual(indicesDeLaForma([{ reciente: 60, temporada: 50 }, { reciente: 40, temporada: 50 }, { reciente: 80, temporada: 65 }]), { reciente: 60, temporada: 55 });
  assert.equal(indicesDeLaForma([]), null);
});
