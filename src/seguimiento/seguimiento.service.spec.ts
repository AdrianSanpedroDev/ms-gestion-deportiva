import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';
import { Pelota } from './entities/pelota.entity';
import { PosicionEspacial } from './entities/posicion-espacial.entity';
import { TipoPosicion } from './entities/tipo-posicion.enum';
import type { PosicionesRequestDto } from './dto/posiciones-request.dto';
import type { SeguimientoGateway } from './seguimiento.gateway';
import { SeguimientoService } from './seguimiento.service';

type Obj = Record<string, unknown>;

const CLAVE = 'clave-de-prueba';

const partidoBase = (extra: Obj = {}) => ({
  id: 20,
  estado: EstadoPartido.EN_JUEGO,
  fechaHora: new Date(2026, 11, 5, 15, 30, 0),
  ronda: null,
  numeroLlave: null,
  marcadorLocal: null,
  marcadorVisitante: null,
  equipoLocal: { id: 4, nombre: 'Once Caldas', activo: true },
  equipoVisitante: { id: 9, nombre: 'Deportes Pereira', activo: true },
  fase: { id: 1, torneo: { id: 1, deporte: { id: 1, nombre: 'Fútbol', activo: true } } },
  ...extra,
});

const jugadorBase = (id: number, nombres: string) => ({
  id,
  nombres,
  apellidos: 'Prueba',
});

const contratoBase = (jugadorId: number, equipoId: number, nombres = 'Juan') => ({
  jugador: jugadorBase(jugadorId, nombres),
  equipo: { id: equipoId },
  activo: true,
});

const dtoBase = (): PosicionesRequestDto => ({
  posiciones: [
    { tipo: TipoPosicion.JUGADOR, jugadorId: 7, x: 35.5, y: 60.2 },
    { tipo: TipoPosicion.PELOTA, x: 50, y: 48.7 },
  ],
});

async function esperarErrorCase(
  promesa: Promise<unknown>,
  errorCase: string,
): Promise<void> {
  await expect(promesa).rejects.toBeInstanceOf(ApplicationException);
  await expect(promesa).rejects.toMatchObject({ errorCase });
}

