/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call */
import { PATH_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { Jugador } from '../jugador/entities/jugador.entity';
import { EquipoJugador } from '../jugador/entities/equipo-jugador.entity';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';
import { Partido } from '../partido/entities/partido.entity';
import { PartidoController } from '../partido/partido.controller';
import { Pelota } from './entities/pelota.entity';
import { PosicionEspacial } from './entities/posicion-espacial.entity';
import { TipoPosicion } from './entities/tipo-posicion.enum';
import { PosicionRepository } from './repositories/posicion.repository';
import { SeguimientoService } from './seguimiento.service';
import { SeguimientoGateway } from './seguimiento.gateway';

// Pruebas desde el contrato (HU-GC-09): ACUERDOS 15.5, 15.6, 17.4, 17.5 y 18.1.
// Los repositorios son "fakes" en memoria que NO dependen de QUE metodo de TypeORM use el service
// (findOne/findOneBy/find/findBy/exists/existsBy/count/save): interpretan el `where` de forma generica.
// Limite conocido: no soportan createQueryBuilder ni SQL crudo.

const CLAVE = 'CLAVE-SECRETA';
const PARTIDO_ID = 20;

type Obj = Record<string, any>;

// ---------- utilidades de fakes ----------
const esOperador = (v: unknown): v is { type: string; value: unknown } =>
  typeof v === 'object' &&
  v !== null &&
  'type' in v &&
  'value' in v &&
  typeof (v as Obj).type === 'string' &&
  ('_type' in v || 'useParameter' in v || '_value' in v);

const desenvolver = (v: unknown): unknown => (esOperador(v) ? v.value : v);

// Id de una condicion tipo `equipo: { id: 4 }`, `equipoId: 4`, `equipo: 4` o `equipo: { id: In([4, 9]) }`.
function idsCondicion(v: unknown): unknown[] {
  const interno = desenvolver(v);
  if (interno !== null && typeof interno === 'object' && !Array.isArray(interno))
    return idsCondicion((interno as Obj).id);
  return Array.isArray(interno) ? interno : [interno];
}

const RELACIONES = ['equipo', 'jugador', 'partido', 'pelota'];

function cumple(fila: Obj, where: Obj): boolean {
  return Object.entries(where).every(([clave, valor]) => {
    if (valor === undefined) return true;
    if (clave === 'id') return idsCondicion(valor).includes(fila.id);
    const relacion = RELACIONES.find((r) => r === clave || r + 'Id' === clave);
    if (relacion) {
      const idFila = fila[relacion]?.id ?? fila[relacion + 'Id'];
      return idsCondicion(valor).includes(idFila);
    }
    if (clave === 'activo' || clave === 'tipo')
      return desenvolver(valor) === fila[clave];
    if (clave === 'registradaEn' && esOperador(valor)) {
      const limite = new Date(valor.value as string | Date).getTime();
      const t = new Date(fila.registradaEn).getTime();
      const tipo = String((valor as Obj).type);
      if (tipo === 'moreThan') return t > limite;
      if (tipo === 'moreThanOrEqual') return t >= limite;
      return true;
    }
    return true; // fechas de contrato, etc.: el fake no las evalua
  });
}

function filtrar(filas: Obj[], opciones?: Obj): Obj[] {
  const where = opciones && 'where' in opciones ? opciones.where : opciones;
  let r = filas;
  if (where) {
    const lista = Array.isArray(where) ? where : [where];
    r = filas.filter((f) => lista.some((w: Obj) => cumple(f, w)));
  }
  const order = opciones?.order as Obj | undefined;
  if (order) {
    r = [...r].sort((a, b) => {
      for (const [k, dir] of Object.entries(order)) {
        const va = a[k] instanceof Date ? a[k].getTime() : a[k];
        const vb = b[k] instanceof Date ? b[k].getTime() : b[k];
        if (va === vb) continue;
        const asc = String(dir).toUpperCase() !== 'DESC';
        return (va < vb ? -1 : 1) * (asc ? 1 : -1);
      }
      return 0;
    });
  }
  if (opciones?.take) r = r.slice(0, opciones.take as number);
  return r;
}

let reloj = 0;
function crearRepo(Clase: new () => object, filas: Obj[]) {
  const guardarUna = (o: Obj) => {
    if (o.id === undefined) o.id = 1000 + filas.length + 1;
    if (Clase === PosicionEspacial && !o.registradaEn)
      o.registradaEn = new Date(Date.now() + ++reloj);
    if (Clase === Pelota && !o.fechaCreacion) o.fechaCreacion = new Date();
    if (!filas.includes(o)) filas.push(o);
    return o;
  };
  const uno = (o?: Obj) => Promise.resolve(filtrar(filas, o)[0] ?? null);
  return {
    filas,
    findOne: jest.fn(uno),
    findOneBy: jest.fn(uno),
    find: jest.fn((o?: Obj) => Promise.resolve(filtrar(filas, o))),
    findBy: jest.fn((o?: Obj) => Promise.resolve(filtrar(filas, o))),
    exists: jest.fn((o?: Obj) =>
      Promise.resolve(filtrar(filas, o).length > 0),
    ),
    existsBy: jest.fn((o?: Obj) =>
      Promise.resolve(filtrar(filas, o).length > 0),
    ),
    count: jest.fn((o?: Obj) => Promise.resolve(filtrar(filas, o).length)),
    countBy: jest.fn((o?: Obj) => Promise.resolve(filtrar(filas, o).length)),
    create: jest.fn((datos: Obj = {}) => Object.assign(new Clase(), datos)),
    save: jest.fn((entrada: Obj | Obj[]) =>
      Promise.resolve(
        Array.isArray(entrada) ? entrada.map(guardarUna) : guardarUna(entrada),
      ),
    ),
  };
}

// ---------- datos ----------
const eq = (id: number, nombre: string) => ({
  id,
  nombre,
  ciudad: 'X',
  activo: true,
});

function crearPartido(estado: EstadoPartido): Obj {
  return {
    id: PARTIDO_ID,
    estado,
    fechaHora: new Date(2026, 11, 5, 16, 0, 0),
    fase: {
      id: 1,
      nombre: 'Grupo A',
      orden: 1,
      torneo: {
        id: 1,
        nombre: 'Copa',
        deporte: { id: 1, nombre: 'Fútbol' },
      },
    },
    equipoLocal: eq(4, 'Once Caldas'),
    equipoVisitante: eq(9, 'Deportes Pereira'),
    escenario: null,
    ronda: null,
    numeroLlave: null,
    marcadorLocal: null,
    marcadorVisitante: null,
    fechaCreacion: new Date(2026, 10, 1),
  };
}

const jugador = (id: number, nombres: string, apellidos: string): Obj => ({
  id,
  nombres,
  apellidos,
  tipoDocumento: 'CC',
  numeroDocumento: String(1000 + id),
  activo: true,
});

const contrato = (id: number, equipoId: number, jug: Obj): Obj => ({
  id,
  equipo: eq(equipoId, equipoId === 4 ? 'Once Caldas' : 'Deportes Pereira'),
  jugador: jug,
  fechaInicio: '2026-01-01',
  fechaFin: '2027-12-31',
  fechaRetiro: null,
  activo: true,
});

const J7 = jugador(7, 'Juan', 'Pérez');
const J11 = jugador(11, 'Luis', 'Gómez');
const J99 = jugador(99, 'Sin', 'Contrato');
const J55 = jugador(55, 'Otro', 'Equipo');

interface Escenario {
  servicio: SeguimientoService;
  posiciones: ReturnType<typeof crearRepo>;
  pelotas: ReturnType<typeof crearRepo>;
  partidos: ReturnType<typeof crearRepo>;
  gateway: { emitirPosiciones: jest.Mock };
  config: { get: jest.Mock };
  dataSource: { transaction: jest.Mock };
}

async function montar(
  opciones: {
    estado?: EstadoPartido | null; // null = el partido no existe
    claveConfigurada?: string | undefined;
    pelotaExistente?: boolean;
    posiciones?: Obj[];
  } = {},
): Promise<Escenario> {
  const estado =
    opciones.estado === undefined ? EstadoPartido.EN_JUEGO : opciones.estado;
  const claveConfigurada =
    'claveConfigurada' in opciones ? opciones.claveConfigurada : CLAVE;

  const partidos = crearRepo(Partido, estado ? [crearPartido(estado)] : []);
  const jugadores = crearRepo(Jugador, [J7, J11, J99, J55]);
  const contratos = crearRepo(EquipoJugador, [
    contrato(1, 4, J7),
    contrato(2, 9, J11),
    contrato(3, 77, J55), // contrato con un equipo que NO juega este partido
  ]);
  const pelotas = crearRepo(
    Pelota,
    opciones.pelotaExistente
      ? [
          {
            id: 3,
            partido: { id: PARTIDO_ID },
            descripcion: 'Balón oficial',
            fechaCreacion: new Date(),
          },
        ]
      : [],
  );
  const posiciones = crearRepo(PosicionEspacial, opciones.posiciones ?? []);

  const porClase = new Map<unknown, ReturnType<typeof crearRepo>>([
    [Partido, partidos],
    [Jugador, jugadores],
    [EquipoJugador, contratos],
    [Pelota, pelotas],
    [PosicionEspacial, posiciones],
  ]);
  const repoDe = (arg: unknown) => {
    if (typeof arg === 'function') return porClase.get(arg)!;
    if (arg instanceof PosicionEspacial || (arg as Obj)?.tipo)
      return posiciones;
    if (arg instanceof Pelota) return pelotas;
    return pelotas;
  };
  const manager = {
    getRepository: jest.fn((e: unknown) => porClase.get(e)),
    save: jest.fn((a: unknown, b?: unknown) =>
      repoDe(typeof a === 'function' ? a : (Array.isArray(a) ? a[0] : a)).save(
        (typeof a === 'function' ? b : a) as Obj,
      ),
    ),
    create: jest.fn((e: new () => object, d?: Obj) =>
      porClase.get(e)!.create(d),
    ),
    find: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.find(o)),
    findBy: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.findBy(o)),
    findOne: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.findOne(o)),
    findOneBy: jest.fn((e: unknown, o?: Obj) =>
      porClase.get(e)!.findOneBy(o),
    ),
    exists: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.exists(o)),
    existsBy: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.existsBy(o)),
    count: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.count(o)),
    countBy: jest.fn((e: unknown, o?: Obj) => porClase.get(e)!.countBy(o)),
  };
  const dataSource = {
    transaction: jest.fn((...args: unknown[]) =>
      (args[args.length - 1] as (m: unknown) => unknown)(manager),
    ),
  };
  const gateway = { emitirPosiciones: jest.fn() };
  const config = {
    get: jest.fn((k: string) =>
      k === 'SIMULADOR_API_KEY' ? claveConfigurada : undefined,
    ),
  };

  // Fake del repositorio SQL: calcula en memoria lo mismo que
  // "SELECT MAX(id) ... WHERE partido_id = ? GROUP BY tipo, jugador_id".
  const posicionSql = {
    idsUltimasPosiciones: jest.fn((partidoId: number) => {
      const maxPorGrupo = new Map<string, number>();
      for (const f of posiciones.filas) {
        if ((f.partido?.id ?? f.partidoId) !== partidoId) continue;
        const grupo = `${f.tipo}|${f.jugador?.id ?? f.jugadorId ?? 'null'}`;
        const actual = maxPorGrupo.get(grupo);
        if (actual === undefined || f.id > actual) maxPorGrupo.set(grupo, f.id);
      }
      return Promise.resolve([...maxPorGrupo.values()]);
    }),
  };

  const modulo = await Test.createTestingModule({
    providers: [
      SeguimientoService,
      { provide: PosicionRepository, useValue: posicionSql },
      { provide: getRepositoryToken(Partido), useValue: partidos },
      { provide: getRepositoryToken(Jugador), useValue: jugadores },
      { provide: getRepositoryToken(EquipoJugador), useValue: contratos },
      { provide: getRepositoryToken(Pelota), useValue: pelotas },
      { provide: getRepositoryToken(PosicionEspacial), useValue: posiciones },
      { provide: DataSource, useValue: dataSource },
      { provide: ConfigService, useValue: config },
      { provide: SeguimientoGateway, useValue: gateway },
    ],
  }).compile();

  return {
    servicio: modulo.get(SeguimientoService),
    posiciones,
    pelotas,
    partidos,
    gateway,
    config,
    dataSource,
  };
}

