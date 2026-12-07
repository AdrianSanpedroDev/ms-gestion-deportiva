export interface AficionadoResponseDto {
  id: number;
  usuarioId: number;
  correo: string;
  nombre: string;
  telefono: string | null;
  activo: boolean;
  fechaCreacion: string;
}
