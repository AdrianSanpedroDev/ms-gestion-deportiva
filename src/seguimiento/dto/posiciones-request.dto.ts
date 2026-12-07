import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { TipoPosicion } from '../entities/tipo-posicion.enum';

// Una posición dentro del fotograma (17.4). Solo valida FORMA: que el jugador tenga contrato activo
// o que el partido esté EN_JUEGO depende de la BD, así que son reglas del service.
// Orden: gana el mensaje del decorador más cercano a la propiedad.
export class PosicionItemDto {
  @IsEnum(TipoPosicion, { message: 'El tipo debe ser JUGADOR o PELOTA' })
  tipo!: TipoPosicion;

  // ValidateIf: estas validaciones SOLO corren si tipo = JUGADOR. Con PELOTA se omiten
  // (el service rechaza si una PELOTA trae jugadorId).
  @ValidateIf((posicion: PosicionItemDto) => posicion.tipo === TipoPosicion.JUGADOR)
  @Min(1, { message: 'El id del jugador debe ser mayor o igual a 1' })
  @IsInt({ message: 'El id del jugador debe ser un número entero' })
  @IsNotEmpty({ message: 'El jugador es obligatorio cuando el tipo es JUGADOR' })
  jugadorId?: number;

  // x e y son porcentajes del campo (0 a 100) con máximo 2 decimales, como DECIMAL(5,2).
  @Max(100, { message: 'x debe ser menor o igual a 100' })
  @Min(0, { message: 'x debe ser mayor o igual a 0' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'x debe ser un número con máximo 2 decimales' })
  x!: number;

  @Max(100, { message: 'y debe ser menor o igual a 100' })
  @Min(0, { message: 'y debe ser mayor o igual a 0' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'y debe ser un número con máximo 2 decimales' })
  y!: number;
}

// PosicionesRequest (17.4): un "fotograma" con varias posiciones a la vez.
export class PosicionesRequestDto {
  // @Type le dice a class-transformer en qué clase convertir cada elemento; sin él,
  // ValidateNested no ve los decoradores de PosicionItemDto.
  @ValidateNested({ each: true })
  @Type(() => PosicionItemDto)
  @ArrayMaxSize(60, { message: 'Un fotograma admite máximo 60 posiciones' })
  @ArrayNotEmpty({ message: 'Debe enviar al menos una posición' })
  @IsArray({ message: 'posiciones debe ser una lista' })
  posiciones!: PosicionItemDto[];
}
