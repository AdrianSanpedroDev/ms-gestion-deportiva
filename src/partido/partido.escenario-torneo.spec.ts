import { Logger } from '@nestjs/common';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { Fase, Grupo } from '../fase/entities/fase.entity';
import { EstadoTorneo } from '../torneo/entities/estado-torneo.enum';
import { CrearPartidoDto } from './dto/crear-partido.dto';
import { EstadoPartido } from './entities/estado-partido.enum';
import { PartidoService } from './partido.service';

// Regla nueva (ACUERDOS 15.3): si el torneo tiene escenarios asignados (escenario_torneo), el escenario del partido
// debe ser uno de ellos o un DESCENDIENTE (hijo, nieto...). Sin escenarios asignados: sin restricción.
// Se prueba por PartidoService.crear y actualizar con repos falsos en memoria (new, sin Nest).

type Obj = Record<string, unknown>;
type EscRow = {
  id: number;
  nombre: string;
  activo: boolean;
  padreId: number | null;
};

// Jerarquía: 1 Coliseo múltiple -> 2 Cancha de tenis -> 5 Tribuna de la cancha de tenis; 3 Estadio (raíz); 4 Cancha libre (raíz).
const ESCENARIOS: EscRow[] = [
  { id: 1, nombre: 'Coliseo múltiple', activo: true, padreId: null },
  { id: 2, nombre: 'Cancha de tenis', activo: true, padreId: 1 },
  { id: 3, nombre: 'Estadio', activo: true, padreId: null },
  { id: 4, nombre: 'Cancha libre', activo: true, padreId: null },
  { id: 5, nombre: 'Tribuna tenis', activo: true, padreId: 2 },
];

// Fake de escenario: sale con su padre cargado (como relations: { escenarioPadre: true }).
function crearRepoEscenarios() {
  const conPadre = (id: number | undefined) => {
    const fila = ESCENARIOS.find((e) => e.id === id);
    if (!fila) return null;
    const padre = ESCENARIOS.find((e) => e.id === fila.padreId);
    const sinPadreId = (e: EscRow): Obj => ({
      id: e.id,
      nombre: e.nombre,
      activo: e.activo,
    });
    return {
      ...sinPadreId(fila),
      escenarioPadre: padre ? { ...sinPadreId(padre) } : null,
    };
  };
  const idDe = (o: unknown): number | undefined => {
    const a = o as { where?: { id?: number }; id?: number };
    return a?.where?.id ?? a?.id;
  };
  return {
    findOne: jest.fn((o: unknown) => Promise.resolve(conPadre(idDe(o)))),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(conPadre(idDe(o)))),
  };
}

// Fake de escenario_torneo: filas { torneo: { id }, escenario: { id } }.
function crearRepoAsignaciones(porTorneo: Record<number, number[]>) {
  const filas = Object.entries(porTorneo).flatMap(([t, escs]) =>
    escs.map((e, i) => ({
      id: Number(t) * 100 + i,
      torneo: { id: Number(t) },
      escenario: ESCENARIOS.filter((x) => x.id === e).map((x) => ({
        id: x.id,
        nombre: x.nombre,
      }))[0],
    })),
  );
  const torneoDe = (o: unknown): number | undefined => {
    const a = o as { where?: Obj } | undefined;
    const w = (a && 'where' in a ? a.where : o) as
      | { torneo?: { id?: number }; torneoId?: number }
      | undefined;
    return w?.torneo?.id ?? w?.torneoId;
  };
  const f = (o?: unknown) => {
    const t = torneoDe(o);
    return t === undefined ? filas : filas.filter((x) => x.torneo.id === t);
  };
  return {
    find: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    count: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    countBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length)),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
  };
}

const torneoBase = () => ({
  id: 1,
  nombre: 'Copa Caldas 2026',
  estado: EstadoTorneo.EN_CURSO,
  fechaInicio: '2026-12-01',
  fechaFin: '2026-12-20',
});

const grupoBase = (): Grupo =>
  Object.assign(new Grupo(), {
    id: 3,
    nombre: 'Grupo A',
    orden: 1,
    torneo: torneoBase(),
  });

const equipo = (id: number, nombre: string) => ({ id, nombre, activo: true });

const dtoBase = (escenarioId: number | null | undefined) =>
  ({
    equipoLocalId: 4,
    equipoVisitanteId: 9,
    fechaHora: '2026-12-05T15:30:00',
    escenarioId,
    ronda: null,
    numeroLlave: null,
  }) as unknown as CrearPartidoDto;

function armar(asignaciones: Record<number, number[]>) {
  const partidoRepo = {
    create: jest.fn((d: Obj) => ({ ...d })),
    save: jest.fn((p: Obj) => {
      p.id = p.id ?? 20;
      return Promise.resolve(p);
    }),
    existsBy: jest.fn().mockResolvedValue(false),
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    remove: jest.fn(),
  };
  const anotacionRepo = {
    countBy: jest.fn().mockResolvedValue(0),
    find: jest.fn().mockResolvedValue([]),
  };
  const sqlRepo = { contarAnotacionesPorPartido: jest.fn() };
  const faseRepo = { findOne: jest.fn().mockResolvedValue(grupoBase()) };
  const grupoEquipoRepo = { existsBy: jest.fn().mockResolvedValue(true) };
  const equipoRepo = {
    findOneBy: jest.fn(({ id }: { id: number }) =>
      Promise.resolve(
        id === 4
          ? equipo(4, 'Once Caldas')
          : id === 9
            ? equipo(9, 'Deportes Pereira')
            : null,
      ),
    ),
  };
  const inscripcionRepo = { existsBy: jest.fn().mockResolvedValue(true) };
  const escenarioRepo = crearRepoEscenarios();
  const escenarioTorneoRepo = crearRepoAsignaciones(asignaciones);
  const correo = { enviar: jest.fn() };
  const destinatarios = {
    aficionadosDeEquipos: jest.fn().mockResolvedValue([]),
    aficionadosDelPartido: jest.fn().mockResolvedValue([]),
  };
  // new en el mismo orden del constructor de PartidoService.
  const service = new PartidoService(
    partidoRepo as never,
    anotacionRepo as never,
    sqlRepo as never,
    faseRepo as never,
    grupoEquipoRepo as never,
    equipoRepo as never,
    inscripcionRepo as never,
    escenarioRepo as never,
    escenarioTorneoRepo as never,
    correo as never,
    destinatarios as never,
  );
  return { service, partidoRepo };
}

