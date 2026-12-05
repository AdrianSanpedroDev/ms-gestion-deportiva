import { BoletoResponseDto } from './boleto-response.dto';
import { EpaycoCheckoutResponseDto } from './epayco-checkout-response.dto';

export class CompraBoletoResponseDto {
  boleto!: Pick<
    BoletoResponseDto,
    'id' | 'estado' | 'valor' | 'referencia'
  >;
  epayco!: EpaycoCheckoutResponseDto;
}
