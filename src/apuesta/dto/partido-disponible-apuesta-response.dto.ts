import { CuotaPartidoResponseDto } from './cuota-partido-response.dto';
import { ApuestaResponseDto } from './apuesta-response.dto';

export class PartidoDisponibleApuestaResponseDto {
  partido!: ApuestaResponseDto['partido'];
  cuotas!: Omit<CuotaPartidoResponseDto, 'partidoId'>;
}