type Dto = Parameters<SeguimientoService['registrarPosiciones']>[2];
const dto = (posiciones: Obj[]) => ({ posiciones }) as unknown as Dto;
const J = (jugadorId: number, x = 35.5, y = 60.2) => ({
  tipo: TipoPosicion.JUGADOR,
  jugadorId,
  x,
  y,
});
const PELOTA = (x = 50, y = 48.7) => ({ tipo: TipoPosicion.PELOTA, x, y });

async function esperarError(promesa: Promise<unknown>, caso: ErrorCase) {
  const error = await promesa.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApplicationException);
  expect((error as ApplicationException).errorCase).toBe(caso);
}

// ---------- pruebas del service ----------
describe('SeguimientoService.registrarPosiciones (17.4 y 15.6)', () => {
  it('lanza UNAUTHORIZED si la clave es incorrecta (y no guarda ni emite)', async () => {
    const e = await montar();
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, 'otra-clave', dto([J(7)])),
      ErrorCase.UNAUTHORIZED,
    );
    expect(e.posiciones.filas).toHaveLength(0);
    expect(e.gateway.emitirPosiciones).not.toHaveBeenCalled();
  });

  it('lanza UNAUTHORIZED si la clave es exacta salvo un espacio al final', async () => {
    const e = await montar();
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE + ' ', dto([J(7)])),
      ErrorCase.UNAUTHORIZED,
    );
  });

  it('lanza UNAUTHORIZED si no llega la clave (undefined)', async () => {
    const e = await montar();
    await esperarError(
      e.servicio.registrarPosiciones(
        PARTIDO_ID,
        undefined as unknown as string,
        dto([J(7)]),
      ),
      ErrorCase.UNAUTHORIZED,
    );
  });

  it('lanza UNAUTHORIZED si SIMULADOR_API_KEY no esta configurada, aunque la clave tampoco llegue (undefined === undefined)', async () => {
    const e = await montar({ claveConfigurada: undefined });
    await esperarError(
      e.servicio.registrarPosiciones(
        PARTIDO_ID,
        undefined as unknown as string,
        dto([J(7)]),
      ),
      ErrorCase.UNAUTHORIZED,
    );
  });

  it('lanza UNAUTHORIZED si SIMULADOR_API_KEY esta vacia y llega clave vacia', async () => {
    const e = await montar({ claveConfigurada: '' });
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, '', dto([J(7)])),
      ErrorCase.UNAUTHORIZED,
    );
  });

  it('lanza NOT_FOUND si el partido no existe', async () => {
    const e = await montar({ estado: null });
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([J(7)])),
      ErrorCase.NOT_FOUND,
    );
  });

  it.each([
    EstadoPartido.PROGRAMADO,
    EstadoPartido.FINALIZADO,
    EstadoPartido.CANCELADO,
  ])('lanza INVALID_OPERATION si el partido esta %s (solo EN_JUEGO)', async (estado) => {
    const e = await montar({ estado });
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([J(7)])),
      ErrorCase.INVALID_OPERATION,
    );
    expect(e.posiciones.filas).toHaveLength(0);
  });

  it('lanza INVALID_OPERATION si el jugador no tiene contrato activo con ningun equipo', async () => {
    const e = await montar();
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([J(99)])),
      ErrorCase.INVALID_OPERATION,
    );
  });

  it('lanza INVALID_OPERATION si el jugador tiene contrato con un equipo que no es ni local ni visitante', async () => {
    const e = await montar();
    await esperarError(
      e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([J(55)])),
      ErrorCase.INVALID_OPERATION,
    );
  });

  it('es todo o nada: si una posicion es invalida no se guarda ninguna ni se emite', async () => {
    const e = await montar();
    await esperarError(
      e.servicio.registrarPosiciones(
        PARTIDO_ID,
        CLAVE,
        dto([J(7), PELOTA(), J(99)]),
      ),
      ErrorCase.INVALID_OPERATION,
    );
    expect(e.posiciones.filas).toHaveLength(0);
    expect(e.gateway.emitirPosiciones).not.toHaveBeenCalled();
  });

  it('guarda el fotograma y devuelve una PosicionResponse por posicion con x/y numericos y equipoId', async () => {
    const e = await montar();
    const res = await e.servicio.registrarPosiciones(
      PARTIDO_ID,
      CLAVE,
      dto([J(7, 35.5, 60.2), J(11, 70, 20.25), PELOTA(50, 48.7)]),
    );
    expect(e.posiciones.filas).toHaveLength(3);
    expect(res).toHaveLength(3);
    for (const p of res as Obj[]) {
      expect(typeof p.x).toBe('number');
      expect(typeof p.y).toBe('number');
      expect(p.partidoId).toBe(PARTIDO_ID);
    }
    const r7 = (res as Obj[]).find((p) => p.jugadorId === 7)!;
    expect(r7).toMatchObject({ tipo: 'JUGADOR', equipoId: 4, x: 35.5, y: 60.2 });
    const r11 = (res as Obj[]).find((p) => p.jugadorId === 11)!;
    expect(r11).toMatchObject({ tipo: 'JUGADOR', equipoId: 9, x: 70, y: 20.25 });
    const rp = (res as Obj[]).find((p) => p.tipo === 'PELOTA')!;
    expect(rp).toMatchObject({ x: 50, y: 48.7 });
  });

  it('usa una transaccion (dataSource.transaction) para guardar el fotograma', async () => {
    const e = await montar();
    await e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([J(7)]));
    expect(e.dataSource.transaction).toHaveBeenCalled();
  });

  it('despues de guardar llama a gateway.emitirPosiciones(partidoId, respuestas) con las mismas respuestas devueltas', async () => {
    const e = await montar();
    const res = await e.servicio.registrarPosiciones(
      PARTIDO_ID,
      CLAVE,
      dto([J(7), PELOTA()]),
    );
    expect(e.gateway.emitirPosiciones).toHaveBeenCalledTimes(1);
    const [partidoId, emitido] = e.gateway.emitirPosiciones.mock.calls[0];
    expect(partidoId).toBe(PARTIDO_ID);
    expect(emitido).toEqual(res);
    expect(emitido).toHaveLength(2);
    for (const p of emitido) {
      expect(typeof p.x).toBe('number');
      expect(typeof p.y).toBe('number');
    }
  });

  it('crea la pelota del partido la primera vez que llega una posicion PELOTA', async () => {
    const e = await montar();
    await e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([PELOTA()]));
    expect(e.pelotas.filas).toHaveLength(1);
    expect(e.pelotas.filas[0].partido?.id ?? e.pelotas.filas[0].partidoId).toBe(
      PARTIDO_ID,
    );
    const guardada = e.posiciones.filas[0];
    expect(guardada.pelota?.id).toBe(e.pelotas.filas[0].id);
  });

  it('NO crea otra pelota si el partido ya tiene una (una pelota por partido) y la reutiliza', async () => {
    const e = await montar({ pelotaExistente: true });
    await e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([PELOTA()]));
    await e.servicio.registrarPosiciones(
      PARTIDO_ID,
      CLAVE,
      dto([PELOTA(51, 49)]),
    );
    expect(e.pelotas.filas).toHaveLength(1);
    expect(e.posiciones.filas).toHaveLength(2);
    for (const p of e.posiciones.filas) expect(p.pelota?.id).toBe(3);
  });

  it('crea la pelota una sola vez aunque lleguen varios fotogramas seguidos', async () => {
    const e = await montar();
    await e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([PELOTA()]));
    await e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([PELOTA()]));
    expect(e.pelotas.filas).toHaveLength(1);
  });

  it('NO crea pelota si el fotograma solo trae jugadores', async () => {
    const e = await montar();
    await e.servicio.registrarPosiciones(PARTIDO_ID, CLAVE, dto([J(7)]));
    expect(e.pelotas.filas).toHaveLength(0);
  });
});

