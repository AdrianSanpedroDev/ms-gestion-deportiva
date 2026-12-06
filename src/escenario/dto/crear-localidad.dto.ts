import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';
import { recortar } from '../../jugador/dto/transformadores';

// LocalidadRequest (ACUERDOS 17.3). El PUT usa este mismo DTO.
// Aquí solo va la FORMA del dato; las reglas que consultan la BD (nombre repetido, aforo) van en el service.
export class CrearLocalidadDto {
  @Transform(recortar)
  @MaxLength(60, { message: 'El nombre admite máximo 60 caracteres' })
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @Min(1, { message: 'La capacidad debe ser mayor o igual a 1' })
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  capacidad!: number;

  @Min(0, { message: 'El precio debe ser mayor o igual a 0' })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El precio debe ser un número con máximo 2 decimales' },
  )
  precio!: number;
}
