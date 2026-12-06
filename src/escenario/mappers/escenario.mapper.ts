import { EscenarioResumenDto } from '../../common/dto/escenario-resumen.dto';
import { aFechaHoraIso } from '../../common/utils/fechas';
import { CrearEscenarioDto } from '../dto/crear-escenario.dto';
import { EscenarioResponseDto } from '../dto/escenario-response.dto';
import { Escenario } from '../entities/escenario.entity';

export class EscenarioMapper {
  static aResumen(escenario: Escenario): EscenarioResumenDto {
    return {
      id: escenario.id,
      nombre: escenario.nombre,
    };
  }

  // DTO de entrada → datos de la entidad. El padre NO se copia aquí: el service busca la entidad padre.
  // Los opcionales que no vienen quedan en null: el PUT reemplaza el recurso completo.
  static aDatosEntidad(dto: CrearEscenarioDto): Partial<Escenario> {
    return {
      nombre: dto.nombre,
      direccion: dto.direccion ?? null,
      ciudad: dto.ciudad ?? null,
      capacidad: dto.capacidad ?? null,
    };
  }

  static aResponse(escenario: Escenario): EscenarioResponseDto {
    // Si la relación no se cargó, subescenarios es undefined: se responde lista vacía.
    const hijos = escenario.subescenarios ?? [];
    return {
      id: escenario.id,
      nombre: escenario.nombre,
      direccion: escenario.direccion ?? null,
      ciudad: escenario.ciudad ?? null,
      capacidad: escenario.capacidad ?? null,
      activo: escenario.activo,
      escenarioPadre: escenario.escenarioPadre
        ? EscenarioMapper.aResumen(escenario.escenarioPadre)
        : null,
      subescenarios: hijos.map((hijo) => EscenarioMapper.aResumen(hijo)),
      fechaCreacion: aFechaHoraIso(escenario.fechaCreacion),
    };
  }
}