describe('SeguimientoService.asignarPelota (17.4: PUT /partidos/{id}/pelota)', () => {
  it('lanza NOT_FOUND si el partido no existe', async () => {
    const e = await montar({ estado: null });
    await esperarError(
      e.servicio.asignarPelota(PARTIDO_ID, { descripcion: 'Balón' } as never),
      ErrorCase.NOT_FOUND,
    );
  });

  it('crea la pelota con la descripcion si el partido aun no tiene', async () => {
    const e = await montar();
    await e.servicio.asignarPelota(PARTIDO_ID, {
      descripcion: 'Balón oficial Golty',
    } as never);
    expect(e.pelotas.filas).toHaveLength(1);
    expect(e.pelotas.filas[0].descripcion).toBe('Balón oficial Golty');
  });

  it('si ya tiene pelota, la actualiza y no crea una segunda (UNIQUE partido_id)', async () => {
    const e = await montar({ pelotaExistente: true });
    await e.servicio.asignarPelota(PARTIDO_ID, {
      descripcion: 'Balón nuevo',
    } as never);
    expect(e.pelotas.filas).toHaveLength(1);
    expect(e.pelotas.filas[0].descripcion).toBe('Balón nuevo');
    expect(e.pelotas.filas[0].id).toBe(3);
  });
});

