"use client";

import dynamic from "next/dynamic";

const MapaReportes = dynamic(() => import("./mapa-reportes"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-900">
      <p className="text-zinc-400">Cargando mapa...</p>
    </div>
  ),
});

export function MapaReportesClient() {
  return <MapaReportes />;
}
