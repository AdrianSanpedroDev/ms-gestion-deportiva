import { createHash, timingSafeEqual } from 'crypto';

export interface DatosFirmaEpayco {
  idCliente: string;
  llave: string;
  referencia: string;
  idTransaccion: string;
  valor: string;
  moneda: string;
}

export function calcularFirmaEpayco(datos: DatosFirmaEpayco): string {
  const cadena = [
    datos.idCliente,
    datos.llave,
    datos.referencia,
    datos.idTransaccion,
    datos.valor,
    datos.moneda,
  ].join('^');
  return createHash('sha256').update(cadena, 'utf8').digest('hex');
}

export function firmaEpaycoValida(
  esperada: string,
  recibida: string,
): boolean {
  if (!/^[a-fA-F0-9]{64}$/.test(esperada) || !/^[a-fA-F0-9]{64}$/.test(recibida)) {
    return false;
  }
  const hashEsperado = Buffer.from(esperada, 'hex');
  const hashRecibido = Buffer.from(recibida, 'hex');
  return (
    hashEsperado.length === hashRecibido.length &&
    timingSafeEqual(hashEsperado, hashRecibido)
  );
}
