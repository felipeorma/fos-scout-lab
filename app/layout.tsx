import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Las fuentes van en el proyecto (app/fonts, de Google Fonts, licencia OFL)
// y no se piden a Google al compilar: desde noviembre de 2026 Google a veces
// devuelve enlaces «/l/font?kit=…&skey=…» que next/font/google no sabe leer,
// y el build de Pages fallaba al azar. Un archivo por peso, con todos los
// alfabetos latinos (nombres como Kovačević o Łukasz).
// next/font exige valores escritos tal cual: nada de funciones que armen la lista.

const barlow = localFont({
  variable: "--font-barlow",
  src: [
    { path: "./fonts/barlow-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/barlow-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/barlow-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

const barlowCondensed = localFont({
  variable: "--font-barlow-condensed",
  src: [
    { path: "./fonts/barlow-condensed-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-condensed-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/barlow-condensed-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/barlow-condensed-800.woff2", weight: "800", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

// La cara de titular. El nombre de la variable se mantiene para no reescribir
// las cincuenta reglas que ya la usan.
const archivo = localFont({
  variable: "--font-space-grotesk",
  src: [
    { path: "./fonts/archivo-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/archivo-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/archivo-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/archivo-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

// La letra del look Night (diseno-reportes-cavalry.json): Geist, con cifras
// tabulares. Sustituye a Barlow y a Archivo en la plataforma (globals.css).
const geist = localFont({
  variable: "--font-geist",
  src: [
    { path: "./fonts/geist-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/geist-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/geist-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/geist-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/geist-900.woff2", weight: "900", style: "normal" },
  ],
  display: "swap",
});

const oswald = localFont({
  variable: "--font-oswald",
  src: [
    { path: "./fonts/oswald-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/oswald-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/oswald-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Felipe Ormazabal Scouting | Reportes de scouting · Scouting Reports",
  description: "Genera reportes de jugadores y combina múltiples bases de ligas o temporadas. Build player scouting reports and combine multiple league or season databases.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${barlow.variable} ${barlowCondensed.variable} ${archivo.variable} ${oswald.variable} ${geist.variable}`}>
        {children}
      </body>
    </html>
  );
}