describe('SeguimientoService.obtenerPizarra (17.4)', () => {
  const t = (seg: number) => new Date(2026, 11, 5, 16, 5, seg);
  const filasPosiciones = (): Obj[] => [
    // Desordenadas a proposito: el service no debe confiar en el orden de llegada.
    {
      id: 503,
      partido: { id: PARTIDO_ID },
      tipo: 'JUGADOR',
      jugador: { id: 7 },
      pelota: null,
      x: '12.00',
      y: '13.00',
      registradaEn: t(30),
    },
    {
      id: 501,
      partido: { id: PARTIDO_ID },
      tipo: 'JUGADOR',
      jugador: { id: 7 },
      pelota: null,
      x: '10.00',
      y: '10.00',
      registradaEn: t(10),
    },
    {
      id: 505,
      partido: { id: PARTIDO_ID },
      tipo: 'PELOTA',
      jugador: null,
      pelota: { id: 3 },
      x: '55.50',
      y: '44.40',
      registradaEn: t(31),
    },
    {
      id: 502,
      partido: { id: PARTIDO_ID },
      tipo: 'JUGADOR',
      jugador: { id: 7 },
      pelota: null,
      x: '11.00',
      y: '11.00',
      registradaEn: t(20),
    },
    {
      id: 504,
      partido: { id: PARTIDO_ID },
      tipo: 'PELOTA',
      jugador: null,
      pelota: { id: 3 },
      x: '50.00',
      y: '50.00',
      registradaEn: t(5),
    },
    {
      id: 506,
      partido: { id: PARTIDO_ID },
      tipo: 'JUGADOR',
      jugador: { id: 11 },
      pelota: null,
      x: '80.00',
      y: '70.00',
      registradaEn: t(25),
    },
  ];

  it('lanza NOT_FOUND si el partido no existe', async () => {
    const e = await montar({ estado: null });
    await esperarError(e.servicio.obtenerPizarra(PARTIDO_ID), ErrorCase.NOT_FOUND);
  });

  it('ultimasPosiciones trae UNA por jugador y UNA para la pelota, la mas reciente de cada una', async () => {
    const e = await montar({
      pelotaExistente: true,
      posiciones: filasPosiciones(),
    });
    const pizarra = (await e.servicio.obtenerPizarra(PARTIDO_ID)) as Obj;
    const ultimas = pizarra.ultimasPosiciones as Obj[];
    expect(ultimas).toHaveLength(3); // jugador 7, jugador 11 y pelota

    const de7 = ultimas.filter((p) => p.jugadorId === 7);
    expect(de7).toHaveLength(1);
    expect(de7[0]).toMatchObject({ x: 12, y: 13 });

    const de11 = ultimas.filter((p) => p.jugadorId === 11);
    expect(de11).toHaveLength(1);
    expect(de11[0]).toMatchObject({ x: 80, y: 70 });

    const pelotas = ultimas.filter((p) => p.tipo === 'PELOTA');
    expect(pelotas).toHaveLength(1);
    expect(pelotas[0]).toMatchObject({ x: 55.5, y: 44.4 });
    for (const p of ultimas) {
      expect(typeof p.x).toBe('number');
      expect(typeof p.y).toBe('number');
    }
  });

  it('devuelve los equipos con sus jugadores (contrato activo), el deporte y la pelota', async () => {
    const e = await montar({
      pelotaExistente: true,
      posiciones: filasPosiciones(),
    });
    const pizarra = (await e.servicio.obtenerPizarra(PARTIDO_ID)) as Obj;
    expect(pizarra.deporte).toMatchObject({ id: 1, nombre: 'Fútbol' });
    expect(pizarra.equipoLocal).toMatchObject({ id: 4, nombre: 'Once Caldas' });
    expect(pizarra.equipoVisitante).toMatchObject({ id: 9 });
    expect(
      (pizarra.equipoLocal.jugadores as Obj[]).map((j) => j.id),
    ).toEqual([7]);
    expect(
      (pizarra.equipoLocal.jugadores as Obj[])[0].nombreCompleto,
    ).toBe('Juan Pérez');
    expect(
      (pizarra.equipoVisitante.jugadores as Obj[]).map((j) => j.id),
    ).toEqual([11]);
    expect(pizarra.pelota).toMatchObject({ id: 3, descripcion: 'Balón oficial' });
  });

  it('sin posiciones registradas devuelve ultimasPosiciones vacio (no falla)', async () => {
    const e = await montar();
    const pizarra = (await e.servicio.obtenerPizarra(PARTIDO_ID)) as Obj;
    expect(pizarra.ultimasPosiciones).toEqual([]);
  });
});

