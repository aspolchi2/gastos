import { createHash, randomBytes } from "node:crypto";
import clientPromise from "@/app/utils/mongodb";
import { INTEGRANTES } from "@/lib/integrantes";

// Claves del widget: una por persona, solo sirven para cargar gastos. En la
// base queda el hash, así que la clave se ve una única vez, al crearla.

type ClaveWidget = {
  _id: string; // email
  nombre: string;
  hash: string;
  createdAt: Date;
  lastUsedAt?: Date;
};

const FORMATO = /^gw_[A-Za-z0-9_-]{43}$/;

async function coleccion() {
  const client = await clientPromise;
  return client.db("gastos").collection<ClaveWidget>("clavesWidget");
}

const hashear = (clave: string) =>
  createHash("sha256").update(clave).digest("hex");

/** Crea la clave del usuario. Si ya tenía una, la anterior deja de funcionar. */
export async function crearClave(email: string, nombre: string) {
  const clave = `gw_${randomBytes(32).toString("base64url")}`;
  const col = await coleccion();
  await col.replaceOne(
    { _id: email },
    { nombre, hash: hashear(clave), createdAt: new Date() },
    { upsert: true },
  );
  return clave;
}

export async function anularClave(email: string) {
  const col = await coleccion();
  await col.deleteOne({ _id: email });
}

export async function estadoClave(email: string) {
  const col = await coleccion();
  const doc = await col.findOne({ _id: email });
  return doc && { createdAt: doc.createdAt, lastUsedAt: doc.lastUsedAt ?? null };
}

/** Usuario dueño de la clave del header Authorization, o null si no vale. */
export async function usuarioDeClave(authorization: string | null) {
  const clave = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!FORMATO.test(clave)) return null;

  const col = await coleccion();
  const doc = await col.findOneAndUpdate(
    { hash: hashear(clave) },
    { $set: { lastUsedAt: new Date() } },
  );
  if (!doc || !(INTEGRANTES as readonly string[]).includes(doc._id)) return null;
  return { email: doc._id, nombre: doc.nombre };
}
