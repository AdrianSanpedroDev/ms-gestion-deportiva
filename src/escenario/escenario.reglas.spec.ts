import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { CrearEscenarioDto } from './dto/crear-escenario.dto';
import { EscenarioService } from './escenario.service';

// Pruebas desde el contrato (ACUERDOS 15.2 y 17.1, HU-GE-01).
// No dependen de QUE método de TypeORM use el service: el repositorio de escenarios
// es un "fake" en memoria que soporta findOne/findOneBy/find/findBy/count/exists/save/...

type Fila = {
  id: number;
  nombre: string;
  direccion: string | null;
  ciudad: string | null;
  capacidad: number | null;
  activo: boolean;
  fechaCreacion: Date;
  escenarioPadre: { id: number } | null;
};

function fila(
  id: number,
  nombre: string,
  extra: Partial<{
    capacidad: number | null;
    activo: boolean;
    padreId: number | null;
  }> = {},
): Fila {
  return {
    id,
    nombre,
    direccion: null,
    ciudad: null,
    capacidad: extra.capacidad ?? null,
    activo: extra.activo ?? true,
    fechaCreacion: new Date('2026-12-05T10:00:00'),
    escenarioPadre: extra.padreId ? { id: extra.padreId } : null,
  };
}

// Lee un operador de TypeORM (Not, In, IsNull, ILike...) sin importar la versión.
function esOperador(v: unknown): v is { type: string; value: unknown } {
  return (
    typeof v === 'object' &&
    v !== null &&
    'type' in v &&
    typeof (v as unknown as { type: unknown }).type === 'string' &&
    '_type' in v
  );
}

function coincideValor(actual: unknown, esperado: unknown): boolean {
  if (esOperador(esperado)) {
    const t = esperado.type;
    if (t === 'not') return !coincideValor(actual, esperado.value);
    if (t === 'in') return (esperado.value as unknown[]).includes(actual);
    if (t === 'isNull') return actual === null || actual === undefined;
    if (t === 'like' || t === 'ilike') {
      return (typeof actual === 'string' ? actual : '')
        .toLowerCase()
        .includes(String(esperado.value).replace(/%/g, '').toLowerCase());
    }
    return true;
  }
  if (typeof esperado === 'string' && typeof actual === 'string') {
    return actual.trim().toLowerCase() === esperado.trim().toLowerCase();
  }
  return actual === esperado;
}

function coincide(e: Fila, where: Record<string, unknown> | undefined) {
  if (!where) return true;
  return Object.entries(where).every(([campo, esperado]) => {
    if (esperado === undefined) return true;
    if (campo === 'escenarioPadre' || campo === 'escenarioPadreId') {
      const padreId = e.escenarioPadre?.id ?? null;
      if (esperado === null) return padreId === null;
      if (esOperador(esperado)) return coincideValor(padreId, esperado);
      if (typeof esperado === 'object') {
        return coincideValor(
          padreId,
          (esperado as { id?: unknown }).id ?? undefined,
        );
      }
      return padreId === esperado;
    }
    if (campo === 'subescenarios') return true;
    return coincideValor((e as Record<string, unknown>)[campo], esperado);
  });
}

