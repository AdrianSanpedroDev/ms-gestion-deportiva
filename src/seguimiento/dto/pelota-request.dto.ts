import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { recortar } from '../../jugador/dto/transformadores';

// Body de PUT /api/partidos/{partidoId}/pelota (17.4): { "descripcion": "Balón oficial" }.
export class PelotaRequestDto {
  // recortar quita espacios a los lados antes de validar: "   " queda "" y @IsNotEmpty lo rechaza.
  @Transform(recortar)
  @MaxLength(100, { message: 'La descripción admite máximo 100 caracteres' })
  @IsString({ message: 'La descripción debe ser texto' })
  @IsNotEmpty({ message: 'La descripción es obligatoria' })
  descripcion!: string;
}
