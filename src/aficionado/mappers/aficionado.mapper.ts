import type { UsuarioToken } from '../../common/seguridad/usuario-token';
import { aFechaHoraIso } from '../../common/utils/fechas';
import type { Jugador } from '../../jugador/entities/jugador.entity';
import type { AficionadoResponseDto } from '../dto/aficionado-response.dto';
import type { AficionadoResumenDto } from '../dto/aficionado-resumen.dto';
import type { EquipoInteresResponseDto } from '../dto/equipo-interes-response.dto';
import type { MisPerfilesResponseDto } from '../dto/mis-perfiles-response.dto';
import type { AficionadoEquipo } from '../entities/aficionado-equipo.entity';
import type { Aficionado } from '../entities/aficionado.entity';

export class AficionadoMapper {
  static aResponse(aficionado: Aficionado): AficionadoResponseDto {
    return {
      id: aficionado.id,
      usuarioId: aficionado.usuarioId,
      correo: aficionado.correo,
      nombre: aficionado.nombre,
      telefono: aficionado.telefono ?? null,
      activo: aficionado.activo,
      fechaCreacion: aFechaHoraIso(aficionado.fechaCreacion),
    };
  }

  static aMisPerfiles(
    usuario: UsuarioToken,
    aficionado: Aficionado | null,
    jugador: Jugador | null,
  ): MisPerfilesResponseDto {
    return {
      usuarioId: usuario.id,
      correo: usuario.correo,
      hincha: aficionado
        ? {
            id: aficionado.id,
            nombre: aficionado.nombre,
            telefono: aficionado.telefono ?? null,
          }
        : null,
      jugador: jugador
        ? {
            id: jugador.id,
            nombreCompleto: `${jugador.nombres} ${jugador.apellidos}`,
            tipoDocumento: jugador.tipoDocumento,
            numeroDocumento: jugador.numeroDocumento,
          }
        : null,
    };
  }

  static aEquipoInteres(relacion: AficionadoEquipo): EquipoInteresResponseDto {
    return {
      id: relacion.id,
      equipo: {
        id: relacion.equipo.id,
        nombre: relacion.equipo.nombre,
        activo: relacion.equipo.activo,
      },
      fechaAsociacion: aFechaHoraIso(relacion.fechaAsociacion),
    };
  }

  static aAficionadoResumen(relacion: AficionadoEquipo): AficionadoResumenDto {
    return {
      id: relacion.aficionado.id,
      usuarioId: relacion.aficionado.usuarioId,
      nombre: relacion.aficionado.nombre,
      correo: relacion.aficionado.correo,
      telefono: relacion.aficionado.telefono ?? null,
      fechaAsociacion: aFechaHoraIso(relacion.fechaAsociacion),
    };
  }
}
