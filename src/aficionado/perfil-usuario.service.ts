import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
// Entidad de B: SOLO lectura (ACUERDOS 7 y 17.6). Nunca save/update/delete ni inyectar JugadorService.
import { Jugador } from '../jugador/entities/jugador.entity';
import type { AficionadoResponseDto } from './dto/aficionado-response.dto';
import { GuardarHinchaDto } from './dto/guardar-hincha.dto';
import type { MisPerfilesResponseDto } from './dto/mis-perfiles-response.dto';
import { Aficionado } from './entities/aficionado.entity';
import { AficionadoMapper } from './mappers/aficionado.mapper';

// ACUERDOS 17.6: consulta de perfiles (hincha + jugador) y gestión del perfil de hincha.
@Injectable()
export class PerfilUsuarioService {
  constructor(
    @InjectRepository(Aficionado)
    private readonly aficionadoRepository: Repository<Aficionado>,
    // De B, solo lectura.
    @InjectRepository(Jugador)
    private readonly jugadorRepository: Repository<Jugador>,
  ) {}

  async obtenerMisPerfiles(
    usuario: UsuarioToken | undefined,
  ): Promise<MisPerfilesResponseDto> {
    const usuarioAutenticado = this.exigirUsuario(usuario);

    const [aficionado, jugador] = await Promise.all([
      this.aficionadoRepository.findOneBy({ usuarioId: usuarioAutenticado.id }),
      this.jugadorRepository.findOneBy({ usuarioId: usuarioAutenticado.id }),
    ]);

    return AficionadoMapper.aMisPerfiles(
      usuarioAutenticado,
      aficionado,
      jugador,
    );
  }

  async crearPerfilHincha(
    usuario: UsuarioToken | undefined,
    dto: GuardarHinchaDto,
  ): Promise<AficionadoResponseDto> {
    const usuarioAutenticado = this.exigirUsuario(usuario);

    const yaExiste = await this.aficionadoRepository.existsBy([
      { usuarioId: usuarioAutenticado.id },
      { correo: usuarioAutenticado.correo },
    ]);
    if (yaExiste) {
      throw new ApplicationException(
        ErrorCase.ALREADY_EXISTS,
        'Ya tienes un perfil de hincha registrado',
      );
    }

    const nuevo = this.aficionadoRepository.create({
      usuarioId: usuarioAutenticado.id,
      correo: usuarioAutenticado.correo,
      nombre: dto.nombre,
      telefono: dto.telefono ?? null,
      activo: true,
    });
    const guardado = await this.aficionadoRepository.save(nuevo);
    return AficionadoMapper.aResponse(guardado);
  }

  async actualizarPerfilHincha(
    usuario: UsuarioToken | undefined,
    dto: GuardarHinchaDto,
  ): Promise<AficionadoResponseDto> {
    const usuarioAutenticado = this.exigirUsuario(usuario);

    const aficionado = await this.aficionadoRepository.findOneBy({
      usuarioId: usuarioAutenticado.id,
    });
    if (!aficionado) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        'No tienes un perfil de hincha registrado',
      );
    }

    aficionado.nombre = dto.nombre;
    aficionado.telefono = dto.telefono ?? null;

    const guardado = await this.aficionadoRepository.save(aficionado);
    return AficionadoMapper.aResponse(guardado);
  }

  private exigirUsuario(usuario: UsuarioToken | undefined): UsuarioToken {
    if (!usuario) {
      throw new ApplicationException(
        ErrorCase.UNAUTHORIZED,
        'Usuario autenticado requerido',
      );
    }
    return usuario;
  }
}