describe('SeguimientoService.listarPosiciones (17.4: historial)', () => {
  const t = (seg: number) => new Date(2026, 11, 5, 16, 5, seg);
  const fila = (id: number, seg: number): Obj => ({
    id,
    partido: { id: PARTIDO_ID },
    tipo: 'JUGADOR',
    jugador: { id: 7 },
    pelota: null,
    x: '10.00',
    y: '20.00',
    registradaEn: t(seg),
  });

  it('lanza NOT_FOUND si el partido no existe', async () => {
    const e = await montar({ estado: null });
    await esperarError(
      e.servicio.listarPosiciones(PARTIDO_ID, {} as never),
      ErrorCase.NOT_FOUND,
    );
  });

  it('sin filtro devuelve todo el historial con registradaEn en formato ISO local sin zona', async () => {
    const e = await montar({ posiciones: [fila(1, 0), fila(2, 5), fila(3, 10)] });
    const res = (await e.servicio.listarPosiciones(
      PARTIDO_ID,
      {} as never,
    )) as Obj[];
    expect(res).toHaveLength(3);
    expect(res.map((p) => p.registradaEn)).toContain('2026-12-05T16:05:05');
  });

  it('con desde devuelve solo las posiciones posteriores a ese instante', async () => {
    const e = await montar({ posiciones: [fila(1, 0), fila(2, 5), fila(3, 10)] });
    const res = (await e.servicio.listarPosiciones(PARTIDO_ID, {
      desde: '2026-12-05T16:05:03',
    } as never)) as Obj[];
    expect(res.map((p) => p.id).sort((a, b) => a - b)).toEqual([2, 3]);
  });

  it('no mezcla posiciones de otro partido', async () => {
    const ajena = { ...fila(9, 5), partido: { id: 999 } };
    const e = await montar({ posiciones: [fila(1, 0), ajena] });
    const res = (await e.servicio.listarPosiciones(
      PARTIDO_ID,
      {} as never,
    )) as Obj[];
    expect(res.map((p) => p.id)).toEqual([1]);
  });
});

