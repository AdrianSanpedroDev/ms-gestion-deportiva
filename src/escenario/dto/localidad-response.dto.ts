import { EscenarioResumenDto } from '../../common/dto/escenario-resumen.dto';

// LocalidadResponse (ACUERDOS 17.3). Es lo que sale por HTTP: nunca la entidad.
// precio es number aquí (el front lo suma y lo formatea); en la entidad es string porque DECIMAL llega como texto.
export class LocalidadResponseDto {
  id!: number;
  escenario!: EscenarioResumenDto;
  nombre!: string;
  capacidad!: number;
  precio!: number;
  activo!: boolean;
}
