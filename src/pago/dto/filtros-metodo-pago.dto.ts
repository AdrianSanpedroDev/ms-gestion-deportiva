import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class FiltrosMetodoPagoDto {
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsOptional()
  @IsBoolean({ message: 'El filtro activo debe ser true o false' })
  activo?: boolean;
}
