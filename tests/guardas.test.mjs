import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Guardas estructurales. No prueban lógica: impiden que vuelvan defectos que
 * ya ocurrieron una vez y que ninguna prueba de datos detecta, porque viven
 * en cadenas de CSS y selectores.
 */

const scoutStudio = readFileSync(new URL("../app/ScoutStudio.tsx", import.meta.url), "utf8");
// globals.css solo importa las capas de app/estilos: el CSS completo es la suma, en orden.
const globals = [readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"), ...readdirSync(new URL("../app/estilos/", import.meta.url)).sort().map((f) => readFileSync(new URL(`../app/estilos/${f}`, import.meta.url), "utf8"))].join("\n");

test("toda hoja imprimible entra en el ajuste automático de página", () => {
  const selector = scoutStudio.match(/FIT_SELECTOR = "([^"]+)"/)?.[1] ?? "";
  // Si una hoja no está aquí, al exportar se recorta en silencio: el ajuste
  // nunca la mide y el shell tiene overflow hidden.
  for (const hoja of [".scout-report", ".snap-page", ".runs-page"]) {
    assert.ok(selector.includes(hoja), `${hoja} fuera del ajuste de impresión: se recortaría al exportar`);
  }
});

test("las páginas del informe se registran en el diálogo de exportación", () => {
  // Una página que se ve pero no se puede exportar es media función.
  for (const pagina of ["CARD_PAGE", "SIMILARITY_PAGE", "SNAPSHOT_PAGE", "RUNS_PAGE"]) {
    const enDialogo = new RegExp(`\\{ page: ${pagina},`).test(scoutStudio);
    assert.ok(enDialogo, `${pagina} no aparece en el diálogo de impresión`);
  }
});

test("los controles de trabajo nunca se imprimen", () => {
  // Botones y filtros son herramientas, no contenido del informe. Son los que
  // viven dentro de las hojas o junto a ellas; la lista se comprueba contra el
  // código para que no vigile clases que ya no existen (pasó: al quitar la
  // barra de datos y el selector de espacios, la guarda siguió en verde
  // mirando reglas muertas).
  const codigo = readdirSync(new URL("../app/", import.meta.url)).filter((f) => f.endsWith(".tsx"))
    .map((f) => readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8")).join("\n");
  for (const clase of ["reading-ai", "reading-restore", "forma-ventanas", "barra-jugador", "inline-error"]) {
    assert.ok(codigo.includes(clase), `.${clase} ya no se usa: quítala de esta guarda o pon la que la sustituye`);
    const oculto = new RegExp(`\\.${clase}[^{]*\\{[^}]*display:\\s*none`).test(globals)
      || new RegExp(`@media print[^@]*\\.${clase}`, "s").test(globals);
    assert.ok(oculto, `.${clase} se imprimiría dentro del informe`);
  }
});

test("no quedan scripts de diagnóstico sueltos en la raíz", () => {
  const sueltos = readdirSync(new URL("../", import.meta.url))
    .filter((archivo) => archivo.endsWith(".mjs") && !["eslint.config.mjs", "postcss.config.mjs"].includes(archivo));
  assert.deepEqual(sueltos, [], `scripts de prueba sin borrar: ${sueltos.join(", ")}`);
});

test("la mesa de Maldonado no se ofrece al imprimir desde el espacio de Cavalry", () => {
  // Son dos encargos distintos: mezclarlos en el mismo PDF sería un error
  // difícil de notar hasta tenerlo delante del cliente equivocado.
  // Se ancla en la lista que recorre el diálogo: salió del JSX a una
  // constante cuando el diálogo ganó el atajo «Todas», que también la usa.
  const inicio = scoutStudio.indexOf("const paginasParaImprimir");
  assert.ok(inicio > 0, "no se encontró la lista de páginas del diálogo de impresión");
  assert.ok(scoutStudio.includes("paginasParaImprimir.map"), "el diálogo de impresión no recorre esa lista");
  const lista = scoutStudio.slice(inicio, scoutStudio.indexOf("const todasMarcadas", inicio));
  const rama = lista.indexOf('espacio === "maldonado"');
  assert.ok(rama >= 0, "el diálogo de impresión no distingue el espacio activo");
  const cavalry = lista.slice(lista.indexOf(": [", rama));
  assert.ok(cavalry.includes("CARD_PAGE"), "CARD_PAGE debería estar en el listado de Cavalry");
  assert.ok(!cavalry.includes("BOARD_PAGE"), "BOARD_PAGE se ofrece al imprimir en el espacio de Cavalry");
});
