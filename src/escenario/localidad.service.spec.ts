// Pruebas de las reglas de LocalidadService (HU-GE-03) con repositorios simulados.
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Not } from 'typeorm';
import { Boleto } from '../boleto/entities/boleto.entity';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { CrearLocalidadDto } from './dto/crear-localidad.dto';
import { Escenario } from './entities/escenario.entity';
import { Localidad } from './entities/localidad.entity';
import { LocalidadService } from './localidad.service';

const escenario = (extra: Partial<Escenario> = {}): Escenario =>
  ({
    id: 1,
    nombre: 'Estadio Palogrande',
    capacidad: 30000,
    activo: true,
    ...extra,
  }) as Escenario;

const localidad = (extra: Partial<Localidad> = {}): Localidad =>
  ({
    id: 10,
    escenario: escenario(),
    nombre: 'Norte',
    capacidad: 8000,
    precio: '45000.00',
    activo: true,
    ...extra,
  }) as Localidad;

const dto = (extra: Partial<CrearLocalidadDto> = {}): CrearLocalidadDto => ({
  nombre: 'Sur',
  capacidad: 8000,
  precio: 45000,
  ...extra,
});

async function esperarErrorCase(
  promesa: Promise<unknown>,
  errorCase: string,
): Promise<void> {
  await expect(promesa).rejects.toBeInstanceOf(ApplicationException);
  await expect(promesa).rejects.toMatchObject({ errorCase });
}

