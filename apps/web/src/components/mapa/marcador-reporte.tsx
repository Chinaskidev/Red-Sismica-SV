import L from "leaflet";
import { TipoNecesidad } from "@sismos-sv/types";

const ICONOS: Record<TipoNecesidad, { emoji: string; color: string }> = {
  [TipoNecesidad.ATRAPADO]: { emoji: "🆘", color: "#ef4444" },
  [TipoNecesidad.MEDICO]: { emoji: "🏥", color: "#f97316" },
  [TipoNecesidad.AGUA]: { emoji: "💧", color: "#3b82f6" },
  [TipoNecesidad.COMIDA]: { emoji: "🍞", color: "#eab308" },
  [TipoNecesidad.REFUGIO]: { emoji: "🏠", color: "#8b5cf6" },
  [TipoNecesidad.DESAPARECIDO]: { emoji: "🔍", color: "#6b7280" },
  [TipoNecesidad.OTRO]: { emoji: "📍", color: "#6b7280" },
};

export function crearIcono(tipo: TipoNecesidad): L.DivIcon {
  const { emoji, color } = ICONOS[tipo];
  return L.divIcon({
    html: `<div style="
      background: ${color};
      width: 36px; height: 36px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      display: flex; align-items: center; justify-content: center;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    ">
      <span style="transform: rotate(45deg); font-size: 16px">${emoji}</span>
    </div>`,
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  });
}
