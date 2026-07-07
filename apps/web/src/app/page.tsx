import Link from "next/link";
import { MapaReportesClient } from "@/components/mapa/mapa-reportes-client";

export default function Home() {
  return (
    <main className="relative flex h-dvh flex-col">
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <h1 className="text-lg font-semibold">
          Sismos SV <span className="text-red-500">·</span>{" "}
          <span className="text-sm font-normal text-zinc-400">
            Reportes en vivo
          </span>
        </h1>
        <Link
          href="/reportar"
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          + Reportar
        </Link>
      </header>

      <div className="flex-1">
        <MapaReportesClient />
      </div>
    </main>
  );
}
