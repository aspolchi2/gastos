import { usuarioDeClave } from "@/app/utils/clavesWidget";
import {
  asegurarIndiceCliente,
  buscarPorCliente,
  contarDelWidget,
  guardarGasto,
} from "@/app/utils/gastos";
import { gastosFijos, gastosVariables } from "@/lib/data";
import { partesArgentina, utcDia } from "@/lib/fecha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Carga de gastos desde el widget del teléfono. Se autentica con la clave
// personal (ver /widget), no con la sesión. Solo crea: no lee ni borra nada.

const FIJOS = new Set(gastosFijos.map((c) => c.slug));
const VARIABLES = new Set(gastosVariables.map((c) => c.slug));

const MAX_CENTAVOS = 9_999_999_900;
const MAX_BODY = 2_000;
const MAX_POR_MINUTO = 10;
const MAX_POR_DIA = 100;
const ID_RE = /^[A-Za-z0-9-]{16,64}$/;

const fallo = (error: string, status: number) =>
  Response.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  try {
    const usuario = await usuarioDeClave(request.headers.get("authorization"));
    if (!usuario) return fallo("Clave inválida", 401);

    const texto = await request.text();
    if (texto.length > MAX_BODY) return fallo("Pedido demasiado grande", 413);

    let body: Record<string, unknown> | null;
    try {
      body = JSON.parse(texto);
    } catch {
      return fallo("JSON inválido", 400);
    }

    const { id, monto, moneda, categoria } = body ?? {};
    if (
      typeof id !== "string" ||
      !ID_RE.test(id) ||
      typeof monto !== "number" ||
      !Number.isSafeInteger(monto) ||
      monto <= 0 ||
      monto > MAX_CENTAVOS ||
      (moneda !== "ARS" && moneda !== "USD") ||
      (moneda === "ARS" && monto % 100 !== 0) ||
      typeof categoria !== "string" ||
      !(FIJOS.has(categoria) || VARIABLES.has(categoria))
    ) {
      return fallo("Datos incompletos", 400);
    }

    await asegurarIndiceCliente();

    // Reintento de un gasto que ya entró: respondemos que sí, sin repetirlo.
    if (await buscarPorCliente(usuario.email, id)) {
      return Response.json({ ok: true, duplicado: true });
    }

    const ahora = Date.now();
    const [minuto, dia] = await Promise.all([
      contarDelWidget(usuario.email, new Date(ahora - 60_000)),
      contarDelWidget(usuario.email, new Date(ahora - 86_400_000)),
    ]);
    if (minuto >= MAX_POR_MINUTO || dia >= MAX_POR_DIA) {
      return fallo("Demasiados gastos seguidos", 429);
    }

    const { year, month, day } = partesArgentina();
    const { duplicado } = await guardarGasto(
      {
        fecha: utcDia(year, month - 1, day),
        monto,
        moneda,
        tipo: FIJOS.has(categoria) ? "fijo" : "variable",
        categoria,
        origen: "ingresos-mensuales",
      },
      { email: usuario.email, quien: usuario.nombre, clienteId: id, via: "widget" },
    );

    return Response.json({ ok: true, duplicado }, { status: duplicado ? 200 : 201 });
  } catch (error) {
    console.error("Widget: no se pudo guardar", error);
    return fallo("No se pudo guardar", 500);
  }
}
