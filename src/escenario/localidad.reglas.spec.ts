import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { CrearLocalidadDto } from './dto/crear-localidad.dto';
import { LocalidadService } from './localidad.service';

// Pruebas desde el contrato (ACUERDOS 15.4 y 17.3, HU-GE-03).
// Repos "fake" en memoria: no dependen de QUÉ método de TypeORM use el service
// (findOne/findOneBy/find/findBy/count/countBy/exists/existsBy/save/delete/remove).

type Esc = {
  id: number;
  nombre: string;
  capacidad: number | null;
  activo: boolean;
};
type Loc = {
  id: number;
  escenario: { id: number };
  nombre: string;
  capacidad: number;
  precio: string;
  activo: boolean;
  fechaCreacion: Date;
};

const esc = (
  id: number,
  nombre: string,
  capacidad: number | null,
  activo = true,
): Esc => ({ id, nombre, capacidad, activo });

const loc = (
  id: number,
  escenarioId: number,
  nombre: string,
  capacidad: number,
  extra: Partial<{ precio: string; activo: boolean }> = {},
): Loc => ({
  id,
  escenario: { id: escenarioId },
  nombre,
  capacidad,
  precio: extra.precio ?? '45000.00',
  activo: extra.activo ?? true,
  fechaCreacion: new Date(2026, 11, 5, 10, 0, 0),
});

// Lee un operador de TypeORM (Not, In, ILike...) sin importar la versión.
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

// "escenario" puede venir como { id }, como operador, o como "escenarioId" plano.
function idEscenarioDe(fila: Record<string, unknown>): unknown {
  const e = fila.escenario as { id?: unknown } | undefined;
  return e?.id ?? fila.escenarioId;
}

function coincide(
  fila: Record<string, unknown>,
  where: Record<string, unknown> | undefined,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(([campo, esperado]) => {
    if (esperado === undefined) return true;
    if (campo === 'escenario' || campo === 'escenarioId') {
      if (esOperador(esperado))
        return coincideValor(idEscenarioDe(fila), esperado);
      if (typeof esperado === 'object' && esperado !== null) {
        return coincideValor(
          idEscenarioDe(fila),
          (esperado as { id?: unknown }).id,
        );
      }
      return idEscenarioDe(fila) === esperado;
    }
    if (campo === 'localidad') {
      const localidad = fila.localidad;
      const localidadId =
        typeof localidad === 'object' &&
        localidad !== null &&
        'id' in localidad
          ? localidad.id
          : undefined;
      const esperadoId =
        typeof esperado === 'object' &&
        esperado !== null &&
        'id' in esperado
          ? esperado.id
          : esperado;
      return coincideValor(localidadId, esperadoId);
    }
    return coincideValor(fila[campo], esperado);
  });
}

function dondeDe(arg: unknown) {
  const a = arg as { where?: unknown } | undefined;
  return (a && typeof a === 'object' && 'where' in a ? a.where : arg) as
    Record<string, unknown> | Record<string, unknown>[] | undefined;
}

function filtrar<T extends Record<string, unknown>>(tabla: T[], arg: unknown) {
  const w = dondeDe(arg);
  const lista = Array.isArray(w) ? w : [w];
  return tabla.filter((f) => lista.some((x) => coincide(f, x)));
}

function crearRepoEscenarios(inicial: Esc[]) {
  const tabla = inicial.map((e) => ({ ...e }));
  const f = (o?: unknown) => filtrar(tabla as never[], o) as Esc[];
  return {
    findOne: jest.fn((o: unknown) => Promise.resolve(f(o)[0] ?? null)),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(f(o)[0] ?? null)),
    find: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    count: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    save: jest.fn((e: Esc) => Promise.resolve(e)),
  };
}

