import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, Min } from 'class-validator';

export class CrearBoletoDto {
  @Type(() => Number)
  @Min(1, { message: 'El id del partido debe ser mayor o igual a 1' })
  @IsInt({ message: 'El id del partido debe ser un número entero' })
  @IsNotEmpty({ message: 'El partido es obligatorio' })
  partidoId!: number;

  @Type(() => Number)
  @Min(1, { message: 'El id de la localidad debe ser mayor o igual a 1' })
  @IsInt({ message: 'El id de la localidad debe ser un número entero' })
  @IsNotEmpty({ message: 'La localidad es obligatoria' })
  localidadId!: number;

  @Type(() => Number)
  @Min(1, { message: 'El método de pago debe ser un número positivo' })
  @IsInt({ message: 'El método de pago debe ser un número entero' })
  metodoPagoId!: number;
}
