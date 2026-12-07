import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
// Entidad de A: SOLO lectura (ACUERDOS 7). Nunca save/update/delete ni inyectar EquipoService.
import { Equipo } from '../equipo/entities/equipo.entity';
import type { AficionadoResumenDto } from './dto/aficionado-resumen.dto';
import type { EquipoInteresResponseDto } from './dto/equipo-interes-response.dto';
import { AficionadoEquipo } from './entities/aficionado-equipo.entity';
import { Aficionado } from './entities/aficionado.entity';
import { AficionadoMapper } from './mappers/aficionado.mapper';

// HU-GE-05 · ACUERDOS 17.8: equipos de interés del hincha y consulta de aficionados por equipo.
@Injectable()
export class AficionadoEquipoService {
  constructor(
    @InjectRepository(Aficionado)
    private readonly aficionadoRepository: Repository<Aficionado>,
    @InjectRepository(AficionadoEquipo)
    private readonly aficionadoEquipoRepository: Repository<AficionadoEquipo>,
    // De A, solo lectura.
    @InjectRepository(Equipo)
    private readonly equipoRepository: Repository<Equipo>,
  ) {}

  async listarMisEquipos(
    usuario: UsuarioToken | undefined,
  ): Promise<EquipoInteresResponseDto[]> {
    const hincha = await this.obtenerHinchaRequerido(usuario);

    const relaciones = await this.aficionadoEquipoRepository.find({
      where: { aficionado: { id: hincha.id } },
      relations: { equipo: true },
      order: { equipo: { nombre: 'ASC' } },
    });

    return relaciones.map((relacion) =>
      AficionadoMapper.aEquipoInteres(relacion),
    );
  }

  async agregarEquipo(
    usuario: UsuarioToken | undefined,
    equipoId: number,
  ): Promise<EquipoInteresResponseDto> {
    const hincha = await this.obtenerHinchaRequerido(usuario);

    const equipo = await this.equipoRepository.findOneBy({ id: equipoId });
    if (!equipo) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el equipo con id ${equipoId}`,
      );
    }

    if (!equipo.activo) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'No se puede seguir un equipo inactivo',
      );
    }

    const yaSigue = await this.aficionadoEquipoRepository.existsBy({
      aficionado: { id: hincha.id },
      equipo: { id: equipo.id },
    });
    if (yaSigue) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        'Ya sigues a este equipo',
      );
    }

    const nuevaRelacion = this.aficionadoEquipoRepository.create({
      aficionado: hincha,
      equipo,
    });
    const guardada = await this.aficionadoEquipoRepository.save(nuevaRelacion);
    return AficionadoMapper.aEquipoInteres(guardada);
  }

  async retirarEquipo(
    usuario: UsuarioToken | undefined,
    equipoId: number,
  ): Promise<{ mensaje: string }> {
    const hincha = await this.obtenerHinchaRequerido(usuario);

    const relacion = await this.aficionadoEquipoRepository.findOne({
      where: { aficionado: { id: hincha.id }, equipo: { id: equipoId } },
      relations: { equipo: true },
    });
    if (!relacion) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No sigues al equipo con id ${equipoId}`,
      );
    }

    const nombreEquipo = relacion.equipo.nombre;
    await this.aficionadoEquipoRepository.remove(relacion);
    return { mensaje: `Ya no sigues a ${nombreEquipo}.` };
  }

  async listarAficionadosPorEquipo(
    equipoId: number,
  ): Promise<AficionadoResumenDto[]> {
    const existeEquipo = await this.equipoRepository.existsBy({ id: equipoId });
    if (!existeEquipo) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el equipo con id ${equipoId}`,
      );
    }

    const relaciones = await this.aficionadoEquipoRepository.find({
      where: { equipo: { id: equipoId } },
      relations: { aficionado: true },
      order: { aficionado: { nombre: 'ASC' } },
    });

    return relaciones.map((relacion) =>
      AficionadoMapper.aAficionadoResumen(relacion),
    );
  }

  private async obtenerHinchaRequerido(
    usuario: UsuarioToken | undefined,
  ): Promise<Aficionado> {
    if (!usuario) {
      throw new ApplicationException(
        ErrorCase.UNAUTHORIZED,
        'Usuario autenticado requerido',
      );
    }

    const hincha = await this.aficionadoRepository.findOneBy({
      usuarioId: usuario.id,
      activo: true,
    });
    if (!hincha) {
      throw new ApplicationException(
        ErrorCase.FORBIDDEN,
        'Complete su perfil de hincha para realizar esta operación',
      );
    }

    return hincha;
  }
}
