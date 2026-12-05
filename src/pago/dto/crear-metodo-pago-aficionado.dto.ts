import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { recortar, recortarOpcional } from '../../jugador/dto/transformadores';

export class CrearMetodoPagoAficionadoDto {
  @Type(() => Number)
  @Min(1, { message: 'El método de pago es inválido' })
  @IsInt({ message: 'El método de pago debe ser un número entero' })
  @IsNotEmpty({ message: 'El método de pago es obligatorio' })
  metodoPagoId!: number;

  @Transform(recortar)
  @MaxLength(60, { message: 'El alias no puede superar 60 caracteres' })
  @IsString({ message: 'El alias debe ser texto' })
  @IsNotEmpty({ message: 'El alias es obligatorio' })
  alias!: string;

  @Transform(recortar)
  @MaxLength(150, { message: 'El titular no puede superar 150 caracteres' })
  @IsString({ message: 'El titular debe ser texto' })
  @IsNotEmpty({ message: 'El titular es obligatorio' })
  titular!: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @Matches(/^\d{4}$/, {
    message: 'Los últimos dígitos deben contener exactamente 4 números',
  })
  ultimosDigitos?: string | null;

  @Transform(recortarOpcional)
  @IsOptional()
  @MaxLength(60, { message: 'El banco no puede superar 60 caracteres' })
  @IsString({ message: 'El banco debe ser texto' })
  banco?: string | null;

  @Transform(recortarOpcional)
  @IsOptional()
  @MaxLength(20, { message: 'El teléfono no puede superar 20 caracteres' })
  @IsString({ message: 'El teléfono debe ser texto' })
  telefono?: string | null;
}
