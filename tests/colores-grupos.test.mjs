import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SIMILARITY_METRIC_GROUPS } from "../lib/similarityMetricGroups.ts";

/*
 * El color del radar lo da el conjunto de métricas, no el tema. Seis conjuntos,
 * seis colores distintos y aprobados; ningún tema de la hoja los sustituye.
 */
const APROBADOS = { finishing: "#e95b3f", creating: "#d7a62c", passing: "#b5577f", defending: "#3f72d9", goalkeeper: "#8b5cf6", physical: "#12c48b" };

test("cada conjunto de métricas conserva su color aprobado", () => {
  assert.equal(SIMILARITY_METRIC_GROUPS.length, 6);
  for (const g of SIMILARITY_METRIC_GROUPS) assert.equal(g.color.toLowerCase(), APROBADOS[g.id], g.id);
});

test("los seis colores son distintos entre sí", () => {
  assert.equal(new Set(SIMILARITY_METRIC_GROUPS.map((g) => g.color.toLowerCase())).size, 6);
});

test("ningún tema ni pantalla reescribe los colores de grupo", () => {
  for (const ruta of ["../app/reportTheme.ts", "../app/ScoutStudio.tsx", "../app/SimilarityStudio.tsx", "../app/AparienciaPanel.tsx", "../lib/temaPersonalizado.ts"]) {
    const codigo = readFileSync(new URL(ruta, import.meta.url), "utf8");
    assert.ok(!/SIMILARITY_METRIC_GROUPS\s*(\[[^\]]*\])?\s*\.[a-z]+\s*=[^=]/.test(codigo) && !/aplicarPaletaDeGrupos|gruposDeTema/.test(codigo), `${ruta} toca los colores de grupo`);
  }
});
