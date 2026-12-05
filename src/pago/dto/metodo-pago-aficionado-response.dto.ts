export class MetodoPagoAficionadoResponseDto {
  id!: number;
  metodoPago!: {
    id: number;
    codigo: string;
    nombre: string;
  };
  alias!: string;
  titular!: string;
  ultimosDigitos!: string | null;
  banco!: string | null;
  telefono!: string | null;
  activo!: boolean;
  fechaCreacion!: string;
}
