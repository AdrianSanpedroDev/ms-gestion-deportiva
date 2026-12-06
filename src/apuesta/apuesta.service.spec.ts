import { ApuestaService } from './apuesta.service';
import { EstadoApuesta } from './entities/estado-apuesta.enum';
import { SeleccionApuesta } from './entities/seleccion-apuesta.enum';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';

describe('ApuestaService', () => {
  const partido = {
    id: 21,
    estado: EstadoPartido.PROGRAMADO,
    fechaHora: new Date(Date.now() + 60_000),
    equipoLocal: { id: 1, nombre: 'Local', activo: true },
    equipoVisitante: { id: 2, nombre: 'Visitante', activo: true },
    marcadorLocal: null,
    marcadorVisitante: null,
    ronda: null,
    numeroLlave: null,
  };
  const perfil = {
    id: 7,
    correo: 'hincha@example.test',
    nombre: 'Hincha de prueba',
    activo: true,
  };
  const metodo = { id: 19, alias: 'Mi Visa', activo: true };

  it('stores the fan relation and freezes the selected odds when betting', async () => {
    const apuestaRepository = {
      create: jest.fn((entity) => ({
        ...entity,
        id: 35,
        fechaApuesta: new Date('2026-12-06T12:00:00Z'),
      })),
      save: jest.fn(async (entity) => entity),
    };
    const service = new ApuestaService(
      apuestaRepository as never,
      {
        findOne: jest.fn().mockResolvedValue({
          partido,
          cuotaLocal: '2.25',
          cuotaEmpate: '3.10',
          cuotaVisitante: '4.20',
          apuestasAbiertas: true,
        }),
      } as never,
      { findOne: jest.fn().mockResolvedValue(partido) } as never,
      {
        findOne: jest.fn().mockResolvedValue({
          ...metodo,
          aficionado: { id: perfil.id },
        }),
      } as never,
      {} as never,
      { requerido: jest.fn().mockResolvedValue(perfil) } as never,
      { enviar: jest.fn() } as never,
      { get: jest.fn((_key, fallback) => fallback) } as never,
    );

    const response = await service.crear(
      { id: 42, correo: perfil.correo },
      {
        partidoId: partido.id,
        seleccion: SeleccionApuesta.LOCAL,
        valor: 2500,
        metodoPagoId: metodo.id,
      },
    );

    expect(apuestaRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        aficionado: { id: perfil.id },
        partido,
        metodoPagoAficionado: expect.objectContaining({ id: metodo.id }),
        seleccion: SeleccionApuesta.LOCAL,
        valor: '2500.00',
        cuota: '2.25',
        estado: EstadoApuesta.PENDIENTE,
      }),
    );
    expect(response.cuota).toBe(2.25);
  });

  it('updates only pending bets, so a second settlement cannot pay twice', async () => {
    const pendingBet = {
      id: 35,
      seleccion: SeleccionApuesta.LOCAL,
      valor: '10000.00',
      cuota: '2.25',
      estado: EstadoApuesta.PENDIENTE,
      aficionado: { correo: perfil.correo },
    };
    const apuestas = {
      find: jest
        .fn()
        .mockResolvedValueOnce([pendingBet])
        .mockResolvedValueOnce([]),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const manager = { getRepository: jest.fn().mockReturnValue(apuestas) };
    const service = new ApuestaService(
      {} as never,
      {} as never,
      {
        findOne: jest.fn().mockResolvedValue({
          ...partido,
          estado: EstadoPartido.FINALIZADO,
          marcadorLocal: 2,
          marcadorVisitante: 1,
        }),
      } as never,
      {} as never,
      { transaction: jest.fn((callback) => callback(manager)) } as never,
      {} as never,
      { enviar: jest.fn() } as never,
      {} as never,
    );

    const primera = await service.liquidar(partido.id);
    const segunda = await service.liquidar(partido.id);

    expect(primera).toMatchObject({
      liquidadas: 1,
      ganadas: 1,
      perdidas: 0,
      anuladas: 0,
    });
    expect(segunda.liquidadas).toBe(0);
    expect(apuestas.update).toHaveBeenCalledTimes(1);
    expect(apuestas.update).toHaveBeenCalledWith(
      { id: pendingBet.id, estado: EstadoApuesta.PENDIENTE },
      expect.objectContaining({
        estado: EstadoApuesta.GANADA,
        valorPagado: '22500.00',
      }),
    );
  });
});
