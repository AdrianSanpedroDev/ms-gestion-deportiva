import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class EpaycoConfirmacionDto {
  @MaxLength(40, { message: 'La referencia de ePayco no es válida' })
  @IsString({ message: 'La referencia de ePayco es obligatoria' })
  @IsNotEmpty({ message: 'La referencia de ePayco es obligatoria' })
  'x_ref_payco'!: string;

  @MaxLength(40, { message: 'La factura de ePayco no es válida' })
  @IsString({ message: 'La factura de ePayco es obligatoria' })
  @IsNotEmpty({ message: 'La factura de ePayco es obligatoria' })
  'x_id_invoice'!: string;

  @MaxLength(40, { message: 'La transacción de ePayco no es válida' })
  @IsString({ message: 'La transacción de ePayco es obligatoria' })
  @IsNotEmpty({ message: 'La transacción de ePayco es obligatoria' })
  'x_transaction_id'!: string;

  @Matches(/^\d+(?:\.\d{1,2})?$/, {
    message: 'El valor de ePayco debe ser un monto válido',
  })
  @IsString({ message: 'El valor de ePayco debe ser texto' })
  @IsNotEmpty({ message: 'El valor de ePayco es obligatorio' })
  'x_amount'!: string;

  @MaxLength(3, { message: 'La moneda de ePayco no es válida' })
  @IsString({ message: 'La moneda de ePayco es obligatoria' })
  @IsNotEmpty({ message: 'La moneda de ePayco es obligatoria' })
  'x_currency_code'!: string;

  @Type(() => Number)
  @IsInt({ message: 'El código de respuesta de ePayco debe ser un entero' })
  'x_cod_response'!: number;

  @Matches(/^[a-fA-F0-9]{64}$/, {
    message: 'La firma de ePayco no es válida',
  })
  @IsString({ message: 'La firma de ePayco es obligatoria' })
  @IsNotEmpty({ message: 'La firma de ePayco es obligatoria' })
  'x_signature'!: string;
}
