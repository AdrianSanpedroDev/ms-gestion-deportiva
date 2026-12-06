import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Not, Repository } from 'typeorm';
import { Boleto } from '../boleto/entities/boleto.entity';
import { EstadoDto } from '../common/dto/estado.dto';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { CrearLocalidadDto } from './dto/crear-localidad.dto';
import { FiltrosLocalidadDto } from './dto/filtros-localidad.dto';
import { LocalidadResponseDto } from './dto/localidad-response.dto';
import { Escenario } from './entities/escenario.entity';
import { Localidad } from './entities/localidad.entity';
import { LocalidadMapper } from './mappers/localidad.mapper';

// HU-GE-03 · ACUERDOS 15.4 y 17.3. Reglas de negocio de las localidades de un escenario.
@Injectable()
export class LocalidadService {
  constructor(
    @InjectRepository(Localidad)
    private readonly localidadRepository: Repository<Localidad>,
    @InjectRepository(Escenario)
    private readonly escenarioRepository: Repository<Escenario>,
    // Boleto es de A: solo se cuenta para decidir si la localidad se puede eliminar.
    @InjectRepository(Boleto)
    private readonly boletoRepository: Repository<Boleto>,
  ) {}

  async crear(
    escenarioId: number,
    dto: CrearLocalidadDto,
  ): Promise<LocalidadResponseDto> {
    // 1. Regla: el escenario existe (NOT_FOUND) y está activo (INVALID_OPERATION).
    const escenario = await this.buscarEscenario(escenarioId);
    if (!escenario.activo) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `El escenario ${escenario.nombre} está inactivo`,
      );
    }

    // 2. Regla: el nombre no se repite dentro del mismo escenario (en otro escenario sí se puede).
    const yaExiste = await this.localidadRepository.existsBy({
      escenario: { id: escenarioId },
      nombre: dto.nombre,
    });
    if (yaExiste) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        `Ya existe una localidad con el nombre ${dto.nombre} en este escenario`,
      );
    }

    // 3. Regla: la suma de aforos no puede pasar la capacidad del escenario.
    await this.validarCapacidad(escenario, null, dto.capacidad);

    // 4. Crear (sin tocar la BD), asignar el escenario, guardar y responder con DTO.
    const localidad = this.localidadRepository.create(
      LocalidadMapper.aDatosEntidad(dto),
    );
    localidad.escenario = escenario;
    // save devuelve la fila guardada (ya con id y activo): se responde con ella.
    const guardada = await this.localidadRepository.save(localidad);
    return LocalidadMapper.aResponse(guardada);
  }

  async listar(
    escenarioId: number,
    filtros: FiltrosLocalidadDto,
  ): Promise<LocalidadResponseDto[]> {
    // Primero se comprueba que el escenario exista (NOT_FOUND).
    await this.buscarEscenario(escenarioId);

    // La clave "activo" solo se agrega si el filtro vino (TypeORM lanza error con undefined/null en el where).
    const where: FindOptionsWhere<Localidad> = {
      escenario: { id: escenarioId },
    };
    if (filtros.activo !== undefined) {
      where.activo = filtros.activo;
    }

    const localidades = await this.localidadRepository.find({
      where,
      relations: { escenario: true },
      order: { nombre: 'ASC' },
    });
    return localidades.map((l) => LocalidadMapper.aResponse(l));
  }

  async obtener(id: number): Promise<LocalidadResponseDto> {
    const localidad = await this.buscarEntidad(id);
    return LocalidadMapper.aResponse(localidad);
  }

  async actualizar(
    id: number,
    dto: CrearLocalidadDto,
  ): Promise<LocalidadResponseDto> {
    const localidad = await this.buscarEntidad(id);

    // Regla: nombre único dentro de SU escenario, sin contarse a sí misma.
    const otraConEseNombre = await this.localidadRepository.existsBy({
      escenario: { id: localidad.escenario.id },
      nombre: dto.nombre,
      id: Not(id),
    });
    if (otraConEseNombre) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        `Ya existe otra localidad con el nombre ${dto.nombre} en este escenario`,
      );
    }

    // Regla: aforo total (sin contar la capacidad vieja de esta localidad) + la nueva ≤ capacidad del escenario.
    await this.validarCapacidad(localidad.escenario, id, dto.capacidad);

    // El escenario no cambia: solo se reemplazan nombre, capacidad y precio.
    Object.assign(localidad, LocalidadMapper.aDatosEntidad(dto));
    const guardada = await this.localidadRepository.save(localidad);
    return LocalidadMapper.aResponse(guardada);
  }

  // Desactivar o reactivar: siempre se permite. Desactivar ≠ eliminar.
  async cambiarEstado(
    id: number,
    dto: EstadoDto,
  ): Promise<LocalidadResponseDto> {
    const localidad = await this.buscarEntidad(id);
    localidad.activo = dto.activo;
    const guardada = await this.localidadRepository.save(localidad);
    return LocalidadMapper.aResponse(guardada);
  }

  // Eliminar físicamente: solo si no tiene boletos (ACUERDOS 15.4).
  async eliminar(id: number): Promise<void> {
    await this.buscarEntidad(id);

    // countBy (y no existsBy) porque el mensaje dice CUÁNTOS boletos hay.
    const cantidadBoletos = await this.boletoRepository.countBy({
      localidad: { id },
    });
    // Regla: con boletos no se borra.
    if (cantidadBoletos > 0) {
      throw new ApplicationException(
        ErrorCase.HAS_ASSOCIATIONS,
        `No se puede eliminar: tiene ${cantidadBoletos} boleto(s). Puede desactivarla.`,
      );
    }

    await this.localidadRepository.delete({ id });
  }

  // ---------- Métodos privados (una regla cada uno) ----------

  // Busca el escenario o lanza NOT_FOUND.
  private async buscarEscenario(escenarioId: number): Promise<Escenario> {
    const escenario = await this.escenarioRepository.findOneBy({
      id: escenarioId,
    });
    if (!escenario) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el escenario con id ${escenarioId}`,
      );
    }
    return escenario;
  }

  // Busca la localidad (con su escenario) o lanza NOT_FOUND.
  private async buscarEntidad(id: number): Promise<Localidad> {
    const localidad = await this.localidadRepository.findOne({
      where: { id },
      relations: { escenario: true },
    });
    if (!localidad) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe la localidad con id ${id}`,
      );
    }
    return localidad;
  }

  // Regla: la suma de aforos de las localidades no puede superar la capacidad del escenario (si tiene).
  // "idPropio" es la localidad que se edita (se excluye de la suma porque se reemplaza por "capacidad"); null al crear.
  private async validarCapacidad(
    escenario: Escenario,
    idPropio: number | null,
    capacidad: number,
  ): Promise<void> {
    if (escenario.capacidad === null) {
      return; // el escenario no tiene tope
    }
    const existentes = await this.localidadRepository.find({
      where: { escenario: { id: escenario.id } },
    });
    let suma = capacidad; // empieza con la localidad nueva/editada
    for (const existente of existentes) {
      if (existente.id !== idPropio) {
        suma = suma + existente.capacidad;
      }
    }
    if (suma > escenario.capacidad) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `La capacidad de las localidades (${suma}) supera la del escenario ${escenario.nombre} (${escenario.capacidad})`,
      );
    }
  }
}
