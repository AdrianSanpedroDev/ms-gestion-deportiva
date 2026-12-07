import { IsInt, IsNotEmpty, Min } from 'class-validator';

// Body de POST /api/mis-equipos (ACUERDOS 17.8 · HU-GE-05).
// Orden de decoradores: de abajo hacia arriba gana el más cercano a la propiedad (@IsNotEmpty).
export class AgregarEquipoInteresDto {
  @Min(1, { message: 'El id del equipo debe ser mayor o igual a 1' })
  @IsInt({ message: 'El id del equipo debe ser un número entero' })
  @IsNotEmpty({ message: 'El equipo es obligatorio' })
  equipoId!: number;
}
