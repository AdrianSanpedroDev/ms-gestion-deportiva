export class EpaycoCheckoutResponseDto {
  publicKey!: string;
  test!: boolean;
  invoice!: string;
  amount!: string;
  currency!: string;
  name!: string;
  description!: string;
  confirmation!: string;
  response!: string;
}
