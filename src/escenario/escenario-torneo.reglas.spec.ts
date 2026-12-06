import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { EscenarioTorneoService } from './escenario-torneo.service';

// Pruebas desde el contrato (ACUERDOS 15.3 y 17.2, HU-GE-02).
// Repos "fake" en memoria: no dependen de QUÉ método de TypeORM use el service
// (findOne/findOneBy/find/findBy/count/countBy/exists/existsBy/save/delete/remove).

type Obj = Record<string, unknown>;
type Esc = { id: number; nombre: string; activo: boolean };
type Tor = { id: number; nombre: string; estado: string };
type Asig = {
  id: number;
  torneo: { id: number };
  escenario: { id: number };
  fechaAsignacion: Date;
};
type Par = {
  id: number;
  estado: string;
  escenario: { id: number } | null;
  fase: { torneo: { id: number } };
};

const esc = (id: number, nombre: string, activo = true): Esc => ({
  id,
  nombre,
  activo,
});
const tor = (id: number, nombre: string, estado = 'EN_CURSO'): Tor => ({
  id,
  nombre,
  estado,
});
const asig = (id: number, torneoId: number, escenarioId: number): Asig => ({
  id,
  torneo: { id: torneoId },
  escenario: { id: escenarioId },
  fechaAsignacion: new Date(2026, 11, 5, 10, 0, 0),
});
const par = (
  id: number,
  estado: string,
  torneoId: number,
  escenarioId: number | null,
): Par => ({
  id,
  estado,
  escenario: escenarioId === null ? null : { id: escenarioId },
  fase: { torneo: { id: torneoId } },
});

// Operador de TypeORM (Not, In, IsNull...) leído sin depender de la versión.
function esOperador(v: unknown): v is { type: string; value: unknown } {
  return (
    typeof v === 'object' &&
    v !== null &&
    '_type' in v &&
    typeof (v as unknown as { type: unknown }).type === 'string'
  );
}

function coincideValor(actual: unknown, esperado: unknown): boolean {
  if (esOperador(esperado)) {
    const t = esperado.type;
    if (t === 'not') return !coincideValor(actual, esperado.value);
    if (t === 'in') return (esperado.value as unknown[]).includes(actual);
    if (t === 'isNull') return actual === null || actual === undefined;
    return true;
  }
  // Condición anidada (p. ej. fase: { torneo: { id } }): se compara por dentro.
  if (typeof esperado === 'object' && esperado !== null) {
    if (typeof actual !== 'object' || actual === null) return false;
    return coincide(actual as Obj, esperado as Obj);
  }
  if (esperado === null) return actual === null || actual === undefined;
  return actual === esperado;
}

function coincide(fila: Obj, where: Obj | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([campo, esperado]) => {
    if (esperado === undefined) return true;
    // "torneoId" / "escenarioId" planos equivalen a torneo.id / escenario.id
    if (campo === 'torneoId' || campo === 'escenarioId') {
      const rel = fila[campo.replace('Id', '')] as { id?: unknown } | undefined;
      return coincideValor(rel?.id ?? fila[campo], esperado);
    }
    return coincideValor(fila[campo], esperado);
  });
}

function filtrar<T>(tabla: T[], arg: unknown): T[] {
  const a = arg as { where?: unknown } | undefined;
  const w = (a && typeof a === 'object' && 'where' in a ? a.where : arg) as
    Obj | Obj[] | undefined;
  const lista = Array.isArray(w) ? w : [w];
  return tabla.filter((f) => lista.some((x) => coincide(f as Obj, x)));
}

// Repo solo de lectura (escenario, torneo, partido).
function crearRepoLectura<T>(inicial: T[]) {
  const tabla = inicial.map((x) => ({ ...x }));
  const f = (o?: unknown) => filtrar(tabla, o);
  return {
    findOne: jest.fn((o: unknown) => Promise.resolve(f(o)[0] ?? null)),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(f(o)[0] ?? null)),
    find: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    count: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    save: jest.fn((e: unknown) => Promise.resolve(e)),
  };
}

