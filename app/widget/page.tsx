import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { estadoClave } from "@/app/utils/clavesWidget";
import ClaveWidget from "@/components/widget/ClaveWidget";

export const dynamic = "force-dynamic";

const formato = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  dateStyle: "medium",
  timeStyle: "short",
});

export default async function WidgetPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login");
  }

  const clave = await estadoClave(session.user.email);

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          aria-label="Volver"
          className="pressable flex size-9 shrink-0 items-center justify-center rounded-full border border-white/10"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="flex-1 text-2xl font-bold">Clave del widget</h1>
      </div>

      <ClaveWidget
        creada={clave ? formato.format(clave.createdAt) : null}
        usada={clave?.lastUsedAt ? formato.format(clave.lastUsedAt) : null}
      />
    </main>
  );
}
