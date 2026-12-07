export interface AficionadoResumenDto {
  id: number;
  usuarioId: number;
  nombre: string;
  correo: string;
  telefono: string | null;
  fechaAsociacion: string;
}