function crearRepoAsignaciones(
  inicial: Asig[],
  escenarios: Esc[],
  torneos: Tor[],
) {
  let tabla = inicial.map((a) => ({ ...a }));
  let siguienteId = 100;
  // Como TypeORM con relations: la asignación sale con su torneo y su escenario completos.
  const vista = (a: Asig | undefined) => {
    if (!a) return null;
    return {
      ...a,
      torneo: { ...(torneos.find((t) => t.id === a.torneo.id) ?? a.torneo) },
      escenario: {
        ...(escenarios.find((e) => e.id === a.escenario.id) ?? a.escenario),
      },
    };
  };
  const f = (o?: unknown) => filtrar(tabla, o);
  return {
    findOne: jest.fn((o: unknown) => Promise.resolve(vista(f(o)[0]))),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(vista(f(o)[0]))),
    find: jest.fn((o?: unknown) => Promise.resolve(f(o).map(vista))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o).map(vista))),
    count: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    create: jest.fn((d?: object) => ({ ...(d ?? {}) })),
    // Como TypeORM: completa id y fecha EN la misma entidad que recibe.
    save: jest.fn((e: Partial<Asig>) => {
      if (!e.id) e.id = siguienteId++;
      e.fechaAsignacion = e.fechaAsignacion ?? new Date(2026, 11, 5, 10, 0, 0);
      const guardada = {
        id: e.id,
        torneo: { id: (e.torneo as { id: number }).id },
        escenario: { id: (e.escenario as { id: number }).id },
        fechaAsignacion: e.fechaAsignacion,
      };
      const i = tabla.findIndex((x) => x.id === guardada.id);
      if (i >= 0) tabla[i] = guardada;
      else tabla.push(guardada);
      return Promise.resolve(e);
    }),
    delete: jest.fn((criterio: number | Obj) => {
      if (typeof criterio === 'number') {
        tabla = tabla.filter((x) => x.id !== criterio);
      } else if (typeof criterio.id === 'number') {
        tabla = tabla.filter((x) => x.id !== criterio.id);
      } else {
        const borrar = filtrar(tabla, criterio);
        tabla = tabla.filter((x) => !borrar.includes(x));
      }
      return Promise.resolve({ affected: 1, raw: [] });
    }),
    remove: jest.fn((e: { id: number }) => {
      tabla = tabla.filter((x) => x.id !== e.id);
      return Promise.resolve(e);
    }),
    _tabla: () => tabla,
  };
}

