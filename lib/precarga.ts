import { gastosFijos, gastosVariables, origenes } from "@/lib/data";
import type { Moneda } from "@/lib/format";

export type PrecargaGasto = {
  /** Monto en centavos; 0 si no vino o es inválido. */
  monto: number;
  moneda: Moneda;
  tipo: "variable" | "fijo";
  categoria: string | null;
  origen: string | null;
};

/**
 * Lee los datos de un gasto desde el hash de la URL, por ejemplo
 * "#monto=150000&moneda=ARS&categoria=alimentacion&origen=ingresos-mensuales".
 * Los valores desconocidos se descartan. Devuelve null si no hay nada que usar.
 */
export function leerPrecarga(hash: string): PrecargaGasto | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));

  const n = Number(params.get("monto"));
  const moneda: Moneda = params.get("moneda") === "USD" ? "USD" : "ARS";
  // En pesos no se cargan centavos (igual que en MontoInput).
  const valido =
    Number.isSafeInteger(n) && n > 0 && (moneda === "USD" || n % 100 === 0);
  const monto = valido ? n : 0;

  const slug = params.get("categoria");
  const esFijo = gastosFijos.some((c) => c.slug === slug);
  const esVariable = gastosVariables.some((c) => c.slug === slug);
  const categoria = esFijo || esVariable ? slug : null;

  if (!monto && !categoria) return null;

  const origen = params.get("origen");
  return {
    monto,
    moneda,
    tipo: esFijo ? "fijo" : "variable",
    categoria,
    origen: origenes.some((o) => o.slug === origen) ? origen : null,
  };
}
