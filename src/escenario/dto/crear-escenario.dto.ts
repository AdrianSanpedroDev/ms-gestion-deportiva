import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';
import { recortar, recortarOpcional } from '../../jugador/dto/transformadores';

// EscenarioRequest (ACUERDOS 17.1). El PUT usa este mismo DTO (reemplaza el recurso completo).
// Aquí solo va la FORMA del dato (tipo, largo, mínimo). Las reglas que consultan la BD
// (nombre repetido, padre activo, ciclos, capacidad) van en el service.
export class CrearEscenarioDto {
  @Transform(recortar)
  @MaxLength(150, { message: 'El nombre admite máximo 150 caracteres' })
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  nombre!: string;

  // Opcionales: "" o "   " se vuelven null antes de validar.
  @Transform(recortarOpcional)
  @IsOptional()
  @MaxLength(255, { message: 'La dirección admite máximo 255 caracteres' })
  @IsString({ message: 'La dirección debe ser texto' })
  direccion?: string | null;

  @Transform(recortarOpcional)
  @IsOptional()
  @MaxLength(100, { message: 'La ciudad admite máximo 100 caracteres' })
  @IsString({ message: 'La ciudad debe ser texto' })
  ciudad?: string | null;

  // @IsOptional deja pasar null y undefined: "sin capacidad" es válido.
  @IsOptional()
  @Min(1, { message: 'La capacidad debe ser mayor o igual a 1' })
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  capacidad?: number | null;

  // null = escenario principal (sin padre).
  @IsOptional()
  @Min(1, { message: 'El id del escenario padre debe ser mayor o igual a 1' })
  @IsInt({ message: 'El id del escenario padre debe ser un número entero' })
  escenarioPadreId?: number | null;
}
