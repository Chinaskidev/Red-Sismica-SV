"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Reporte } from "@sismos-sv/types";
import { getSupabase } from "@/lib/supabase";

interface FilaReporte {
  id: string;
  creado_en: string;
  lat: number | null;
  lng: number | null;
  texto_ubicacion: string | null;
  tipo: Reporte["tipo"];
  descripcion: string | null;
  cantidad_personas: number | null;
  estado: Reporte["estado"];
  fuente: Reporte["fuente"];
}

function reporteDesdeFila(fila: FilaReporte): Reporte {
  return {
    id: fila.id,
    creadoEn: fila.creado_en,
    lat: fila.lat,
    lng: fila.lng,
    textoUbicacion: fila.texto_ubicacion,
    tipo: fila.tipo,
    descripcion: fila.descripcion,
    cantidadPersonas: fila.cantidad_personas,
    estado: fila.estado,
    fuente: fila.fuente,
  };
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function useReportesEnVivo() {
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelado = false;
    const supabase = getSupabase();
    let canal: RealtimeChannel | null = null;

    fetch(`${API_URL}/reportes`)
      .then((r) => {
        if (!r.ok) throw new Error("Error al cargar reportes");
        return r.json();
      })
      .then((datos: Reporte[]) => {
        if (cancelado) return;
        setReportes(datos);
        setCargando(false);
      })
      .catch(() => {
        if (cancelado) return;
        setError(true);
        setCargando(false);
      });

    if (supabase) {
      canal = supabase
        .channel("reportes-en-vivo")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "reportes" },
          (payload) => {
            const nuevo = reporteDesdeFila(payload.new as FilaReporte);
            setReportes((prev) =>
              prev.some((r) => r.id === nuevo.id) ? prev : [nuevo, ...prev]
            );
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "reportes" },
          (payload) => {
            const actualizado = reporteDesdeFila(payload.new as FilaReporte);
            setReportes((prev) =>
              prev.map((r) => (r.id === actualizado.id ? actualizado : r))
            );
          }
        )
        .subscribe();
    }

    return () => {
      cancelado = true;
      if (canal && supabase) {
        supabase.removeChannel(canal);
      }
    };
  }, []);

  return { reportes, cargando, error };
}
