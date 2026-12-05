import { aFechaHoraIso } from '../../common/utils/fechas';
import { EquipoResumenMapper } from '../../jugador/mappers/equipo-resumen.mapper';
import { Partido } from '../../partido/entities/partido.entity';
import { tieneResultado } from '../../partido/entities/estado-partido.enum';
import { ApuestaResponseDto } from '../dto/apuesta-response.dto';
import { CuotaPartidoResponseDto } from '../dto/cuota-partido-response.dto';
import { Apuesta } from '../entities/apuesta.entity';
import { CuotaPartido } from '../entities/cuota-partido.entity';

export class ApuestaMapper {
  static aCuota(cuota: CuotaPartido): CuotaPartidoResponseDto {
    return {
      partidoId: cuota.partido.id,
      cuotaLocal: Number(cuota.cuotaLocal),
      cuotaEmpate: Number(cuota.cuotaEmpate),
      cuotaVisitante: Number(cuota.cuotaVisitante),
      apuestasAbiertas: cuota.apuestasAbiertas,
    };
  }

  static aRespuesta(apuesta: Apuesta, partido = apuesta.partido): ApuestaResponseDto {
    return {
      id: apuesta.id,
      partido: this.partidoResumen(partido),
      seleccion: apuesta.seleccion,
      valor: Number(apuesta.valor),
      cuota: Number(apuesta.cuota),
      estado: apuesta.estado,
      valorPagado:
        apuesta.valorPagado === null ? null : Number(apuesta.valorPagado),
      metodoPago: {
        id: apuesta.metodoPagoAficionado.id,
        alias: apuesta.metodoPagoAficionado.alias,
      },
      fechaApuesta: aFechaHoraIso(apuesta.fechaApuesta),
      fechaLiquidacion: apuesta.fechaLiquidacion
        ? aFechaHoraIso(apuesta.fechaLiquidacion)
        : null,
    };
  }

  static partidoResumen(partido: Partido): ApuestaResponseDto['partido'] {
    return {
      id: partido.id,
      equipoLocal: EquipoResumenMapper.aResumen(partido.equipoLocal),
      equipoVisitante: EquipoResumenMapper.aResumen(partido.equipoVisitante),
      fechaHora: aFechaHoraIso(partido.fechaHora),
      estado: partido.estado,
      marcadorLocal: partido.marcadorLocal,
      marcadorVisitante: partido.marcadorVisitante,
      tieneResultado: tieneResultado(partido),
      ronda: partido.ronda,
      numeroLlave: partido.numeroLlave,
    };
  }
}
