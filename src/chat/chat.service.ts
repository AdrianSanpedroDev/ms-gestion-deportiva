import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not, QueryFailedError, Repository } from 'typeorm';
import { Aficionado } from '../aficionado/entities/aficionado.entity';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
// Entidad de B: SOLO lectura (ACUERDOS 7 y 17.7). Nunca save/update/delete ni inyectar JugadorService.
import { Jugador } from '../jugador/entities/jugador.entity';
import type {
  ConversacionResponseDto,
  OtroUsuarioChatDto,
  TipoPerfilChat,
} from './dto/conversacion-response.dto';
import type { MensajeResponseDto } from './dto/mensaje-response.dto';
import { Conversacion } from './entities/conversacion.entity';
import { Mensaje } from './entities/mensaje.entity';
import { ChatMapper } from './mappers/chat.mapper';

export interface ResultadoIniciarConversacion {
  creada: boolean;
  conversacion: ConversacionResponseDto;
}

export interface ResultadoEnviarMensaje {
  mensaje: MensajeResponseDto;
  participantes: [number, number];
}

export interface ResultadoMarcarLeidos {
  conversacionId: number;
  participantes: [number, number];
  lectorId: number;
}

// HU-GH-01 · ACUERDOS 17.7 y 18.2.
// Lógica compartida entre ChatController (REST) y ChatGateway (Socket.IO), sin depender de HTTP ni de Socket.IO.
@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Conversacion)
    private readonly conversacionRepository: Repository<Conversacion>,
    @InjectRepository(Mensaje)
    private readonly mensajeRepository: Repository<Mensaje>,
    // De C, solo lectura en este módulo.
    @InjectRepository(Aficionado)
    private readonly aficionadoRepository: Repository<Aficionado>,
    // De B, solo lectura.
    @InjectRepository(Jugador)
    private readonly jugadorRepository: Repository<Jugador>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async iniciarORetomarConversacion(
    usuario: UsuarioToken | undefined,
    correoDestinatario: string,
  ): Promise<ResultadoIniciarConversacion> {
    const remitente = await this.validarRemitenteConPerfil(usuario);
    const destinatario = await this.buscarDestinatarioPorCorreo(correoDestinatario);

    if (destinatario.id === remitente.id) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'No puedes iniciar una conversación contigo mismo',
      );
    }

    const correoRemitente = remitente.correo.trim().toLowerCase();
    const menor =
      remitente.id < destinatario.id
        ? { id: remitente.id, correo: correoRemitente }
        : { id: destinatario.id, correo: destinatario.correo };
    const mayor =
      remitente.id < destinatario.id
        ? { id: destinatario.id, correo: destinatario.correo }
        : { id: remitente.id, correo: correoRemitente };

    const existente = await this.conversacionRepository.findOneBy({
      usuarioMenorId: menor.id,
      usuarioMayorId: mayor.id,
    });
    if (existente) {
      const { ultimoMensaje, noLeidos } = await this.obtenerResumenMensajes(
        existente.id,
        remitente.id,
      );
      return {
        creada: false,
        conversacion: ChatMapper.aConversacionResponse(
          existente,
          destinatario,
          ultimoMensaje,
          noLeidos,
        ),
      };
    }

    const nueva = this.conversacionRepository.create({
      usuarioMenorId: menor.id,
      usuarioMenorCorreo: menor.correo,
      usuarioMayorId: mayor.id,
      usuarioMayorCorreo: mayor.correo,
      fechaUltimoMensaje: null,
    });

    try {
      const guardada = await this.conversacionRepository.save(nueva);
      return {
        creada: true,
        conversacion: ChatMapper.aConversacionResponse(
          guardada,
          destinatario,
          null,
          0,
        ),
      };
    } catch (error) {
      if (!this.esErrorDuplicado(error)) {
        throw error;
      }

      const concurrente = await this.conversacionRepository.findOneBy({
        usuarioMenorId: menor.id,
        usuarioMayorId: mayor.id,
      });
      if (!concurrente) {
        throw error;
      }

      const { ultimoMensaje, noLeidos } = await this.obtenerResumenMensajes(
        concurrente.id,
        remitente.id,
      );
      return {
        creada: false,
        conversacion: ChatMapper.aConversacionResponse(
          concurrente,
          destinatario,
          ultimoMensaje,
          noLeidos,
        ),
      };
    }
  }

  async listarConversaciones(
    usuario: UsuarioToken | undefined,
  ): Promise<ConversacionResponseDto[]> {
    const remitente = await this.validarRemitenteConPerfil(usuario);

    const conversaciones = await this.conversacionRepository.find({
      where: [
        { usuarioMenorId: remitente.id },
        { usuarioMayorId: remitente.id },
      ],
      order: {
        fechaUltimoMensaje: 'DESC',
        fechaCreacion: 'DESC',
      },
    });

    if (conversaciones.length === 0) {
      return [];
    }

    const ordenadas = [...conversaciones].sort((a, b) => {
      const fechaA = this.obtenerTimestamp(a.fechaUltimoMensaje ?? a.fechaCreacion);
      const fechaB = this.obtenerTimestamp(b.fechaUltimoMensaje ?? b.fechaCreacion);
      if (fechaB !== fechaA) return fechaB - fechaA;
      return b.id - a.id;
    });

    const otrosIds = Array.from(
      new Set(
        ordenadas.map((conv) =>
          conv.usuarioMenorId === remitente.id
            ? conv.usuarioMayorId
            : conv.usuarioMenorId,
        ),
      ),
    );

    const [aficionados, jugadores] = await Promise.all([
      this.aficionadoRepository.find({
        where: { usuarioId: In(otrosIds), activo: true },
      }),
      this.jugadorRepository.find({
        where: { usuarioId: In(otrosIds), activo: true },
      }),
    ]);

    const aficionadoPorUsuarioId = new Map<number, Aficionado>();
    for (const aficionado of aficionados) {
      aficionadoPorUsuarioId.set(aficionado.usuarioId, aficionado);
    }

    const jugadorPorUsuarioId = new Map<number, Jugador>();
    for (const jugador of jugadores) {
      if (jugador.usuarioId !== null) {
        jugadorPorUsuarioId.set(jugador.usuarioId, jugador);
      }
    }

    return Promise.all(
      ordenadas.map(async (conv) => {
        const esMenor = conv.usuarioMenorId === remitente.id;
        const otroId = esMenor ? conv.usuarioMayorId : conv.usuarioMenorId;
        const otroCorreoFallback = esMenor
          ? conv.usuarioMayorCorreo
          : conv.usuarioMenorCorreo;

        const otroUsuario = this.construirOtroUsuario(
          otroId,
          otroCorreoFallback,
          aficionadoPorUsuarioId.get(otroId) ?? null,
          jugadorPorUsuarioId.get(otroId) ?? null,
        );

        const { ultimoMensaje, noLeidos } = await this.obtenerResumenMensajes(
          conv.id,
          remitente.id,
        );

        return ChatMapper.aConversacionResponse(
          conv,
          otroUsuario,
          ultimoMensaje,
          noLeidos,
        );
      }),
    );
  }

  async listarMensajes(
    usuario: UsuarioToken | undefined,
    conversacionId: number,
  ): Promise<MensajeResponseDto[]> {
    const remitente = await this.validarRemitenteConPerfil(usuario);
    const conversacion = await this.obtenerConversacionDeParticipante(
      conversacionId,
      remitente.id,
    );

    const mensajes = await this.mensajeRepository.find({
      where: { conversacion: { id: conversacion.id } },
      order: { fechaEnvio: 'ASC', id: 'ASC' },
    });

    return mensajes.map((mensaje) =>
      ChatMapper.aMensajeResponse(mensaje, conversacion.id),
    );
  }

  async enviarMensaje(
    usuario: UsuarioToken | undefined,
    conversacionId: number,
    contenidoCrudo: string,
  ): Promise<ResultadoEnviarMensaje> {
    const remitente = await this.validarRemitenteConPerfil(usuario);

    const contenido =
      typeof contenidoCrudo === 'string' ? contenidoCrudo.trim() : '';
    if (!contenido) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El mensaje no puede estar vacío',
      );
    }
    if (contenido.length > 1000) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El mensaje admite máximo 1000 caracteres',
      );
    }

    const conversacion = await this.obtenerConversacionDeParticipante(
      conversacionId,
      remitente.id,
    );

    const guardado = await this.dataSource.transaction(async (manager) => {
      const mensajeRepo = manager.getRepository(Mensaje);
      const conversacionRepo = manager.getRepository(Conversacion);

      const nuevoMensaje = mensajeRepo.create({
        conversacion,
        remitenteId: remitente.id,
        contenido,
        leido: false,
      });
      const mensajeGuardado = await mensajeRepo.save(nuevoMensaje);

      conversacion.fechaUltimoMensaje = mensajeGuardado.fechaEnvio;
      await conversacionRepo.save(conversacion);

      return mensajeGuardado;
    });

    return {
      mensaje: ChatMapper.aMensajeResponse(guardado, conversacion.id),
      participantes: [conversacion.usuarioMenorId, conversacion.usuarioMayorId],
    };
  }

  async marcarLeidos(
    usuario: UsuarioToken | undefined,
    conversacionId: number,
  ): Promise<ResultadoMarcarLeidos> {
    const remitente = await this.validarRemitenteConPerfil(usuario);
    const conversacion = await this.obtenerConversacionDeParticipante(
      conversacionId,
      remitente.id,
    );

    await this.mensajeRepository
      .createQueryBuilder()
      .update(Mensaje)
      .set({ leido: true })
      .where('conversacion_id = :conversacionId', {
        conversacionId: conversacion.id,
      })
      .andWhere('remitente_id <> :usuarioId', { usuarioId: remitente.id })
      .andWhere('leido = :leido', { leido: false })
      .execute();

    return {
      conversacionId: conversacion.id,
      participantes: [conversacion.usuarioMenorId, conversacion.usuarioMayorId],
      lectorId: remitente.id,
    };
  }

  private async resolverPerfilPorUsuarioId(
    usuarioId: number,
    correoFallback: string,
  ): Promise<OtroUsuarioChatDto> {
    const [aficionado, jugador] = await Promise.all([
      this.aficionadoRepository.findOneBy({ usuarioId, activo: true }),
      this.jugadorRepository.findOneBy({ usuarioId, activo: true }),
    ]);

    return this.construirOtroUsuario(
      usuarioId,
      correoFallback,
      aficionado,
      jugador,
    );
  }

  private construirOtroUsuario(
    usuarioId: number,
    correoFallback: string,
    aficionado: Aficionado | null,
    jugador: Jugador | null,
  ): OtroUsuarioChatDto {
    const perfiles: TipoPerfilChat[] = [];
    if (aficionado) {
      perfiles.push('HINCHA');
    }
    if (jugador) {
      perfiles.push('JUGADOR');
    }

    const nombreJugador = jugador
      ? `${jugador.nombres} ${jugador.apellidos}`.trim()
      : null;

    return {
      id: usuarioId,
      correo: aficionado?.correo ?? jugador?.email ?? correoFallback,
      nombre: aficionado?.nombre ?? nombreJugador ?? correoFallback,
      perfiles,
    };
  }

  private async validarRemitenteConPerfil(
    usuario: UsuarioToken | undefined,
  ): Promise<UsuarioToken> {
    if (!usuario) {
      throw new ApplicationException(
        ErrorCase.UNAUTHORIZED,
        'Usuario autenticado requerido',
      );
    }

    const [tieneAficionado, tieneJugador] = await Promise.all([
      this.aficionadoRepository.existsBy({
        usuarioId: usuario.id,
        activo: true,
      }),
      this.jugadorRepository.existsBy({
        usuarioId: usuario.id,
        activo: true,
      }),
    ]);

    if (!tieneAficionado && !tieneJugador) {
      throw new ApplicationException(
        ErrorCase.FORBIDDEN,
        'Complete su perfil de hincha o jugador para usar el chat',
      );
    }

    return usuario;
  }

  private async buscarDestinatarioPorCorreo(
    correoCrudo: string,
  ): Promise<OtroUsuarioChatDto> {
    const correoNormalizado = correoCrudo.trim().toLowerCase();

    const [aficionado, jugador] = await Promise.all([
      this.aficionadoRepository.findOneBy({
        correo: correoNormalizado,
        activo: true,
      }),
      this.jugadorRepository.findOne({
        where: {
          email: correoNormalizado,
          usuarioId: Not(IsNull()),
          activo: true,
        },
      }),
    ]);

    if (!aficionado && !jugador) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        'No hay un hincha o jugador con ese correo',
      );
    }

    const destinatarioId = aficionado?.usuarioId ?? jugador!.usuarioId!;
    return this.resolverPerfilPorUsuarioId(destinatarioId, correoNormalizado);
  }

  private async obtenerConversacionDeParticipante(
    conversacionId: number,
    usuarioId: number,
  ): Promise<Conversacion> {
    if (!Number.isSafeInteger(conversacionId) || conversacionId < 1) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        'No existe la conversación indicada',
      );
    }

    const conversacion = await this.conversacionRepository.findOneBy({
      id: conversacionId,
    });

    if (
      !conversacion ||
      (conversacion.usuarioMenorId !== usuarioId &&
        conversacion.usuarioMayorId !== usuarioId)
    ) {
      // Privacidad (ACUERDOS 17.7): no se revela si la conversación existe para un tercero.
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe la conversación con id ${conversacionId}`,
      );
    }

    return conversacion;
  }

  private async obtenerResumenMensajes(
    conversacionId: number,
    usuarioId: number,
  ): Promise<{ ultimoMensaje: Mensaje | null; noLeidos: number }> {
    const [ultimoMensaje, noLeidos] = await Promise.all([
      this.mensajeRepository.findOne({
        where: { conversacion: { id: conversacionId } },
        order: { fechaEnvio: 'DESC', id: 'DESC' },
      }),
      this.mensajeRepository.count({
        where: {
          conversacion: { id: conversacionId },
          remitenteId: Not(usuarioId),
          leido: false,
        },
      }),
    ]);

    return { ultimoMensaje, noLeidos };
  }

  private esErrorDuplicado(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    const err = error as QueryFailedError & {
      driverError?: { code?: string };
      code?: string;
    };
    return (err.driverError?.code ?? err.code) === 'ER_DUP_ENTRY';
  }

  private obtenerTimestamp(valor: Date | string): number {
    if (valor instanceof Date) return valor.getTime();
    return new Date(valor).getTime();
  }
}
