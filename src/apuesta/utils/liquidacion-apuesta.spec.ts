import { EstadoPartido } from '../../partido/entities/estado-partido.enum';
import { EstadoApuesta } from '../entities/estado-apuesta.enum';
import { SeleccionApuesta } from '../entities/seleccion-apuesta.enum';
import { liquidarApuesta } from './liquidacion-apuesta';

describe('liquidarApuesta', () => {
  it('pays using the frozen odds for a winning selection', () => {
    expect(
      liquidarApuesta(
        EstadoPartido.FINALIZADO,
        2,
        1,
        SeleccionApuesta.LOCAL,
        '20000.00',
        '1.85',
      ),
    ).toEqual({ estado: EstadoApuesta.GANADA, valorPagado: '37000.00' });
  });

  it('returns zero for a losing selection and refunds a cancelled match', () => {
    expect(
      liquidarApuesta(
        EstadoPartido.FINALIZADO,
        1,
        0,
        SeleccionApuesta.VISITANTE,
        '20000.00',
        '2.10',
      ),
    ).toEqual({ estado: EstadoApuesta.PERDIDA, valorPagado: '0.00' });
    expect(
      liquidarApuesta(
        EstadoPartido.CANCELADO,
        null,
        null,
        SeleccionApuesta.EMPATE,
        '20000.00',
        '3.20',
      ),
    ).toEqual({ estado: EstadoApuesta.ANULADA, valorPagado: '20000.00' });
  });
});
