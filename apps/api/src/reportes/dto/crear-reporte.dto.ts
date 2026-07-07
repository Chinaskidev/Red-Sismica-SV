import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { Transform } from 'class-transformer'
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
  tipo!: TipoNecesidad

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
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/[\s\-()]/g, '') : value
  )
  @Matches(/^(\+503)?[267]\d{7}$/, {
    message: 'Teléfono inválido: se esperan 8 dígitos de El Salvador',
  })
  telefono?: string

}
