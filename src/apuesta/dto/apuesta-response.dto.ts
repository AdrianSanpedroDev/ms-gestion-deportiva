import { EstadoApuesta } from '../entities/estado-apuesta.enum';
import { SeleccionApuesta } from '../entities/seleccion-apuesta.enum';

export class ApuestaResponseDto {
  id!: number;
  partido!: {
    id: number;
    equipoLocal: { id: number; nombre: string; activo: boolean };
    equipoVisitante: { id: number; nombre: string; activo: boolean };
    fechaHora: string;
    estado: string;
    marcadorLocal: number | null;
    marcadorVisitante: number | null;
    tieneResultado: boolean;
    ronda: string | null;
    numeroLlave: number | null;
  };
  seleccion!: SeleccionApuesta;
  valor!: number;
  cuota!: number;
  estado!: EstadoApuesta;
  valorPagado!: number | null;
  metodoPago!: { id: number; alias: string };
  fechaApuesta!: string;
  fechaLiquidacion!: string | null;
}
