import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, IsNull, Not, Repository } from 'typeorm';
import { EstadoDto } from '../common/dto/estado.dto';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { Partido } from '../partido/entities/partido.entity';
import { CrearEscenarioDto } from './dto/crear-escenario.dto';
import { EscenarioResponseDto } from './dto/escenario-response.dto';
import { FiltrosEscenarioDto } from './dto/filtros-escenario.dto';
import { EscenarioTorneo } from './entities/escenario-torneo.entity';
import { Escenario } from './entities/escenario.entity';
import { Localidad } from './entities/localidad.entity';
import { EscenarioMapper } from './mappers/escenario.mapper';

// HU-GE-01 · ACUERDOS 15.2 y 17.1. Reglas de negocio de escenarios (padre-hijo).
@Injectable()
export class EscenarioService {
  constructor(
    @InjectRepository(Escenario)
    private readonly escenarioRepository: Repository<Escenario>,
    // Torneos, localidades y partidos: solo se cuentan para decidir si el escenario se puede eliminar.
    @InjectRepository(EscenarioTorneo)
    private readonly escenarioTorneoRepository: Repository<EscenarioTorneo>,
    @InjectRepository(Localidad)
    private readonly localidadRepository: Repository<Localidad>,
    @InjectRepository(Partido)
    private readonly partidoRepository: Repository<Partido>,
  ) {}

