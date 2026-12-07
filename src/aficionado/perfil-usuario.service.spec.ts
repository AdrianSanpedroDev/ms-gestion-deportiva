import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { TipoDocumento } from '../jugador/entities/tipo-documento.enum';
import type { Jugador } from '../jugador/entities/jugador.entity';
import type { GuardarHinchaDto } from './dto/guardar-hincha.dto';
import type { Aficionado } from './entities/aficionado.entity';
import { PerfilUsuarioService } from './perfil-usuario.service';

async function errorDe(
  promesa: Promise<unknown>,
): Promise<ApplicationException> {
  try {
    await promesa;
  } catch (error) {
    expect(error).toBeInstanceOf(ApplicationException);
    return error as ApplicationException;
  }
  throw new Error('Se esperaba ApplicationException y no se lanzó');
}

const usuarioToken: UsuarioToken = {
  id: 15,
  correo: 'dairo@gmail.com',
};

const crearAficionado = (extra: Partial<Aficionado> = {}): Aficionado => ({
  id: 3,
  usuarioId: 15,
  correo: 'dairo@gmail.com',
  nombre: 'Dairo Moreno',
  telefono: '3001234567',
  activo: true,
  fechaCreacion: new Date(2026, 11, 5, 10, 30, 0),
  ...extra,
});

const crearJugador = (extra: Partial<Jugador> = {}): Jugador => ({
  id: 7,
  tipoDocumento: TipoDocumento.CC,
  numeroDocumento: '1053000000',
  nombres: 'Dairo',
  apellidos: 'Moreno',
  fechaNacimiento: '1985-09-16',
  email: 'dairo@gmail.com',
  telefono: '3001234567',
  usuarioId: 15,
  activo: true,
  fechaCreacion: new Date(2026, 11, 1, 9, 0, 0),
  ...extra,
});

function armar() {
  const aficionadoRepository = {
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    create: jest.fn((data: Partial<Aficionado>) => ({ ...data })),
    save: jest.fn(),
  };
  const jugadorRepository = {
    findOneBy: jest.fn(),
  };

  const service = new PerfilUsuarioService(
    aficionadoRepository as never,
    jugadorRepository as never,
  );

  return { service, aficionadoRepository, jugadorRepository };
}

