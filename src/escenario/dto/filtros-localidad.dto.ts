import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { aBooleanoOpcional } from '../../jugador/dto/transformadores';

// Filtro opcional de GET /api/escenarios/{id}/localidades?activo= (ACUERDOS 17.3).
// "Vacío" (?activo=) = undefined = sin filtro.
export class FiltrosLocalidadDto {
  @IsOptional()
  @Transform(aBooleanoOpcional)
  @IsBoolean({ message: 'activo debe ser true o false' })
  activo?: boolean;
}
