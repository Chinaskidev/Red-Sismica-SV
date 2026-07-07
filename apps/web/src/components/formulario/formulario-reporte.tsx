"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TipoNecesidad } from "@sismos-sv/types";
import { SelectorTipo } from "./selector-tipo";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

type EstadoEnvio =
  | { estado: "idle" }
  | { estado: "enviando" }
  | { estado: "exito" }
  | { estado: "error"; mensaje: string };

export function FormularioReporte() {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoNecesidad | null>(null);
  const [textoUbicacion, setTextoUbicacion] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [cantidadPersonas, setCantidadPersonas] = useState("");
  const [telefono, setTelefono] = useState("");
  const [coordenadas, setCoordenadas] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [gpsEstado, setGpsEstado] = useState<"esperando" | "ok" | "falla">(
    "esperando"
  );
  const [envio, setEnvio] = useState<EstadoEnvio>({ estado: "idle" });

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordenadas({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGpsEstado("ok");
      },
      () => setGpsEstado("falla"),
      { timeout: 5000 }
    );
  }, []);

  const puedeEnviar =
    tipo !== null &&
    (coordenadas !== null || textoUbicacion.trim().length > 0) &&
    envio.estado !== "enviando";

  const enviar = async () => {
    if (!tipo || !puedeEnviar) return;
    setEnvio({ estado: "enviando" });

    try {
      const res = await fetch(`${API_URL}/reportes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo,
          textoUbicacion: textoUbicacion.trim() || undefined,
          descripcion: descripcion.trim() || undefined,
          cantidadPersonas: cantidadPersonas
            ? Number(cantidadPersonas)
            : undefined,
          telefono: telefono.trim() || undefined,
          ...coordenadas,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(
          body?.message ?? `Error ${res.status}: no se pudo enviar el reporte`
        );
      }

      setEnvio({ estado: "exito" });
    } catch (err) {
      setEnvio({
        estado: "error",
        mensaje: err instanceof Error ? err.message : "Error desconocido",
      });
    }
  };

  if (envio.estado === "exito") {
    return (
      <div className="flex flex-col items-center gap-4 p-6 text-center">
        <span className="text-5xl">✅</span>
        <h2 className="text-xl font-semibold">Reporte enviado</h2>
        <p className="text-zinc-400">
          Tu reporte fue recibido y ya aparece en el mapa.
        </p>
        <button
          onClick={() => router.push("/")}
          className="mt-2 rounded-lg bg-red-600 px-6 py-3 font-medium text-white hover:bg-red-700"
        >
          Ver mapa
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <div>
        <label className="mb-2 block text-sm font-medium text-zinc-300">
          ¿Qué necesitás? *
        </label>
        <SelectorTipo seleccionado={tipo} onCambio={setTipo} />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">
          Ubicación
        </label>

        <div className="mb-2 flex items-center gap-2 text-xs">
          {gpsEstado === "ok" && (
            <span className="text-green-400">
              📍 GPS activo: {coordenadas!.lat.toFixed(4)},{" "}
              {coordenadas!.lng.toFixed(4)}
            </span>
          )}
          {gpsEstado === "esperando" && (
            <span className="text-zinc-500">Obteniendo ubicación...</span>
          )}
          {gpsEstado === "falla" && (
            <span className="text-amber-400">
              No se pudo obtener el GPS — escribí tu ubicación abajo
            </span>
          )}
        </div>

        <input
          type="text"
          value={textoUbicacion}
          onChange={(e) => setTextoUbicacion(e.target.value)}
          placeholder="Calle, colonia, referencia..."
          maxLength={200}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">
          Descripción (opcional)
        </label>
        <textarea
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Detalles de la emergencia..."
          maxLength={500}
          rows={3}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-300">
            Personas (opcional)
          </label>
          <input
            type="number"
            value={cantidadPersonas}
            onChange={(e) => setCantidadPersonas(e.target.value)}
            min={1}
            max={1000}
            placeholder="1"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-300">
            Teléfono (opcional)
          </label>
          <input
            type="tel"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="+503 0000-0000"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
        </div>
      </div>

      {envio.estado === "error" && (
        <div className="rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-400">
          {envio.mensaje}
        </div>
      )}

      <button
        onClick={enviar}
        disabled={!puedeEnviar}
        className="w-full rounded-lg bg-red-600 px-6 py-4 text-base font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
      >
        {envio.estado === "enviando" ? "Enviando..." : "Enviar reporte"}
      </button>
    </div>
  );
}
