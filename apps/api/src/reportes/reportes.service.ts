import { Injectable, Logger, BadRequestException, InternalServerErrorException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CrearReporteDto } from './dto/crear-reporte.dto'
import { FiltroReportesDto } from './dto/filtro-reportes.dto'
import { FuenteReporte } from '@sismos-sv/types'
import * as crypto from 'crypto'

@Injectable()
export class ReportesService {
  private readonly logger = new Logger(ReportesService.name)

  constructor(private readonly prisma: PrismaService) { }

  async crear(dto: CrearReporteDto, ip: string) {
    if (!dto.textoUbicacion && (dto.lat === undefined || dto.lng === undefined)) {
      throw new BadRequestException('Se requiere al menos texto de ubicación o de coordenadas GPS')
    }
    const hashIp = crypto.createHash('sha256').update(ip).digest('hex')

    try {
      return await this.prisma.reporte.create({
        data: { ...dto, hashIp, fuente: FuenteReporte.WEB },
        select: this.seleccionPublica(),
      })
    } catch (error) {
      this.logger.error('Error al crear reporte', { error, tipo: dto.tipo })
      throw new InternalServerErrorException('No se pudo guardar el reporte')
    }
  }

  async crearDesdeSms(dto: CrearReporteDto) {
    try {
      return await this.prisma.reporte.create({
        data: { ...dto, fuente: FuenteReporte.SMS },
        select: this.seleccionPublica(),
      })
    } catch (error) {
      this.logger.error('Error al crear reporte desde SMS', { error, tipo: dto.tipo, telefono: dto.telefono })
      throw new InternalServerErrorException('No se pudo guardar el reporte')
    }
  }

  async obtenerTodos(filtro: FiltroReportesDto) {
    return this.prisma.reporte.findMany({
      where: {
        ...(filtro.tipo && { tipo: filtro.tipo }),
        ...(filtro.estado && { estado: filtro.estado }),
        ...(filtro.desde && { creadoEn: { gte: new Date(filtro.desde) } }),
      },
      select: this.seleccionPublica(),
      orderBy: { creadoEn: 'desc' },
      take: 500,
    })
  }

  private seleccionPublica() {
    return {
      id: true,
      creadoEn: true,
      lat: true,
      lng: true,
      textoUbicacion: true,
      tipo: true,
      descripcion: true,
      cantidadPersonas: true,
      estado: true,
      fuente: true,
    }
  }
}