describe('LocalidadService', () => {
  let service: LocalidadService;
  let localidadRepo: Record<string, jest.Mock>;
  let escenarioRepo: { findOneBy: jest.Mock };
  let boletoRepo: { countBy: jest.Mock };

  beforeEach(async () => {
    localidadRepo = {
      existsBy: jest.fn().mockResolvedValue(false),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((datos: Partial<Localidad>) => ({
        id: 11,
        activo: true,
        ...datos,
      })),
      save: jest.fn((l: Localidad) => Promise.resolve(l)),
      delete: jest.fn().mockResolvedValue({}),
    };
    escenarioRepo = { findOneBy: jest.fn().mockResolvedValue(escenario()) };
    boletoRepo = { countBy: jest.fn().mockResolvedValue(0) };

    const modulo = await Test.createTestingModule({
      providers: [
        LocalidadService,
        { provide: getRepositoryToken(Localidad), useValue: localidadRepo },
        { provide: getRepositoryToken(Escenario), useValue: escenarioRepo },
        { provide: getRepositoryToken(Boleto), useValue: boletoRepo },
      ],
    }).compile();
    service = modulo.get(LocalidadService);
  });

  describe('crear', () => {
    it('crea la localidad y responde con DTO (precio number)', async () => {
      const res = await service.crear(1, dto());
      expect(localidadRepo.save).toHaveBeenCalled();
      expect(res.nombre).toBe('Sur');
      expect(res.precio).toBe(45000);
      expect(res.escenario).toEqual({ id: 1, nombre: 'Estadio Palogrande' });
    });

    it('guarda el precio como texto con 2 decimales', async () => {
      await service.crear(1, dto({ precio: 150000 }));
      expect(localidadRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ precio: '150000.00' }),
      );
    });

    it('escenario inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.crear(9, dto()), ErrorCase.NOT_FOUND);
    });

    it('escenario inactivo → INVALID_OPERATION', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(escenario({ activo: false }));
      await esperarErrorCase(
        service.crear(1, dto()),
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('nombre repetido en el escenario → ALREADY_EXISTS', async () => {
      localidadRepo.existsBy.mockResolvedValue(true);
      await esperarErrorCase(service.crear(1, dto()), ErrorCase.ALREADY_EXISTS);
      expect(localidadRepo.save).not.toHaveBeenCalled();
    });

    it('el nombre se busca solo dentro del escenario', async () => {
      await service.crear(1, dto());
      expect(localidadRepo.existsBy).toHaveBeenCalledWith({
        escenario: { id: 1 },
        nombre: 'Sur',
      });
    });

    it('la suma supera la capacidad del escenario → INVALID_OPERATION con números', async () => {
      localidadRepo.find.mockResolvedValue([
        localidad({ id: 1, capacidad: 20000 }),
        localidad({ id: 2, capacidad: 8000 }),
      ]);
      const promesa = service.crear(1, dto({ capacidad: 5000 }));
      await esperarErrorCase(promesa, ErrorCase.INVALID_OPERATION);
      await expect(promesa).rejects.toThrow(/33000.*30000/);
      expect(localidadRepo.save).not.toHaveBeenCalled();
    });

    it('la suma igual a la capacidad sí se permite', async () => {
      localidadRepo.find.mockResolvedValue([
        localidad({ id: 1, capacidad: 22000 }),
      ]);
      await expect(
        service.crear(1, dto({ capacidad: 8000 })),
      ).resolves.toBeDefined();
    });

    it('escenario sin capacidad: no hay tope ni consulta de localidades', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(escenario({ capacidad: null }));
      await expect(
        service.crear(1, dto({ capacidad: 999999 })),
      ).resolves.toBeDefined();
      expect(localidadRepo.find).not.toHaveBeenCalled();
    });
  });

  describe('listar', () => {
    it('escenario inexistente → NOT_FOUND', async () => {
      escenarioRepo.findOneBy.mockResolvedValue(null);
      await esperarErrorCase(service.listar(9, {}), ErrorCase.NOT_FOUND);
    });

    it('sin filtro: solo el escenario, orden por nombre y carga el escenario', async () => {
      await service.listar(1, {});
      expect(localidadRepo.find).toHaveBeenCalledWith({
        where: { escenario: { id: 1 } },
        relations: { escenario: true },
        order: { nombre: 'ASC' },
      });
    });

    it('con activo agrega la condición', async () => {
      await service.listar(1, { activo: true });
      expect(localidadRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { escenario: { id: 1 }, activo: true },
        }),
      );
    });

    it('activo=false también filtra', async () => {
      await service.listar(1, { activo: false });
      expect(localidadRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { escenario: { id: 1 }, activo: false },
        }),
      );
    });
  });

  describe('obtener', () => {
    it('inexistente → NOT_FOUND', async () => {
      localidadRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.obtener(5), ErrorCase.NOT_FOUND);
    });

    it('responde con DTO', async () => {
      localidadRepo.findOne.mockResolvedValue(localidad());
      const res = await service.obtener(10);
      expect(res).toEqual({
        id: 10,
        escenario: { id: 1, nombre: 'Estadio Palogrande' },
        nombre: 'Norte',
        capacidad: 8000,
        precio: 45000,
        activo: true,
      });
    });
  });

  describe('actualizar', () => {
    beforeEach(() => localidadRepo.findOne.mockResolvedValue(localidad()));

    it('inexistente → NOT_FOUND', async () => {
      localidadRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.actualizar(5, dto()),
        ErrorCase.NOT_FOUND,
      );
    });

    it('el duplicado se busca excluyendo a la propia localidad (Not(id))', async () => {
      await service.actualizar(10, dto());
      expect(localidadRepo.existsBy).toHaveBeenCalledWith({
        escenario: { id: 1 },
        nombre: 'Sur',
        id: Not(10),
      });
    });

    it('nombre usado por otra → ALREADY_EXISTS', async () => {
      localidadRepo.existsBy.mockResolvedValue(true);
      await esperarErrorCase(
        service.actualizar(10, dto()),
        ErrorCase.ALREADY_EXISTS,
      );
    });

    it('la capacidad vieja no se cuenta: 22000 + 8000 = 30000 (nueva capacidad igual a la vieja) → OK', async () => {
      localidadRepo.find.mockResolvedValue([
        localidad({ id: 10, capacidad: 8000 }),
        localidad({ id: 2, capacidad: 22000 }),
      ]);
      await expect(
        service.actualizar(10, dto({ capacidad: 8000 })),
      ).resolves.toBeDefined();
    });

    it('la suma de las demás + la nueva supera el escenario → INVALID_OPERATION', async () => {
      localidadRepo.find.mockResolvedValue([
        localidad({ id: 10, capacidad: 8000 }),
        localidad({ id: 2, capacidad: 22000 }),
      ]);
      await esperarErrorCase(
        service.actualizar(10, dto({ capacidad: 9000 })),
        ErrorCase.INVALID_OPERATION,
      );
      expect(localidadRepo.save).not.toHaveBeenCalled();
    });

    it('actualiza nombre, capacidad y precio; el escenario no cambia', async () => {
      const res = await service.actualizar(
        10,
        dto({ nombre: 'Sur Alta', capacidad: 7000, precio: 50000.5 }),
      );
      expect(res.nombre).toBe('Sur Alta');
      expect(res.capacidad).toBe(7000);
      expect(res.precio).toBe(50000.5);
      expect(res.escenario.id).toBe(1);
    });
  });

  describe('cambiarEstado', () => {
    it('inexistente → NOT_FOUND', async () => {
      localidadRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(
        service.cambiarEstado(5, { activo: false }),
        ErrorCase.NOT_FOUND,
      );
    });

    it('desactiva y guarda', async () => {
      localidadRepo.findOne.mockResolvedValue(localidad());
      const res = await service.cambiarEstado(10, { activo: false });
      expect(res.activo).toBe(false);
      expect(localidadRepo.save).toHaveBeenCalled();
    });
  });

  describe('eliminar', () => {
    beforeEach(() => localidadRepo.findOne.mockResolvedValue(localidad()));

    it('inexistente → NOT_FOUND', async () => {
      localidadRepo.findOne.mockResolvedValue(null);
      await esperarErrorCase(service.eliminar(5), ErrorCase.NOT_FOUND);
    });

    it('sin boletos: borra', async () => {
      await service.eliminar(10);
      expect(boletoRepo.countBy).toHaveBeenCalledWith({ localidadId: 10 });
      expect(localidadRepo.delete).toHaveBeenCalledWith({ id: 10 });
    });

    it('con boletos → HAS_ASSOCIATIONS y el mensaje dice cuántos', async () => {
      boletoRepo.countBy.mockResolvedValue(3);
      const promesa = service.eliminar(10);
      await esperarErrorCase(promesa, ErrorCase.HAS_ASSOCIATIONS);
      await expect(promesa).rejects.toThrow(/3 boleto\(s\)/);
      expect(localidadRepo.delete).not.toHaveBeenCalled();
    });
  });
});
