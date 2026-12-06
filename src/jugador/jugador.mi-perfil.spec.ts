import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { CrearJugadorDto } from './dto/crear-jugador.dto';
import { JugadorService } from './jugador.service';

// Pruebas desde el contrato: ACUERDOS 17.6 (POST /api/jugadores/mi-perfil), 15.1 (usuario_id) y 14.4 (usuario del token).
// Repo "fake" en memoria: no depende de QUÉ método de TypeORM use el service (findOne/findOneBy/find/findBy/exists/existsBy/save).

type Fila = {
  id: number;
  tipoDocumento: string;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  email: string | null;
  telefono: string | null;
  usuarioId: number | null;
  activo: boolean;
  fechaCreacion: Date;
};

const jugador = (id: number, extra: Partial<Fila> = {}): Fila => ({
  id,
  tipoDocumento: 'CC',
  numeroDocumento: '1000',
  nombres: 'Dairo',
  apellidos: 'Moreno',
  fechaNacimiento: '1995-03-10',
  email: null,
  telefono: null,
  usuarioId: null,
  activo: true,
  fechaCreacion: new Date(2026, 10, 1, 10, 0, 0),
  ...extra,
});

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
    if (t === 'isNull') return actual === null || actual === undefined;
    if (t === 'in') return (esperado.value as unknown[]).includes(actual);
    return true;
  }
  if (typeof esperado === 'string' && typeof actual === 'string') {
    return actual.trim().toLowerCase() === esperado.trim().toLowerCase();
  }
  if (esperado === null) return actual === null || actual === undefined;
  return actual === esperado;
}

function coincide(
  fila: Record<string, unknown>,
  where: Record<string, unknown> | undefined,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(
    ([campo, esperado]) =>
      esperado === undefined || coincideValor(fila[campo], esperado),
  );
}

function filtrar(tabla: Fila[], arg: unknown): Fila[] {
  const a = arg as { where?: unknown } | undefined;
  const w = (a && typeof a === 'object' && 'where' in a ? a.where : arg) as
    | Record<string, unknown>
    | Record<string, unknown>[]
    | undefined;
  const lista = Array.isArray(w) ? w : [w];
  return tabla.filter((f) =>
    lista.some((x) => coincide(f as unknown as Record<string, unknown>, x)),
  );
}

function crearRepoJugadores(inicial: Fila[]) {
  const tabla = inicial.map((j) => ({ ...j }));
  let siguienteId = 100;
  const f = (o?: unknown) => filtrar(tabla, o);
  return {
    findOne: jest.fn((o: unknown) => Promise.resolve(f(o)[0] ?? null)),
    findOneBy: jest.fn((o: unknown) => Promise.resolve(f(o)[0] ?? null)),
    find: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    findBy: jest.fn((o?: unknown) => Promise.resolve(f(o))),
    exists: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    existsBy: jest.fn((o?: unknown) => Promise.resolve(f(o).length > 0)),
    create: jest.fn((d: object) => ({ ...d })),
    merge: jest.fn((e: object, ...d: object[]) => Object.assign(e, ...d)),
    // Como TypeORM: completa id, activo y fechaCreacion EN la misma entidad; con id existente = UPDATE.
    save: jest.fn((e: Partial<Fila>) => {
      if (!e.id) e.id = siguienteId++;
      e.activo = e.activo ?? true;
      e.fechaCreacion = e.fechaCreacion ?? new Date(2026, 11, 5, 10, 0, 0);
      e.usuarioId = e.usuarioId ?? null;
      const i = tabla.findIndex((x) => x.id === e.id);
      if (i >= 0) tabla[i] = { ...(e as Fila) };
      else tabla.push({ ...(e as Fila) });
      return Promise.resolve(e);
    }),
    _tabla: () => tabla,
  };
}

