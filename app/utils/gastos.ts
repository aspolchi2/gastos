import { MongoServerError, ObjectId } from "mongodb";
import { after } from "next/server";
import clientPromise from "@/app/utils/mongodb";
import { notifyOthers } from "@/app/utils/push";
import { agregarEnPlanilla } from "@/app/utils/planilla";
import { formatMonto, type Moneda } from "@/lib/format";

export type GastoNuevo = {
  fecha: Date; // medianoche UTC
  monto: number; // centavos
  moneda: Moneda;
  tipo: "variable" | "fijo";
  categoria: string;
  origen: string;
  detalle?: string;
};

type Opciones = {
  email: string;
  quien: string;
  /** Identificador que genera el widget: reintentar no duplica el gasto. */
  clienteId?: string;
  via?: "widget";
};

async function coleccion() {
  const client = await clientPromise;
  return client.db("gastos").collection("gastos");
}

// Único por usuario y solo para los gastos que traen clienteId.
let indice: Promise<unknown> | null = null;
export async function asegurarIndiceCliente() {
  indice ??= coleccion()
    .then((col) =>
      col.createIndex(
        { userEmail: 1, clienteId: 1 },
        {
          name: "clienteId_unico",
          unique: true,
          partialFilterExpression: { clienteId: { $type: "string" } },
        },
      ),
    )
    .catch((error) => {
      indice = null; // que el próximo pedido lo reintente
      throw error;
    });
  await indice;
}

export async function buscarPorCliente(email: string, clienteId: string) {
  const col = await coleccion();
  return col.findOne({ userEmail: email, clienteId }, { projection: { _id: 1 } });
}

/** Cuántos gastos cargó el widget de este usuario desde una fecha. */
export async function contarDelWidget(email: string, desde: Date) {
  const col = await coleccion();
  return col.countDocuments({
    userEmail: email,
    via: "widget",
    createdAt: { $gte: desde },
  });
}

/** Guarda el gasto y, después de responder, avisa al otro y copia a la planilla. */
export async function guardarGasto(
  gasto: GastoNuevo,
  { email, quien, clienteId, via }: Opciones,
): Promise<{ id: ObjectId; duplicado: boolean }> {
  const { fecha, monto, moneda, tipo, categoria, origen, detalle } = gasto;
  const col = await coleccion();

  let id: ObjectId;
  try {
    const result = await col.insertOne({
      userEmail: email,
      fecha,
      monto, // en centavos
      moneda,
      tipo,
      categoria,
      origen,
      ...(detalle && { detalle }),
      ...(clienteId && { clienteId }),
      ...(via && { via }),
      createdAt: new Date(),
    });
    id = result.insertedId;
  } catch (error) {
    // Dos envíos simultáneos del mismo gasto: vale el que entró primero.
    if (clienteId && error instanceof MongoServerError && error.code === 11000) {
      const previo = await buscarPorCliente(email, clienteId);
      if (previo) return { id: previo._id, duplicado: true };
    }
    throw error;
  }

  const importe = formatMonto(monto, moneda);
  // Ninguno bloquea ni hace fallar el guardado.
  after(() =>
    Promise.allSettled([
      notifyOthers(email, {
        title: "Nuevo gasto",
        body: `${quien} cargó un gasto de ${importe}${detalle ? ` (${detalle})` : ""}`,
        url: "/",
      }),
      agregarEnPlanilla({
        id,
        coleccion: "gastos",
        fecha,
        monto,
        moneda,
        categoria,
        tipo,
        detalle,
      }),
    ]),
  );

  return { id, duplicado: false };
}
