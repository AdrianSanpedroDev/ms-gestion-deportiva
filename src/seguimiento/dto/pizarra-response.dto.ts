import type { DeporteResumen } from '../../common/dto/deporte-resumen.dto';
import type { PartidoResumen } from '../../common/dto/partido-resumen.dto';
import type { PelotaResponseDto } from './pelota-response.dto';
import type { PosicionResponseDto } from './posicion-response.dto';

// Jugador dentro de la pizarra: solo lo que hace falta para dibujar su círculo.
export class JugadorPizarraDto {
  id!: number;
  nombreCompleto!: string;
}

// Equipo con sus jugadores de contrato activo.
export class EquipoPizarraDto {
  id!: number;
  nombre!: string;
  jugadores!: JugadorPizarraDto[];
}

// PizarraResponse (17.4): todo lo que el front necesita al abrir la pizarra.
export class PizarraResponseDto {
  partido!: PartidoResumen;
  deporte!: DeporteResumen;
  equipoLocal!: EquipoPizarraDto;
  equipoVisitante!: EquipoPizarraDto;
  pelota!: PelotaResponseDto | null;
  // La última posición de cada jugador y de la pelota.
  ultimasPosiciones!: PosicionResponseDto[];
}
