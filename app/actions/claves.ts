"use server";

import { auth } from "@/auth";
import { anularClave, crearClave } from "@/app/utils/clavesWidget";

export async function crearClaveAction(): Promise<
  { ok: true; clave: string } | { ok: false; error: string }
> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return { ok: false, error: "No autorizado" };
  try {
    return { ok: true, clave: await crearClave(email, session.user?.name ?? email) };
  } catch {
    return { ok: false, error: "No se pudo crear la clave" };
  }
}

export async function anularClaveAction(): Promise<{ ok: boolean }> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return { ok: false };
  try {
    await anularClave(email);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
