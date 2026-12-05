import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, Max, Min } from 'class-validator';

export class CrearCuotaPartidoDto {
  @Type(() => Number)
  @Max(9999.99, { message: 'La cuota local no puede superar 9999.99' })
  @Min(1.01, { message: 'La cuota local debe ser mayor que 1' })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'La cuota local debe ser un número con máximo 2 decimales' },
  )
  cuotaLocal!: number;

  @Type(() => Number)
  @Max(9999.99, { message: 'La cuota de empate no puede superar 9999.99' })
  @Min(1.01, { message: 'La cuota de empate debe ser mayor que 1' })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'La cuota de empate debe ser un número con máximo 2 decimales' },
  )
  cuotaEmpate!: number;

  @Type(() => Number)
  @Max(9999.99, { message: 'La cuota visitante no puede superar 9999.99' })
  @Min(1.01, { message: 'La cuota visitante debe ser mayor que 1' })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'La cuota visitante debe ser un número con máximo 2 decimales' },
  )
  cuotaVisitante!: number;

  @IsBoolean({ message: 'apuestasAbiertas debe ser true o false' })
  apuestasAbiertas!: boolean;
}