function crearRepoLocalidades(inicial: Loc[], escenarios: Esc[]) {
  let tabla = inicial.map((l) => ({ ...l }));
  let siguienteId = 100;

  // Como TypeORM con relations: la localidad sale con su escenario completo.
  const vista = (l: Loc | undefined) => {
    if (!l) return null;
    const e = escenarios.find((x) => x.id === l.escenario.id);
    return { ...l, escenario: e ? { ...e } : { ...l.escenario } };
  };
  const f = (o?: unknown) => filtrar(tabla as never[], o) as Loc[];

  return {
    findOne: jest.fn((o: unknown) => Promise.resolve(vista(f(o)[0]))),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(vista(f(o)[0]))),
    find: jest.fn((o?: unknown) => Promise.resolve(f(o).map(vista))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o).map(vista))),
    count: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    create: jest.fn((d: object) => ({ ...d })),
    merge: jest.fn((e: object, ...d: object[]) => Object.assign(e, ...d)),
    // Como TypeORM: completa id y valores por defecto EN la misma entidad que recibe.
    save: jest.fn((e: Partial<Loc>) => {
      if (!e.id) e.id = siguienteId++;
      e.fechaCreacion = e.fechaCreacion ?? new Date(2026, 11, 5, 10, 0, 0);
      e.activo = e.activo ?? true;
      const guardada = {
        ...e,
        escenario: { id: (e.escenario as { id: number }).id },
      } as Loc;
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
    _tabla: () => tabla,
  };
}

// Boletos de A: la localidad se consulta mediante su relación.
function crearRepoBoletos(porLocalidad: Record<number, number>) {
  const filas = Object.entries(porLocalidad).flatMap(([id, n]) =>
    Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      localidad: { id: Number(id) },
    })),
  );
  const f = (o?: unknown) => filtrar(filas as never[], o) as unknown[];
  return {
    count: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    find: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o))),
  };
}

