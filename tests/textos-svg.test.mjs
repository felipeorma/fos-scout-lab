import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Los textos de los gráficos SVG van en unidades del dibujo (un viewBox de
 * 100 en una tarjeta de 400 px multiplica cada unidad por cuatro). Una subida
 * general del tamaño mínimo de letra los dejó enormes y montados; esto exige
 * que la última regla de cada uno siga en su medida de dibujo.
 */
const css = [readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"),
  ...readdirSync(new URL("../app/estilos/", import.meta.url)).sort().map((f) => readFileSync(new URL(`../app/estilos/${f}`, import.meta.url), "utf8"))].join("\n");

const MEDIDAS = {
  "once-nombre": 7, "once-club": 5.5, "once-sigla-vacia": 7, "once-sin": 5.5,
  "snap-celda-texto": 3.2, "snap-puesto-pct": 2.9, "snap-puesto-codigo": 2.7, "snap-zona-pct": 3.4,
  "snap-roles-fase": 6.2, "snap-roles-p": 5.6, "snap-roles-nombre": 5.2, "snap-roles-parte": 4.6,
  "choque-cifra": 5.6, "area-parado-pct": 3.2, "area-parado-zona": 2.8,
};

test("los textos de los gráficos SVG conservan su medida de dibujo", () => {
  for (const [clase, medida] of Object.entries(MEDIDAS)) {
    // La última regla cuyo selector acaba en la clase (sin modificadores) y fija font-size.
    const reglas = [...css.matchAll(new RegExp(`(?:^|[}\\s,])((?:\\.app-shell\\[data-tema\\] )?\\.${clase})\\s*\\{([^}]*)\\}`, "gm"))]
      .map((m) => m[2].match(/font-size:\s*([\d.]+)px/)).filter(Boolean);
    assert.ok(reglas.length, `sin regla para .${clase}`);
    assert.equal(Number(reglas.at(-1)[1]), medida, `.${clase}`);
  }
});
