import type { Metadata } from "next";
import Link from "next/link";
import { FormularioReporte } from "@/components/formulario/formulario-reporte";

export const metadata: Metadata = {
  title: "Reportar emergencia — Sismos SV",
};

export default function ReportarPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-1 flex-col">
      <header className="border-b border-zinc-800 px-4 py-3">
        <Link
          href="/"
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← Volver al mapa
        </Link>
      </header>

      <h1 className="px-4 pt-4 text-xl font-semibold">Reportar emergencia</h1>
      <p className="px-4 pb-2 text-sm text-zinc-400">
        Completá solo lo que sepas. La ubicación y el tipo son lo más importante.
      </p>

      <FormularioReporte />
    </main>
  );
}
