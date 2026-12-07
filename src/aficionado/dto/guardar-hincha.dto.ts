import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

type Entrada = { value: unknown };

const recortar = ({ value }: Entrada) =>
  typeof value === 'string' ? value.trim() : value;

const recortarOpcional = ({ value }: Entrada) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? null : limpio;
};

// Body de POST y PUT /api/mis-perfiles/hincha (ACUERDOS 17.6).
// Orden de decoradores: de abajo hacia arriba gana el más cercano a la propiedad (@IsNotEmpty).
export class GuardarHinchaDto {
  @Transform(recortar)
  @MaxLength(150, { message: 'El nombre admite máximo 150 caracteres' })
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @MaxLength(20, { message: 'El teléfono admite máximo 20 caracteres' })
  @IsString({ message: 'El teléfono debe ser texto' })
  telefono?: string | null;
}
