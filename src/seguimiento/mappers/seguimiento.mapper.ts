import type { PartidoResumen } from '../../common/dto/partido-resumen.dto';
import { aFechaHoraIso } from '../../common/utils/fechas';
import type { Deporte } from '../../deporte/entities/deporte.entity';
import { DeporteMapper } from '../../deporte/mappers/deporte.mapper';
import type { Equipo } from '../../equipo/entities/equipo.entity';
import type { EquipoJugador } from '../../jugador/entities/equipo-jugador.entity';
import { EquipoResumenMapper } from '../../jugador/mappers/equipo-resumen.mapper';
import { JugadorMapper } from '../../jugador/mappers/jugador.mapper';
import { tieneResultado } from '../../partido/entities/estado-partido.enum';
import type { Partido } from '../../partido/entities/partido.entity';
import type { PelotaResponseDto } from '../dto/pelota-response.dto';
import type { PosicionItemDto } from '../dto/posiciones-request.dto';
import type { PosicionResponseDto } from '../dto/posicion-response.dto';
import type {
  EquipoPizarraDto,
  PizarraResponseDto,
} from '../dto/pizarra-response.dto';
import type { Pelota } from '../entities/pelota.entity';
import type { PosicionEspacial } from '../entities/posicion-espacial.entity';
import { TipoPosicion } from '../entities/tipo-posicion.enum';

// Mapper puro de seguimiento (HU-GC-09, ACUERDOS 17.4): entidad <-> DTO, sin reglas ni BD.
export class SeguimientoMapper {
  // Item del request + entidades que el service YA buscó → datos de la entidad.
  // x e y se guardan como texto con 2 decimales porque la columna es DECIMAL(5,2).
  // jugador y pelota: solo se usa su id, por eso basta con { id } (no hace falta cargar el jugador).
  static aDatosEntidad(
    item: PosicionItemDto,
    partido: Partido,
    pelota: Pelota | null,
  ): Partial<PosicionEspacial> {
    const datos: Partial<PosicionEspacial> = {
      partido,
      tipo: item.tipo,
      jugador: null,
      pelota: null,
      x: item.x.toFixed(2),
      y: item.y.toFixed(2),
    };
    // JUGADOR lleva jugador y PELOTA lleva pelota; la otra columna queda en null (15.6).
    if (item.tipo === TipoPosicion.JUGADOR) {
      datos.jugador = { id: item.jugadorId } as PosicionEspacial['jugador'];
    } else {
      datos.pelota = pelota;
    }
    return datos;
  }

  // PosicionResponse (17.4). El DECIMAL llega como texto ("35.50"): Number() lo vuelve número.
  // equipoId lo calcula el service (sale de los contratos); null para la pelota.
  static aPosicionResponse(
    posicion: PosicionEspacial,
    partidoId: number,
    equipoId: number | null,
  ): PosicionResponseDto {
    return {
      id: posicion.id,
      partidoId,
      tipo: posicion.tipo,
      jugadorId: posicion.jugador ? posicion.jugador.id : null,
      equipoId,
      x: Number(posicion.x),
      y: Number(posicion.y),
      registradaEn: aFechaHoraIso(posicion.registradaEn),
    };
  }

  static aPelotaResponse(pelota: Pelota): PelotaResponseDto {
    return { id: pelota.id, descripcion: pelota.descripcion ?? null };
  }

  // PartidoResumen (5.6). Requiere equipoLocal y equipoVisitante cargados.
  // Existe uno parecido en fase/ (C) y en boleto/ (A); no se reutiliza para no depender de carpetas
  // ajenas. Unificarlo en common/ lo decidiría A.
  static aPartidoResumen(partido: Partido): PartidoResumen {
    return {
      id: partido.id,
      equipoLocal: EquipoResumenMapper.aResumen(partido.equipoLocal),
      equipoVisitante: EquipoResumenMapper.aResumen(partido.equipoVisitante),
      fechaHora: aFechaHoraIso(partido.fechaHora),
      estado: partido.estado,
      marcadorLocal: partido.marcadorLocal ?? null,
      marcadorVisitante: partido.marcadorVisitante ?? null,
      tieneResultado: tieneResultado(partido),
      ronda: partido.ronda ?? null,
      numeroLlave: partido.numeroLlave ?? null,
    };
  }

  // Equipo + los contratos activos de ese equipo (cada contrato trae su jugador cargado).
  static aEquipoPizarra(
    equipo: Equipo,
    contratos: EquipoJugador[],
  ): EquipoPizarraDto {
    return {
      id: equipo.id,
      nombre: equipo.nombre,
      jugadores: contratos.map((contrato) => ({
        id: contrato.jugador.id,
        nombreCompleto: JugadorMapper.nombreCompleto(contrato.jugador),
      })),
    };
  }

  // PizarraResponse (17.4). Requiere partido con equipos y deporte ya buscado por el service.
  static aPizarraResponse(
    partido: Partido,
    deporte: Deporte,
    contratosLocal: EquipoJugador[],
    contratosVisitante: EquipoJugador[],
    pelota: Pelota | null,
    ultimasPosiciones: PosicionResponseDto[],
  ): PizarraResponseDto {
    return {
      partido: SeguimientoMapper.aPartidoResumen(partido),
      deporte: DeporteMapper.aResumen(deporte),
      equipoLocal: SeguimientoMapper.aEquipoPizarra(
        partido.equipoLocal,
        contratosLocal,
      ),
      equipoVisitante: SeguimientoMapper.aEquipoPizarra(
        partido.equipoVisitante,
        contratosVisitante,
      ),
      pelota: pelota ? SeguimientoMapper.aPelotaResponse(pelota) : null,
      ultimasPosiciones,
    };
  }
}
