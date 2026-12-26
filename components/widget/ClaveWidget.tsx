"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { anularClaveAction, crearClaveAction } from "@/app/actions/claves";
import { Button } from "@/components/ui/button";

type Props = { creada: string | null; usada: string | null };

export default function ClaveWidget({ creada, usada }: Props) {
  const router = useRouter();
  const [clave, setClave] = React.useState<string | null>(null);
  const [copiada, setCopiada] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendiente, startTransition] = React.useTransition();

  const crear = () => {
    if (creada && !window.confirm("La clave actual va a dejar de funcionar. ¿Crear otra?")) return;
    startTransition(async () => {
      setError(null);
      setCopiada(false);
      const r = await crearClaveAction().catch(() => null);
      if (r?.ok) {
        setClave(r.clave);
        router.refresh();
      } else {
        setError(r?.error ?? "No se pudo crear la clave");
      }
    });
  };

  const anular = () => {
    if (!window.confirm("El widget va a dejar de cargar gastos. ¿Anular la clave?")) return;
    startTransition(async () => {
      setError(null);
      const r = await anularClaveAction().catch(() => null);
      if (r?.ok) {
        setClave(null);
        router.refresh();
      } else {
        setError("No se pudo anular la clave");
      }
    });
  };

  const copiar = async () => {
    if (!clave) return;
    try {
      await navigator.clipboard.writeText(clave);
      setCopiada(true);
    } catch {
      setError("No se pudo copiar. Mantené apretada la clave para seleccionarla.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-zinc-400">
        Con esta clave el widget de tu teléfono carga gastos a tu nombre. No
        permite ver ni borrar nada. No la compartas.
      </p>

      <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm">
        <p className="font-semibold text-white">
          {creada ? "Tenés una clave activa" : "No tenés una clave activa"}
        </p>
        {creada && (
          <p className="mt-0.5 text-zinc-400">
            Creada: {creada}
            <br />
            Último uso: {usada ?? "todavía no se usó"}
          </p>
        )}
      </div>

      {clave && (
        <div className="flex flex-col gap-3 rounded-xl border border-white/20 bg-white/5 p-4">
          <p className="text-sm text-white">
            Copiala ahora: no se vuelve a mostrar.
          </p>
          <code className="select-all break-all font-mono text-sm text-zinc-200">
            {clave}
          </code>
          <Button type="button" size="lg" onClick={copiar}>
            {copiada ? <Check /> : <Copy />}
            {copiada ? "Copiada" : "Copiar clave"}
          </Button>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      <div className="flex gap-3">
        <Button
          type="button"
          size="lg"
          variant={clave ? "outline" : "default"}
          className="flex-1"
          onClick={crear}
          disabled={pendiente}
        >
          {creada ? "Crear otra" : "Crear clave"}
        </Button>
        {creada && (
          <Button
            type="button"
            size="lg"
            variant="destructive"
            className="flex-1"
            onClick={anular}
            disabled={pendiente}
          >
            Anular
          </Button>
        )}
      </div>
    </div>
  );
}
