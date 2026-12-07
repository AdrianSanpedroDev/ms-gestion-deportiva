import { Logger } from '@nestjs/common';
import type { Server, Socket } from 'socket.io';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { PosicionResponseDto } from './dto/posicion-response.dto';
import { SeguimientoGateway } from './seguimiento.gateway';
import type { SeguimientoService } from './seguimiento.service';

describe('SeguimientoGateway', () => {
  let gateway: SeguimientoGateway;
  let service: { validarPartidoParaSeguimiento: jest.Mock };
  let toMock: jest.Mock;
  let emitMock: jest.Mock;

  const makeSocket = () => ({
    join: jest.fn().mockResolvedValue(undefined),
    leave: jest.fn().mockResolvedValue(undefined),
    emit: jest.fn(),
  });

  const posiciones: PosicionResponseDto[] = [
    {
      id: 1,
      partidoId: 20,
      tipo: 'JUGADOR' as PosicionResponseDto['tipo'],
      jugadorId: 7,
      equipoId: 4,
      x: 35.5,
      y: 60.2,
      registradaEn: '2026-12-05T16:05:01',
    },
  ];

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    service = { validarPartidoParaSeguimiento: jest.fn() };
    gateway = new SeguimientoGateway(service as unknown as SeguimientoService);

    emitMock = jest.fn();
    toMock = jest.fn().mockReturnValue({ emit: emitMock });
    gateway.server = { to: toMock } as unknown as Server;
  });

  describe('unirse_partido', () => {
    it('partido válido → el socket entra a la sala partido:{id}', async () => {
      const client = makeSocket();
      service.validarPartidoParaSeguimiento.mockResolvedValue(undefined);

      await gateway.unirsePartido(client as unknown as Socket, { partidoId: 20 });

      expect(service.validarPartidoParaSeguimiento).toHaveBeenCalledWith(20);
      expect(client.join).toHaveBeenCalledWith('partido:20');
      expect(client.emit).not.toHaveBeenCalled();
    });

    it('partido no EN_JUEGO → error_seguimiento con el mensaje y no entra a la sala', async () => {
      const client = makeSocket();
      service.validarPartidoParaSeguimiento.mockRejectedValue(
        new ApplicationException(ErrorCase.INVALID_OPERATION, 'El partido no está EN_JUEGO'),
      );

      await gateway.unirsePartido(client as unknown as Socket, { partidoId: 20 });

      expect(client.join).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith('error_seguimiento', {
        mensaje: 'El partido no está EN_JUEGO',
      });
    });

    it('error inesperado → mensaje genérico (no filtra detalles)', async () => {
      const client = makeSocket();
      service.validarPartidoParaSeguimiento.mockRejectedValue(new Error('SQL roto'));

      await gateway.unirsePartido(client as unknown as Socket, { partidoId: 20 });

      expect(client.emit).toHaveBeenCalledWith('error_seguimiento', {
        mensaje: 'Ocurrió un error al procesar la operación de seguimiento',
      });
    });
  });

  describe('salir_partido', () => {
    it('el socket sale de la sala partido:{id}', async () => {
      const client = makeSocket();
      await gateway.salirPartido(client as unknown as Socket, { partidoId: 20 });
      expect(client.leave).toHaveBeenCalledWith('partido:20');
    });
  });

  describe('emitirPosiciones', () => {
    it('emite posicion_actualizada a la sala del partido', () => {
      gateway.emitirPosiciones(20, posiciones);
      expect(toMock).toHaveBeenCalledWith('partido:20');
      expect(emitMock).toHaveBeenCalledWith('posicion_actualizada', posiciones);
    });

    it('sin servidor listo no lanza', () => {
      gateway.server = undefined as unknown as Server;
      expect(() => gateway.emitirPosiciones(20, posiciones)).not.toThrow();
    });
  });
});