describe('PerfilUsuarioService', () => {
  describe('obtenerMisPerfiles', () => {
    it('lanza 401 UNAUTHORIZED si no hay usuario autenticado', async () => {
      const { service, aficionadoRepository, jugadorRepository } = armar();

      const error = await errorDe(service.obtenerMisPerfiles(undefined));

      expect(error.errorCase).toBe(ErrorCase.UNAUTHORIZED);
      expect(aficionadoRepository.findOneBy).not.toHaveBeenCalled();
      expect(jugadorRepository.findOneBy).not.toHaveBeenCalled();
    });

    it('caso Dairo Moreno: devuelve ambos perfiles (hincha y jugador) llenos', async () => {
      const { service, aficionadoRepository, jugadorRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      jugadorRepository.findOneBy.mockResolvedValue(crearJugador());

      const res = await service.obtenerMisPerfiles(usuarioToken);

      expect(aficionadoRepository.findOneBy).toHaveBeenCalledWith({
        usuarioId: 15,
      });
      expect(jugadorRepository.findOneBy).toHaveBeenCalledWith({
        usuarioId: 15,
      });
      expect(res).toEqual({
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        hincha: {
          id: 3,
          nombre: 'Dairo Moreno',
          telefono: '3001234567',
        },
        jugador: {
          id: 7,
          nombreCompleto: 'Dairo Moreno',
          tipoDocumento: 'CC',
          numeroDocumento: '1053000000',
        },
      });
    });

    it('devuelve solo perfil de hincha cuando no es jugador', async () => {
      const { service, aficionadoRepository, jugadorRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(
        crearAficionado({ telefono: null }),
      );
      jugadorRepository.findOneBy.mockResolvedValue(null);

      const res = await service.obtenerMisPerfiles(usuarioToken);

      expect(res).toEqual({
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        hincha: {
          id: 3,
          nombre: 'Dairo Moreno',
          telefono: null,
        },
        jugador: null,
      });
    });

    it('devuelve solo perfil de jugador cuando no es hincha', async () => {
      const { service, aficionadoRepository, jugadorRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(null);
      jugadorRepository.findOneBy.mockResolvedValue(crearJugador());

      const res = await service.obtenerMisPerfiles(usuarioToken);

      expect(res.hincha).toBeNull();
      expect(res.jugador).toEqual({
        id: 7,
        nombreCompleto: 'Dairo Moreno',
        tipoDocumento: 'CC',
        numeroDocumento: '1053000000',
      });
    });

    it('devuelve ambos perfiles en null cuando el usuario aún no completa ninguno', async () => {
      const { service, aficionadoRepository, jugadorRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(null);
      jugadorRepository.findOneBy.mockResolvedValue(null);

      const res = await service.obtenerMisPerfiles(usuarioToken);

      expect(res).toEqual({
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        hincha: null,
        jugador: null,
      });
    });
  });

  describe('crearPerfilHincha', () => {
    const dto: GuardarHinchaDto = {
      nombre: 'Dairo Moreno',
      telefono: '3001234567',
    };

    it('lanza 401 UNAUTHORIZED si no hay usuario autenticado', async () => {
      const { service, aficionadoRepository } = armar();

      const error = await errorDe(service.crearPerfilHincha(undefined, dto));

      expect(error.errorCase).toBe(ErrorCase.UNAUTHORIZED);
      expect(aficionadoRepository.save).not.toHaveBeenCalled();
    });

    it('crea y devuelve el perfil de hincha tomando usuarioId y correo del token', async () => {
      const { service, aficionadoRepository } = armar();
      aficionadoRepository.existsBy.mockResolvedValue(false);
      aficionadoRepository.save.mockResolvedValue(crearAficionado());

      const res = await service.crearPerfilHincha(usuarioToken, dto);

      expect(aficionadoRepository.existsBy).toHaveBeenCalledWith([
        { usuarioId: 15 },
        { correo: 'dairo@gmail.com' },
      ]);
      expect(aficionadoRepository.create).toHaveBeenCalledWith({
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        nombre: 'Dairo Moreno',
        telefono: '3001234567',
        activo: true,
      });
      expect(res).toEqual({
        id: 3,
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        nombre: 'Dairo Moreno',
        telefono: '3001234567',
        activo: true,
        fechaCreacion: '2026-12-05T10:30:00',
      });
    });

    it('guarda telefono como null si no viene en el DTO', async () => {
      const { service, aficionadoRepository } = armar();
      aficionadoRepository.existsBy.mockResolvedValue(false);
      aficionadoRepository.save.mockResolvedValue(
        crearAficionado({ telefono: null }),
      );

      const res = await service.crearPerfilHincha(usuarioToken, {
        nombre: 'Dairo Moreno',
      });

      expect(aficionadoRepository.create).toHaveBeenCalledWith({
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        nombre: 'Dairo Moreno',
        telefono: null,
        activo: true,
      });
      expect(res.telefono).toBeNull();
    });

    it('lanza 409 ALREADY_EXISTS si el usuario o correo ya tienen perfil de hincha', async () => {
      const { service, aficionadoRepository } = armar();
      aficionadoRepository.existsBy.mockResolvedValue(true);

      const error = await errorDe(service.crearPerfilHincha(usuarioToken, dto));

      expect(error.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
      expect(error.message).toBe('Ya tienes un perfil de hincha registrado');
      expect(aficionadoRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('actualizarPerfilHincha', () => {
    it('lanza 401 UNAUTHORIZED si no hay usuario autenticado', async () => {
      const { service, aficionadoRepository } = armar();

      const error = await errorDe(
        service.actualizarPerfilHincha(undefined, { nombre: 'Nuevo' }),
      );

      expect(error.errorCase).toBe(ErrorCase.UNAUTHORIZED);
      expect(aficionadoRepository.save).not.toHaveBeenCalled();
    });

    it('lanza 404 NOT_FOUND si el usuario no tiene perfil de hincha registrado', async () => {
      const { service, aficionadoRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(null);

      const error = await errorDe(
        service.actualizarPerfilHincha(usuarioToken, {
          nombre: 'Dairo M.',
          telefono: '3109998877',
        }),
      );

      expect(error.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(error.message).toBe('No tienes un perfil de hincha registrado');
      expect(aficionadoRepository.save).not.toHaveBeenCalled();
    });

    it('actualiza solo nombre y teléfono sin modificar usuarioId ni correo', async () => {
      const { service, aficionadoRepository } = armar();
      const existente = crearAficionado();
      aficionadoRepository.findOneBy.mockResolvedValue(existente);
      aficionadoRepository.save.mockImplementation((entidad: Aficionado) =>
        Promise.resolve(entidad),
      );

      const res = await service.actualizarPerfilHincha(usuarioToken, {
        nombre: 'Dairo Mauricio Moreno',
        telefono: null,
      });

      expect(aficionadoRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 3,
          usuarioId: 15,
          correo: 'dairo@gmail.com',
          nombre: 'Dairo Mauricio Moreno',
          telefono: null,
        }),
      );
      expect(res).toEqual({
        id: 3,
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        nombre: 'Dairo Mauricio Moreno',
        telefono: null,
        activo: true,
        fechaCreacion: '2026-12-05T10:30:00',
      });
    });
  });
});
