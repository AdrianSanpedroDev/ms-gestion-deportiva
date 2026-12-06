import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { aBooleanoOpcional } from '../../jugador/dto/transformadores';

// Filtros opcionales de GET /api/escenarios?activo=&soloPrincipales= (ACUERDOS 17.1).
// "Vacío" (?activo=) = undefined = sin filtro.
export class FiltrosEscenarioDto {
  @IsOptional()
  @Transform(aBooleanoOpcional)
  @IsBoolean({ message: 'activo debe ser true o false' })
  activo?: boolean;

  // true = solo escenarios sin padre (los principales).
  @IsOptional()
  @Transform(aBooleanoOpcional)
  @IsBoolean({ message: 'soloPrincipales debe ser true o false' })
  soloPrincipales?: boolean;
}
