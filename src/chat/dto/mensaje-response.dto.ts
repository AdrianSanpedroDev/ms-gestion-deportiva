export interface MensajeResponseDto {
  id: number;
  conversacionId: number;
  remitenteId: number;
  contenido: string;
  fechaEnvio: string;
  leido: boolean;
}
