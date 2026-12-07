import { aFechaHoraIso } from '../../common/utils/fechas';
import type {
  ConversacionResponseDto,
  OtroUsuarioChatDto,
} from '../dto/conversacion-response.dto';
import type { MensajeResponseDto } from '../dto/mensaje-response.dto';
import type { Conversacion } from '../entities/conversacion.entity';
import type { Mensaje } from '../entities/mensaje.entity';

export class ChatMapper {
  static aMensajeResponse(
    mensaje: Mensaje,
    conversacionId: number,
  ): MensajeResponseDto {
    return {
      id: mensaje.id,
      conversacionId,
      remitenteId: mensaje.remitenteId,
      contenido: mensaje.contenido,
      fechaEnvio: aFechaHoraIso(mensaje.fechaEnvio),
      leido: Boolean(mensaje.leido),
    };
  }

  static aConversacionResponse(
    conversacion: Conversacion,
    otroUsuario: OtroUsuarioChatDto,
    ultimoMensaje: Mensaje | null,
    noLeidos: number,
  ): ConversacionResponseDto {
    return {
      id: conversacion.id,
      otroUsuario,
      ultimoMensaje: ultimoMensaje
        ? {
            contenido: ultimoMensaje.contenido,
            fechaEnvio: aFechaHoraIso(ultimoMensaje.fechaEnvio),
            remitenteId: ultimoMensaje.remitenteId,
          }
        : null,
      noLeidos,
    };
  }
}