function armar(
  opciones: {
    escenarios?: Esc[];
    torneos?: Tor[];
    asignaciones?: Asig[];
    partidos?: Par[];
  } = {},
) {
  const escenarios = opciones.escenarios ?? ESCENARIOS();
  const torneos = opciones.torneos ?? TORNEOS();
  const repoAsig = crearRepoAsignaciones(
    opciones.asignaciones ?? ASIGNACIONES(),
    escenarios,
    torneos,
  );
  const repoEsc = crearRepoLectura(escenarios);
  const repoTor = crearRepoLectura(torneos);
  const repoPar = crearRepoLectura(opciones.partidos ?? []);
  // new con el mismo orden del constructor: EscenarioTorneo, Escenario, Torneo, Partido.
  const service = new EscenarioTorneoService(
    repoAsig as never,
    repoEsc as never,
    repoTor as never,
    repoPar as never,
  );
  return { service, repoAsig, repoEsc, repoTor, repoPar };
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

// Escenarios: 1 Estadio, 2 Coliseo, 3 Cerrado (inactivo), 4 Cancha libre.
const ESCENARIOS = () => [
  esc(1, 'Estadio Palogrande'),
  esc(2, 'Coliseo Mayor'),
  esc(3, 'Cerrado', false),
  esc(4, 'Cancha libre'),
];
// Torneos: 1 Copa Caldas, 2 Liga Sub-20.
const TORNEOS = () => [tor(1, 'Copa Caldas 2026'), tor(2, 'Liga Sub-20')];
// Asignaciones: Copa Caldas usa Estadio (1) y Coliseo (2); Liga Sub-20 usa Coliseo (2).
const ASIGNACIONES = () => [asig(10, 1, 1), asig(11, 1, 2), asig(12, 2, 2)];

describe('EscenarioTorneoService (reglas del contrato)', () => {
  describe('asignar', () => {
    it('asigna un escenario activo a un torneo y responde con torneo, escenario y fecha', async () => {
      const { service } = armar();
      const res = await service.asignar(1, { escenarioId: 4 });
      expect(res.id).toBeGreaterThan(0);
      expect(res.torneo).toEqual({
        id: 1,
        nombre: 'Copa Caldas 2026',
        estado: 'EN_CURSO',
      });
      expect(res.escenario).toEqual({ id: 4, nombre: 'Cancha libre' });
      expect(res.fechaAsignacion).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/,
      );
    });

    it('queda guardada la pareja (torneo, escenario)', async () => {
      const { service, repoAsig } = armar();
      await service.asignar(1, { escenarioId: 4 });
      const nueva = repoAsig
        ._tabla()
        .find((a) => a.torneo.id === 1 && a.escenario.id === 4);
      expect(nueva).toBeDefined();
    });

    it('lanza NOT_FOUND si el torneo no existe', async () => {
      const { service, repoAsig } = armar();
      const e = await errorDe(service.asignar(999, { escenarioId: 1 }));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(repoAsig.save).not.toHaveBeenCalled();
    });

    it('lanza NOT_FOUND si el escenario no existe', async () => {
      const { service, repoAsig } = armar();
      const e = await errorDe(service.asignar(1, { escenarioId: 999 }));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(repoAsig.save).not.toHaveBeenCalled();
    });

    it('lanza INVALID_OPERATION si el escenario está inactivo', async () => {
      const { service, repoAsig } = armar();
      const e = await errorDe(service.asignar(1, { escenarioId: 3 }));
      expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
      expect(repoAsig.save).not.toHaveBeenCalled();
    });

    it('lanza ALREADY_EXISTS si el par torneo + escenario ya está asignado', async () => {
      const { service, repoAsig } = armar();
      const e = await errorDe(service.asignar(1, { escenarioId: 1 }));
      expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
      expect(repoAsig.save).not.toHaveBeenCalled();
    });

    it('el mismo escenario sí se puede asignar a OTRO torneo', async () => {
      const { service } = armar();
      // Estadio (1) está en Copa Caldas, pero no en Liga Sub-20
      const res = await service.asignar(2, { escenarioId: 1 });
      expect(res.torneo.id).toBe(2);
      expect(res.escenario.id).toBe(1);
    });
  });

  describe('listarPorTorneo', () => {
    it('lanza NOT_FOUND si el torneo no existe', async () => {
      const { service } = armar();
      const e = await errorDe(service.listarPorTorneo(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('devuelve solo las asignaciones de ESE torneo', async () => {
      const { service } = armar();
      const res = await service.listarPorTorneo(1);
      expect(res.map((r) => r.escenario.id).sort()).toEqual([1, 2]);
      expect(res.every((r) => r.torneo.id === 1)).toBe(true);
    });

    it('un torneo sin escenarios devuelve []', async () => {
      const { service } = armar({ asignaciones: [] });
      expect(await service.listarPorTorneo(1)).toEqual([]);
    });

    it('cada elemento trae id, torneo, escenario y fechaAsignacion con formato ISO sin zona', async () => {
      const { service } = armar();
      const [primero] = await service.listarPorTorneo(2);
      expect(primero).toEqual({
        id: 12,
        torneo: { id: 2, nombre: 'Liga Sub-20', estado: 'EN_CURSO' },
        escenario: { id: 2, nombre: 'Coliseo Mayor' },
        fechaAsignacion: '2026-12-05T10:00:00',
      });
    });
  });

  describe('listarPorEscenario', () => {
    it('lanza NOT_FOUND si el escenario no existe', async () => {
      const { service } = armar();
      const e = await errorDe(service.listarPorEscenario(999));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('devuelve solo las asignaciones de ESE escenario', async () => {
      const { service } = armar();
      const res = await service.listarPorEscenario(2);
      expect(res.map((r) => r.torneo.id).sort()).toEqual([1, 2]);
      expect(res.every((r) => r.escenario.id === 2)).toBe(true);
    });

    it('un escenario que ningún torneo usa devuelve []', async () => {
      const { service } = armar();
      expect(await service.listarPorEscenario(4)).toEqual([]);
    });

    it('un escenario inactivo existente se puede consultar (no es 404)', async () => {
      const { service } = armar();
      expect(await service.listarPorEscenario(3)).toEqual([]);
    });
  });

  describe('retirar', () => {
    it('lanza NOT_FOUND si la asignación no existe', async () => {
      const { service, repoAsig } = armar();
      const e = await errorDe(service.retirar(1, 4));
      expect(e.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(repoAsig.delete.mock.calls.length).toBe(0);
    });

    it('lanza NOT_FOUND si el torneo o el escenario no existen', async () => {
      const { service } = armar();
      expect((await errorDe(service.retirar(999, 1))).errorCase).toBe(
        ErrorCase.NOT_FOUND,
      );
      expect((await errorDe(service.retirar(1, 999))).errorCase).toBe(
        ErrorCase.NOT_FOUND,
      );
    });

    it('retira la asignación sin partidos y responde el mensaje del contrato', async () => {
      const { service, repoAsig } = armar();
      const res = await service.retirar(1, 1);
      expect(res).toEqual({ mensaje: 'Escenario retirado del torneo.' });
      expect(repoAsig._tabla().some((a) => a.id === 10)).toBe(false);
      // Las demás asignaciones siguen
      expect(repoAsig._tabla().some((a) => a.id === 11)).toBe(true);
      expect(repoAsig._tabla().some((a) => a.id === 12)).toBe(true);
    });

    it('lanza HAS_ASSOCIATIONS si hay un partido PROGRAMADO del torneo en ese escenario', async () => {
      const { service, repoAsig } = armar({
        partidos: [par(1, 'PROGRAMADO', 1, 1)],
      });
      const e = await errorDe(service.retirar(1, 1));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(repoAsig._tabla().some((a) => a.id === 10)).toBe(true);
    });

    it('lanza HAS_ASSOCIATIONS si hay un partido EN_JUEGO del torneo en ese escenario', async () => {
      const { service, repoAsig } = armar({
        partidos: [par(1, 'EN_JUEGO', 1, 1)],
      });
      const e = await errorDe(service.retirar(1, 1));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
      expect(repoAsig._tabla().some((a) => a.id === 10)).toBe(true);
    });

    it('permite retirar si los partidos son FINALIZADO o CANCELADO', async () => {
      const { service, repoAsig } = armar({
        partidos: [par(1, 'FINALIZADO', 1, 1), par(2, 'CANCELADO', 1, 1)],
      });
      const res = await service.retirar(1, 1);
      expect(res.mensaje).toBe('Escenario retirado del torneo.');
      expect(repoAsig._tabla().some((a) => a.id === 10)).toBe(false);
    });

    it('un partido PROGRAMADO bloquea aunque haya otros FINALIZADOS', async () => {
      const { service } = armar({
        partidos: [par(1, 'FINALIZADO', 1, 1), par(2, 'PROGRAMADO', 1, 1)],
      });
      const e = await errorDe(service.retirar(1, 1));
      expect(e.errorCase).toBe(ErrorCase.HAS_ASSOCIATIONS);
    });

    it('no cuentan los partidos de OTRO torneo en ese mismo escenario', async () => {
      // Liga Sub-20 (2) tiene un PROGRAMADO en el Coliseo (2); retirar Coliseo de Copa Caldas (1) sí se puede
      const { service, repoAsig } = armar({
        partidos: [par(1, 'PROGRAMADO', 2, 2)],
      });
      await service.retirar(1, 2);
      expect(repoAsig._tabla().some((a) => a.id === 11)).toBe(false);
    });

    it('no cuentan los partidos del mismo torneo en OTRO escenario', async () => {
      const { service, repoAsig } = armar({
        partidos: [par(1, 'PROGRAMADO', 1, 2), par(2, 'EN_JUEGO', 1, null)],
      });
      await service.retirar(1, 1);
      expect(repoAsig._tabla().some((a) => a.id === 10)).toBe(false);
    });

    it('el mensaje del 409 menciona los partidos', async () => {
      const { service } = armar({ partidos: [par(1, 'PROGRAMADO', 1, 1)] });
      const e = await errorDe(service.retirar(1, 1));
      expect(e.message).toMatch(/partido/i);
    });
  });
});
