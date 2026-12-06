// Pruebas de las reglas de EscenarioService (HU-GE-01) con repositorios simulados.
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull, Not } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { Partido } from '../partido/entities/partido.entity';
import { CrearEscenarioDto } from './dto/crear-escenario.dto';
import { EscenarioTorneo } from './entities/escenario-torneo.entity';
import { Escenario } from './entities/escenario.entity';
import { Localidad } from './entities/localidad.entity';
import { EscenarioService } from './escenario.service';

const entidad = (extra: Partial<Escenario> = {}): Escenario =>
  ({
    id: 1,
    nombre: 'Coliseo Mayor',
    direccion: null,
    ciudad: null,
    capacidad: 5000,
    activo: true,
    fechaCreacion: new Date('2026-01-01 10:00:00'),
    escenarioPadre: null,
    subescenarios: [],
    ...extra,
  }) as Escenario;

const dto = (extra: Partial<CrearEscenarioDto> = {}): CrearEscenarioDto => ({
  nombre: 'Cancha de tenis',
  capacidad: 500,
  escenarioPadreId: 1,
  ...extra,
});

async function esperarErrorCase(
  promesa: Promise<unknown>,
  errorCase: string,
): Promise<void> {
  await expect(promesa).rejects.toBeInstanceOf(ApplicationException);
  await expect(promesa).rejects.toMatchObject({ errorCase });
}

