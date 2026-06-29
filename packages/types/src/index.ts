export enum TipoNecesidad {
  ATRAPADO = 'ATRAPADO',
  MEDICO = 'MEDICO',
  AGUA = 'AGUA',
  COMIDA = 'COMIDA',
  REFUGIO = 'REFUGIO',
  DESAPARECIDO = 'DESAPARECIDO',
  OTRO = 'OTRO',
}

export enum EstadoReporte {
  ACTIVO = 'ACTIVO',
  EN_ATENCION = 'EN_ATENCION',
  RESUELTO = 'RESUELTO',
}

export enum FuenteReporte {
  WEB = 'WEB',
  SMS = 'SMS',
}

export interface Reporte {
  id: string
  creadoEn: string
  lat: number | null
  lng: number | null
  textoUbicacion: string | null
  tipo: TipoNecesidad
  descripcion: string | null
  cantidadPersonas: number | null
  estado: EstadoReporte
  fuente: FuenteReporte
  telefono?: string
  hashIp?: string
}

export interface CrearReporteDto {
  lat?: number
  lng?: number
  textoUbicacion?: string
  tipo: TipoNecesidad
  descripcion?: string
  cantidadPersonas?: number
  telefono?: string
}

export interface FiltroReportes {
  tipo?: TipoNecesidad
  estado?: EstadoReporte
  desde?: string
}
