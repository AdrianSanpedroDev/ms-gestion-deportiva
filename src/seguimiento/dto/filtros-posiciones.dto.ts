import { Transform } from 'class-transformer';
import { IsISO8601, IsOptional } from 'class-validator';
import { aTextoFiltro } from '../../jugador/dto/transformadores';

// Filtro opcional de GET /api/partidos/{partidoId}/posiciones?desde= (17.4).
// "?desde=" vacío → undefined = sin filtro. El service solo pone la condición si vino.
export class FiltrosPosicionesDto {
  @IsOptional()
  @Transform(aTextoFiltro)
  @IsISO8601({}, { message: 'desde debe ser una fecha ISO (ej.: 2026-12-05T16:00:00)' })
  desde?: string;
}
