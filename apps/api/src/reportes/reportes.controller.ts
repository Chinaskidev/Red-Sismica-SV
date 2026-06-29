import { Controller, Get, Post, Body, Ip, Query, UseGuards } from '@nestjs/common'
import { ReportesService } from './reportes.service'
import { CrearReporteDto } from './dto/crear-reporte.dto'
import { FiltroReportesDto } from './dto/filtro-reportes.dto'
import { RateLimitGuard } from '../guards/rate-limit.guard'

@Controller('reportes')
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) { }

  @Post()
  @UseGuards(RateLimitGuard)
  async crear(
    @Body() dto: CrearReporteDto,
    @Ip() ip: string
  ) {
    return this.reportesService.crear(dto, ip)
  }

  @Get()
  async obtenerTodos(@Query() filtro: FiltroReportesDto) {
    return this.reportesService.obtenerTodos(filtro)
  }
}
