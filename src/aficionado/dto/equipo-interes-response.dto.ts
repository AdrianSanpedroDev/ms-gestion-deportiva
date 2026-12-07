import type { EquipoResumen } from '../../common/dto/equipo-resumen.dto';

export interface EquipoInteresResponseDto {
  id: number;
  equipo: EquipoResumen;
  fechaAsociacion: string;
}
