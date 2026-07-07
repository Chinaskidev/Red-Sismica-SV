"use client";

import { TipoNecesidad, EstadoReporte } from "@sismos-sv/types";

const TIPOS = [
  { valor: TipoNecesidad.ATRAPADO, etiqueta: "🆘 Atrapado" },
  { valor: TipoNecesidad.MEDICO, etiqueta: "🏥 Médico" },
  { valor: TipoNecesidad.AGUA, etiqueta: "💧 Agua" },
  { valor: TipoNecesidad.COMIDA, etiqueta: "🍞 Comida" },
  { valor: TipoNecesidad.REFUGIO, etiqueta: "🏠 Refugio" },
  { valor: TipoNecesidad.DESAPARECIDO, etiqueta: "🔍 Desaparecido" },
  { valor: TipoNecesidad.OTRO, etiqueta: "📍 Otro" },
];

const ESTADOS = [
  { valor: EstadoReporte.ACTIVO, etiqueta: "Activo" },
  { valor: EstadoReporte.EN_ATENCION, etiqueta: "En atención" },
  { valor: EstadoReporte.RESUELTO, etiqueta: "Resuelto" },
];

export interface FiltroActivo {
  tipo?: TipoNecesidad;
  estado?: EstadoReporte;
}

interface PanelFiltrosProps {
  filtro: FiltroActivo;
  onCambio: (filtro: FiltroActivo) => void;
}

export function PanelFiltros({ filtro, onCambio }: PanelFiltrosProps) {
  const toggleTipo = (tipo: TipoNecesidad) => {
    onCambio({
      ...filtro,
      tipo: filtro.tipo === tipo ? undefined : tipo,
    });
  };

  const toggleEstado = (estado: EstadoReporte) => {
    onCambio({
      ...filtro,
      estado: filtro.estado === estado ? undefined : estado,
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-zinc-900/95 p-3 text-sm shadow-lg backdrop-blur">
      <div className="flex flex-wrap gap-2">
        {TIPOS.map((t) => (
          <button
            key={t.valor}
            onClick={() => toggleTipo(t.valor)}
            className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
              filtro.tipo === t.valor
                ? "bg-red-600 text-white"
                : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            }`}
          >
            {t.etiqueta}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-zinc-700 pt-2">
        {ESTADOS.map((e) => (
          <button
            key={e.valor}
            onClick={() => toggleEstado(e.valor)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              filtro.estado === e.valor
                ? "bg-blue-600 text-white"
                : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
            }`}
          >
            {e.etiqueta}
          </button>
        ))}
      </div>
    </div>
  );
}
