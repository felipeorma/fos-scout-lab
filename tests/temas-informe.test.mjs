import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/*
 * Contraste de los temas de la hoja de reporte. Lee los temas del código
 * (reportTheme.ts) sin compilar: cada tema es una línea con name, paper,
 * ink, muted y accent. Exige que la tinta y el gris se lean sobre el papel
 * (WCAG AA) y que el acento se distinga del papel (3:1, el mínimo para
 * elementos gráficos).
 */
const fuente = readFileSync(new URL("../app/reportTheme.ts", import.meta.url), "utf8");

const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const campo = (linea, k) => linea.match(new RegExp(`\\b${k}: "(#[0-9a-fA-F]{6})"`))?.[1];

const temas = fuente.split("\n").filter((l) => /name: "/.test(l) && /paper: "#/.test(l)).map((l) => ({
  name: l.match(/name: "([^"]+)"/)[1], paper: campo(l, "paper"), ink: campo(l, "ink"), muted: campo(l, "muted"), accent: campo(l, "accent"),
}));

test("hay temas que comprobar", () => assert.ok(temas.length >= 18, `solo ${temas.length}`));

for (const t of temas) {
  test(`tema ${t.name}: tinta, gris y acento se leen sobre el papel`, () => {
    assert.ok(contraste(t.ink, t.paper) >= 7, `tinta ${contraste(t.ink, t.paper).toFixed(2)}`);
    assert.ok(contraste(t.muted, t.paper) >= 4.5, `gris ${contraste(t.muted, t.paper).toFixed(2)}`);
    assert.ok(contraste(t.accent, t.paper) >= 3, `acento ${contraste(t.accent, t.paper).toFixed(2)}`);
  });
}

/*
 * La etiqueta de posición de la ficha va en texto sobre el acento y sale en
 * todos los PDF. Con el rojo de Cavalry (#ff3b30) quedaba a 3,5:1; ahora el
 * tema da, además de la tinta, el acento oscurecido lo justo para ella.
 */
test("la etiqueta sobre el acento se lee en todos los temas", async () => {
  const { REPORT_THEMES, reportThemeStyle } = await import("../app/reportTheme.ts");
  for (const tema of REPORT_THEMES) {
    const estilo = reportThemeStyle(tema);
    const tinta = estilo["--report-on-accent"], fondo = estilo["--report-accent-fondo"];
    assert.ok(contraste(tinta, fondo) >= 4.5, `${tema.name}: ${tinta} sobre ${fondo} a ${contraste(tinta, fondo).toFixed(2)}:1`);
  }
});
