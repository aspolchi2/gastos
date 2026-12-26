import { auth } from "@/auth";
import { guardarGasto } from "@/app/utils/gastos";
import { parseDia } from "@/lib/fecha";
import { gastoCategorias, origenes } from "@/lib/data";
import { parseDetalle } from "@/lib/format";

const CATEGORIAS = new Set(gastoCategorias.map((c) => c.slug));
const ORIGENES = new Set(origenes.map((o) => o.slug));

type GastoBody = {
  fecha?: string;
  monto?: number;
  moneda?: "ARS" | "USD";
  tipo?: "variable" | "fijo";
  categoria?: string;
  origen?: string;
  detalle?: string;
};

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  let body: GastoBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON inválido" }, { status: 400 });
  }

  const { monto, moneda, tipo, categoria, origen } = body;
  const fecha = parseDia(body.fecha);
  const detalle = parseDetalle(body.detalle);

  if (
    !fecha ||
    typeof monto !== "number" ||
    !Number.isSafeInteger(monto) ||
    monto <= 0 ||
    (moneda !== "ARS" && moneda !== "USD") ||
    (tipo !== "variable" && tipo !== "fijo") ||
    !categoria ||
    !CATEGORIAS.has(categoria) ||
    !origen ||
    !ORIGENES.has(origen)
  ) {
    return Response.json(
      { ok: false, error: "Datos incompletos" },
      { status: 400 },
    );
  }

  try {
    const { id } = await guardarGasto(
      { fecha, monto, moneda, tipo, categoria, origen, detalle },
      { email: session.user.email, quien: session.user.name ?? session.user.email },
    );

    return Response.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
