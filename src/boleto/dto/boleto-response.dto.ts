export class BoletoResponseDto {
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
  localidad!: { id: number; nombre: string };
  aficionado!: { id: number; nombre: string };
  valor!: number;
  estado!: string;
  referencia!: string;
  refPayco!: string | null;
  fechaCompra!: string;
  fechaPago!: string | null;
}
