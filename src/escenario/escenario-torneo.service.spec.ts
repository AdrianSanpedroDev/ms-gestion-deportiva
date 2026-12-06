// Pruebas de las reglas de EscenarioTorneoService (HU-GE-02) con repositorios simulados.
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { Partido } from '../partido/entities/partido.entity';
import { Torneo } from '../torneo/entities/torneo.entity';
import { EstadoTorneo } from '../torneo/entities/estado-torneo.enum';
import { AsignarEscenarioDto } from './dto/asignar-escenario.dto';
import { EscenarioTorneo } from './entities/escenario-torneo.entity';
import { Escenario } from './entities/escenario.entity';
import { EscenarioTorneoService } from './escenario-torneo.service';

const torneo = (): Torneo =>
  ({
    id: 10,
    nombre: 'Copa Caldas 2026',
    estado: EstadoTorneo.EN_CURSO,
  }) as Torneo;

const escenario = (extra: Partial<Escenario> = {}): Escenario =>
  ({
    id: 6,
    nombre: 'Estadio Palogrande',
    activo: true,
    ...extra,
  }) as Escenario;

const asignacion = (extra: Partial<EscenarioTorneo> = {}): EscenarioTorneo =>
  ({
    id: 1,
    torneo: torneo(),
    escenario: escenario(),
    fechaAsignacion: new Date(2026, 11, 5, 10, 0, 0),
    ...extra,
  }) as EscenarioTorneo;

const dto: AsignarEscenarioDto = { escenarioId: 6 };

async function esperarErrorCase(
  promesa: Promise<unknown>,
  errorCase: string,
): Promise<void> {
  await expect(promesa).rejects.toBeInstanceOf(ApplicationException);
  await expect(promesa).rejects.toMatchObject({ errorCase });
}

describe('EscenarioTorneoService', () => {
  let service: EscenarioTorneoService;
  let etRepo: Record<string, jest.Mock>;
  let escenarioRepo: { findOneBy: jest.Mock };
  let torneoRepo: { findOneBy: jest.Mock };
  let partidoRepo: { countBy: jest.Mock };

  beforeEach(async () => {
    etRepo = {
      existsBy: jest.fn().mockResolvedValue(false),
      findOneBy: jest.fn().mockResolvedValue(asignacion()),
      find: jest.fn().mockResolvedValue([asignacion()]),
      create: jest.fn(() => ({})),
      save: jest.fn((a: EscenarioTorneo) =>
        Promise.resolve({
          ...a,
          id: 1,
          fechaAsignacion: new Date(2026, 11, 5, 10, 0, 0),
        }),
      ),
      delete: jest.fn().mockResolvedValue({}),
    };
    escenarioRepo = { findOneBy: jest.fn().mockResolvedValue(escenario()) };
    torneoRepo = { findOneBy: jest.fn().mockResolvedValue(torneo()) };
    partidoRepo = { countBy: jest.fn().mockResolvedValue(0) };

    const modulo = await Test.createTestingModule({
      providers: [
        EscenarioTorneoService,
        { provide: getRepositoryToken(EscenarioTorneo), useValue: etRepo },
        { provide: getRepositoryToken(Escenario), useValue: escenarioRepo },
        { provide: getRepositoryToken(Torneo), useValue: torneoRepo },
        { provide: getRepositoryToken(Partido), useValue: partidoRepo },
      ],
    }).compile();
    service = modulo.get(EscenarioTorneoService);
  });

  describe('asignar', () => {
    it('asigna y responde el DTO con la fecha en formato ISO', async () => {
      const r = await service.asignar(10, dto);
      expect(r).toEqual({
        id: 1,
        torneo: { id: 10, nombre: 'Copa Caldas 2026', estado: 'EN_CURSO' },
        escenario: { id: 6, nombre: 'Estadio Palogrande' },
        fechaAsignacion: '2026-12-05T10:00:00',
      });
      expect(etRepo.save).toHaveBeenCalledTimes(1);
    });

    it('torneo inexistente → NOT_FOUND', async () => {
      torneoRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.asignar(10, dto), ErrorCase.NOT_FOUND);
      expect(etRepo.save).not.toHaveBeenCalled();
    });

    it('escenario inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.asignar(10, dto), ErrorCase.NOT_FOUND);
    });

    it('escenario inactivo → INVALID_OPERATION', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(escenario({ activo: false }));
      await esperarErrorCase(
        service.asignar(10, dto),
        ErrorCase.INVALID_OPERATION,
      );
      expect(etRepo.save).not.toHaveBeenCalled();
    });

    it('par repetido → ALREADY_EXISTS', async () => {
      etRepo.existsBy.mockResolvedValue(true);
      await esperarErrorCase(
        service.asignar(10, dto),
        ErrorCase.ALREADY_EXISTS,
      );
      expect(etRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('listarPorTorneo', () => {
    it('lista ordenado por nombre del escenario y con relaciones', async () => {
      const r = await service.listarPorTorneo(10);
      expect(r).toHaveLength(1);
      expect(etRepo.find).toHaveBeenCalledWith({
        where: { torneo: { id: 10 } },
        relations: { torneo: true, escenario: true },
        order: { escenario: { nombre: 'ASC' } },
      });
    });

    it('torneo inexistente → NOT_FOUND', async () => {
      torneoRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.listarPorTorneo(10), ErrorCase.NOT_FOUND);
    });
  });

  describe('listarPorEscenario', () => {
    it('lista ordenado por nombre del torneo y con relaciones', async () => {
      const r = await service.listarPorEscenario(6);
      expect(r).toHaveLength(1);
      expect(etRepo.find).toHaveBeenCalledWith({
        where: { escenario: { id: 6 } },
        relations: { torneo: true, escenario: true },
        order: { torneo: { nombre: 'ASC' } },
      });
    });

    it('escenario inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(
        service.listarPorEscenario(6),
        ErrorCase.NOT_FOUND,
      );
    });
  });

  describe('retirar', () => {
    it('sin partidos pendientes borra la asignación y responde el mensaje', async () => {
      const r = await service.retirar(10, 6);
      expect(r).toEqual({ mensaje: 'Escenario retirado del torneo.' });
      expect(etRepo.delete).toHaveBeenCalledWith({ id: 1 });
    });

    it('asignación inexistente → NOT_FOUND', async () => {
      etRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.retirar(10, 6), ErrorCase.NOT_FOUND);
      expect(etRepo.delete).not.toHaveBeenCalled();
    });

    it('con partidos programados o en juego → HAS_ASSOCIATIONS con la cantidad', async () => {
      partidoRepo.countBy.mockResolvedValue(2);
      const promesa = service.retirar(10, 6);
      await esperarErrorCase(promesa, ErrorCase.HAS_ASSOCIATIONS);
      await expect(promesa).rejects.toThrow('hay 2 partido(s)');
      expect(etRepo.delete).not.toHaveBeenCalled();
    });

    it('cuenta solo los partidos del torneo y escenario con estado PROGRAMADO o EN_JUEGO', async () => {
      await service.retirar(10, 6);
      const filtro = partidoRepo.countBy.mock.calls[0][0] as {
        fase: unknown;
        escenario: unknown;
      };
      expect(filtro.fase).toEqual({ torneo: { id: 10 } });
      expect(filtro.escenario).toEqual({ id: 6 });
    });
  });
});