function armar(
  escenarios: Esc[],
  localidades: Loc[],
  boletos: Record<number, number> = {},
) {
  const repoEsc = crearRepoEscenarios(escenarios);
  const repoLoc = crearRepoLocalidades(localidades, escenarios);
  const repoBol = crearRepoBoletos(boletos);
  // Se construye con new (mismo orden que el constructor): Localidad, Escenario, Boleto.
  const service = new LocalidadService(
    repoLoc as never,
    repoEsc as never,
    repoBol as never,
  );
  return { service, repoLoc, repoEsc, repoBol };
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

const dto = (d: Record<string, unknown>) => d as unknown as CrearLocalidadDto;

// Escenarios: 1 Estadio (cap 1000), 2 Coliseo (cap 500), 3 Cerrado (inactivo), 4 Sin tope (cap null).
const escenarios = () => [
  esc(1, 'Estadio Palogrande', 1000),
  esc(2, 'Coliseo Mayor', 500),
  esc(3, 'Cerrado', 800, false),
  esc(4, 'Sin tope', null),
];
// Localidades: Estadio ya tiene Norte 300 + Sur 200 = 500 (caben 500 más). Coliseo tiene Norte 100.
const localidades = () => [
  loc(10, 1, 'Norte', 300),
  loc(11, 1, 'Sur', 200),
  loc(12, 2, 'Norte', 100),
  loc(13, 3, 'Vieja', 50, { activo: false }),
];

describe('LocalidadService (reglas del contrato)', () => {
  describe('crear', () => {
    it('crea una localidad válida: queda activa, con su escenario y precio numérico', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.crear(
        1,
        dto({ nombre: 'VIP', capacidad: 100, precio: 45000 }),
      );
      expect(res.nombre).toBe('VIP');
      expect(res.capacidad).toBe(100);
      expect(res.precio).toBe(45000);
      expect(res.activo).toBe(true);
      expect(res.escenario).toEqual({ id: 1, nombre: 'Estadio Palogrande' });
    });

    it('lanza NOT_FOUND si el escenario no existe', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.crear(999, dto({ nombre: 'VIP', capacidad: 10, precio: 0 })),
      );
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(repoLoc.save).not.toHaveBeenCalled();
    });

    it('lanza INVALID_OPERATION si el escenario está inactivo', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.crear(3, dto({ nombre: 'VIP', capacidad: 10, precio: 0 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
      expect(repoLoc.save).not.toHaveBeenCalled();
    });

    it('lanza ALREADY_EXISTS si el nombre ya existe en el mismo escenario', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.crear(1, dto({ nombre: 'Norte', capacidad: 10, precio: 0 })),
      );
      expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
      expect(repoLoc.save).not.toHaveBeenCalled();
    });

    it('el nombre repetido se detecta sin importar mayúsculas (colación de MySQL)', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.crear(1, dto({ nombre: 'norte', capacidad: 10, precio: 0 })),
      );
      expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
    });

    it('permite el mismo nombre en OTRO escenario', async () => {
      const { service } = armar(escenarios(), localidades());
      // "Sur" existe en el Estadio (1) pero no en el Coliseo (2)
      const res = await service.crear(
        2,
        dto({ nombre: 'Sur', capacidad: 100, precio: 10 }),
      );
      expect(res.nombre).toBe('Sur');
      expect(res.escenario.id).toBe(2);
    });

    it('permite que la suma de capacidades sea IGUAL a la del escenario', async () => {
      const { service } = armar(escenarios(), localidades());
      // Estadio 1000, ya hay 500 -> caben exactamente 500
      const res = await service.crear(
        1,
        dto({ nombre: 'Occidental', capacidad: 500, precio: 10 }),
      );
      expect(res.capacidad).toBe(500);
    });

    it('lanza INVALID_OPERATION si la suma supera la capacidad del escenario por 1', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.crear(
          1,
          dto({ nombre: 'Occidental', capacidad: 501, precio: 10 }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
      expect(repoLoc.save).not.toHaveBeenCalled();
    });

    it('si el escenario no tiene capacidad (null) no hay tope', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.crear(
        4,
        dto({ nombre: 'Enorme', capacidad: 9999999, precio: 10 }),
      );
      expect(res.capacidad).toBe(9999999);
    });

    it('el tope también cuenta las localidades inactivas (ocupan aforo en la tabla)', async () => {
      // Cerrado (3) es inactivo, por eso se prueba con un escenario activo que tenga una inactiva
      const esce = [esc(1, 'Estadio', 100)];
      const locs = [loc(10, 1, 'Vieja', 80, { activo: false })];
      const { service } = armar(esce, locs);
      const e = await errorDe(
        service.crear(1, dto({ nombre: 'Nueva', capacidad: 30, precio: 1 })),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    });
  });

  describe('listar', () => {
    it('lanza NOT_FOUND si el escenario no existe', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(service.listar(999, {}));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('sin filtro devuelve todas las localidades de ESE escenario (activas e inactivas)', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.listar(1, {});
      expect(res.map((r) => r.nombre).sort()).toEqual(['Norte', 'Sur']);
      expect(res.every((r) => r.escenario.id === 1)).toBe(true);
    });

    it('un escenario sin localidades devuelve []', async () => {
      const { service } = armar(escenarios(), localidades());
      expect(await service.listar(4, {})).toEqual([]);
    });

    it('con activo=false devuelve solo las inactivas', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.listar(3, { activo: false });
      expect(res.map((r) => r.id)).toEqual([13]);
    });

    it('con activo=true no devuelve las inactivas', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.listar(3, { activo: true });
      expect(res).toEqual([]);
    });

    it('con activo=true devuelve las activas del escenario', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.listar(1, { activo: true });
      expect(res).toHaveLength(2);
    });
  });

  describe('obtener', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(service.obtener(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('devuelve la localidad con su escenario y el precio como número', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.obtener(10);
      expect(res).toMatchObject({
        id: 10,
        nombre: 'Norte',
        capacidad: 300,
        precio: 45000,
        activo: true,
        escenario: { id: 1, nombre: 'Estadio Palogrande' },
      });
    });
  });

  describe('actualizar', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.actualizar(999, dto({ nombre: 'X', capacidad: 1, precio: 1 })),
      );
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza ALREADY_EXISTS si el nombre es de OTRA localidad del mismo escenario', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.actualizar(
          10,
          dto({ nombre: 'Sur', capacidad: 300, precio: 1 }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
    });

    it('NO choca consigo misma: guardar con el mismo nombre es válido', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.actualizar(
        10,
        dto({ nombre: 'Norte', capacidad: 300, precio: 50000 }),
      );
      expect(res.nombre).toBe('Norte');
      expect(res.precio).toBe(50000);
    });

    it('permite usar un nombre que existe en OTRO escenario', async () => {
      const { service } = armar(escenarios(), localidades());
      // "Norte" (12) del Coliseo -> renombrar a "Sur", que solo existe en el Estadio
      const res = await service.actualizar(
        12,
        dto({ nombre: 'Sur', capacidad: 100, precio: 1 }),
      );
      expect(res.nombre).toBe('Sur');
    });

    it('en actualizar la suma excluye a la propia: subir hasta llenar el escenario es válido', async () => {
      const { service } = armar(escenarios(), localidades());
      // Estadio 1000: Sur=200. Norte puede llegar a 800 (800 + 200 = 1000)
      const res = await service.actualizar(
        10,
        dto({ nombre: 'Norte', capacidad: 800, precio: 1 }),
      );
      expect(res.capacidad).toBe(800);
    });

    it('lanza INVALID_OPERATION si al actualizar la suma (sin la propia) supera el aforo por 1', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades());
      const e = await errorDe(
        service.actualizar(
          10,
          dto({ nombre: 'Norte', capacidad: 801, precio: 1 }),
        ),
      );
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
      expect(repoLoc.save).not.toHaveBeenCalled();
    });

    it('bajar la capacidad siempre es válido respecto al tope', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.actualizar(
        10,
        dto({ nombre: 'Norte', capacidad: 1, precio: 1 }),
      );
      expect(res.capacidad).toBe(1);
    });

    it('en un escenario sin capacidad (null) no hay tope al actualizar', async () => {
      const locs = [loc(20, 4, 'Libre', 10)];
      const { service } = armar(escenarios(), locs);
      const res = await service.actualizar(
        20,
        dto({ nombre: 'Libre', capacidad: 5000000, precio: 1 }),
      );
      expect(res.capacidad).toBe(5000000);
    });

    it('no cambia de escenario ni de estado al actualizar', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.actualizar(
        13,
        dto({ nombre: 'Vieja', capacidad: 60, precio: 1 }),
      );
      expect(res.escenario.id).toBe(3);
      expect(res.activo).toBe(false);
    });
  });

  describe('cambiarEstado', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(service.cambiarEstado(999, { activo: false }));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('desactiva una localidad', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.cambiarEstado(10, { activo: false });
      expect(res.activo).toBe(false);
    });

    it('desactiva aunque tenga boletos (desactivar siempre se puede)', async () => {
      const { service } = armar(escenarios(), localidades(), { 10: 5 });
      const res = await service.cambiarEstado(10, { activo: false });
      expect(res.activo).toBe(false);
    });

    it('reactiva una localidad inactiva', async () => {
      const { service } = armar(escenarios(), localidades());
      const res = await service.cambiarEstado(13, { activo: true });
      expect(res.activo).toBe(true);
    });
  });

  describe('eliminar', () => {
    it('lanza NOT_FOUND si el id no existe', async () => {
      const { service } = armar(escenarios(), localidades());
      const e = await errorDe(service.eliminar(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza HAS_ASSOCIATIONS si tiene boletos y el mensaje menciona boleto', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades(), {
        10: 2,
      });
      const e = await errorDe(service.eliminar(10));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(e.message).toMatch(/boleto/i);
      expect(repoLoc._tabla().some((x) => x.id === 10)).toBe(true);
    });

    it('solo cuenta los boletos de ESA localidad (los de otra no la bloquean)', async () => {
      const { service, repoLoc } = armar(escenarios(), localidades(), {
        11: 7,
      });
      await service.eliminar(10);
      expect(repoLoc._tabla().some((x) => x.id === 10)).toBe(false);
    });

    it('elimina la localidad cuando no tiene boletos y deja las demás y el escenario', async () => {
      const { service, repoLoc, repoEsc } = armar(escenarios(), localidades());
      await service.eliminar(10);
      expect(repoLoc._tabla().some((x) => x.id === 10)).toBe(false);
      expect(repoLoc._tabla().some((x) => x.id === 11)).toBe(true);
      expect(
        repoLoc.delete.mock.calls.length + repoLoc.remove.mock.calls.length,
      ).toBeGreaterThan(0);
      // La eliminación de una localidad no toca el escenario
      expect(repoEsc.save).not.toHaveBeenCalled();
    });
  });
});
