import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { UsuarioActual } from '../common/seguridad/usuario-actual.decorator';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import type { ConversacionResponseDto } from './dto/conversacion-response.dto';
import { EnviarMensajeDto } from './dto/enviar-mensaje.dto';
import { IniciarConversacionDto } from './dto/iniciar-conversacion.dto';
import type { MensajeResponseDto } from './dto/mensaje-response.dto';

// HU-GH-01 · ACUERDOS 17.7 y 18.2.
// Solo recibe HTTP, valida parámetros, delega en ChatService y emite por ChatGateway cuando aplica.
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Post('conversaciones')
  async iniciarORetomarConversacion(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: IniciarConversacionDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ConversacionResponseDto> {
    const { creada, conversacion } =
      await this.chatService.iniciarORetomarConversacion(
        usuario,
        dto.correoDestinatario,
      );
    res.status(creada ? HttpStatus.CREATED : HttpStatus.OK);
    return conversacion;
  }

  @Get('conversaciones')
  listarConversaciones(
    @UsuarioActual() usuario: UsuarioToken | undefined,
  ): Promise<ConversacionResponseDto[]> {
    return this.chatService.listarConversaciones(usuario);
  }

  @Get('conversaciones/:id/mensajes')
  listarMensajes(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MensajeResponseDto[]> {
    return this.chatService.listarMensajes(usuario, id);
  }

  @Post('conversaciones/:id/mensajes')
  @HttpCode(HttpStatus.CREATED)
  async enviarMensaje(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EnviarMensajeDto,
  ): Promise<MensajeResponseDto> {
    const { mensaje, participantes } = await this.chatService.enviarMensaje(
      usuario,
      id,
      dto.contenido,
    );
    this.chatGateway.emitirMensajeNuevo(participantes, mensaje);
    return mensaje;
  }
}
