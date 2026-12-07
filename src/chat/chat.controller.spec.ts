import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import type { ConversacionResponseDto } from './dto/conversacion-response.dto';
import type { MensajeResponseDto } from './dto/mensaje-response.dto';

describe('ChatController', () => {
  let controller: ChatController;
  let chatService: {
    iniciarORetomarConversacion: jest.Mock;
    listarConversaciones: jest.Mock;
    listarMensajes: jest.Mock;
    enviarMensaje: jest.Mock;
  };
  let chatGateway: {
    emitirMensajeNuevo: jest.Mock;
  };

  const usuario: UsuarioToken = { id: 15, correo: 'laura@ejemplo.com' };

  const conversacionDto: ConversacionResponseDto = {
    id: 12,
    otroUsuario: {
      id: 9,
      correo: 'mateo@ejemplo.com',
      nombre: 'Mateo Rivera',
      perfiles: ['JUGADOR'],
    },
    ultimoMensaje: null,
    noLeidos: 0,
  };

  const mensajeDto: MensajeResponseDto = {
    id: 300,
    conversacionId: 12,
    remitenteId: 15,
    contenido: '¡Vamos con toda!',
    fechaEnvio: '2026-12-05T11:24:00',
    leido: false,
  };

  beforeEach(() => {
    chatService = {
      iniciarORetomarConversacion: jest.fn(),
      listarConversaciones: jest.fn(),
      listarMensajes: jest.fn(),
      enviarMensaje: jest.fn(),
    };
    chatGateway = {
      emitirMensajeNuevo: jest.fn(),
    };

    controller = new ChatController(
      chatService as unknown as ChatService,
      chatGateway as unknown as ChatGateway,
    );
  });

  it('asigna HTTP 201 al iniciar una conversación nueva', async () => {
    const statusMock = jest.fn();
    const res = { status: statusMock } as unknown as Response;
    chatService.iniciarORetomarConversacion.mockResolvedValueOnce({
      creada: true,
      conversacion: conversacionDto,
    });

    const resultado = await controller.iniciarORetomarConversacion(
      usuario,
      { correoDestinatario: 'mateo@ejemplo.com' },
      res,
    );

    expect(chatService.iniciarORetomarConversacion).toHaveBeenCalledWith(
      usuario,
      'mateo@ejemplo.com',
    );
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CREATED);
    expect(resultado).toEqual(conversacionDto);
  });

  it('asigna HTTP 200 al retomar una conversación existente', async () => {
    const statusMock = jest.fn();
    const res = { status: statusMock } as unknown as Response;
    chatService.iniciarORetomarConversacion.mockResolvedValueOnce({
      creada: false,
      conversacion: conversacionDto,
    });

    const resultado = await controller.iniciarORetomarConversacion(
      usuario,
      { correoDestinatario: 'mateo@ejemplo.com' },
      res,
    );

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.OK);
    expect(resultado).toEqual(conversacionDto);
  });

  it('delega listarConversaciones y listarMensajes en ChatService', async () => {
    chatService.listarConversaciones.mockResolvedValueOnce([conversacionDto]);
    chatService.listarMensajes.mockResolvedValueOnce([mensajeDto]);

    await expect(controller.listarConversaciones(usuario)).resolves.toEqual([
      conversacionDto,
    ]);
    await expect(controller.listarMensajes(usuario, 12)).resolves.toEqual([
      mensajeDto,
    ]);
    expect(chatService.listarMensajes).toHaveBeenCalledWith(usuario, 12);
  });

  it('envía un mensaje por REST delegando en ChatService y emite por ChatGateway', async () => {
    chatService.enviarMensaje.mockResolvedValueOnce({
      mensaje: mensajeDto,
      participantes: [9, 15],
    });

    const resultado = await controller.enviarMensaje(usuario, 12, {
      contenido: '¡Vamos con toda!',
    });

    expect(chatService.enviarMensaje).toHaveBeenCalledWith(
      usuario,
      12,
      '¡Vamos con toda!',
    );
    expect(chatGateway.emitirMensajeNuevo).toHaveBeenCalledWith(
      [9, 15],
      mensajeDto,
    );
    expect(resultado).toEqual(mensajeDto);
  });
});
