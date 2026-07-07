"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import { useReportesEnVivo } from "@/hooks/use-reportes-en-vivo";
import { crearIcono } from "./marcador-reporte";
import { PanelFiltros, type FiltroActivo } from "./panel-filtros";

function escaparHtml(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const CENTRO_DEFAULT: [number, number] = [13.7942, -88.8965];
const ZOOM_DEFAULT = 9;

export default function MapaReportes() {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const capaMarcadoresRef = useRef<L.LayerGroup | null>(null);
  const [filtro, setFiltro] = useState<FiltroActivo>({});

  const { reportes, cargando, error } = useReportesEnVivo();

  useEffect(() => {
    if (!contenedorRef.current || mapaRef.current) return;

    const mapa = L.map(contenedorRef.current, {
      center: CENTRO_DEFAULT,
      zoom: ZOOM_DEFAULT,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(mapa);

    capaMarcadoresRef.current = L.layerGroup().addTo(mapa);
    mapaRef.current = mapa;

    return () => {
      mapa.remove();
      mapaRef.current = null;
    };
  }, []);

  const reportesFiltrados = useMemo(() => {
    return reportes.filter((r) => {
      if (filtro.tipo && r.tipo !== filtro.tipo) return false;
      if (filtro.estado && r.estado !== filtro.estado) return false;
      return true;
    });
  }, [reportes, filtro]);

  useEffect(() => {
    const capa = capaMarcadoresRef.current;
    if (!capa) return;

    capa.clearLayers();

    for (const reporte of reportesFiltrados) {
      if (reporte.lat === null || reporte.lng === null) continue;

      const marcador = L.marker([reporte.lat, reporte.lng], {
        icon: crearIcono(reporte.tipo),
      });

      const popup = [
        `<strong>${reporte.tipo}</strong>`,
        `<span>Estado: ${reporte.estado}</span>`,
        reporte.textoUbicacion && `<span>📍 ${escaparHtml(reporte.textoUbicacion)}</span>`,
        reporte.descripcion && `<span>${escaparHtml(reporte.descripcion)}</span>`,
        reporte.cantidadPersonas &&
        `<span>Personas: ${reporte.cantidadPersonas}</span>`,
        `<span class="text-xs text-zinc-400">${new Date(
          reporte.creadoEn
        ).toLocaleString("es-SV")}</span>`,
      ]
        .filter(Boolean)
        .join("<br/>");

      marcador.bindPopup(popup);
      capa.addLayer(marcador);
    }
  }, [reportesFiltrados]);

  return (
    <div className="relative h-full w-full">
      <div ref={contenedorRef} className="h-full w-full" />

      <div className="absolute top-3 right-3 z-[1000] max-w-[calc(100vw-1.5rem)]">
        <PanelFiltros filtro={filtro} onCambio={setFiltro} />
      </div>

      {cargando && (
        <div className="absolute inset-0 z-[999] flex items-center justify-center bg-zinc-950/60">
          <p className="text-zinc-300">Cargando reportes...</p>
        </div>
      )}

      {error && (
        <div className="absolute bottom-3 left-3 right-3 z-[1000] rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-400">
          No se pudieron cargar los reportes. Verificá tu conexión — los nuevos
          reportes seguirán apareciendo en vivo.
        </div>
      )}
    </div>
  );
}
