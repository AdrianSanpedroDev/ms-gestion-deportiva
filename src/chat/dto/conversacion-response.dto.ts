export type TipoPerfilChat = 'HINCHA' | 'JUGADOR';

export interface OtroUsuarioChatDto {
  id: number;
  correo: string;
  nombre: string;
  perfiles: TipoPerfilChat[];
}

export interface UltimoMensajeChatDto {
  contenido: string;
  fechaEnvio: string;
  remitenteId: number;
}

export interface ConversacionResponseDto {
  id: number;
  otroUsuario: OtroUsuarioChatDto;
  ultimoMensaje: UltimoMensajeChatDto | null;
  noLeidos: number;
}
