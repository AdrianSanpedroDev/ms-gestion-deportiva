export interface HinchaPerfilResumenDto {
  id: number;
  nombre: string;
  telefono: string | null;
}

export interface JugadorPerfilResumenDto {
  id: number;
  nombreCompleto: string;
  tipoDocumento: string;
  numeroDocumento: string;
}

export interface MisPerfilesResponseDto {
  usuarioId: number;
  correo: string;
  hincha: HinchaPerfilResumenDto | null;
  jugador: JugadorPerfilResumenDto | null;
}
