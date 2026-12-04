/**
 * El color del candidato, elegido CONTRA el del objetivo.
 *
 * Estaba fijo en #e95b3f mientras el objetivo tomaba el acento del cliente.
 * Con Cavalry eso daba #cd2b2b contra #e95b3f: diez grados de tono, o sea el
 * mismo rojo dos veces. En un radar donde lo único que se compara son dos
 * áreas superpuestas, eso no es un detalle estético: no se distingue quién es
 * quién.
 *
 * Se prefiere el azul cuando queda lejos —rojo contra azul es además el par
 * que mejor aguanta el daltonismo— y si no, el tono más alejado que haya. Con
 * el verde de Maldonado el azul se queda a 70 grados, así que ahí sale el
 * naranja, a 125.
 */
const CANDIDATOS = ["#1f5fd6", "#f97316", "#9e07ae", "#43a8a0"] as const;
const AZUL = CANDIDATOS[0];

function tonoDe(hex: string) {
  const limpio = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(limpio.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
}

function distanciaDeTono(a: string, b: string) {
  const d = Math.abs(tonoDe(a) - tonoDe(b));
  return Math.min(d, 360 - d);
}

export function colorContrastante(colorObjetivo: string) {
  if (distanciaDeTono(colorObjetivo, AZUL) >= 120) return AZUL;
  return [...CANDIDATOS].sort((x, y) => distanciaDeTono(colorObjetivo, y) - distanciaDeTono(colorObjetivo, x))[0];
}

const luminancia = (canales: number[]) => {
  const [r, g, b] = canales.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const canalesDe = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
const aHex = (canales: number[]) => `#${canales.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
const limpio = (color: string) => { const hex = color.trim().replace("#", ""); return /^[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null; };

/** Contraste WCAG entre dos colores hexadecimales (1 a 21). */
export function contraste(a: string, b: string): number {
  const [x, y] = [limpio(a), limpio(b)];
  if (!x || !y) return 1;
  const [claro, oscuro] = [luminancia(canalesDe(x)), luminancia(canalesDe(y))].sort((p, q) => q - p);
  return (claro + 0.05) / (oscuro + 0.05);
}

/*
 * UNA regla para el color de un texto con color propio (el nombre de un
 * jugador, la etiqueta sobre el acento). Antes había tres —una por
 * luminancia en el tema del informe, otra en Similitud y otra en los temas a
 * medida— con umbrales distintos, y ninguna medía el contraste de verdad: el
 * rojo del comparable quedaba a 4,0–4,4:1 y la etiqueta de posición a 3,5:1.
 */

/** El color tal cual si se lee sobre `fondo`; si no, aclarado u oscurecido lo justo, sin cambiar de tono. */
export function legibleSobre(color: string, fondo: string, minimo = 4.5): string {
  const hex = limpio(color);
  const papel = limpio(fondo);
  if (!hex || !papel) return color;
  if (contraste(hex, papel) >= minimo) return `#${hex}`;
  const extremo = luminancia(canalesDe(papel)) < 0.2 ? 255 : 0;
  const canales = canalesDe(hex);
  for (let paso = 1; paso <= 40; paso += 1) {
    const mezcla = aHex(canales.map((c) => c + (extremo - c) * paso / 40));
    if (contraste(mezcla, papel) >= minimo) return mezcla;
  }
  return extremo ? "#ffffff" : "#000000";
}

/**
 * El color de un jugador para escribir su nombre sobre la franja oscura del
 * encabezado. Se respeta si se lee (el blanco del objetivo, el rojo del
 * acento); si no, se aclara sin perder su tono, y un gris casi negro pasa a
 * blanco, que aclarado quedaría como un gris sucio.
 *
 * Se mide contra lo más claro de la franja: el oscuro con un 18 % del acento
 * (#2e1214 con Cavalry). Antes bastaba con una luminancia de 0,18, y el rojo
 * puro del comparable se quedaba ahí a 4,35:1.
 */
const FRANJA_DEL_ENCABEZADO = "#2e1214";
export function colorSobreOscuro(color: string): string {
  const hex = limpio(color);
  if (!hex) return "#ffffff";
  if (contraste(hex, FRANJA_DEL_ENCABEZADO) >= 4.5) return `#${hex}`;
  const canales = canalesDe(hex);
  if (Math.max(...canales) - Math.min(...canales) < 24) return "#ffffff";
  return legibleSobre(hex, FRANJA_DEL_ENCABEZADO);
}

/**
 * El texto que se lee sobre un fondo de este color: casi negro sobre los
 * claros, blanco sobre los demás. Con el look Night el jugador objetivo va en
 * blanco, y su rótulo en blanco sobre blanco no se veía.
 */
export function textoSobre(color: string): string {
  const hex = color.trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#0b0b0f" : "#ffffff";
}

/**
 * El fondo de una etiqueta con el color de un jugador, legible con su tinta
 * (textoSobre): si la tinta es blanca y no llega a 4,5:1, se oscurece el
 * color lo justo. El rojo de la marca sigue siendo rojo, un punto más hondo.
 */
export function fondoParaTinta(color: string): string {
  const hex = color.trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(hex) || textoSobre(color) !== "#ffffff") return color;
  const canal = canalesDe(hex);
  for (let paso = 0; paso <= 20; paso += 1) {
    const c = canal.map((v) => Math.round(v * (1 - paso * 0.025)));
    if (contraste(aHex(c), "#ffffff") >= 4.5) return aHex(c);
  }
  return "#000000";
}
