---
name: reportes
description: >
  Skill para trabajar en el módulo de reportes de sismos-sv: el núcleo del sistema.
  Usá este skill siempre que trabajes en ReportesModule, ReportesService, ReportesController,
  DTOs de reportes, queries Prisma sobre la tabla `reportes`, o cualquier lógica relacionada
  con crear, listar, filtrar o cambiar el estado de un reporte de emergencia.
  También se activa para cualquier discusión sobre el modelo de dominio, campos del schema,
  o reglas de negocio sobre los reportes.
---

# Skill: Módulo de Reportes

## Contexto de dominio

El `Reporte` es la entidad central del sistema. Representa una necesidad reportada por
un ciudadano durante un desastre. Puede venir desde web (formulario) o SMS (Twilio webhook).

Un reporte es válido si tiene:
- `tipo` (obligatorio siempre)
- `textoUbicacion` O (`lat` + `lng`) — al menos uno de los dos

El campo `telefono` es dato sensible. Nunca se expone en endpoints públicos.
El campo `hashIp` almacena SHA-256 de la IP, nunca la IP raw.

## Estructura del módulo

```
apps/api/src/reportes/
├── reportes.module.ts
├── reportes.controller.ts
├── reportes.service.ts
└── dto/
    ├── crear-reporte.dto.ts
    └── filtro-reportes.dto.ts
```

## Contratos de tipos

Siempre importar desde `@sismos-sv/types`:

```typescript
import {
  TipoNecesidad,
  EstadoReporte,
  FuenteReporte,
  Reporte,
  CrearReporteDto,
  FiltroReportes,
} from '@sismos-sv/types'
```

## Endpoints

### POST /reportes

- Entrada: `CrearReporteDto`
- Rate limiting: 5 requests por IP cada 10 minutos
- Hashea la IP antes de persistir
- Respuesta: `Reporte` completo (sin `telefono`)
- HTTP 400 si no hay ubicación (ni texto ni coordenadas)
- HTTP 400 si falta `tipo`

### GET /reportes

- Query params: `tipo`, `estado`, `desde` (ISO 8601)
- Sin autenticación
- Nunca incluir `telefono` ni `hashIp` en la respuesta
- Ordenado por `creadoEn` DESC
- Límite de 500 resultados por defecto para no reventar el mapa

## DTO esperado

```typescript
import { IsEnum, IsInt, IsNumber, IsOptional, IsPhoneNumber,
         IsString, Max, MaxLength, Min, Transform } from 'class-validator'
import { TipoNecesidad } from '@sismos-sv/types'

export class CrearReporteDto {
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  textoUbicacion?: string

  @IsEnum(TipoNecesidad)
  tipo: TipoNecesidad

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => value?.trim())
  descripcion?: string

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  cantidadPersonas?: number

  @IsOptional()
  @IsPhoneNumber()
  telefono?: string
}
```

## Service: patrón de implementación

```typescript
@Injectable()
export class ReportesService {
  private readonly logger = new Logger(ReportesService.name)

  constructor(private readonly prisma: PrismaService) {}

  async crear(dto: CrearReporteDto, ip: string): Promise<Reporte> {
    if (!dto.textoUbicacion && (dto.lat === undefined || dto.lng === undefined)) {
      throw new BadRequestException(
        'Se requiere al menos texto de ubicación o coordenadas GPS'
      )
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

  async obtenerTodos(filtro: FiltroReportesDto): Promise<Reporte[]> {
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

  // Nunca exponer telefono ni hashIp en la selección pública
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
```

## Reglas de negocio críticas

1. Un reporte NUNCA se borra — solo cambia de estado a RESUELTO
2. El estado solo puede avanzar: ACTIVO → EN_ATENCION → RESUELTO. No retrocede
3. Solo coordinadores autenticados pueden cambiar el estado (fase 2)
4. Reportes con `tipo: ATRAPADO` tienen prioridad visual en el mapa — el frontend los renderiza distinto, no el backend
5. Si el SMS no se puede parsear, se guarda como `tipo: OTRO` con el texto raw en `descripcion`. Nunca se descarta

## Errores comunes a evitar

- Exponer `telefono` en `GET /reportes` — es dato sensible
- Permitir lat fuera de [-90, 90] o lng fuera de [-180, 180]
- Borrar registros en lugar de cambiar estado
- Hacer `findMany` sin `take` — en un desastre puede haber miles de reportes 
