import { EscenarioResumenDto } from '../../common/dto/escenario-resumen.dto';

// EscenarioResponse (ACUERDOS 17.1). Es lo que sale por HTTP: nunca la entidad.
export class EscenarioResponseDto {
  id!: number;
  nombre!: string;
  direccion!: string | null;
  ciudad!: string | null;
  capacidad!: number | null;
  activo!: boolean;
  escenarioPadre!: EscenarioResumenDto | null;
  subescenarios!: EscenarioResumenDto[];
  fechaCreacion!: string; // "yyyy-MM-ddTHH:mm:ss"
}
