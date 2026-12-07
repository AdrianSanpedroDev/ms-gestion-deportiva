import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import type { Server, Socket } from 'socket.io';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import type { MensajeResponseDto } from './dto/mensaje-response.dto';

describe('ChatGateway', () => {
  let gateway: ChatGateway;
  let chatService: {
    enviarMensaje: jest.Mock;
    marcarLeidos: jest.Mock;
  };
  let configValues: Record<string, string | undefined>;
  let getSpy: jest.SpyInstance;
  let serverEmitMock: jest.Mock;
  let serverToMock: jest.Mock;

  const makeSocket = (overrides?: {
    authToken?: unknown;
    authorization?: string;
    data?: Record<string, unknown>;
  }) => {
    const socket = {
      handshake: {
        auth:
          overrides?.authToken !== undefined
            ? { token: overrides.authToken }
            : {},
        headers: overrides?.authorization
          ? { authorization: overrides.authorization }
          : {},
      },
      data: overrides?.data ?? {},
      join: jest.fn().mockResolvedValue(undefined),
      emit: jest.fn(),
      disconnect: jest.fn(),
    };
    return socket;
  };

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    getSpy = jest.spyOn(axios, 'get');

    chatService = {
      enviarMensaje: jest.fn(),
      marcarLeidos: jest.fn(),
    };

    configValues = {
      SEGURIDAD_HABILITADA: 'true',
      MS_SECURITY: 'http://localhost:8181/',
    };
    const configService = {
      get: jest.fn(
        (key: string, defaultVal?: string) => configValues[key] ?? defaultVal,
      ),
    } as unknown as ConfigService;

    gateway = new ChatGateway(
      chatService as unknown as ChatService,
      configService,
    );

    serverEmitMock = jest.fn();
    serverToMock = jest.fn();
    const roomChain = {
      to: serverToMock,
      emit: serverEmitMock,
    };
    serverToMock.mockReturnValue(roomChain);
    gateway.server = {
      to: serverToMock,
    } as unknown as Server;
  });

  describe('handleConnection', () => {
    it('valida el token contra GET /api/auth/me y une el socket a la sala usuario:{id}', async () => {
      getSpy.mockResolvedValueOnce({
        data: { id: 15, email: 'laura@ejemplo.com' },
      });
      const socket = makeSocket({ authToken: 'jwt-valido' });

      await gateway.handleConnection(socket as unknown as Socket);

      expect(getSpy).toHaveBeenCalledWith('http://localhost:8181/api/auth/me', {
        headers: { Authorization: 'Bearer jwt-valido' },
        timeout: 5000,
      });
      expect(socket.data).toEqual({
        usuario: { id: 15, correo: 'laura@ejemplo.com' },
      });
      expect(socket.join).toHaveBeenCalledWith('usuario:15');
      expect(socket.disconnect).not.toHaveBeenCalled();
    });

    it('acepta el token desde el header authorization Bearer', async () => {
      getSpy.mockResolvedValueOnce({
        data: { id: 9, email: 'dairo@ejemplo.com' },
      });
      const socket = makeSocket({ authorization: 'Bearer jwt-header' });

      await gateway.handleConnection(socket as unknown as Socket);

      expect(getSpy).toHaveBeenCalledWith('http://localhost:8181/api/auth/me', {
        headers: { Authorization: 'Bearer jwt-header' },
        timeout: 5000,
      });
      expect(socket.join).toHaveBeenCalledWith('usuario:9');
    });

    it('desconecta y emite error_chat si ms_security responde 401', async () => {
      const error401 = Object.assign(new Error('Unauthorized'), {
        isAxiosError: true,
        response: { status: 401 },
      });
      getSpy.mockRejectedValueOnce(error401);
      const socket = makeSocket({ authToken: 'jwt-expirado' });

      await gateway.handleConnection(socket as unknown as Socket);

      expect(socket.emit).toHaveBeenCalledWith('error_chat', {
        mensaje: 'Token inválido o expirado',
      });
      expect(socket.disconnect).toHaveBeenCalledWith(true);
      expect(socket.join).not.toHaveBeenCalled();
    });

    it('desconecta si falta token con seguridad habilitada', async () => {
      const socket = makeSocket();

      await gateway.handleConnection(socket as unknown as Socket);

      expect(getSpy).not.toHaveBeenCalled();
      expect(socket.emit).toHaveBeenCalledWith('error_chat', {
        mensaje: 'Token de autorización faltante',
      });
      expect(socket.disconnect).toHaveBeenCalledWith(true);
    });

    it('usa usuario de prueba cuando SEGURIDAD_HABILITADA=false y no llega token', async () => {
      configValues.SEGURIDAD_HABILITADA = 'false';
      configValues.USUARIO_PRUEBA_ID = '22';
      configValues.USUARIO_PRUEBA_CORREO = 'prueba@ejemplo.com';
      const socket = makeSocket();

      await gateway.handleConnection(socket as unknown as Socket);

      expect(getSpy).not.toHaveBeenCalled();
      expect(socket.data).toEqual({
        usuario: { id: 22, correo: 'prueba@ejemplo.com' },
      });
      expect(socket.join).toHaveBeenCalledWith('usuario:22');
      expect(socket.disconnect).not.toHaveBeenCalled();
    });
  });

  describe('enviar_mensaje', () => {
    it('llama a ChatService.enviarMensaje y emite mensaje_nuevo a ambas salas', async () => {
      const mensaje: MensajeResponseDto = {
        id: 300,
        conversacionId: 12,
        remitenteId: 15,
        contenido: 'Hola',
        fechaEnvio: '2026-12-05T11:24:00',
        leido: false,
      };
      chatService.enviarMensaje.mockResolvedValueOnce({
        mensaje,
        participantes: [9, 15],
      });
      const socket = makeSocket({
        data: { usuario: { id: 15, correo: 'laura@ejemplo.com' } },
      });

      await gateway.manejarEnviarMensaje(socket as unknown as Socket, {
        conversacionId: 12,
        contenido: 'Hola',
      });

      expect(chatService.enviarMensaje).toHaveBeenCalledWith(
        { id: 15, correo: 'laura@ejemplo.com' },
        12,
        'Hola',
      );
      expect(serverToMock).toHaveBeenNthCalledWith(1, 'usuario:9');
      expect(serverToMock).toHaveBeenNthCalledWith(2, 'usuario:15');
      expect(serverEmitMock).toHaveBeenCalledWith('mensaje_nuevo', mensaje);
    });

    it('emite error_chat cuando el mensaje está vacío o falla la regla de negocio', async () => {
      chatService.enviarMensaje.mockRejectedValueOnce(
        new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'El mensaje no puede estar vacío',
        ),
      );
      const socket = makeSocket({
        data: { usuario: { id: 15, correo: 'laura@ejemplo.com' } },
      });

      await gateway.manejarEnviarMensaje(socket as unknown as Socket, {
        conversacionId: 12,
        contenido: '   ',
      });

      expect(socket.emit).toHaveBeenCalledWith('error_chat', {
        mensaje: 'El mensaje no puede estar vacío',
      });
      expect(serverEmitMock).not.toHaveBeenCalled();
    });
  });

  describe('marcar_leidos', () => {
    it('llama a ChatService.marcarLeidos y emite mensajes_leidos a ambas salas', async () => {
      chatService.marcarLeidos.mockResolvedValueOnce({
        conversacionId: 12,
        participantes: [9, 15],
        lectorId: 15,
      });
      const socket = makeSocket({
        data: { usuario: { id: 15, correo: 'laura@ejemplo.com' } },
      });

      await gateway.manejarMarcarLeidos(socket as unknown as Socket, {
        conversacionId: 12,
      });

      expect(chatService.marcarLeidos).toHaveBeenCalledWith(
        { id: 15, correo: 'laura@ejemplo.com' },
        12,
      );
      expect(serverToMock).toHaveBeenNthCalledWith(1, 'usuario:9');
      expect(serverToMock).toHaveBeenNthCalledWith(2, 'usuario:15');
      expect(serverEmitMock).toHaveBeenCalledWith('mensajes_leidos', {
        conversacionId: 12,
        lectorId: 15,
      });
    });
  });
});