function crearRepoEscenarios(inicial: Fila[]) {
  let tabla: Fila[] = inicial.map((f) => ({ ...f }));
  let siguienteId = 100;

  const vista = (f: Fila | undefined) => {
    if (!f) return null;
    const padre = f.escenarioPadre
      ? tabla.find((x) => x.id === f.escenarioPadre!.id)
      : undefined;
    return {
      ...f,
      escenarioPadre: padre
        ? { ...padre, escenarioPadre: padre.escenarioPadre }
        : null,
      subescenarios: tabla
        .filter((x) => x.escenarioPadre?.id === f.id)
        .map((x) => ({ ...x })),
    };
  };
  const dondeDe = (arg: unknown) => {
    const a = arg as { where?: unknown } | undefined;
    return (a && 'where' in a ? a.where : arg) as
      Record<string, unknown> | Record<string, unknown>[] | undefined;
  };
  const filtrar = (arg: unknown) => {
    const w = dondeDe(arg);
    const lista = Array.isArray(w) ? w : [w];
    return tabla.filter((f) => lista.some((x) => coincide(f, x)));
  };

  const repo = {
    findOne: jest.fn((o: unknown) => Promise.resolve(vista(filtrar(o)[0]))),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(vista(filtrar(o)[0]))),
    find: jest.fn((o?: unknown) => Promise.resolve(filtrar(o).map(vista))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(filtrar(o).map(vista))),
    count: jest.fn((o?: unknown) => Promise.resolve(filtrar(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(filtrar(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(filtrar(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(filtrar(o).length > 0)),
    create: jest.fn((d: object) => ({ ...d })),
    merge: jest.fn((e: object, ...d: object[]) => Object.assign(e, ...d)),
    // Como TypeORM: completa id y valores por defecto EN la misma entidad que recibe.
    save: jest.fn((e: Partial<Fila> & { subescenarios?: unknown }) => {
      if (!e.id) e.id = siguienteId++;
      e.fechaCreacion = e.fechaCreacion ?? new Date(2026, 11, 5, 10, 0, 0);
      e.activo = e.activo ?? true;
      e.direccion = e.direccion ?? null;
      e.ciudad = e.ciudad ?? null;
      e.capacidad = e.capacidad ?? null;
      const guardada = { ...e } as Fila & { subescenarios?: unknown };
      delete guardada.subescenarios;
      guardada.escenarioPadre = guardada.escenarioPadre
        ? { id: guardada.escenarioPadre.id }
        : null;
      const i = tabla.findIndex((x) => x.id === guardada.id);
      if (i >= 0) tabla[i] = guardada;
      else tabla.push(guardada);
      return Promise.resolve(e);
    }),
    delete: jest.fn((criterio: number | { id?: number }) => {
      const id = typeof criterio === 'object' ? criterio.id : criterio;
      tabla = tabla.filter((x) => x.id !== id);
      return Promise.resolve({ affected: 1, raw: [] });
    }),
    remove: jest.fn((e: { id: number }) => {
      tabla = tabla.filter((x) => x.id !== e.id);
      return Promise.resolve(e);
    }),
    // para inspeccionar el estado final
    _tabla: () => tabla,
  };
  return repo;
}

// Repos de tablas ajenas al escenario: solo importa si "hay filas" que lo referencian.
function crearRepoConteo(n: number, capacidades?: number[]) {
  const fila = { id: 1 };
  // Si se dan capacidades, "find" devuelve esas filas (para la regla capacidad vs localidades).
  const filas = capacidades
    ? capacidades.map((c, i) => ({ id: i + 1, capacidad: c }))
    : null;
  if (filas) n = filas.length;
  return {
    count: jest.fn().mockResolvedValue(n),
    countBy: jest.fn().mockResolvedValue(n),
    exists: jest.fn().mockResolvedValue(n > 0),
    existsBy: jest.fn().mockResolvedValue(n > 0),
    find: jest.fn().mockResolvedValue(filas ?? (n > 0 ? [fila] : [])),
    findBy: jest.fn().mockResolvedValue(filas ?? (n > 0 ? [fila] : [])),
    findOne: jest.fn().mockResolvedValue(n > 0 ? fila : null),
    findOneBy: jest.fn().mockResolvedValue(n > 0 ? fila : null),
  };
}

async function armar(
  filas: Fila[],
  asoc: {
    torneos?: number;
    partidos?: number;
    localidades?: number;
    capacidadesLocalidades?: number[];
  } = {},
) {
  const escenarios = crearRepoEscenarios(filas);
  // Se construye con new (mismo orden que el constructor) para no depender de @nestjs/testing.
  const service = new EscenarioService(
    escenarios as never,
    crearRepoConteo(asoc.torneos ?? 0) as never,
    crearRepoConteo(
      asoc.localidades ?? 0,
      asoc.capacidadesLocalidades,
    ) as never,
    crearRepoConteo(asoc.partidos ?? 0) as never,
  );
  return { service, escenarios };
}

async function errorDe(
  promesa: Promise<unknown>,
): Promise<ApplicationException> {
  try {
    await promesa;
  } catch (e) {
    expect(e).toBeInstanceOf(ApplicationException);
    return e as ApplicationException;
  }
  throw new Error('Se esperaba una ApplicationException y no se lanzó nada');
}

const dto = (d: Record<string, unknown>) => d as unknown as CrearEscenarioDto;

// Datos base: 1 Coliseo (cap 1000) > 2 Cancha A (400) > 3 Subcancha (100); 4 suelto; 5 inactivo.
const base = () => [
  fila(1, 'Coliseo Mayor', { capacidad: 1000 }),
  fila(2, 'Cancha A', { capacidad: 400, padreId: 1 }),
  fila(3, 'Subcancha', { capacidad: 100, padreId: 2 }),
  fila(4, 'Estadio', { capacidad: 5000 }),
  fila(5, 'Cerrado', { activo: false, capacidad: 50 }),
  fila(6, 'Sin capacidad'),
];

describe('EscenarioService (reglas del contrato)', () => {
  describe('crear', () => {
    it('crea un escenario principal válido y lo devuelve activo, sin padre y sin hijos', async () => {
      const { service } = await armar(base());
      const res = await service.crear(dto({ nombre: 'Nuevo', capacidad: 10 }));
      expect(res.nombre).toBe('Nuevo');
      expect(res.activo).toBe(true);
      expect(res.escenarioPadre).toBeNull();
      expect(res.subescenarios).toEqual([]);
    });

    it('lanza ALREADY_EXISTS si el nombre ya existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(service.crear(dto({ nombre: 'Estadio' })));
      expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
    });

    it('lanza NOT_FOUND si el padre no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.crear(dto({ nombre: 'Hijo', escenarioPadreId: 999 })),
      );
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza INVALID_OPERATION si el padre está inactivo', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.crear(dto({ nombre: 'Hijo', escenarioPadreId: 5 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('crea un hijo cuando la suma de capacidades cabe en el padre y lo muestra con su padre', async () => {
      const { service } = await armar(base());
      // Coliseo 1000, ya tiene hijo de 400 -> caben 600 más
      const res = await service.crear(
        dto({ nombre: 'Cancha B', capacidad: 600, escenarioPadreId: 1 }),
      );
      expect(res.escenarioPadre).toMatchObject({
        id: 1,
        nombre: 'Coliseo Mayor',
      });
    });

    it('lanza INVALID_OPERATION si la suma de capacidades de los hijos supera al padre', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.crear(
          dto({ nombre: 'Cancha B', capacidad: 601, escenarioPadreId: 1 }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('permite hijos con cualquier capacidad si el padre no tiene capacidad', async () => {
      const { service } = await armar(base());
      const res = await service.crear(
        dto({ nombre: 'Hijo grande', capacidad: 99999, escenarioPadreId: 6 }),
      );
      expect(res.escenarioPadre).toMatchObject({ id: 6 });
    });
  });

  describe('obtener y subescenarios', () => {
    it('obtener lanza NOT_FOUND si el id no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(service.obtener(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('obtener devuelve el escenario con su padre y sus subescenarios', async () => {
      const { service } = await armar(base());
      const res = await service.obtener(2);
      expect(res.escenarioPadre).toMatchObject({ id: 1 });
      expect(res.subescenarios).toEqual([{ id: 3, nombre: 'Subcancha' }]);
    });

    it('subescenarios lanza NOT_FOUND si el padre no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(service.subescenarios(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('subescenarios devuelve solo los hijos directos', async () => {
      const { service } = await armar(base());
      const res = await service.subescenarios(1);
      expect(res.map((r: { id: number }) => r.id)).toEqual([2]);
    });
  });

  describe('listar', () => {
    it('devuelve una lista de escenarios', async () => {
      const { service } = await armar(base());
      const res = await service.listar({});
      expect(res.length).toBeGreaterThanOrEqual(1);
      expect(res[0]).toHaveProperty('nombre');
    });
  });

  describe('actualizar', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(service.actualizar(999, dto({ nombre: 'X' })));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza ALREADY_EXISTS si el nombre es de OTRO escenario', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.actualizar(4, dto({ nombre: 'Coliseo Mayor' })),
      );
      expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
    });

    it('NO choca consigo mismo: guardar con el mismo nombre es válido', async () => {
      const { service } = await armar(base());
      const res = await service.actualizar(
        4,
        dto({ nombre: 'Estadio', capacidad: 6000 }),
      );
      expect(res.nombre).toBe('Estadio');
      expect(res.capacidad).toBe(6000);
    });

    it('lanza INVALID_OPERATION si un escenario se pone a sí mismo como padre', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.actualizar(4, dto({ nombre: 'Estadio', escenarioPadreId: 4 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('lanza INVALID_OPERATION en ciclo directo (padre 1 pasa a ser hijo de su hijo 2)', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.actualizar(
          1,
          dto({
            nombre: 'Coliseo Mayor',
            capacidad: 1000,
            escenarioPadreId: 2,
          }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('lanza INVALID_OPERATION en ciclo indirecto (A->B->C y A pasa a ser hijo de C)', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.actualizar(
          1,
          dto({
            nombre: 'Coliseo Mayor',
            capacidad: 1000,
            escenarioPadreId: 3,
          }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('lanza NOT_FOUND si el nuevo padre no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.actualizar(
          4,
          dto({ nombre: 'Estadio', escenarioPadreId: 999 }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza INVALID_OPERATION si el nuevo padre está inactivo', async () => {
      const { service } = await armar(base());
      const e = await errorDe(
        service.actualizar(4, dto({ nombre: 'Estadio', escenarioPadreId: 5 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('lanza INVALID_OPERATION al bajar la capacidad del padre por debajo de la suma de sus hijos', async () => {
      const { service } = await armar(base());
      // Coliseo tiene un hijo de 400
      const e = await errorDe(
        service.actualizar(1, dto({ nombre: 'Coliseo Mayor', capacidad: 399 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('permite bajar la capacidad del padre justo hasta la suma de sus hijos (igualdad)', async () => {
      const { service } = await armar(base());
      const res = await service.actualizar(
        1,
        dto({ nombre: 'Coliseo Mayor', capacidad: 400 }),
      );
      expect(res.capacidad).toBe(400);
    });

    it('lanza INVALID_OPERATION si se baja la capacidad por debajo de la suma de sus localidades', async () => {
      // Estadio (4) con localidades de 300 + 200 = 500
      const { service } = await armar(base(), {
        capacidadesLocalidades: [300, 200],
      });
      const e = await errorDe(
        service.actualizar(4, dto({ nombre: 'Estadio', capacidad: 499 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('permite bajar la capacidad justo hasta la suma de sus localidades (igualdad)', async () => {
      const { service } = await armar(base(), {
        capacidadesLocalidades: [300, 200],
      });
      const res = await service.actualizar(
        4,
        dto({ nombre: 'Estadio', capacidad: 500 }),
      );
      expect(res.capacidad).toBe(500);
    });

    it('sin capacidad (null) no se compara con las localidades', async () => {
      const { service } = await armar(base(), {
        capacidadesLocalidades: [300, 200],
      });
      const res = await service.actualizar(4, dto({ nombre: 'Estadio' }));
      expect(res.capacidad).toBeNull();
    });

    it('lanza INVALID_OPERATION si al mover un hijo a otro padre la suma supera su capacidad', async () => {
      const { service } = await armar(base());
      // Estadio (5000) pasa a ser hijo de Subcancha... no: lo movemos a Cerrado? usamos Cancha A (400) con hijo de 100
      const e = await errorDe(
        service.actualizar(
          4,
          dto({ nombre: 'Estadio', capacidad: 5000, escenarioPadreId: 2 }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });

    it('un hijo puede actualizarse sin cambiar su padre ni exceder al padre contando solo a los demás hijos', async () => {
      const { service } = await armar(base());
      // Cancha A (400) pasa a 1000: es el único hijo del Coliseo (1000)
      const res = await service.actualizar(
        2,
        dto({ nombre: 'Cancha A', capacidad: 1000, escenarioPadreId: 1 }),
      );
      expect(res.capacidad).toBe(1000);
    });
  });

  describe('cambiarEstado', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(service.cambiarEstado(999, { activo: false }));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('desactiva aunque tenga hijos', async () => {
      const { service } = await armar(base());
      const res = await service.cambiarEstado(1, { activo: false });
      expect(res.activo).toBe(false);
    });

    it('desactiva aunque tenga torneos, partidos y localidades', async () => {
      const { service } = await armar(base(), {
        torneos: 2,
        partidos: 3,
        localidades: 1,
      });
      const res = await service.cambiarEstado(4, { activo: false });
      expect(res.activo).toBe(false);
    });

    it('reactiva un escenario inactivo', async () => {
      const { service } = await armar(base());
      const res = await service.cambiarEstado(5, { activo: true });
      expect(res.activo).toBe(true);
    });
  });

  describe('eliminar', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = await armar(base());
      const e = await errorDe(service.eliminar(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza HAS_ASSOCIATIONS si tiene subescenarios y el mensaje lo dice', async () => {
      const { service, escenarios } = await armar(base());
      const e = await errorDe(service.eliminar(1));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(e.message).toMatch(/subescenario|hij/i);
      expect(escenarios._tabla().some((x) => x.id === 1)).toBe(true);
    });

    it('lanza HAS_ASSOCIATIONS si está asignado a torneos y el mensaje lo dice', async () => {
      const { service, escenarios } = await armar(base(), { torneos: 1 });
      const e = await errorDe(service.eliminar(4));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(e.message).toMatch(/torneo/i);
      expect(escenarios._tabla().some((x) => x.id === 4)).toBe(true);
    });

    it('lanza HAS_ASSOCIATIONS si tiene partidos y el mensaje lo dice', async () => {
      const { service, escenarios } = await armar(base(), { partidos: 1 });
      const e = await errorDe(service.eliminar(4));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(e.message).toMatch(/partido/i);
      expect(escenarios._tabla().some((x) => x.id === 4)).toBe(true);
    });

    it('lanza HAS_ASSOCIATIONS si tiene localidades y el mensaje lo dice', async () => {
      const { service, escenarios } = await armar(base(), { localidades: 1 });
      const e = await errorDe(service.eliminar(4));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(e.message).toMatch(/localidad/i);
      expect(escenarios._tabla().some((x) => x.id === 4)).toBe(true);
    });

    it('el mensaje menciona todo lo que impide (torneos y partidos juntos)', async () => {
      const { service } = await armar(base(), { torneos: 1, partidos: 1 });
      const e = await errorDe(service.eliminar(4));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(e.message).toMatch(/torneo/i);
      expect(e.message).toMatch(/partido/i);
    });

    it('elimina cuando no tiene hijos, torneos, partidos ni localidades', async () => {
      const { service, escenarios } = await armar(base());
      await service.eliminar(4);
      expect(escenarios._tabla().some((x) => x.id === 4)).toBe(false);
      expect(
        escenarios.delete.mock.calls.length +
          escenarios.remove.mock.calls.length,
      ).toBeGreaterThan(0);
    });

    it('un hijo sin asociaciones se puede eliminar aunque su padre exista', async () => {
      const { service, escenarios } = await armar(base());
      await service.eliminar(3);
      expect(escenarios._tabla().some((x) => x.id === 3)).toBe(false);
      expect(escenarios._tabla().some((x) => x.id === 2)).toBe(true);
    });
  });
});
