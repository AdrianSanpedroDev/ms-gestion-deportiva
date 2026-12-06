import { BoletoService } from './boleto.service';
import { EstadoBoleto } from './entities/estado-boleto.enum';

describe('BoletoService.confirmarPago', () => {
  it('records an accepted confirmation once and ignores a duplicate callback', async () => {
    const pending = {
      id: 55,
      referencia: 'BOL-55-1',
      valor: '45000.00',
      estado: EstadoBoleto.PENDIENTE_PAGO,
      aficionado: { correo: 'hincha@example.test' },
      partido: {
        equipoLocal: { nombre: 'Local' },
        equipoVisitante: { nombre: 'Visitante' },
      },
    };
    const paid = { ...pending, estado: EstadoBoleto.PAGADO };
    const boletoRepository = {
      findOne: jest.fn().mockResolvedValueOnce(pending).mockResolvedValueOnce(paid),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const correoService = { enviar: jest.fn() };
    const service = new BoletoService(
      boletoRepository as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { validarFirma: jest.fn().mockReturnValue(true) } as never,
      correoService as never,
      {} as never,
    );
    const confirmacion = {
      x_ref_payco: 'PAY-987',
      x_id_invoice: pending.referencia,
      x_transaction_id: 'TX-987',
      x_amount: '45000.00',
      x_currency_code: 'COP',
      x_cod_response: 1,
      x_signature: 'a'.repeat(64),
    };

    await expect(service.confirmarPago(confirmacion)).resolves.toEqual({
      recibido: true,
    });
    await expect(service.confirmarPago(confirmacion)).resolves.toEqual({
      recibido: true,
    });

    expect(boletoRepository.update).toHaveBeenCalledTimes(1);
    expect(boletoRepository.update).toHaveBeenCalledWith(
      { id: pending.id, estado: EstadoBoleto.PENDIENTE_PAGO },
      expect.objectContaining({
        estado: EstadoBoleto.PAGADO,
        refPayco: confirmacion.x_ref_payco,
        codigoRespuesta: confirmacion.x_cod_response,
        fechaPago: expect.any(Date),
      }),
    );
    expect(correoService.enviar).toHaveBeenCalledTimes(1);
  });
});