describe('SeguimientoService.validarPartidoParaSeguimiento (18.1)', () => {
  it('lanza NOT_FOUND si el partido no existe', async () => {
    const e = await montar({ estado: null });
    await esperarError(
      e.servicio.validarPartidoParaSeguimiento(PARTIDO_ID),
      ErrorCase.NOT_FOUND,
    );
  });

  it.each([
    EstadoPartido.PROGRAMADO,
    EstadoPartido.FINALIZADO,
    EstadoPartido.CANCELADO,
  ])('lanza INVALID_OPERATION si el partido esta %s (no EN_JUEGO)', async (estado) => {
    const e = await montar({ estado });
    await esperarError(
      e.servicio.validarPartidoParaSeguimiento(PARTIDO_ID),
      ErrorCase.INVALID_OPERATION,
    );
  });

  it('no lanza nada si el partido esta EN_JUEGO', async () => {
    const e = await montar({ estado: EstadoPartido.EN_JUEGO });
    await expect(
      e.servicio.validarPartidoParaSeguimiento(PARTIDO_ID),
    ).resolves.not.toThrow();
  });
});

// ---------- gateway ----------
describe('SeguimientoGateway (18.1)', () => {
  async function montarGateway(validar: jest.Mock) {
    const modulo = await Test.createTestingModule({
      providers: [
        SeguimientoGateway,
        {
          provide: SeguimientoService,
          useValue: { validarPartidoParaSeguimiento: validar },
        },
      ],
    }).compile();
    return modulo.get(SeguimientoGateway);
  }

  // Busca el metodo decorado con @SubscribeMessage(evento) y arma sus argumentos segun
  // los decoradores de parametro (@ConnectedSocket / @MessageBody), sin importar su orden.
  function invocar(
    gw: SeguimientoGateway,
    evento: string,
    cliente: Obj,
    payload: Obj,
  ) {
    const proto = Object.getPrototypeOf(gw) as Obj;
    const nombre = Object.getOwnPropertyNames(proto).find(
      (n) =>
        n !== 'constructor' &&
        typeof proto[n] === 'function' &&
        Reflect.getMetadata('message', proto[n]) === evento,
    );
    expect(nombre).toBeDefined();
    const args: unknown[] = [];
    const meta: Obj =
      Reflect.getMetadata('__routeArguments__', gw.constructor, nombre!) ?? {};
    for (const clave of Object.keys(meta)) {
      const [tipo, indice] = clave.split(':').map(Number);
      args[meta[clave].index ?? indice] = tipo === 0 ? cliente : payload;
    }
    if (Object.keys(meta).length === 0) args.push(cliente, payload);
    return (proto[nombre!] as (...a: unknown[]) => unknown).apply(gw, args);
  }

  const crearCliente = () => ({
    id: 'sock-1',
    join: jest.fn(),
    leave: jest.fn(),
    emit: jest.fn(),
  });

  it('emitirPosiciones emite "posicion_actualizada" a la sala partido:{id} con el fotograma completo', async () => {
    const gw = await montarGateway(jest.fn());
    const emit = jest.fn();
    const to = jest.fn().mockReturnValue({ emit });
    (gw as Obj).server = { to };
    const fotograma = [{ id: 1, tipo: 'PELOTA', x: 1, y: 2 }];
    gw.emitirPosiciones(PARTIDO_ID, fotograma as never);
    expect(to).toHaveBeenCalledWith(`partido:${PARTIDO_ID}`);
    expect(emit).toHaveBeenCalledWith('posicion_actualizada', fotograma);
  });

  it('emitirPosiciones usa la sala del partido indicado, no otra', async () => {
    const gw = await montarGateway(jest.fn());
    const to = jest.fn().mockReturnValue({ emit: jest.fn() });
    (gw as Obj).server = { to };
    gw.emitirPosiciones(31, [] as never);
    expect(to).toHaveBeenCalledWith('partido:31');
    expect(to).not.toHaveBeenCalledWith('partido:20');
  });

  it('unirse_partido mete el socket a la sala partido:{id} si el partido esta EN_JUEGO', async () => {
    const gw = await montarGateway(jest.fn().mockResolvedValue(undefined));
    const cliente = crearCliente();
    await invocar(gw, 'unirse_partido', cliente, { partidoId: PARTIDO_ID });
    expect(cliente.join).toHaveBeenCalledWith(`partido:${PARTIDO_ID}`);
    expect(cliente.emit).not.toHaveBeenCalledWith(
      'error_seguimiento',
      expect.anything(),
    );
  });

  it('unirse_partido emite error_seguimiento {mensaje} y NO une al socket si el partido no es valido', async () => {
    const validar = jest
      .fn()
      .mockRejectedValue(
        new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'El partido no está EN_JUEGO',
        ),
      );
    const gw = await montarGateway(validar);
    const cliente = crearCliente();
    await invocar(gw, 'unirse_partido', cliente, { partidoId: PARTIDO_ID });
    expect(cliente.join).not.toHaveBeenCalled();
    expect(cliente.emit).toHaveBeenCalledWith('error_seguimiento', {
      mensaje: expect.any(String),
    });
  });

  it('salir_partido saca al socket de la sala partido:{id}', async () => {
    const gw = await montarGateway(jest.fn());
    const cliente = crearCliente();
    await invocar(gw, 'salir_partido', cliente, { partidoId: PARTIDO_ID });
    expect(cliente.leave).toHaveBeenCalledWith(`partido:${PARTIDO_ID}`);
  });
});

// ---------- controller ----------
describe('PartidoController: ruta GET partidos/en-juego (17.5)', () => {
  const proto = PartidoController.prototype as unknown as Obj;
  const metodos = Object.getOwnPropertyNames(proto).filter(
    (n) => n !== 'constructor' && typeof proto[n] === 'function',
  );
  const indiceDe = (ruta: string) =>
    metodos.findIndex(
      (n) => Reflect.getMetadata(PATH_METADATA, proto[n]) === ruta,
    );

  it('existe un metodo GET con la ruta partidos/en-juego', () => {
    expect(indiceDe('partidos/en-juego')).toBeGreaterThanOrEqual(0);
  });

  it('partidos/en-juego se declara ANTES de partidos/:id (si no, Nest toma "en-juego" como :id)', () => {
    const enJuego = indiceDe('partidos/en-juego');
    const porId = indiceDe('partidos/:id');
    expect(porId).toBeGreaterThanOrEqual(0);
    expect(enJuego).toBeGreaterThanOrEqual(0);
    expect(enJuego).toBeLessThan(porId);
  });
});
