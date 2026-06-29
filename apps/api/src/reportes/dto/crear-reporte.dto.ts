import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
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
