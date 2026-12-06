import { aFechaHoraIso } from '../../common/utils/fechas';
import { EscenarioTorneoResponseDto } from '../dto/escenario-torneo-response.dto';
import { EscenarioTorneo } from '../entities/escenario-torneo.entity';
import { EscenarioMapper } from './escenario.mapper';

export class EscenarioTorneoMapper {
  // Entidad → DTO. Necesita torneo y escenario cargados (relations en el find).
  static aResponse(asignacion: EscenarioTorneo): EscenarioTorneoResponseDto {
    return {
      id: asignacion.id,
      torneo: {
        id: asignacion.torneo.id,
        nombre: asignacion.torneo.nombre,
        estado: asignacion.torneo.estado,
      },
      escenario: EscenarioMapper.aResumen(asignacion.escenario),
      fechaAsignacion: aFechaHoraIso(asignacion.fechaAsignacion),
    };
  }
}
