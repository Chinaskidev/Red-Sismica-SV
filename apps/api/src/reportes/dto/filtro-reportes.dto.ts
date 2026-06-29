import { IsDateString, IsEnum, IsOptional, IsString } from "class-validator";
import { TipoNecesidad, EstadoReporte } from "@sismos-sv/types";

export class FiltroReportesDto {
  @IsOptional()
  @IsEnum(TipoNecesidad)
  tipo?: TipoNecesidad


  @IsOptional()
  @IsEnum(EstadoReporte)
  estado?: EstadoReporte

  @IsOptional()
  @IsDateString()
  desde?: string
}
