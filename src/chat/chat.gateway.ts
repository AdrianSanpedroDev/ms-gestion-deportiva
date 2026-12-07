import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import axios from 'axios';
import type { Server, Socket } from 'socket.io';
import { ApplicationException } from '../common/errores/application.exception';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { ChatService } from './chat.service';
import type { MensajeResponseDto } from './dto/mensaje-response.dto';

interface CurrentUserMeResponse {
  id?: unknown;
  email?: unknown;
}

interface EnviarMensajeWsPayload {
  conversacionId?: unknown;
  contenido?: unknown;
}

interface MarcarLeidosWsPayload {
  conversacionId?: unknown;
}

interface SocketDataChat {
  usuario?: UsuarioToken;
}

const corsOrigins = process.env.CORS_ORIGIN?.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

// HU-GH-01 · ACUERDOS 18.2: Gateway Socket.IO en /chat.
// Valida sesión contra ms_security (GET /api/auth/me) y delega negocio en ChatService.
@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin:
      corsOrigins && corsOrigins.length > 0
        ? corsOrigins
        : 'http://localhost:5173',
  },
})
export class ChatGateway implements OnGatewayConnection {
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = this.extraerToken(client);
    const seguridadHabilitada =
      this.configService.get<string>('SEGURIDAD_HABILITADA', 'true') !==
      'false';

    if (!token) {
      if (!seguridadHabilitada) {
        const usuarioPrueba = this.usuarioDePrueba();
        if (usuarioPrueba) {
          await this.registrarConexion(client, usuarioPrueba);
          return;
        }
      }
      this.rechazarConexion(client, 'Token de autorización faltante');
      return;
    }

    const securityBaseUrl = this.configService
      .get<string>('MS_SECURITY')
      ?.replace(/\/+$/, '');
    if (!securityBaseUrl) {
      this.logger.error('MS_SECURITY no está configurada');
      this.rechazarConexion(client, 'Servicio de seguridad no configurado');
      return;
    }

    try {
      const response = await axios.get<CurrentUserMeResponse>(
        `${securityBaseUrl}/api/auth/me`,
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        },
      );

      const id = Number(response.data?.id);
      const correo =
        typeof response.data?.email === 'string'
          ? response.data.email.trim()
          : '';
      if (!Number.isSafeInteger(id) || id < 1 || !correo) {
        this.rechazarConexion(client, 'No fue posible autenticar el usuario');
        return;
      }

      await this.registrarConexion(client, { id, correo });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        this.logger.warn('Conexión WS /chat rechazada: token inválido o expirado');
        this.rechazarConexion(client, 'Token inválido o expirado');
        return;
      }

      this.logger.warn('Error validando sesión WS /chat contra ms_security');
      this.rechazarConexion(client, 'No fue posible validar la sesión');
    }
  }

  @SubscribeMessage('enviar_mensaje')
  async manejarEnviarMensaje(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: EnviarMensajeWsPayload | undefined,
  ): Promise<void> {
    const usuario = this.obtenerUsuarioSocket(client);
    if (!usuario) {
      client.emit('error_chat', { mensaje: 'Usuario autenticado requerido' });
      return;
    }

    try {
      const { mensaje, participantes } = await this.chatService.enviarMensaje(
        usuario,
        Number(payload?.conversacionId),
        typeof payload?.contenido === 'string' ? payload.contenido : '',
      );
      this.emitirMensajeNuevo(participantes, mensaje);
    } catch (error) {
      client.emit('error_chat', { mensaje: this.extraerMensajeError(error) });
    }
  }

  @SubscribeMessage('marcar_leidos')
  async manejarMarcarLeidos(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: MarcarLeidosWsPayload | undefined,
  ): Promise<void> {
    const usuario = this.obtenerUsuarioSocket(client);
    if (!usuario) {
      client.emit('error_chat', { mensaje: 'Usuario autenticado requerido' });
      return;
    }

    try {
      const { conversacionId, participantes, lectorId } =
        await this.chatService.marcarLeidos(
          usuario,
          Number(payload?.conversacionId),
        );
      this.emitirMensajesLeidos(participantes, { conversacionId, lectorId });
    } catch (error) {
      client.emit('error_chat', { mensaje: this.extraerMensajeError(error) });
    }
  }

  emitirMensajeNuevo(
    participantes: [number, number],
    mensaje: MensajeResponseDto,
  ): void {
    if (!this.server) return;
    const [menor, mayor] = participantes;
    this.server
      .to(this.salaUsuario(menor))
      .to(this.salaUsuario(mayor))
      .emit('mensaje_nuevo', mensaje);
  }

  emitirMensajesLeidos(
    participantes: [number, number],
    evento: { conversacionId: number; lectorId: number },
  ): void {
    if (!this.server) return;
    const [menor, mayor] = participantes;
    this.server
      .to(this.salaUsuario(menor))
      .to(this.salaUsuario(mayor))
      .emit('mensajes_leidos', evento);
  }

  private async registrarConexion(
    client: Socket,
    usuario: UsuarioToken,
  ): Promise<void> {
    (client.data as SocketDataChat).usuario = usuario;
    await client.join(this.salaUsuario(usuario.id));
  }

  private rechazarConexion(client: Socket, mensaje: string): void {
    client.emit('error_chat', { mensaje });
    client.disconnect(true);
  }

  private extraerToken(client: Socket): string | null {
    const authToken = client.handshake?.auth?.token as unknown;
    if (typeof authToken === 'string') {
      const limpio = authToken.trim().replace(/^Bearer\s+/i, '').trim();
      if (limpio) return limpio;
    }

    const authHeader = client.handshake?.headers?.authorization;
    if (typeof authHeader === 'string') {
      const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      if (match?.[1]?.trim()) {
        return match[1].trim();
      }
    }

    return null;
  }

  private usuarioDePrueba(): UsuarioToken | undefined {
    const id = Number(this.configService.get<string>('USUARIO_PRUEBA_ID'));
    const correo = this.configService
      .get<string>('USUARIO_PRUEBA_CORREO')
      ?.trim();

    if (!Number.isSafeInteger(id) || id < 1 || !correo) return undefined;
    return { id, correo };
  }

  private obtenerUsuarioSocket(client: Socket): UsuarioToken | undefined {
    return (client.data as SocketDataChat | undefined)?.usuario;
  }

  private salaUsuario(usuarioId: number): string {
    return `usuario:${usuarioId}`;
  }

  private extraerMensajeError(error: unknown): string {
    if (error instanceof ApplicationException) {
      return error.message;
    }
    this.logger.error('Error inesperado procesando evento de chat', error);
    return 'Ocurrió un error al procesar la operación de chat';
  }
}