describe('EscenarioService', () => {
  let service: EscenarioService;
  let escenarioRepo: Record<string, jest.Mock>;
  let torneoRepo: { countBy: jest.Mock };
  let localidadRepo: { countBy: jest.Mock; find: jest.Mock };
  let partidoRepo: { countBy: jest.Mock };

  beforeEach(async () => {
    escenarioRepo = {
      existsBy: jest.fn().mockResolvedValue(false),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      countBy: jest.fn().mockResolvedValue(0),
      create: jest.fn((datos: Partial<Escenario>) => ({
        id: 9,
        activo: true,
        fechaCreacion: new Date('2026-01-01 10:00:00'),
        ...datos,
      })),
      save: jest.fn((e: Escenario) => Promise.resolve(e)),
      delete: jest.fn().mockResolvedValue({}),
    };
    torneoRepo = { countBy: jest.fn().mockResolvedValue(0) };
    localidadRepo = {
      countBy: jest.fn().mockResolvedValue(0),
      find: jest.fn().mockResolvedValue([]),
    };
    partidoRepo = { countBy: jest.fn().mockResolvedValue(0) };

    const modulo = await Test.createTestingModule({
      providers: [
        EscenarioService,
        { provide: getRepositoryToken(Escenario), useValue: escenarioRepo },
        { provide: getRepositoryToken(EscenarioTorneo), useValue: torneoRepo },
        { provide: getRepositoryToken(Localidad), useValue: localidadRepo },
        { provide: getRepositoryToken(Partido), useValue: partidoRepo },
      ],
    }).compile();
    service = modulo.get(EscenarioService);
  });

  describe('crear', () => {
    it('crea un escenario principal y responde con DTO', async () => {
      const res = await service.crear(
        dto({ escenarioPadreId: null, nombre: 'Coliseo' }),
      );
      expect(escenarioRepo.save).toHaveBeenCalled();
      expect(res.nombre).toBe('Coliseo');
      expect(res.escenarioPadre).toBeNull();
      expect(res.subescenarios).toEqual([]);
      expect(res.fechaCreacion).toBe('2026-01-01T10:00:00');
    });

    it('nombre repetido → ALREADY_EXISTS', async () => {
      escenarioRepo.existsBy.mockResolvedValue(true);
      await esperarErrorCase(service.crear(dto()), ErrorCase.ALREADY_EXISTS);
      expect(escenarioRepo.save).not.toHaveBeenCalled();
    });

    it('padre inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.crear(dto()), ErrorCase.NOT_FOUND);
    });

    it('padre inactivo → INVALID_OPERATION', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(entidad({ activo: false }));
      await esperarErrorCase(service.crear(dto()), ErrorCase.INVALID_OPERATION);
    });

    it('hijo con padre activo: queda con escenarioPadre en la respuesta', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(entidad());
      const res = await service.crear(dto());
      expect(res.escenarioPadre).toEqual({ id: 1, nombre: 'Coliseo Mayor' });
    });

    it('la suma de hijos supera al padre → INVALID_OPERATION', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(entidad({ capacidad: 1000 }));
      escenarioRepo.find.mockResolvedValue([
        entidad({ id: 2, capacidad: 700 }),
      ]);
      await esperarErrorCase(
        service.crear(dto({ capacidad: 400 })),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('la suma de hijos igual al padre sí se permite', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(entidad({ capacidad: 1000 }));
      escenarioRepo.find.mockResolvedValue([
        entidad({ id: 2, capacidad: 700 }),
      ]);
      await expect(
        service.crear(dto({ capacidad: 300 })),
      ).resolves.toBeDefined();
    });

    it('padre sin capacidad: no hay tope', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(entidad({ capacidad: null }));
      await expect(
        service.crear(dto({ capacidad: 99999 })),
      ).resolves.toBeDefined();
      expect(escenarioRepo.find).not.toHaveBeenCalled();
    });
  });

  describe('listar', () => {
    it('sin filtros: where vacío, orden por nombre y carga el padre', async () => {
      await service.listar({});
      expect(escenarioRepo.find).toHaveBeenCalledWith({
        where: {},
        relations: { escenarioPadre: true, subescenarios: true },
        order: { nombre: 'ASC' },
      });
    });

    it('activo y soloPrincipales agregan sus condiciones', async () => {
      await service.listar({ activo: true, soloPrincipales: true });
      expect(escenarioRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { activo: true, escenarioPadre: IsNull() },
        }),
      );
    });

    it('soloPrincipales=false no filtra por padre', async () => {
      await service.listar({ soloPrincipales: false });
      expect(escenarioRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });
  });

  describe('obtener y subescenarios', () => {
    it('obtener inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.obtener(5), ErrorCase.NOT_FOUND);
    });

    it('obtener trae los subescenarios como resumen', async () => {
      escenarioRepo.findOne.mockResolvedValue(
        entidad({ subescenarios: [entidad({ id: 2, nombre: 'Tenis' })] }),
      );
      const res = await service.obtener(1);
      expect(res.subescenarios).toEqual([{ id: 2, nombre: 'Tenis' }]);
    });

    it('subescenarios de un id inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.subescenarios(5), ErrorCase.NOT_FOUND);
    });

    it('subescenarios devuelve los hijos', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad());
      escenarioRepo.find.mockResolvedValue([
        entidad({ id: 2, nombre: 'Tenis', escenarioPadre: entidad() }),
      ]);
      const res = await service.subescenarios(1);
      expect(res).toHaveLength(1);
      expect(res[0].escenarioPadre).toEqual({ id: 1, nombre: 'Coliseo Mayor' });
    });
  });

  describe('actualizar', () => {
    it('id inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.actualizar(5, dto()), ErrorCase.NOT_FOUND);
    });

    it('el duplicado se busca excluyendo al propio escenario (Not(id))', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 4 }));
      await service.actualizar(4, dto({ escenarioPadreId: null }));
      expect(escenarioRepo.existsBy).toHaveBeenCalledWith({
        nombre: 'Cancha de tenis',
        id: Not(4),
      });
    });

    it('nombre usado por otro → ALREADY_EXISTS', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 4 }));
      escenarioRepo.existsBy.mockResolvedValue(true);
      await esperarErrorCase(
        service.actualizar(4, dto()),
        ErrorCase.ALREADY_EXISTS,
      );
    });

    it('ser su propio padre → INVALID_OPERATION', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 4 }));
      escenarioRepo.findOneBy.mockResolvedValue(entidad({ id: 4 }));
      await esperarErrorCase(
        service.actualizar(4, dto({ escenarioPadreId: 4 })),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('ciclo: el padre propuesto es nieto del escenario → INVALID_OPERATION', async () => {
      // Cadena: 3 (propuesto) → 2 → 1 (el que se edita). Editar 1 con padre 3 formaría un ciclo.
      const e1 = entidad({ id: 1 });
      const e2 = entidad({ id: 2, escenarioPadre: e1 });
      const e3 = entidad({ id: 3, escenarioPadre: e2 });
      escenarioRepo.findOneBy.mockResolvedValue(e3);
      escenarioRepo.findOne.mockImplementation(
        ({ where }: { where: { id: number } }) => {
          const todos: Record<number, Escenario> = { 1: e1, 2: e2, 3: e3 };
          return Promise.resolve(todos[where.id] ?? null);
        },
      );
      await esperarErrorCase(
        service.actualizar(1, dto({ escenarioPadreId: 3 })),
        ErrorCase.INVALID_OPERATION,
      );
      expect(escenarioRepo.save).not.toHaveBeenCalled();
    });

    it('sin ciclo: padre en otra rama se permite', async () => {
      const raiz = entidad({ id: 10, capacidad: null });
      const e4 = entidad({ id: 4 });
      escenarioRepo.findOneBy.mockResolvedValue(raiz);
      escenarioRepo.findOne.mockImplementation(
        ({ where }: { where: { id: number } }) =>
          Promise.resolve(where.id === 4 ? e4 : where.id === 10 ? raiz : null),
      );
      const res = await service.actualizar(
        4,
        dto({ escenarioPadreId: 10, capacidad: null }),
      );
      expect(res.escenarioPadre).toEqual({ id: 10, nombre: 'Coliseo Mayor' });
    });

    it('capacidad: los hermanos (sin contarse a sí mismo) + el editado superan al padre → INVALID_OPERATION', async () => {
      const e4 = entidad({ id: 4, capacidad: 100 });
      const padre = entidad({ id: 10, capacidad: 1000 });
      escenarioRepo.findOneBy.mockResolvedValue(padre);
      escenarioRepo.findOne.mockImplementation(
        ({ where }: { where: { id: number } }) =>
          Promise.resolve(where.id === 4 ? e4 : padre),
      );
      // Hijos del padre: el propio (4, capacidad vieja 100, se excluye) y otro de 800.
      escenarioRepo.find.mockResolvedValue([
        e4,
        entidad({ id: 5, capacidad: 800 }),
      ]);
      await esperarErrorCase(
        service.actualizar(4, dto({ escenarioPadreId: 10, capacidad: 300 })),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('editar un hijo de padre inactivo sin cambiar de padre → OK', async () => {
      const padreInactivo = entidad({ id: 10, activo: false, capacidad: null });
      const hijo = entidad({ id: 4, escenarioPadre: padreInactivo });
      escenarioRepo.findOne.mockImplementation(
        ({ where }: { where: { id: number } }) =>
          Promise.resolve(where.id === 4 ? hijo : padreInactivo),
      );
      escenarioRepo.findOneBy.mockResolvedValue(padreInactivo);
      const res = await service.actualizar(
        4,
        dto({ escenarioPadreId: 10, ciudad: 'Pereira' }),
      );
      expect(res.ciudad).toBe('Pereira');
    });

    it('cambiar a un padre inactivo → INVALID_OPERATION', async () => {
      const padreActual = entidad({ id: 10 });
      const hijo = entidad({ id: 4, escenarioPadre: padreActual });
      escenarioRepo.findOne.mockResolvedValue(hijo);
      escenarioRepo.findOneBy.mockResolvedValue(
        entidad({ id: 11, activo: false }),
      );
      await esperarErrorCase(
        service.actualizar(4, dto({ escenarioPadreId: 11 })),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('capacidad menor que la suma de sus hijos → INVALID_OPERATION', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 1 }));
      escenarioRepo.find.mockResolvedValue([
        entidad({ id: 2, capacidad: 500 }),
        entidad({ id: 3, capacidad: 1500 }),
      ]);
      await esperarErrorCase(
        service.actualizar(1, dto({ escenarioPadreId: null, capacidad: 1900 })),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('capacidad menor que la suma de sus localidades → INVALID_OPERATION', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 1 }));
      localidadRepo.find.mockResolvedValue([
        { id: 1, capacidad: 3000 },
        { id: 2, capacidad: 2500 },
      ]);
      await esperarErrorCase(
        service.actualizar(1, dto({ escenarioPadreId: null, capacidad: 5000 })),
        ErrorCase.INVALID_OPERATION,
      );
      expect(escenarioRepo.save).not.toHaveBeenCalled();
    });

    it('capacidad igual a la suma de sus localidades: se permite', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 1 }));
      localidadRepo.find.mockResolvedValue([
        { id: 1, capacidad: 3000 },
        { id: 2, capacidad: 2000 },
      ]);
      await expect(
        service.actualizar(1, dto({ escenarioPadreId: null, capacidad: 5000 })),
      ).resolves.toBeDefined();
    });

    it('capacidad null con localidades: se permite y no las consulta', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 1 }));
      await service.actualizar(
        1,
        dto({ escenarioPadreId: null, capacidad: null }),
      );
      expect(localidadRepo.find).not.toHaveBeenCalled();
    });

    it('capacidad null con hijos: se permite', async () => {
      escenarioRepo.findOne.mockResolvedValue(entidad({ id: 1 }));
      escenarioRepo.find.mockResolvedValue([
        entidad({ id: 2, capacidad: 500 }),
      ]);
      await expect(
        service.actualizar(1, dto({ escenarioPadreId: null, capacidad: null })),
      ).resolves.toBeDefined();
    });
  });

  describe('cambiarEstado', () => {
    it('id inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.cambiarEstado(5, { activo: false }),
        ErrorCase.NOT_FOUND,
      );
    });

    it('desactiva aunque tenga hijos', async () => {
      escenarioRepo.findOne.mockResolvedValue(
        entidad({ subescenarios: [entidad({ id: 2 })] }),
      );
      const res = await service.cambiarEstado(1, { activo: false });
      expect(res.activo).toBe(false);
      expect(escenarioRepo.save).toHaveBeenCalled();
    });
  });

  describe('eliminar', () => {
    beforeEach(() => escenarioRepo.findOne.mockResolvedValue(entidad()));

    it('id inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.eliminar(5), ErrorCase.NOT_FOUND);
    });

    it('sin asociaciones: borra', async () => {
      await service.eliminar(1);
      expect(escenarioRepo.delete).toHaveBeenCalledWith({ id: 1 });
    });

    it('con hijos y partidos → HAS_ASSOCIATIONS y el mensaje dice cuántos', async () => {
      escenarioRepo.countBy.mockResolvedValue(2);
      partidoRepo.countBy.mockResolvedValue(1);
      const promesa = service.eliminar(1);
      await esperarErrorCase(promesa, ErrorCase.HAS_ASSOCIATIONS);
      await expect(promesa).rejects.toThrow(/2 subescenario.*1 partido/);
      expect(escenarioRepo.delete).not.toHaveBeenCalled();
    });

    it('con torneos → HAS_ASSOCIATIONS', async () => {
      torneoRepo.countBy.mockResolvedValue(3);
      await esperarErrorCase(service.eliminar(1), ErrorCase.HAS_ASSOCIATIONS);
    });

    it('con localidades → HAS_ASSOCIATIONS', async () => {
      localidadRepo.countBy.mockResolvedValue(1);
      await esperarErrorCase(service.eliminar(1), ErrorCase.HAS_ASSOCIATIONS);
    });
  });
});
