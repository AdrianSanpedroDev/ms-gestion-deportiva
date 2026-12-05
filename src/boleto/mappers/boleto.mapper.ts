import { aFechaHoraIso } from '../../common/utils/fechas';
import { PartidoResumen } from '../../common/dto/partido-resumen.dto';
import { EquipoResumenMapper } from '../../jugador/mappers/equipo-resumen.mapper';
import { Partido } from '../../partido/entities/partido.entity';
import { tieneResultado } from '../../partido/entities/estado-partido.enum';
import { BoletoResponseDto } from '../dto/boleto-response.dto';
import { Boleto } from '../entities/boleto.entity';
import { LocalidadPago } from '../repositories/boleto.repository';
import { PerfilAficionadoPago } from '../../pago/repositories/aficionado-pago.repository';

export class BoletoMapper {
  static partidoResumen(partido: Partido): PartidoResumen {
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

  static aRespuesta(
    boleto: Boleto,
    localidad: LocalidadPago,
    aficionado: PerfilAficionadoPago,
    partido: Partido = boleto.partido,
  ): BoletoResponseDto {
    return {
      id: boleto.id,
      partido: this.partidoResumen(partido),
      localidad: {
        id: Number(localidad.id),
        nombre: localidad.nombre,
      },
      aficionado: {
        id: aficionado.id,
        nombre: aficionado.nombre,
      },
      valor: Number(boleto.valor),
      estado: boleto.estado,
      referencia: boleto.referencia,
      refPayco: boleto.refPayco,
      fechaCompra: aFechaHoraIso(boleto.fechaCompra),
      fechaPago: boleto.fechaPago ? aFechaHoraIso(boleto.fechaPago) : null,
    };
  }
}
