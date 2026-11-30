import assert from "node:assert/strict";
import test from "node:test";
import { contraste, temaPersonalizado } from "../lib/temaPersonalizado.ts";

/*
 * Se elija lo que se elija, la hoja se lee: tinta, gris y acento contra el
 * papel. Es la garantía de que el selector de colores no deja montar texto
 * oscuro sobre fondo oscuro.
 */
const papeles = ["#ffffff", "#f4efe6", "#d9e2ef", "#808080", "#303030", "#141418", "#0a1b33", "#000000", "#e8652e", "#1f5fd6", "#ffffff"];
const acentos = ["#ffffff", "#000000", "#e8652e", "#18c8f0", "#1f5fd6", "#c6ff3d", "#202020", "#f5c451", "#9e07ae"];

for (const paper of papeles) for (const accent of acentos) for (const oscuro of [false, true]) {
  test(`papel ${paper} + acento ${accent} (${oscuro ? "oscura" : "clara"}) se lee`, () => {
    const t = temaPersonalizado({ accent, acento2: "#f9a825", paper, oscuro });
    assert.ok(contraste(t.ink, t.paper) >= 7, `tinta ${contraste(t.ink, t.paper).toFixed(2)}`);
    assert.ok(contraste(t.muted, t.paper) >= 4.5, `gris ${contraste(t.muted, t.paper).toFixed(2)}`);
    assert.ok(contraste(t.accent, t.paper) >= 3, `acento ${contraste(t.accent, t.paper).toFixed(2)}`);
    assert.ok(contraste(t.acento2, t.paper) >= 3, `acento2 ${contraste(t.acento2, t.paper).toFixed(2)}`);
  });
}

test("una entrada inválida cae en valores seguros", () => {
  const t = temaPersonalizado({ accent: "rojo", paper: "nada", oscuro: false });
  assert.match(t.accent, /^#[0-9a-f]{6}$/);
  assert.ok(contraste(t.ink, t.paper) >= 7);
});

test("papel oscuro marca la hoja como oscura aunque se pida clara", () => {
  assert.equal(temaPersonalizado({ accent: "#e8652e", paper: "#0a1b33", oscuro: false }).oscuro, true);
});
