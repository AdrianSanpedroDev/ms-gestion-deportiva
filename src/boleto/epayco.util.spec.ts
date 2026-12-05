import { createHash } from 'crypto';
import { calcularFirmaEpayco, firmaEpaycoValida } from './epayco.util';

describe('ePayco signature', () => {
  const datos = {
    idCliente: '12345',
    llave: 'llave-prueba',
    referencia: 'REF-1',
    idTransaccion: 'TX-9',
    valor: '45000',
    moneda: 'COP',
  };

  it('uses the documented SHA-256 sequence', () => {
    const texto =
      '12345^llave-prueba^REF-1^TX-9^45000^COP';
    const esperada = createHash('sha256').update(texto).digest('hex');
    expect(calcularFirmaEpayco(datos)).toBe(esperada);
  });

  it('compares valid signatures without accepting malformed hashes', () => {
    const firma = calcularFirmaEpayco(datos);
    expect(firmaEpaycoValida(firma, firma.toUpperCase())).toBe(true);
    expect(firmaEpaycoValida(firma, 'not-a-hash')).toBe(false);
    expect(firmaEpaycoValida(firma, '0'.repeat(64))).toBe(false);
  });
});