async function errorCaseDe(promesa: Promise<unknown>): Promise<string> {
  try {
    await promesa;
  } catch (e) {
    expect(e).toBeInstanceOf(ApplicationException);
    return (e as ApplicationException).errorCase;
  }
  throw new Error('Se esperaba una ApplicationException y no se lanzó nada');
}

describe('PartidoService: escenario debe pertenecer al torneo (15.3)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('crear', () => {
    it('sin escenarios asignados al torneo no hay restricción', async () => {
      const { service, partidoRepo } = armar({});
      await service.crear(3, dtoBase(4));
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('con escenarios de OTRO torneo asignados, este torneo sigue sin restricción', async () => {
      const { service, partidoRepo } = armar({ 2: [3] });
      await service.crear(3, dtoBase(4));
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('acepta un escenario que es uno de los asignados', async () => {
      const { service, partidoRepo } = armar({ 1: [3] });
      await service.crear(3, dtoBase(3));
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('acepta un HIJO de un escenario asignado', async () => {
      const { service, partidoRepo } = armar({ 1: [1] });
      await service.crear(3, dtoBase(2));
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('acepta un NIETO de un escenario asignado (descendiente a cualquier nivel)', async () => {
      const { service, partidoRepo } = armar({ 1: [1] });
      await service.crear(3, dtoBase(5));
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('lanza INVALID_OPERATION si el escenario no es uno de los asignados ni descendiente', async () => {
      const { service, partidoRepo } = armar({ 1: [3] });
      expect(await errorCaseDe(service.crear(3, dtoBase(4)))).toBe(
        ErrorCase.INVALID_OPERATION,
      );
      expect(partidoRepo.save).not.toHaveBeenCalled();
    });

    it('lanza INVALID_OPERATION si el escenario es el PADRE del asignado (la relación no sube)', async () => {
      const { service, partidoRepo } = armar({ 1: [2] });
      expect(await errorCaseDe(service.crear(3, dtoBase(1)))).toBe(
        ErrorCase.INVALID_OPERATION,
      );
      expect(partidoRepo.save).not.toHaveBeenCalled();
    });

    it('lanza INVALID_OPERATION si es un HERMANO del asignado', async () => {
      const { service } = armar({ 1: [5] });
      expect(await errorCaseDe(service.crear(3, dtoBase(2)))).toBe(
        ErrorCase.INVALID_OPERATION,
      );
    });

    it('con varios asignados basta con coincidir con uno', async () => {
      const { service, partidoRepo } = armar({ 1: [3, 1] });
      await service.crear(3, dtoBase(2)); // hijo del segundo asignado
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('un partido sin escenario no se restringe aunque el torneo tenga escenarios asignados', async () => {
      const { service, partidoRepo } = armar({ 1: [3] });
      await service.crear(3, dtoBase(null));
      expect(partidoRepo.save).toHaveBeenCalled();
    });
  });

  describe('actualizar', () => {
    function partidoExistente() {
      return {
        id: 20,
        fase: grupoBase() as Fase,
        equipoLocal: equipo(4, 'Once Caldas'),
        equipoVisitante: equipo(9, 'Deportes Pereira'),
        fechaHora: new Date(2026, 11, 5, 15, 30, 0),
        escenario: null,
        ronda: null,
        numeroLlave: null,
        estado: EstadoPartido.PROGRAMADO,
        marcadorLocal: null,
        marcadorVisitante: null,
        fechaCreacion: new Date(2026, 10, 1, 10, 0, 0),
      };
    }

    it('lanza INVALID_OPERATION si el nuevo escenario no pertenece al torneo', async () => {
      const { service, partidoRepo } = armar({ 1: [3] });
      partidoRepo.findOne.mockResolvedValue(partidoExistente());
      expect(await errorCaseDe(service.actualizar(20, dtoBase(4)))).toBe(
        ErrorCase.INVALID_OPERATION,
      );
      expect(partidoRepo.save).not.toHaveBeenCalled();
    });

    it('acepta un descendiente de un escenario asignado', async () => {
      const { service, partidoRepo } = armar({ 1: [1] });
      partidoRepo.findOne.mockResolvedValue(partidoExistente());
      await service.actualizar(20, dtoBase(5));
      expect(partidoRepo.save).toHaveBeenCalled();
    });

    it('sin escenarios asignados no hay restricción al editar', async () => {
      const { service, partidoRepo } = armar({});
      partidoRepo.findOne.mockResolvedValue(partidoExistente());
      await service.actualizar(20, dtoBase(4));
      expect(partidoRepo.save).toHaveBeenCalled();
    });
  });
});