describe('SeguimientoService', () => {
  let service: SeguimientoService;
  let claveConfigurada: string | undefined;

  const partidoRepo = { findOne: jest.fn() };
  const pelotaRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
  const posicionRepo = { find: jest.fn() };
  const posicionSqlRepo = { idsUltimasPosiciones: jest.fn() };
  const equipoJugadorRepo = { find: jest.fn() };
  const gateway = { emitirPosiciones: jest.fn() };
  const manager = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
  const dataSource = { transaction: jest.fn() };

  beforeEach(() => {
    jest.resetAllMocks();
    claveConfigurada = CLAVE;
    const config = {
      get: jest.fn((llave: string) =>
        llave === 'SIMULADOR_API_KEY' ? claveConfigurada : undefined,
      ),
    } as unknown as ConfigService;

    partidoRepo.findOne.mockResolvedValue(partidoBase());
    equipoJugadorRepo.find.mockResolvedValue([contratoBase(7, 4)]);

    // La transacción ejecuta el callback con el "manager" falso.
    dataSource.transaction.mockImplementation((cb: (m: unknown) => unknown) =>
      Promise.resolve(cb(manager)),
    );
    manager.findOne.mockResolvedValue(null); // la pelota todavía no existe
    manager.create.mockImplementation((_entidad: unknown, datos: Obj) => ({
      ...datos,
    }));
    manager.save.mockImplementation((x: unknown) => {
      if (Array.isArray(x)) {
        return Promise.resolve(
          x.map((fila: Obj, i: number) => ({
            ...fila,
            id: 900 + i,
            registradaEn: '2026-12-05 16:05:01',
          })),
        );
      }
      return Promise.resolve({ ...(x as Obj), id: 3 });
    });

    service = new SeguimientoService(
      partidoRepo as never,
      pelotaRepo as never,
      posicionRepo as never,
      posicionSqlRepo as never,
      equipoJugadorRepo as never,
      dataSource as unknown as DataSource,
      config,
      gateway as unknown as SeguimientoGateway,
    );
  });

  describe('registrarPosiciones', () => {
    it('sin clave → UNAUTHORIZED', async () => {
      await esperarErrorCase(
        service.registrarPosiciones(20, undefined, dtoBase()),
        ErrorCase.UNAUTHORIZED,
      );
      expect(partidoRepo.findOne).not.toHaveBeenCalled();
    });

    it('clave incorrecta → UNAUTHORIZED', async () => {
      await esperarErrorCase(
        service.registrarPosiciones(20, 'otra', dtoBase()),
        ErrorCase.UNAUTHORIZED,
      );
    });

    it('SIMULADOR_API_KEY sin configurar → UNAUTHORIZED aunque se envíe una clave', async () => {
      claveConfigurada = undefined;
      await esperarErrorCase(
        service.registrarPosiciones(20, 'cualquiera', dtoBase()),
        ErrorCase.UNAUTHORIZED,
      );
    });

    it('partido inexistente → NOT_FOUND', async () => {
      partidoRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.registrarPosiciones(99, CLAVE, dtoBase()),
        ErrorCase.NOT_FOUND,
      );
    });

    it('partido PROGRAMADO → INVALID_OPERATION', async () => {
      partidoRepo.findOne.mockResolvedValue(
        partidoBase({ estado: EstadoPartido.PROGRAMADO }),
      );
      await esperarErrorCase(
        service.registrarPosiciones(20, CLAVE, dtoBase()),
        ErrorCase.INVALID_OPERATION,
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('PELOTA con jugadorId → INVALID_OPERATION', async () => {
      const dto: PosicionesRequestDto = {
        posiciones: [
          { tipo: TipoPosicion.PELOTA, jugadorId: 7, x: 10, y: 10 },
        ],
      };
      await esperarErrorCase(
        service.registrarPosiciones(20, CLAVE, dto),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('jugador sin contrato activo con los equipos del partido → INVALID_OPERATION y no guarda', async () => {
      equipoJugadorRepo.find.mockResolvedValue([]); // el jugador 7 no aparece
      await esperarErrorCase(
        service.registrarPosiciones(20, CLAVE, dtoBase()),
        ErrorCase.INVALID_OPERATION,
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(gateway.emitirPosiciones).not.toHaveBeenCalled();
    });

    it('guarda en transacción, crea la pelota la primera vez, emite a la sala y devuelve la respuesta', async () => {
      const respuesta = await service.registrarPosiciones(20, CLAVE, dtoBase());

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      // La pelota no existía: se creó con la descripción por defecto.
      expect(manager.create).toHaveBeenCalledWith(
        Pelota,
        expect.objectContaining({ descripcion: 'Balón oficial' }),
      );
      expect(respuesta).toEqual([
        {
          id: 900,
          partidoId: 20,
          tipo: TipoPosicion.JUGADOR,
          jugadorId: 7,
          equipoId: 4,
          x: 35.5, // número, no texto
          y: 60.2,
          registradaEn: '2026-12-05T16:05:01',
        },
        {
          id: 901,
          partidoId: 20,
          tipo: TipoPosicion.PELOTA,
          jugadorId: null,
          equipoId: null,
          x: 50,
          y: 48.7,
          registradaEn: '2026-12-05T16:05:01',
        },
      ]);
      expect(gateway.emitirPosiciones).toHaveBeenCalledWith(20, respuesta);
    });

    it('si la pelota ya existe no la crea otra vez', async () => {
      manager.findOne.mockResolvedValue({ id: 3, descripcion: 'Balón oficial' });
      await service.registrarPosiciones(20, CLAVE, dtoBase());
      expect(manager.create).not.toHaveBeenCalledWith(Pelota, expect.anything());
      expect(manager.create).toHaveBeenCalledWith(
        PosicionEspacial,
        expect.objectContaining({ tipo: TipoPosicion.PELOTA }),
      );
    });

    it('si falla el guardado no emite nada', async () => {
      dataSource.transaction.mockRejectedValue(new Error('BD caída'));
      await expect(
        service.registrarPosiciones(20, CLAVE, dtoBase()),
      ).rejects.toThrow('BD caída');
      expect(gateway.emitirPosiciones).not.toHaveBeenCalled();
    });
  });

  describe('obtenerPizarra', () => {
    it('partido inexistente → NOT_FOUND', async () => {
      partidoRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.obtenerPizarra(99), ErrorCase.NOT_FOUND);
    });

    it('funciona en cualquier estado y trae una última posición por jugador y por pelota', async () => {
      partidoRepo.findOne.mockResolvedValue(
        partidoBase({ estado: EstadoPartido.FINALIZADO }),
      );
      equipoJugadorRepo.find.mockResolvedValue([
        contratoBase(7, 4, 'Juan'),
        contratoBase(8, 9, 'Pedro'),
      ]);
      pelotaRepo.findOne.mockResolvedValue({ id: 3, descripcion: null });
      // El repositorio SQL dice cuáles son las últimas (ids 2, 4 y 5); find las trae por id ASC.
      posicionSqlRepo.idsUltimasPosiciones.mockResolvedValue([2, 4, 5]);
      posicionRepo.find.mockResolvedValue([
        { id: 2, tipo: TipoPosicion.JUGADOR, jugador: { id: 8 }, x: '70.00', y: '20.00', registradaEn: '2026-12-05 16:00:01' },
        { id: 4, tipo: TipoPosicion.PELOTA, jugador: null, x: '50.00', y: '50.00', registradaEn: '2026-12-05 16:00:02' },
        { id: 5, tipo: TipoPosicion.JUGADOR, jugador: { id: 7 }, x: '30.00', y: '40.00', registradaEn: '2026-12-05 16:00:02' },
      ]);

      const pizarra = await service.obtenerPizarra(20);

      expect(pizarra.deporte).toEqual({ id: 1, nombre: 'Fútbol', activo: true });
      expect(pizarra.equipoLocal.jugadores).toEqual([
        { id: 7, nombreCompleto: 'Juan Prueba' },
      ]);
      expect(pizarra.equipoVisitante.jugadores).toEqual([
        { id: 8, nombreCompleto: 'Pedro Prueba' },
      ]);
      expect(pizarra.pelota).toEqual({ id: 3, descripcion: null });
      expect(pizarra.ultimasPosiciones.map((p) => p.id)).toEqual([2, 4, 5]);
      expect(pizarra.ultimasPosiciones[2]).toMatchObject({ equipoId: 4, x: 30, y: 40 });
      expect(pizarra.ultimasPosiciones[0]).toMatchObject({ equipoId: 9 });
    });

    it('sin pelota ni posiciones: pelota null y lista vacía', async () => {
      equipoJugadorRepo.find.mockResolvedValue([]);
      pelotaRepo.findOne.mockResolvedValue(null);
      posicionSqlRepo.idsUltimasPosiciones.mockResolvedValue([]);
      const pizarra = await service.obtenerPizarra(20);
      expect(pizarra.pelota).toBeNull();
      expect(pizarra.ultimasPosiciones).toEqual([]);
      expect(posicionRepo.find).not.toHaveBeenCalled(); // sin ids no se consulta
    });

    it('pide las filas de los ids del SQL, ordenadas por id ASC y sin límite', async () => {
      equipoJugadorRepo.find.mockResolvedValue([]);
      pelotaRepo.findOne.mockResolvedValue(null);
      posicionSqlRepo.idsUltimasPosiciones.mockResolvedValue([3, 8]);
      posicionRepo.find.mockResolvedValue([]);
      await service.obtenerPizarra(20);
      expect(posicionSqlRepo.idsUltimasPosiciones).toHaveBeenCalledWith(20);
      const opciones = posicionRepo.find.mock.calls[0][0] as Obj;
      expect(opciones.order).toEqual({ id: 'ASC' });
      expect(opciones.take).toBeUndefined();
    });
  });

  describe('listarPosiciones', () => {
    it('partido inexistente → NOT_FOUND', async () => {
      partidoRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.listarPosiciones(99, {}),
        ErrorCase.NOT_FOUND,
      );
    });

    it('sin "desde" no filtra por fecha y ordena ascendente', async () => {
      posicionRepo.find.mockResolvedValue([]);
      await service.listarPosiciones(20, {});
      const opciones = posicionRepo.find.mock.calls[0][0] as {
        where: Obj;
        order: Obj;
      };
      expect(opciones.where.registradaEn).toBeUndefined();
      expect(opciones.order).toEqual({ registradaEn: 'ASC', id: 'ASC' });
    });

    it('con "desde" agrega la condición de fecha', async () => {
      posicionRepo.find.mockResolvedValue([]);
      await service.listarPosiciones(20, { desde: '2026-12-05T16:00:00' });
      const opciones = posicionRepo.find.mock.calls[0][0] as { where: Obj };
      expect(opciones.where.registradaEn).toBeDefined();
    });

    it('devuelve las posiciones con equipoId para jugadores y null para la pelota', async () => {
      posicionRepo.find.mockResolvedValue([
        { id: 1, tipo: TipoPosicion.JUGADOR, jugador: { id: 7 }, x: '35.50', y: '60.20', registradaEn: '2026-12-05 16:00:01' },
        { id: 2, tipo: TipoPosicion.PELOTA, jugador: null, x: '50.00', y: '48.70', registradaEn: '2026-12-05 16:00:01' },
      ]);
      const lista = await service.listarPosiciones(20, {});
      expect(lista).toHaveLength(2);
      expect(lista[0]).toMatchObject({ jugadorId: 7, equipoId: 4, x: 35.5 });
      expect(lista[1]).toMatchObject({ jugadorId: null, equipoId: null });
    });
  });

  describe('asignarPelota', () => {
    it('partido inexistente → NOT_FOUND', async () => {
      partidoRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.asignarPelota(99, { descripcion: 'Balón' }),
        ErrorCase.NOT_FOUND,
      );
    });

    it('crea la pelota si no existe', async () => {
      pelotaRepo.findOne.mockResolvedValue(null);
      pelotaRepo.create.mockImplementation((datos: Obj) => ({ id: 3, ...datos }));
      const respuesta = await service.asignarPelota(20, { descripcion: 'Balón Golty' });
      expect(pelotaRepo.save).toHaveBeenCalledTimes(1);
      expect(respuesta).toEqual({ id: 3, descripcion: 'Balón Golty' });
    });

    it('actualiza la descripción si ya existe', async () => {
      pelotaRepo.findOne.mockResolvedValue({ id: 3, descripcion: 'Viejo' });
      const respuesta = await service.asignarPelota(20, { descripcion: 'Nuevo' });
      expect(pelotaRepo.create).not.toHaveBeenCalled();
      expect(respuesta).toEqual({ id: 3, descripcion: 'Nuevo' });
    });
  });

  describe('validarPartidoParaSeguimiento', () => {
    it('partido EN_JUEGO → no lanza', async () => {
      await expect(service.validarPartidoParaSeguimiento(20)).resolves.toBeUndefined();
    });

    it('partido inexistente → NOT_FOUND', async () => {
      partidoRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.validarPartidoParaSeguimiento(99),
        ErrorCase.NOT_FOUND,
      );
    });

    it('partido no EN_JUEGO → INVALID_OPERATION', async () => {
      partidoRepo.findOne.mockResolvedValue(
        partidoBase({ estado: EstadoPartido.FINALIZADO }),
      );
      await esperarErrorCase(
        service.validarPartidoParaSeguimiento(20),
        ErrorCase.INVALID_OPERATION,
      );
    });
  });
});
