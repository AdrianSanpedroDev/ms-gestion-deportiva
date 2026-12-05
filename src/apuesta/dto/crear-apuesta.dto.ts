import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsNotEmpty, Min } from 'class-validator';
import { SeleccionApuesta } from '../entities/seleccion-apuesta.enum';

export class CrearApuestaDto {
  @Type(() => Number)
  @Min(1, { message: 'El id del partido debe ser mayor o igual a 1' })
  @IsInt({ message: 'El id del partido debe ser un número entero' })
  @IsNotEmpty({ message: 'El partido es obligatorio' })
  partidoId!: number;

  @IsEnum(SeleccionApuesta, {
    message: `La selección debe ser uno de estos valores: ${Object.values(SeleccionApuesta).join(', ')}`,
  })
  seleccion!: SeleccionApuesta;

  @Type(() => Number)
  @Min(0.01, { message: 'El valor de la apuesta debe ser mayor que 0' })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El valor debe ser un número con máximo 2 decimales' },
  )
  valor!: number;

  @Type(() => Number)
  @Min(1, { message: 'El método de pago debe ser un número positivo' })
  @IsInt({ message: 'El método de pago debe ser un número entero' })
  metodoPagoId!: number;
}
