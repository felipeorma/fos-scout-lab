import { test } from "node:test";
import assert from "node:assert/strict";
import { setActiveLang } from "../lib/i18n.ts";
import { puestoLegible } from "../lib/positions.ts";
import { sinSufijoDeProveedor, unSoloProveedor } from "../lib/proveedor.ts";

test("la posición sale en español en la ficha y se queda en inglés en inglés", () => {
  setActiveLang("es");
  assert.equal(puestoLegible("Defensive Midfielder (LDMF)"), "Mediocentro defensivo (LDMF)");
  assert.equal(puestoLegible("Fullback (RB) · 2ª Wingers (RW)"), "Lateral (RB) · 2ª Extremo (RW)");
  assert.equal(puestoLegible("Direct Winger"), "Extremo directo");
  setActiveLang("en");
  assert.equal(puestoLegible("Defensive Midfielder (LDMF)"), "Defensive Midfielder (LDMF)");
  setActiveLang("es");
});

test("el sufijo del proveedor sobra solo cuando todas las métricas vienen de la misma fuente", () => {
  assert.equal(sinSufijoDeProveedor("Recuperaciones (SB)"), "Recuperaciones");
  assert.equal(sinSufijoDeProveedor("Precisión de pase % (SB)"), "Precisión de pase %");
  assert.equal(sinSufijoDeProveedor("Velocidad punta km/h (SC)"), "Velocidad punta km/h");
  assert.equal(unSoloProveedor([{ source: "statsbomb" }, { source: "statsbomb" }]), true);
  assert.equal(unSoloProveedor([{ source: "statsbomb" }, { source: "skillcorner" }]), false);
  assert.equal(unSoloProveedor([{}, {}]), true);
});
