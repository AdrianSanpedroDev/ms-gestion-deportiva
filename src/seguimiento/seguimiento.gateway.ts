import { forwardRef, Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { Relation } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import type { PosicionResponseDto } from './dto/posicion-response.dto';
import { SeguimientoService } from './seguimiento.service';

interface PartidoWsPayload {
  partidoId?: unknown;
}

const corsOrigins = process.env.CORS_ORIGIN?.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

// HU-GC-09 · ACUERDOS 18.1: Gateway Socket.IO en /seguimiento.
// Es una segunda "puerta de entrada" (como el controller): no tiene reglas, delega en el service.
// SIN autenticación: ver la pizarra es información pública del partido.
@WebSocketGateway({
  namespace: '/seguimiento',
  cors: {
    origin:
      corsOrigins && corsOrigins.length > 0
        ? corsOrigins
        : 'http://localhost:5173',
  },
})
export class SeguimientoGateway {
  private readonly logger = new Logger(SeguimientoGateway.name);

  // Nest inyecta aquí el servidor de Socket.IO (el que sabe a qué sockets hablar).
  @WebSocketServer()
  server!: Server;

  // forwardRef: el service también necesita a este gateway (para emitir), así que cada uno
  // depende del otro. Se escribe en los DOS lados para que Nest pueda construirlos.
  // Relation<T> es el mismo tipo T; evita que, en ESM, se lea la clase antes de inicializarse.
  constructor(
    @Inject(forwardRef(() => SeguimientoService))
    private readonly seguimientoService: Relation<SeguimientoService>,
  ) {}

  // cliente → servidor: { partidoId }. Si el partido sirve, el socket entra a la sala "partido:{id}".
  @SubscribeMessage('unirse_partido')
  async unirsePartido(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PartidoWsPayload | undefined,
  ): Promise<void> {
    const partidoId = Number(payload?.partidoId);
    try {
      await this.seguimientoService.validarPartidoParaSeguimiento(partidoId);
      await client.join(this.salaPartido(partidoId));
    } catch (error) {
      client.emit('error_seguimiento', { mensaje: this.extraerMensajeError(error) });
    }
  }

  // cliente → servidor: { partidoId }. El socket sale de la sala.
  @SubscribeMessage('salir_partido')
  async salirPartido(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PartidoWsPayload | undefined,
  ): Promise<void> {
    const partidoId = Number(payload?.partidoId);
    if (!Number.isInteger(partidoId) || partidoId <= 0) {
      return; // id inválido: no hay sala a la que salir
    }
    await client.leave(this.salaPartido(partidoId));
  }

  // servidor → cliente: el service la llama DESPUÉS de guardar. Emite el fotograma a toda la sala.
  emitirPosiciones(
    partidoId: number,
    posiciones: PosicionResponseDto[],
  ): void {
    if (!this.server) return; // el servidor aún no está listo (por ejemplo, en pruebas)
    this.server
      .to(this.salaPartido(partidoId))
      .emit('posicion_actualizada', posiciones);
  }

  private salaPartido(partidoId: number): string {
    return `partido:${partidoId}`;
  }

  private extraerMensajeError(error: unknown): string {
    if (error instanceof ApplicationException) {
      return error.message;
    }
    this.logger.error('Error inesperado en el seguimiento del partido', error);
    return 'Ocurrió un error al procesar la operación de seguimiento';
  }
}
