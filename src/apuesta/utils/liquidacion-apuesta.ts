import { ApplicationException } from '../../common/errores/application.exception';
import { ErrorCase } from '../../common/errores/error-case.enum';
import { EstadoPartido } from '../../partido/entities/estado-partido.enum';
import { EstadoApuesta } from '../entities/estado-apuesta.enum';
import { SeleccionApuesta } from '../entities/seleccion-apuesta.enum';

export interface ResultadoApuesta {
  estado: EstadoApuesta;
  valorPagado: string;
}

export function liquidarApuesta(
  estadoPartido: EstadoPartido,
  marcadorLocal: number | null,
  marcadorVisitante: number | null,
  seleccion: SeleccionApuesta,
  valor: string,
  cuota: string,
): ResultadoApuesta {
  if (estadoPartido === EstadoPartido.CANCELADO) {
    return { estado: EstadoApuesta.ANULADA, valorPagado: Number(valor).toFixed(2) };
  }

  if (
    estadoPartido !== EstadoPartido.FINALIZADO ||
    marcadorLocal === null ||
    marcadorVisitante === null
  ) {
    throw new ApplicationException(
      ErrorCase.INVALID_OPERATION,
      'Solo se liquida un partido finalizado con resultado oficial',
    );
  }

  const resultado =
    marcadorLocal === marcadorVisitante
      ? SeleccionApuesta.EMPATE
      : marcadorLocal > marcadorVisitante
        ? SeleccionApuesta.LOCAL
        : SeleccionApuesta.VISITANTE;
  const ganada = resultado === seleccion;
  return {
    estado: ganada ? EstadoApuesta.GANADA : EstadoApuesta.PERDIDA,
    valorPagado: ganada
      ? (Number(valor) * Number(cuota)).toFixed(2)
      : '0.00',
  };
}
