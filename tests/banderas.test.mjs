import { test } from "node:test";
import assert from "node:assert/strict";
import { paisesDe, urlDeBandera } from "../lib/banderas.ts";

test("cada fuente escribe el país a su manera y sale la misma bandera", () => {
  assert.deepEqual(paisesDe("Syria"), ["sy"]);
  assert.deepEqual(paisesDe("Siria"), ["sy"]);
  assert.deepEqual(paisesDe("Korea, South"), ["kr"]);
  assert.deepEqual(paisesDe("Côte d'Ivoire"), ["ci"]);
  assert.deepEqual(paisesDe("Bosnia-Herzegovina"), ["ba"]);
  assert.deepEqual(paisesDe("Türkiye"), ["tr"]);
  assert.deepEqual(paisesDe("Estados Unidos"), ["us"]);
  assert.deepEqual(paisesDe("DR Congo"), ["cd"]);
});

test("las selecciones británicas tienen la suya", () => {
  assert.deepEqual(paisesDe("England"), ["gb-eng"]);
  assert.deepEqual(paisesDe("Northern Ireland"), ["gb-nir"]);
  assert.equal(urlDeBandera("gb-eng"), "https://flagcdn.com/gb-eng.svg");
});

test("dos nacionalidades, dos banderas; lo que no es un país, ninguna", () => {
  assert.deepEqual(paisesDe("Sweden Syria"), ["se", "sy"]);
  assert.deepEqual(paisesDe("Canada, Jamaica"), ["ca", "jm"]);
  assert.deepEqual(paisesDe("—"), []);
  assert.deepEqual(paisesDe(""), []);
});
