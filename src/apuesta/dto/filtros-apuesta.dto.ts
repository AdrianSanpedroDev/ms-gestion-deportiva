import { IsEnum, IsOptional } from 'class-validator';
import { EstadoApuesta } from '../entities/estado-apuesta.enum';

export class FiltrosApuestaDto {
  @IsOptional()
  @IsEnum(EstadoApuesta, {
    message: `El estado debe ser uno de estos valores: ${Object.values(EstadoApuesta).join(', ')}`,
  })
  estado?: EstadoApuesta;
}
