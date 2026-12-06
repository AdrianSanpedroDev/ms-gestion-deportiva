import { EscenarioResumenDto } from '../../common/dto/escenario-resumen.dto';
import { TorneoResumenDto } from '../../common/dto/torneo-resumen.dto';

// EscenarioTorneoResponse (ACUERDOS 17.2). Es lo que sale por HTTP: nunca la entidad.
export class EscenarioTorneoResponseDto {
  id!: number;
  torneo!: TorneoResumenDto;
  escenario!: EscenarioResumenDto;
  fechaAsignacion!: string; // 'yyyy-MM-ddTHH:mm:ss'
}
