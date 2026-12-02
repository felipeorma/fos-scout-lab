import assert from "node:assert/strict";
import test from "node:test";
import { enlaceDeTransfermarkt } from "../lib/transfermarkt.ts";

test("el logo de Transfermarkt abre su perfil, o le busca si no hay un perfil de Transfermarkt", () => {
  assert.deepEqual(enlaceDeTransfermarkt("https://www.transfermarkt.com/carlos-moguel/profil/spieler/123", "Carlos Moguel Jr."),
    { href: "https://www.transfermarkt.com/carlos-moguel/profil/spieler/123", esPerfil: true });
  assert.equal(enlaceDeTransfermarkt("https://www.transfermarkt.co.uk/x/profil/spieler/1", "X").esPerfil, true);
  // Otro sitio, http o algo que no es un enlace: se busca por el nombre.
  for (const raro of ["javascript:alert(1)", "http://www.transfermarkt.com/x", "https://transfermarkt.com.evil.io/x", ""]) {
    const enlace = enlaceDeTransfermarkt(raro, "Carlos Moguel Jr.");
    assert.equal(enlace.esPerfil, false, raro);
    assert.equal(enlace.href, "https://www.transfermarkt.com/schnellsuche/ergebnis/schnellsuche?query=Carlos%20Moguel%20Jr.");
  }
  assert.equal(enlaceDeTransfermarkt("", "  "), null);
});
