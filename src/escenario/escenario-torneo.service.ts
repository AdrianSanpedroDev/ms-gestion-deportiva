import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';
import { Partido } from '../partido/entities/partido.entity';
import { Torneo } from '../torneo/entities/torneo.entity';
import { AsignarEscenarioDto } from './dto/asignar-escenario.dto';
import { EscenarioTorneoResponseDto } from './dto/escenario-torneo-response.dto';
import { MensajeResponseDto } from './dto/mensaje-response.dto';
import { EscenarioTorneo } from './entities/escenario-torneo.entity';
import { Escenario } from './entities/escenario.entity';
import { EscenarioTorneoMapper } from './mappers/escenario-torneo.mapper';

// HU-GE-02 · ACUERDOS 15.3 y 17.2. Reglas de la asignación escenario ↔ torneo.
@Injectable()
export class EscenarioTorneoService {
  constructor(
    @InjectRepository(EscenarioTorneo)
    private readonly escenarioTorneoRepository: Repository<EscenarioTorneo>,
    @InjectRepository(Escenario)
    private readonly escenarioRepository: Repository<Escenario>,
    // Torneo es de C y Partido es de B (otro módulo): solo lectura (findOneBy, countBy).
    @InjectRepository(Torneo)
    private readonly torneoRepository: Repository<Torneo>,
    @InjectRepository(Partido)
    private readonly partidoRepository: Repository<Partido>,
  ) {}

  async asignar(
    torneoId: number,
    dto: AsignarEscenarioDto,
  ): Promise<EscenarioTorneoResponseDto> {
    // 1. Regla: el torneo y el escenario existen (NOT_FOUND).
    const torneo = await this.buscarTorneo(torneoId);
    const escenario = await this.buscarEscenario(dto.escenarioId);

    // 2. Regla: el escenario debe estar activo (INVALID_OPERATION).
    if (!escenario.activo) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `El escenario ${escenario.nombre} está inactivo`,
      );
    }

    // 3. Regla: el mismo par torneo-escenario no se registra dos veces (ALREADY_EXISTS).
    const yaAsignado = await this.escenarioTorneoRepository.existsBy({
      torneo: { id: torneoId },
      escenario: { id: escenario.id },
    });
    if (yaAsignado) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        `El escenario ${escenario.nombre} ya está asignado al torneo ${torneo.nombre}`,
      );
    }

    // 4. Crear, guardar y responder con DTO (save devuelve la fila con id y fecha).
    const asignacion = this.escenarioTorneoRepository.create();
    asignacion.torneo = torneo;
    asignacion.escenario = escenario;
    const guardada = await this.escenarioTorneoRepository.save(asignacion);
    return EscenarioTorneoMapper.aResponse(guardada);
  }

  // Escenarios de un torneo, ordenados por nombre del escenario.
  async listarPorTorneo(
    torneoId: number,
  ): Promise<EscenarioTorneoResponseDto[]> {
    await this.buscarTorneo(torneoId); // 404 si no existe (si no, daría [])
    const asignaciones = await this.escenarioTorneoRepository.find({
      where: { torneo: { id: torneoId } },
      relations: { torneo: true, escenario: true },
      order: { escenario: { nombre: 'ASC' } },
    });
    return asignaciones.map((a) => EscenarioTorneoMapper.aResponse(a));
  }

  // Torneos donde se usa un escenario, ordenados por nombre del torneo.
  async listarPorEscenario(
    escenarioId: number,
  ): Promise<EscenarioTorneoResponseDto[]> {
    await this.buscarEscenario(escenarioId); // 404 si no existe
    const asignaciones = await this.escenarioTorneoRepository.find({
      where: { escenario: { id: escenarioId } },
      relations: { torneo: true, escenario: true },
      order: { torneo: { nombre: 'ASC' } },
    });
    return asignaciones.map((a) => EscenarioTorneoMapper.aResponse(a));
  }

  async retirar(
    torneoId: number,
    escenarioId: number,
  ): Promise<MensajeResponseDto> {
    // 1. Regla: la asignación existe (NOT_FOUND).
    const asignacion = await this.escenarioTorneoRepository.findOneBy({
      torneo: { id: torneoId },
      escenario: { id: escenarioId },
    });
    if (!asignacion) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `El escenario ${escenarioId} no está asignado al torneo ${torneoId}`,
      );
    }

    // 2. Regla: no se retira con partidos PROGRAMADO o EN_JUEGO del torneo en ese escenario.
    // El partido no tiene torneo_id: se llega por su fase (fase → torneo). In([...]) = estado IN (...).
    // countBy (y no existsBy) porque el mensaje dice CUÁNTOS partidos hay.
    const cantidadPartidos = await this.partidoRepository.countBy({
      fase: { torneo: { id: torneoId } },
      escenario: { id: escenarioId },
      estado: In([EstadoPartido.PROGRAMADO, EstadoPartido.EN_JUEGO]),
    });
    if (cantidadPartidos > 0) {
      throw new ApplicationException(
        ErrorCase.HAS_ASSOCIATIONS,
        `No se puede retirar: hay ${cantidadPartidos} partido(s) programados o en juego del torneo en este escenario`,
      );
    }

    // 3. Solo se borra la asignación: ni el torneo ni el escenario.
    await this.escenarioTorneoRepository.delete({ id: asignacion.id });
    return { mensaje: 'Escenario retirado del torneo.' };
  }

  // ---------- Métodos privados ----------

  private async buscarTorneo(torneoId: number): Promise<Torneo> {
    const torneo = await this.torneoRepository.findOneBy({ id: torneoId });
    if (!torneo) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el torneo con id ${torneoId}`,
      );
    }
    return torneo;
  }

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
}
