"use client";

import { TipoNecesidad } from "@sismos-sv/types";

const OPCIONES: { valor: TipoNecesidad; emoji: string; etiqueta: string }[] = [
  { valor: TipoNecesidad.ATRAPADO, emoji: "🆘", etiqueta: "Atrapado" },
  { valor: TipoNecesidad.MEDICO, emoji: "🏥", etiqueta: "Médico" },
  { valor: TipoNecesidad.AGUA, emoji: "💧", etiqueta: "Agua" },
  { valor: TipoNecesidad.COMIDA, emoji: "🍞", etiqueta: "Comida" },
  { valor: TipoNecesidad.REFUGIO, emoji: "🏠", etiqueta: "Refugio" },
  { valor: TipoNecesidad.DESAPARECIDO, emoji: "🔍", etiqueta: "Desaparecido" },
  { valor: TipoNecesidad.OTRO, emoji: "📍", etiqueta: "Otro" },
];

interface SelectorTipoProps {
  seleccionado: TipoNecesidad | null;
  onCambio: (tipo: TipoNecesidad) => void;
}

export function SelectorTipo({ seleccionado, onCambio }: SelectorTipoProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {OPCIONES.map((op) => (
        <button
          key={op.valor}
          type="button"
          onClick={() => onCambio(op.valor)}
          className={`flex flex-col items-center gap-1 rounded-xl border-2 p-4 transition-colors ${
            seleccionado === op.valor
              ? "border-red-500 bg-red-500/10"
              : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
          }`}
        >
          <span className="text-3xl">{op.emoji}</span>
          <span className="text-sm font-medium">{op.etiqueta}</span>
        </button>
      ))}
    </div>
  );
}
