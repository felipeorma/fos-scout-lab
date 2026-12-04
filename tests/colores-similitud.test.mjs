import assert from "node:assert/strict";
import test from "node:test";
import { colorContrastante, colorSobreOscuro } from "../lib/colores.ts";

/**
 * El color del candidato se elige contra el del objetivo.
 *
 * El fallo que arregla: el objetivo tomaba el acento del cliente y el
 * candidato era un naranja rojizo fijo. Con Cavalry salían dos rojos a diez
 * grados de tono, y en un radar de dos áreas superpuestas eso significa no
 * saber quién es quién.
 */

const tono = (hex) => {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
};
const separacion = (a, b) => { const d = Math.abs(tono(a) - tono(b)); return Math.min(d, 360 - d); };

test("ningún acento de cliente produce dos colores parecidos", () => {
  const acentos = [
    ["Cavalry", "#cd2b2b"],
    ["Maldonado", "#17804a"],
    ["neutro", "#6f747c"],
    ["azul", "#1f5fd6"],
    ["naranja", "#f97316"],
  ];
  for (const [nombre, acento] of acentos) {
    const d = separacion(acento, colorContrastante(acento));
    assert.ok(d >= 60, `${nombre}: solo ${d.toFixed(0)} grados entre los dos colores`);
  }
});

test("con el rojo de Cavalry sale el azul, que es el par más seguro", () => {
  assert.equal(colorContrastante("#cd2b2b"), "#1f5fd6");
});

test("con el verde de Maldonado el azul queda cerca, así que sale otro", () => {
  const elegido = colorContrastante("#17804a");
  assert.notEqual(elegido, "#1f5fd6");
  assert.ok(separacion("#17804a", elegido) > separacion("#17804a", "#1f5fd6"));
});

test("el par de antes habría fallado esta prueba", () => {
  // #cd2b2b contra #e95b3f, que es lo que había: diez grados.
  assert.ok(separacion("#cd2b2b", "#e95b3f") < 15);
});

test("cada conjunto va de un tono apagado a uno claro, y los de plataforma igual", async () => {
  const { SIMILARITY_METRIC_GROUPS, tonosDe } = await import("../lib/similarityMetricGroups.ts");
  const luz = (hex) => [1, 3, 5].reduce((suma, i) => suma + parseInt(hex.slice(i, i + 2), 16), 0);
  for (const grupo of SIMILARITY_METRIC_GROUPS) {
    assert.deepEqual(tonosDe(grupo.color), { bajo: grupo.bajo, alto: grupo.alto });
    assert.ok(luz(grupo.bajo) < luz(grupo.color) && luz(grupo.color) < luz(grupo.alto), grupo.id);
  }
  // Los de plataforma salen con la misma regla que los aprobados: el bajo de
  // Finalización es su color con el 35 % de #3A3A45.
  const statsbomb = tonosDe("#b0243a");
  assert.ok(luz(statsbomb.bajo) < luz("#b0243a") && luz("#b0243a") < luz(statsbomb.alto));
  assert.deepEqual(tonosDe("rgb(1,2,3)"), { bajo: "rgb(1,2,3)", alto: "rgb(1,2,3)" });
});

test("el texto sobre el color de un jugador se lee: oscuro sobre claro, blanco sobre oscuro", async () => {
  const { textoSobre } = await import("../lib/colores.ts");
  assert.equal(textoSobre("#f5f5f7"), "#0b0b0f");
  assert.equal(textoSobre("#ffffff"), "#0b0b0f");
  assert.equal(textoSobre("#111111"), "#ffffff");
  assert.equal(textoSobre("#ff3b30"), "#ffffff");
  assert.equal(textoSobre("#1f5fd6"), "#ffffff");
  assert.equal(textoSobre("rojo"), "#ffffff");
});

/**
 * El nombre de cada jugador en el encabezado lleva su color, y el encabezado
 * es siempre una franja oscura. El blanco del objetivo y el rojo del
 * comparable se respetan tal cual; lo que no se leería se aclara.
 */
const luz = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test("sobre la franja oscura, el blanco y el rojo del acento se quedan como son", () => {
  assert.equal(colorSobreOscuro("#f5f5f7"), "#f5f5f7", "el blanco del objetivo en Night");
  assert.equal(colorSobreOscuro("#ff3b30"), "#ff3b30", "el rojo del acento");
});

test("el rojo puro del comparable se aclara lo justo para leerse en la franja, sin dejar de ser rojo", async () => {
  // Medido en la hoja: #ff0000 sobre lo más claro del encabezado (#2e1214) daba 4,35:1.
  const { contraste } = await import("../lib/colores.ts");
  const rojo = colorSobreOscuro("#ff0000");
  assert.ok(contraste(rojo, "#2e1214") >= 4.5, `${rojo} a ${contraste(rojo, "#2e1214").toFixed(2)}:1`);
  assert.ok(separacion("#ff0000", rojo) < 5, `el tono se movió ${separacion("#ff0000", rojo).toFixed(0)} grados`);
  assert.ok(luz(rojo) < 0.3, `${rojo} ya no parece el rojo del comparable`);
});

test("una sola regla para el texto con color: legible sobre su papel, con el mismo tono", async () => {
  const { contraste, legibleSobre } = await import("../lib/colores.ts");
  for (const [color, papel] of [["#ff0000", "#ffffff"], ["#ff0000", "#1b1b20"], ["#ff3b30", "#ffffff"], ["#111111", "#141418"], ["#1f5fd6", "#141418"], ["#43a8a0", "#ffffff"]]) {
    const legible = legibleSobre(color, papel);
    assert.ok(contraste(legible, papel) >= 4.5, `${color} sobre ${papel} → ${legible}`);
    if (contraste(color, papel) >= 4.5) assert.equal(legible, color, `${color} ya se leía y no debía cambiar`);
  }
  assert.equal(legibleSobre("rojo", "#ffffff"), "rojo");
});

test("el negro del objetivo en los looks claros pasa a blanco, no a gris", () => {
  assert.equal(colorSobreOscuro("#111111"), "#ffffff");
});

test("un color oscuro con tono se aclara sin cambiar de tono", () => {
  const azul = colorSobreOscuro("#1f5fd6");
  assert.notEqual(azul, "#1f5fd6");
  assert.ok(luz(azul) >= 0.18, `${azul} seguiría sin leerse`);
  assert.ok(separacion("#1f5fd6", azul) < 20, `el tono se movió ${separacion("#1f5fd6", azul).toFixed(0)} grados`);
});

test("un color que no es hexadecimal cae a blanco", () => {
  assert.equal(colorSobreOscuro("red"), "#ffffff");
  assert.equal(colorSobreOscuro(""), "#ffffff");
});

test("el fondo de la etiqueta del jugador llega a 4,5:1 con tinta blanca, sin cambiar los colores que ya se leen", async () => {
  const { fondoParaTinta, textoSobre } = await import("../lib/colores.ts");
  const luz = (hex) => { const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const color of ["#ff0000", "#ff3b30", "#e95b3f", "#43a8a0"]) {
    const fondo = fondoParaTinta(color);
    assert.equal(textoSobre(color), "#ffffff");
    assert.ok(1.05 / (luz(fondo) + 0.05) >= 4.5, `${color} → ${fondo}`);
  }
  // Ya legible o con tinta oscura: no se toca.
  assert.equal(fondoParaTinta("#1f5fd6"), "#1f5fd6");
  assert.equal(fondoParaTinta("#f5f5f7"), "#f5f5f7");
  assert.equal(fondoParaTinta("rojo"), "rojo");
});
