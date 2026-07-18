import { Injectable } from '@nestjs/common'
import { TipoNecesidad, CrearReporteDto } from '@sismos-sv/types'



interface ReglaTipo {
  tipo: TipoNecesidad
  raices: string[]
}

@Injectable()
export class SmsParserService {
  // El orden importa: es la prioridad cuando hay varias keywords en el texto
  private readonly REGLAS: ReglaTipo[] = [
    { tipo: TipoNecesidad.ATRAPADO, raices: ['atrapad', 'enterrad', 'escombro'] },
    { tipo: TipoNecesidad.MEDICO, raices: ['herid', 'medic', 'sangr', 'fractur', 'embarazad'] },
    { tipo: TipoNecesidad.DESAPARECIDO, raices: ['desaparecid', 'extraviad'] },
    { tipo: TipoNecesidad.AGUA, raices: ['agua'] },
    { tipo: TipoNecesidad.COMIDA, raices: ['comida', 'aliment', 'hambre'] },
    { tipo: TipoNecesidad.REFUGIO, raices: ['refugi', 'albergue'] },
  ]
  private readonly patrones = this.REGLAS.map((regla) => ({
    tipo: regla.tipo,
    regex: new RegExp(`\\b(${regla.raices.join('|')})\\w{0,4}\\b`, 'gi')
  }))

  parsear(cuerpo: string, telefono: string): CrearReporteDto {
    const normalizado = cuerpo
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/^ayuda\s*/i, '')
      .trim()

    const tipo = this.detectarTipo(normalizado)
    const cantidadPersonas = this.detectarCantidad(normalizado)
    const textoUbicacion = this.extraerUbicacion(normalizado)

    return {
      tipo,
      textoUbicacion: textoUbicacion || cuerpo.trim(),
      cantidadPersonas,
      telefono,
      descripcion: cuerpo.trim(),
    }
  }

  private detectarTipo(texto: string): TipoNecesidad {
    for (const { tipo, regex } of this.patrones) {
      if (texto.match(regex)) return tipo
    }
    return TipoNecesidad.OTRO
  }

  private detectarCantidad(texto: string): number | undefined {
    const match = texto.match(/(\d+)\s*personas?/)
    if (!match) return undefined
    const cantidad = parseInt(match[1], 10)
    // Respetar los límites del dominio (1–1000) sin rechazar el reporte
    return Math.min(Math.max(cantidad, 1), 1000)
  }

  private extraerUbicacion(texto: string): string {
    let resultado = texto
    for (const { regex } of this.patrones) {
      resultado = resultado.replace(regex, '')
    }
    return resultado
      .replace(/\d+\s*personas?/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }
}
