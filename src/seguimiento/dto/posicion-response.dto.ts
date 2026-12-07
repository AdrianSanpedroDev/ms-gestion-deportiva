import { TipoPosicion } from '../entities/tipo-posicion.enum';

// PosicionResponse (17.4). jugadorId y equipoId son null cuando tipo = PELOTA.
// x e y son number (en la BD son DECIMAL y llegan como texto: el mapper las convierte).
export class PosicionResponseDto {
  id!: number;
  partidoId!: number;
  tipo!: TipoPosicion;
  jugadorId!: number | null;
  equipoId!: number | null;
  x!: number;
  y!: number;
  registradaEn!: string;
}
