import { TipoNecesidad, CrearReporteDto } from '@sismos-sv/types'

export function esCoordenadaValida(lat?: number, lng?: number): boolean {
  if (lat === undefined || lng === undefined) return false
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

export function esTextoUbicacionValido(texto?: string): boolean {
  if (!texto) return false
  return texto.trim().length > 0 && texto.trim().length <= 200
}

export function tieneUbicacionValida(dto: CrearReporteDto): boolean {
  if (esCoordenadaValida(dto.lat, dto.lng)) return true
  if (esTextoUbicacionValido(dto.textoUbicacion)) return true
  return false
}

export function esTipoValido(tipo?: string): tipo is TipoNecesidad {
  if (!tipo) return false
  return Object.values(TipoNecesidad).includes(tipo as TipoNecesidad)
}

export function esTelefonoValido(telefono?: string): boolean {
  if (!telefono) return false
  const regex = /^\+?[0-9\s\-()]{7,15}$/
  return regex.test(telefono)
}

export function sanitizarTexto(texto: string): string {
  return texto.trim().replace(/[<>]/g, '')
}