  async crear(dto: CrearEscenarioDto): Promise<EscenarioResponseDto> {
    // 1. Regla: el nombre no se repite (es UNIQUE en la tabla).
    const yaExiste = await this.escenarioRepository.existsBy({
      nombre: dto.nombre,
    });
    if (yaExiste) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        `Ya existe un escenario con el nombre ${dto.nombre}`,
      );
    }

    // 2. Si trae padre: debe existir y estar activo; y la capacidad de los hermanos + este no puede pasar la del padre.
    let padre: Escenario | null = null;
    if (dto.escenarioPadreId != null) {
      padre = await this.buscarPadre(dto.escenarioPadreId, true);
      await this.validarCapacidadContraPadre(
        padre,
        null,
        dto.capacidad ?? null,
      );
    }

    // 3. Crear (sin tocar la BD), guardar (INSERT) y responder con el DTO, nunca con la entidad.
    const escenario = this.escenarioRepository.create(
      EscenarioMapper.aDatosEntidad(dto),
    );
    escenario.escenarioPadre = padre;
    // save devuelve la fila guardada (ya con id y fechaCreacion): se responde con ella.
    const guardado = await this.escenarioRepository.save(escenario);
    return EscenarioMapper.aResponse(guardado);
  }

  async listar(filtros: FiltrosEscenarioDto): Promise<EscenarioResponseDto[]> {
    // La clave solo se agrega si el filtro vino (TypeORM 1.1.2 lanza error con undefined/null en el where).
    const where: FindOptionsWhere<Escenario> = {};
    if (filtros.activo !== undefined) {
      where.activo = filtros.activo;
    }
    // soloPrincipales=true → solo los que NO tienen padre.
    if (filtros.soloPrincipales === true) {
      where.escenarioPadre = IsNull();
    }

    const escenarios = await this.escenarioRepository.find({
      where,
      relations: { escenarioPadre: true, subescenarios: true },
      order: { nombre: 'ASC' },
    });
    return escenarios.map((e) => EscenarioMapper.aResponse(e));
  }

  async obtener(id: number): Promise<EscenarioResponseDto> {
    const escenario = await this.buscarEntidad(id);
    return EscenarioMapper.aResponse(escenario);
  }

  async subescenarios(id: number): Promise<EscenarioResponseDto[]> {
    // Primero se comprueba que el escenario exista (NOT_FOUND); luego se listan sus hijos por nombre.
    await this.buscarEntidad(id);
    const hijos = await this.escenarioRepository.find({
      where: { escenarioPadre: { id } },
      relations: { escenarioPadre: true, subescenarios: true },
      order: { nombre: 'ASC' },
    });
    return hijos.map((hijo) => EscenarioMapper.aResponse(hijo));
  }

  async actualizar(
    id: number,
    dto: CrearEscenarioDto,
  ): Promise<EscenarioResponseDto> {
    const escenario = await this.buscarEntidad(id);

    // Regla: nombre único, sin contarse a sí mismo (si no, editar solo la ciudad daría un 409 falso).
    const otroConEseNombre = await this.escenarioRepository.existsBy({
      nombre: dto.nombre,
      id: Not(id),
    });
    if (otroConEseNombre) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        `Ya existe otro escenario con el nombre ${dto.nombre}`,
      );
    }

    // Reglas del padre nuevo (si trae): existe, activo, sin ciclos y capacidad.
    let padre: Escenario | null = null;
    if (dto.escenarioPadreId != null) {
      // Solo se exige padre activo si el padre CAMBIA respecto al actual.
      const padreActualId = escenario.escenarioPadre?.id ?? null;
      const cambiaDePadre = dto.escenarioPadreId !== padreActualId;
      padre = await this.buscarPadre(dto.escenarioPadreId, cambiaDePadre);
      await this.validarSinCiclo(id, dto.escenarioPadreId);
      await this.validarCapacidadContraPadre(padre, id, dto.capacidad ?? null);
    }

    // Regla: si este escenario tiene hijos, su capacidad no puede quedar por debajo de la suma de ellos.
    await this.validarCapacidadContraHijos(id, dto.capacidad ?? null);

    // Regla: lo mismo con sus localidades (HU-GE-03): su aforo total no puede pasar la capacidad.
    await this.validarCapacidadContraLocalidades(id, dto.capacidad ?? null);

    Object.assign(escenario, EscenarioMapper.aDatosEntidad(dto));
    escenario.escenarioPadre = padre;
    // save devuelve la fila guardada (ya con id y fechaCreacion): se responde con ella.
    const guardado = await this.escenarioRepository.save(escenario);
    return EscenarioMapper.aResponse(guardado);
  }

  // Desactivar o reactivar: siempre se permite. Desactivar ≠ eliminar.
  async cambiarEstado(
    id: number,
    dto: EstadoDto,
  ): Promise<EscenarioResponseDto> {
    const escenario = await this.buscarEntidad(id);
    escenario.activo = dto.activo;
    // save devuelve la fila guardada (ya con id y fechaCreacion): se responde con ella.
    const guardado = await this.escenarioRepository.save(escenario);
    return EscenarioMapper.aResponse(guardado);
  }

  // Eliminar físicamente: solo si no tiene hijos, torneos, partidos ni localidades (ACUERDOS 15.2).
  async eliminar(id: number): Promise<void> {
    await this.buscarEntidad(id);

    // countBy (y no existsBy) porque el mensaje dice CUÁNTOS hay de cada cosa.
    const cantidadHijos = await this.escenarioRepository.countBy({
      escenarioPadre: { id },
    });
    const cantidadTorneos = await this.escenarioTorneoRepository.countBy({
      escenario: { id },
    });
    const cantidadPartidos = await this.partidoRepository.countBy({
      escenario: { id },
    });
    const cantidadLocalidades = await this.localidadRepository.countBy({
      escenario: { id },
    });

    // Se arma la lista solo con lo que tenga cantidad > 0.
    const impedimentos: string[] = [];
    if (cantidadHijos > 0) {
      impedimentos.push(`${cantidadHijos} subescenario(s)`);
    }
    if (cantidadTorneos > 0) {
      impedimentos.push(`${cantidadTorneos} torneo(s)`);
    }
    if (cantidadPartidos > 0) {
      impedimentos.push(`${cantidadPartidos} partido(s)`);
    }
    if (cantidadLocalidades > 0) {
      impedimentos.push(`${cantidadLocalidades} localidad(es)`);
    }
    // Regla: cualquier asociación impide borrar.
    if (impedimentos.length > 0) {
      throw new ApplicationException(
        ErrorCase.HAS_ASSOCIATIONS,
        `No se puede eliminar: tiene ${impedimentos.join(', ')}. Puede desactivarlo.`,
      );
    }

    await this.escenarioRepository.delete({ id });
  }

  // ---------- Métodos privados (una regla cada uno) ----------

  // Busca el escenario (con su padre y sus hijos) o lanza NOT_FOUND.
  private async buscarEntidad(id: number): Promise<Escenario> {
    const escenario = await this.escenarioRepository.findOne({
      where: { id },
      relations: { escenarioPadre: true, subescenarios: true },
    });
    if (!escenario) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el escenario con id ${id}`,
      );
    }
    return escenario;
  }

  // Regla: el padre debe existir (NOT_FOUND) y, si se le está ASIGNANDO como padre nuevo, estar activo (INVALID_OPERATION).
  // Si el escenario ya era hijo de ese padre y no cambia, "exigirActivo" es false: editar la ciudad de un hijo no depende del padre.
  private async buscarPadre(
    padreId: number,
    exigirActivo: boolean,
  ): Promise<Escenario> {
    const padre = await this.escenarioRepository.findOneBy({ id: padreId });
    if (!padre) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el escenario padre con id ${padreId}`,
      );
    }
    if (exigirActivo && !padre.activo) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `El escenario padre ${padre.nombre} está inactivo`,
      );
    }
    return padre;
  }

  // Regla: sin ciclos. "id" es el escenario que se edita; "padreId" el padre que se le quiere poner.
  // Se sube desde el padre propuesto por su cadena de padres: si por el camino aparece "id",
  // el padre propuesto es descendiente del escenario y se formaría un ciclo.
  private async validarSinCiclo(id: number, padreId: number): Promise<void> {
    // Caso simple: ser su propio padre.
    if (padreId === id) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'Un escenario no puede ser su propio padre',
      );
    }

    // Caso general: subir por la cadena de padres.
    let actualId: number | null = padreId;
    while (actualId !== null) {
      const actual: Escenario | null = await this.escenarioRepository.findOne({
        where: { id: actualId },
        relations: { escenarioPadre: true },
      });
      // Si "actual" no existe o no tiene padre, la cadena terminó y no hubo ciclo.
      if (actual === null || actual.escenarioPadre === null) {
        actualId = null;
      } else {
        actualId = actual.escenarioPadre.id; // un paso arriba
        if (actualId === id) {
          throw new ApplicationException(
            ErrorCase.INVALID_OPERATION,
            'Un escenario no puede ser hijo de uno de sus subescenarios',
          );
        }
      }
    }
  }

  // Regla: la suma de capacidades de los hijos no puede superar la del padre (si el padre tiene capacidad).
  // "idPropio" es el escenario que se edita (se excluye de la suma porque se reemplaza por "capacidad"); null al crear.
  private async validarCapacidadContraPadre(
    padre: Escenario,
    idPropio: number | null,
    capacidad: number | null,
  ): Promise<void> {
    if (padre.capacidad === null) {
      return; // el padre no tiene tope
    }
    const hermanos = await this.escenarioRepository.find({
      where: { escenarioPadre: { id: padre.id } },
    });
    let suma = capacidad ?? 0; // empieza con el escenario nuevo/editado
    for (const hermano of hermanos) {
      if (hermano.id !== idPropio) {
        suma = suma + (hermano.capacidad ?? 0);
      }
    }
    if (suma > padre.capacidad) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `La capacidad de los subescenarios (${suma}) supera la del padre ${padre.nombre} (${padre.capacidad})`,
      );
    }
  }

  // Regla: si el escenario tiene hijos, su capacidad (si tiene) no puede ser menor que la suma de la de ellos.
  private async validarCapacidadContraHijos(
    id: number,
    capacidad: number | null,
  ): Promise<void> {
    if (capacidad === null) {
      return; // sin tope, no hay nada que comparar
    }
    const hijos = await this.escenarioRepository.find({
      where: { escenarioPadre: { id } },
    });
    let sumaHijos = 0;
    for (const hijo of hijos) {
      sumaHijos = sumaHijos + (hijo.capacidad ?? 0);
    }
    if (capacidad < sumaHijos) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `La capacidad (${capacidad}) no puede ser menor que la suma de sus subescenarios (${sumaHijos})`,
      );
    }
  }

  // Regla: si el escenario tiene localidades, su capacidad (si tiene) no puede ser menor que la suma de sus aforos.
  private async validarCapacidadContraLocalidades(
    id: number,
    capacidad: number | null,
  ): Promise<void> {
    if (capacidad === null) {
      return; // sin tope, no hay nada que comparar
    }
    const localidades = await this.localidadRepository.find({
      where: { escenario: { id } },
    });
    let sumaLocalidades = 0;
    for (const localidad of localidades) {
      sumaLocalidades = sumaLocalidades + localidad.capacidad;
    }
    if (capacidad < sumaLocalidades) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `La capacidad (${capacidad}) no puede ser menor que la suma de sus localidades (${sumaLocalidades})`,
      );
    }
  }
}
