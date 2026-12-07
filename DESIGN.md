# FOS Scout Lab: sistema de diseño

Este documento resume las decisiones visuales que ya están aprobadas, para que los cambios nuevos no se salgan de ellas. Si algo de aquí choca con el código, manda el código y se corrige este archivo.

## Tono

- Es una herramienta de trabajo de scouting, no una página de producto. Primero va la lectura rápida del dato y después la expresión.
- No debe parecer generada por IA. Están vetados:
  - degradados morado-azul y brillos de color detrás del texto;
  - cristal translúcido sobre texto;
  - tarjetas con icono encima del título y filas de KPIs decorativos;
  - etiquetas en mayúsculas espaciadas;
  - frases de relleno.
- Bilingüe español/inglés. Todo texto visible pasa por `t()` / `tf()` (lib/i18n.ts) y lleva su traducción.

## Temas

La interfaz y la hoja del informe van juntas:

- Elegir una hoja oscura pone la interfaz en oscuro, y una clara la pone en claro.
- El interruptor claro/oscuro cambia la hoja por su pareja.
- La lógica está en `hojaDelTono` (app/ScoutStudio.tsx).

| Oscura | Clara |
|---|---|
| Cavalry (Night, por defecto) | Cavalry claro |
| Negro | Blanco |
| Scouting Marino | Scouting |
| Noche | Ficha 01 |

### Night (Cavalry)

| Token | Valor | Uso |
|---|---|---|
| canvas | `#08080a` | fondo de página |
| paper | `#141418` | tarjetas y hoja |
| surface | `#1b1b20` | superficies dentro de la hoja |
| line | `#2a2a32` | filetes de 1 px |
| ink | `#f5f5f7` | texto |
| muted | `#b7b7c2` | texto secundario |
| faint | `#858592` | texto terciario, nunca para leer de corrido |
| accent | `#ff3b30` | único acento (el claro es `#ff8d6b`) |

- Los botones principales usan el degradado `#df342a → #c4241b`, para que el texto blanco llegue a 4,5:1.
- El fondo lleva dos brillos fijos: rojo abajo a la derecha y azul tenue arriba a la izquierda. No se animan.
- Cada espacio tiene su acento en `data-paleta`:
  - Cavalry: rojo;
  - Maldonado: verde `#17804a`;
  - Otros: gris.

### Superficies

- Son opacas. El `backdrop-filter` solo está en las barras fijas. Un panel que se abre desde una barra con desenfoque es opaco, porque el desenfoque anidado no alcanza lo de debajo.
- En oscuro, una tarjeta tiene grosor: filete de 1 px, un filo de luz de 1 px arriba y una sombra corta desplazada. En el PDF no lleva sombras.
- Nunca va una tarjeta dentro de otra tarjeta.

## Tipografía

- Geist para la interfaz y los números, siempre con cifras tabulares (`font-variant-numeric: tabular-nums`).
- Títulos en tipo frase. En mayúsculas solo van los dos kickers de la firma: ELABORADO POR y REPORTE GENERADO PARA.
- Las etiquetas pequeñas usan el cuerpo de letra un paso más pequeño, en tipo frase y sin espaciado extra.
- La firma de los informes es solo el nombre: sin escudo, sin línea de club y sin marca de agua.

## Gráficos

- La paleta de grupos del radar está aprobada y no se cambia:
  - el orden de los grupos sigue al proveedor, sin etiquetas;
  - cada barra va en degradado de oscuro a claro según el percentil.
- Los gráficos se etiquetan en el propio gráfico y no con leyendas que haya que ir a buscar: el valor sobre su punto, el rival junto al partido marcado, la temporada junto a su línea.
- Un acento por gráfico. El resto va en neutros. Bueno y malo usan `#32d583` / `#ff6b5e` en oscuro y `#1a7f37` / `#c62828` en claro, y solo cuando la diferencia es de 5 o más.
- Todo `<svg>` de datos lleva `role="img"` y un `aria-label` con los números. Donde el dato no está en otro sitio, se ofrece «Ver como tabla».
- Los puntos con poca muestra (menos de 30′ en un partido) se dibujan huecos.

## Movimiento

- Corto y sin rebote: de 0,14 a 0,34 s, con `cubic-bezier(.2, .8, .2, 1)` o `ease-out`.
- Solo se anima `transform` y `opacity`. Nada de `transition: all`.
- Todo tiene alternativa con `prefers-reduced-motion: reduce`, que es quitar la animación.
- Estas son las animaciones que existen. No se añaden otras sin motivo:
  - fundido al cambiar de tema o de página (app/transicion.ts, View Transitions API);
  - filas que se deslizan al reordenarse (app/ListaQueSeReordena.tsx);
  - menús que crecen desde su botón (app/MenuFlotante.tsx);
  - la vista previa de un nombre (app/VistaPrevia.tsx).

## Interacción

- La vista previa de un nombre se abre a los 450 ms con el ratón y al instante con el teclado. No se puede pulsar y se cierra con scroll o Escape.
- En Forma reciente, pasar por un partido lo marca a la vez en su tarjeta y en el gráfico.
- ⌘K (o /) busca jugadores y también hace acciones: ir a una página, imprimir, cambiar el tema o el idioma.

## CSS

- Los estilos viven en `app/estilos/capa-01.css` … `capa-13.css`, en orden de cascada. Lo nuevo va al final de la última capa.
- Hay que acotar los nombres de clase genéricos. `.menu-grupo` servía para dos componentes y una regla del desplegable de ligas rompió el menú «⋯». Si un nombre puede repetirse, se escribe con su contenedor (`.menu-caja > .menu-grupo`).
- Para comprobar un cambio visual, se mira el resultado en pantalla en los dos temas y también el PDF.

## Datos

- Los datos con licencia (StatsBomb, Wyscout) y las claves nunca van al repositorio, que es público.
