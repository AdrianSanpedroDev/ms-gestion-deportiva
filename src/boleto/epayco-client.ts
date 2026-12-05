import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatosFirmaEpayco, calcularFirmaEpayco, firmaEpaycoValida } from './epayco.util';

@Injectable()
export class EpaycoClient {
  constructor(private readonly configService: ConfigService) {}

  validarFirma(datos: Omit<DatosFirmaEpayco, 'idCliente' | 'llave'>, firma: string): boolean {
    const idCliente = this.configService
      .get<string>('EPAYCO_P_CUST_ID_CLIENTE')
      ?.trim();
    const llave = this.configService.get<string>('EPAYCO_P_KEY')?.trim();
    if (!idCliente || !llave) {
      throw new Error(
        'EPAYCO_P_CUST_ID_CLIENTE y EPAYCO_P_KEY deben estar configurados',
      );
    }

    return firmaEpaycoValida(
      calcularFirmaEpayco({ ...datos, idCliente, llave }),
      firma,
    );
  }
}
