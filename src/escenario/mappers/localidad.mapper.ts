import { CrearLocalidadDto } from '../dto/crear-localidad.dto';
import { LocalidadResponseDto } from '../dto/localidad-response.dto';
import { Localidad } from '../entities/localidad.entity';
import { EscenarioMapper } from './escenario.mapper';

export class LocalidadMapper {
  // DTO de entrada → datos de la entidad. El escenario NO se copia aquí: el service busca la entidad.
  // precio: number → string con 2 decimales, porque la columna DECIMAL se maneja como texto.
  static aDatosEntidad(dto: CrearLocalidadDto): Partial<Localidad> {
    return {
      nombre: dto.nombre,
      capacidad: dto.capacidad,
      precio: dto.precio.toFixed(2),
    };
  }

  static aResponse(localidad: Localidad): LocalidadResponseDto {
    return {
      id: localidad.id,
      escenario: EscenarioMapper.aResumen(localidad.escenario),
      nombre: localidad.nombre,
      capacidad: localidad.capacidad,
      precio: Number(localidad.precio), // "45000.00" → 45000
      activo: localidad.activo,
    };
  }
}