function armar(inicial: Fila[]) {
  const repo = crearRepoJugadores(inicial);
  // new con el mismo orden del constructor: Jugador, EquipoJugador, HabilidadJugador, Anotacion.
  const service = new JugadorService(
    repo as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, repo };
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

const dto = (extra: Record<string, unknown> = {}) =>
  ({
    tipoDocumento: 'CC',
    numeroDocumento: '1053000000',
    nombres: 'Dairo',
    apellidos: 'Moreno',
    fechaNacimiento: '1995-03-10',
    telefono: '3001234567',
    ...extra,
  }) as unknown as CrearJugadorDto;

const usuario: UsuarioToken = { id: 15, correo: 'dairo@gmail.com' };

describe('JugadorService.crearMiPerfil (reglas del contrato 17.6)', () => {
  it('lanza UNAUTHORIZED si no hay usuario en el token y no guarda nada', async () => {
    const { service, repo } = armar([]);
    const e = await errorDe(service.crearMiPerfil(undefined, dto()));
    expect(e.errorCase).toBe(ErrorCase.UNAUTHORIZED);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('lanza ALREADY_EXISTS si el usuario ya tiene perfil de jugador (aunque mande otro documento)', async () => {
    const { service, repo } = armar([
      jugador(7, { numeroDocumento: '555', usuarioId: 15 }),
    ]);
    const e = await errorDe(
      service.crearMiPerfil(usuario, dto({ numeroDocumento: '1053000000' })),
    );
    expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo._tabla()).toHaveLength(1);
  });

  it('crea el jugador con usuarioId del token y email del token (ignora el email del body)', async () => {
    const { service, repo } = armar([]);
    const res = await service.crearMiPerfil(
      usuario,
      dto({ email: 'otro@correo.com' }),
    );
    expect(res.usuarioId).toBe(15);
    expect(res.email).toBe('dairo@gmail.com');
    expect(res.numeroDocumento).toBe('1053000000');
    expect(res.id).toBeGreaterThan(0);
    const guardado = repo._tabla()[0];
    expect(guardado.usuarioId).toBe(15);
    expect(guardado.email).toBe('dairo@gmail.com');
  });

  it('crea con el email del token también cuando el body no trae email', async () => {
    const { service } = armar([]);
    const res = await service.crearMiPerfil(usuario, dto());
    expect(res.email).toBe('dairo@gmail.com');
    expect(res.usuarioId).toBe(15);
  });

  it('el jugador creado queda activo y la respuesta trae el contrato de JugadorResponse', async () => {
    const { service } = armar([]);
    const res = await service.crearMiPerfil(usuario, dto());
    expect(res).toMatchObject({
      tipoDocumento: 'CC',
      nombres: 'Dairo',
      apellidos: 'Moreno',
      nombreCompleto: 'Dairo Moreno',
      activo: true,
      usuarioId: 15,
    });
  });

  it('enlaza: si el documento existe con usuarioId null, conserva el id y no crea otro', async () => {
    const { service, repo } = armar([
      jugador(7, { numeroDocumento: '1053000000', email: 'viejo@x.com' }),
    ]);
    const res = await service.crearMiPerfil(usuario, dto());
    expect(res.id).toBe(7);
    expect(res.usuarioId).toBe(15);
    expect(res.email).toBe('dairo@gmail.com');
    const tabla = repo._tabla();
    expect(tabla).toHaveLength(1);
    expect(tabla[0].id).toBe(7);
    expect(tabla[0].usuarioId).toBe(15);
    expect(tabla[0].email).toBe('dairo@gmail.com');
  });

  it('enlazar no crea una fila nueva: el save recibe el id existente', async () => {
    const { service, repo } = armar([
      jugador(7, { numeroDocumento: '1053000000' }),
    ]);
    await service.crearMiPerfil(usuario, dto());
    for (const [arg] of repo.save.mock.calls) {
      expect((arg as { id?: number }).id).toBe(7);
    }
  });

  it('lanza ALREADY_EXISTS si el documento ya pertenece a OTRO usuario', async () => {
    const { service, repo } = armar([
      jugador(7, { numeroDocumento: '1053000000', usuarioId: 99 }),
    ]);
    const e = await errorDe(service.crearMiPerfil(usuario, dto()));
    expect(e.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
    expect(repo._tabla()[0].usuarioId).toBe(99);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('la pareja tipo + número manda: mismo número con OTRO tipo de documento es otra persona', async () => {
    const { service, repo } = armar([
      jugador(7, {
        tipoDocumento: 'TI',
        numeroDocumento: '1053000000',
        usuarioId: 99,
      }),
    ]);
    const res = await service.crearMiPerfil(usuario, dto());
    expect(res.id).not.toBe(7);
    expect(res.usuarioId).toBe(15);
    expect(repo._tabla()).toHaveLength(2);
  });

  it('lanza el mismo error que crear si la fecha de nacimiento es futura', async () => {
    const { service, repo } = armar([]);
    const normal = await errorDe(
      armar([]).service.crear(dto({ fechaNacimiento: '2999-01-01' })),
    );
    const e = await errorDe(
      service.crearMiPerfil(usuario, dto({ fechaNacimiento: '2999-01-01' })),
    );
    expect(e.errorCase).toBe(normal.errorCase);
    expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('la fecha futura también se rechaza al enlazar un jugador existente', async () => {
    const { service, repo } = armar([
      jugador(7, { numeroDocumento: '1053000000' }),
    ]);
    const e = await errorDe(
      service.crearMiPerfil(usuario, dto({ fechaNacimiento: '2999-01-01' })),
    );
    expect(e.errorCase).toBe(ErrorCase.INVALID_OPERATION);
    expect(repo._tabla()[0].usuarioId).toBeNull();
  });
});
