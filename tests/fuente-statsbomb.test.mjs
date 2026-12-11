import assert from "node:assert/strict";
import test from "node:test";
import { fuenteStatsbomb, fuentesStatsbomb, juntarEventos } from "../lib/snapshot.ts";

/**
 * De qué competición y temporada sale la ficha ampliada. Antes era la primera
 * de la lista —la temporada más vieja— y con el club actual: a quien cambió
 * de equipo no se le encontraba ningún partido.
 */
const fuentes = "StatsBomb · Canadian Premier League 2025, SkillCorner · Canadian Premier League 2025, StatsBomb · USL Championship 2026";

test("sin temporada pedida, la más reciente", () => {
  assert.deepEqual(fuenteStatsbomb(fuentes), { liga: "USL Championship", temporada: "2026" });
});

test("con temporada pedida, esa", () => {
  assert.deepEqual(fuenteStatsbomb(fuentes, "2025"), { liga: "Canadian Premier League", temporada: "2025" });
  assert.deepEqual(fuenteStatsbomb(fuentes, "2019"), { liga: "USL Championship", temporada: "2026" }, "si no la tiene, la más reciente");
});

test("temporadas de año cruzado y sin StatsBomb", () => {
  assert.deepEqual(fuenteStatsbomb("StatsBomb · Eerste Divisie 2025/2026, StatsBomb · Eerste Divisie 2026/2027"), { liga: "Eerste Divisie", temporada: "2026/2027" });
  assert.equal(fuenteStatsbomb("Search results (3)"), null);
});

test("varias temporadas: las que tienen StatsBomb, de la más vieja a la más reciente", () => {
  // Así llega la fila de la media de 2025 y 2026: la más reciente primero.
  const media = "StatsBomb · USL Championship 2026, SkillCorner · Canadian Premier League 2025, StatsBomb · Canadian Premier League 2025";
  assert.deepEqual(fuentesStatsbomb(media, ["2026", "2025"]), [
    { liga: "Canadian Premier League", temporada: "2025" },
    { liga: "USL Championship", temporada: "2026" },
  ]);
  assert.deepEqual(fuentesStatsbomb(media, ["2024", "2026"]), [{ liga: "USL Championship", temporada: "2026" }], "sin caer en otra temporada");
  assert.deepEqual(fuentesStatsbomb("liga-uno.csv", ["2026"]), []);
});

test("los eventos de dos temporadas se suman y el dorsal es el de la última", () => {
  const e2025 = { jugador: "A", partidos: 20, partidosEquipo: 28, dorsal: 8, posiciones: { LCM: 900, CDM: 300 }, eventos: [{ t: "Pass" }] };
  const e2026 = { jugador: "A", partidos: 25, partidosEquipo: 28, dorsal: 10, posiciones: { CDM: 1500 }, eventos: [{ t: "Shot" }, { t: "Pass" }] };
  const juntos = juntarEventos([e2025, e2026]);
  assert.equal(juntos.partidos, 45);
  assert.equal(juntos.partidosEquipo, 56);
  assert.equal(juntos.dorsal, 10);
  assert.deepEqual(Object.entries(juntos.posiciones), [["CDM", 1800], ["LCM", 900]], "de más a menos minutos");
  assert.equal(juntos.eventos.length, 3);
  assert.equal(juntarEventos([e2025, { ...e2026, dorsal: null }]).dorsal, 8, "sin dorsal en la última, el de antes");
});
