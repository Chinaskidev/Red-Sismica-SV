"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Reporte } from "@sismos-sv/types";
import { getSupabase } from "@/lib/supabase";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function useReportesEnVivo() {
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [cargando, setCargando] = useState(true);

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
        setCargando(false);
      });

    if (supabase) {
      canal = supabase
        .channel("reportes-en-vivo")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "reportes" },
          (payload) => {
            const nuevo = payload.new as Reporte;
            setReportes((prev) =>
              prev.some((r) => r.id === nuevo.id) ? prev : [nuevo, ...prev]
            );
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "reportes" },
          (payload) => {
            const actualizado = payload.new as Reporte;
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

  return { reportes, cargando };
}
