import { paisesDe, urlDeBandera } from "@/lib/banderas";

/**
 * Las banderas de los países que nombra un texto ("Sweden Syria" → dos), a
 * la altura de la letra. Si una no carga, desaparece y queda el nombre.
 */
export function Banderas({ texto, alto = 12 }: { texto: string | undefined | null; alto?: number }) {
  // Una exportación estática no optimiza imágenes: next/image no aporta nada a un SVG de 1 kB.
  // eslint-disable-next-line @next/next/no-img-element
  return <>{paisesDe(texto).map((codigo) => <img key={codigo} className="bandera" src={urlDeBandera(codigo)} alt="" aria-hidden="true"
    width={Math.round(alto * 4 / 3)} height={alto} decoding="async" referrerPolicy="no-referrer"
    onError={(evento) => { evento.currentTarget.style.display = "none"; }} />)}</>;
}
