import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import type { Equipo } from '../equipo/entities/equipo.entity';
import { AficionadoEquipoService } from './aficionado-equipo.service';
import type { AficionadoEquipo } from './entities/aficionado-equipo.entity';
import type { Aficionado } from './entities/aficionado.entity';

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
  fechaCreacion: new Date(2026, 11, 5, 10, 0, 0),
  ...extra,
});

const crearEquipo = (extra: Partial<Equipo> = {}): Equipo => ({
  id: 4,
  nombre: 'Once Caldas',
  ciudad: 'Manizales',
  fechaFundacion: '1961-01-15',
  descripcion: null,
  activo: true,
  fechaCreacion: new Date(2026, 10, 1, 8, 0, 0),
  ...extra,
});

const crearRelacion = (
  extra: Partial<AficionadoEquipo> = {},
): AficionadoEquipo => ({
  id: 10,
  aficionado: crearAficionado(),
  equipo: crearEquipo(),
  fechaAsociacion: new Date(2026, 11, 6, 14, 20, 0),
  ...extra,
});

function armar() {
  const aficionadoRepository = {
    findOneBy: jest.fn(),
  };
  const aficionadoEquipoRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    existsBy: jest.fn(),
    create: jest.fn((data: Partial<AficionadoEquipo>) => ({ ...data })),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const equipoRepository = {
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
  };

  const service = new AficionadoEquipoService(
    aficionadoRepository as never,
    aficionadoEquipoRepository as never,
    equipoRepository as never,
  );

  return {
    service,
    aficionadoRepository,
    aficionadoEquipoRepository,
    equipoRepository,
  };
}

describe('AficionadoEquipoService', () => {
  describe('listarMisEquipos', () => {
    it('lanza 401 UNAUTHORIZED si no hay usuario autenticado', async () => {
      const { service } = armar();

      const error = await errorDe(service.listarMisEquipos(undefined));

      expect(error.errorCase).toBe(ErrorCase.UNAUTHORIZED);
    });

    it('lanza 403 FORBIDDEN si el usuario no tiene perfil de hincha activo', async () => {
      const { service, aficionadoRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(null);

      const error = await errorDe(service.listarMisEquipos(usuarioToken));

      expect(error.errorCase).toBe(ErrorCase.FORBIDDEN);
      expect(error.message).toBe(
        'Complete su perfil de hincha para realizar esta operación',
      );
    });

    it('devuelve los equipos de interés del hincha ordenados por nombre', async () => {
      const { service, aficionadoRepository, aficionadoEquipoRepository } =
        armar();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      aficionadoEquipoRepository.find.mockResolvedValue([crearRelacion()]);

      const res = await service.listarMisEquipos(usuarioToken);

      expect(aficionadoEquipoRepository.find).toHaveBeenCalledWith({
        where: { aficionado: { id: 3 } },
        relations: { equipo: true },
        order: { equipo: { nombre: 'ASC' } },
      });
      expect(res).toEqual([
        {
          id: 10,
          equipo: { id: 4, nombre: 'Once Caldas', activo: true },
          fechaAsociacion: '2026-12-06T14:20:00',
        },
      ]);
    });
  });

  describe('agregarEquipo', () => {
    it('lanza 403 FORBIDDEN si el usuario no tiene perfil de hincha', async () => {
      const { service, aficionadoRepository, equipoRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(null);

      const error = await errorDe(service.agregarEquipo(usuarioToken, 4));

      expect(error.errorCase).toBe(ErrorCase.FORBIDDEN);
      expect(equipoRepository.findOneBy).not.toHaveBeenCalled();
    });

    it('lanza 404 NOT_FOUND si el equipo no existe', async () => {
      const { service, aficionadoRepository, equipoRepository } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      equipoRepository.findOneBy.mockResolvedValue(null);

      const error = await errorDe(service.agregarEquipo(usuarioToken, 999));

      expect(error.errorCase).toBe(ErrorCase.NOT_FOUND);
    });

    it('lanza 400 INVALID_OPERATION si el equipo está inactivo', async () => {
      const {
        service,
        aficionadoRepository,
        equipoRepository,
        aficionadoEquipoRepository,
      } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      equipoRepository.findOneBy.mockResolvedValue(
        crearEquipo({ activo: false }),
      );

      const error = await errorDe(service.agregarEquipo(usuarioToken, 4));

      expect(error.errorCase).toBe(ErrorCase.INVALID_OPERATION);
      expect(error.message).toBe('No se puede seguir un equipo inactivo');
      expect(aficionadoEquipoRepository.save).not.toHaveBeenCalled();
    });

    it('lanza 409 ALREADY_EXISTS si el hincha ya sigue a ese equipo', async () => {
      const {
        service,
        aficionadoRepository,
        equipoRepository,
        aficionadoEquipoRepository,
      } = armar();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      equipoRepository.findOneBy.mockResolvedValue(crearEquipo());
      aficionadoEquipoRepository.existsBy.mockResolvedValue(true);

      const error = await errorDe(service.agregarEquipo(usuarioToken, 4));

      expect(error.errorCase).toBe(ErrorCase.ALREADY_EXISTS);
      expect(error.message).toBe('Ya sigues a este equipo');
      expect(aficionadoEquipoRepository.save).not.toHaveBeenCalled();
    });

    it('registra la asociación y devuelve EquipoInteresResponseDto', async () => {
      const {
        service,
        aficionadoRepository,
        equipoRepository,
        aficionadoEquipoRepository,
      } = armar();
      const hincha = crearAficionado();
      const equipo = crearEquipo();
      aficionadoRepository.findOneBy.mockResolvedValue(hincha);
      equipoRepository.findOneBy.mockResolvedValue(equipo);
      aficionadoEquipoRepository.existsBy.mockResolvedValue(false);
      aficionadoEquipoRepository.save.mockResolvedValue(
        crearRelacion({ aficionado: hincha, equipo }),
      );

      const res = await service.agregarEquipo(usuarioToken, 4);

      expect(aficionadoEquipoRepository.create).toHaveBeenCalledWith({
        aficionado: hincha,
        equipo,
      });
      expect(aficionadoEquipoRepository.save).toHaveBeenCalledTimes(1);
      expect(res).toEqual({
        id: 10,
        equipo: { id: 4, nombre: 'Once Caldas', activo: true },
        fechaAsociacion: '2026-12-06T14:20:00',
      });
    });
  });

  describe('retirarEquipo', () => {
    it('lanza 403 FORBIDDEN si el usuario no tiene perfil de hincha', async () => {
      const { service, aficionadoRepository, aficionadoEquipoRepository } =
        armar();
      aficionadoRepository.findOneBy.mockResolvedValue(null);

      const error = await errorDe(service.retirarEquipo(usuarioToken, 4));

      expect(error.errorCase).toBe(ErrorCase.FORBIDDEN);
      expect(aficionadoEquipoRepository.remove).not.toHaveBeenCalled();
    });

    it('lanza 404 NOT_FOUND si el hincha no sigue a ese equipo', async () => {
      const { service, aficionadoRepository, aficionadoEquipoRepository } =
        armar();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      aficionadoEquipoRepository.findOne.mockResolvedValue(null);

      const error = await errorDe(service.retirarEquipo(usuarioToken, 4));

      expect(error.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(aficionadoEquipoRepository.remove).not.toHaveBeenCalled();
    });

    it('elimina solo la fila de aficionado_equipo sin borrar aficionado ni equipo y devuelve el mensaje', async () => {
      const { service, aficionadoRepository, aficionadoEquipoRepository } =
        armar();
      const relacion = crearRelacion();
      aficionadoRepository.findOneBy.mockResolvedValue(crearAficionado());
      aficionadoEquipoRepository.findOne.mockResolvedValue(relacion);
      aficionadoEquipoRepository.remove.mockResolvedValue(relacion);

      const res = await service.retirarEquipo(usuarioToken, 4);

      expect(aficionadoEquipoRepository.remove).toHaveBeenCalledWith(relacion);
      expect(res).toEqual({ mensaje: 'Ya no sigues a Once Caldas.' });
    });
  });

  describe('listarAficionadosPorEquipo', () => {
    it('lanza 404 NOT_FOUND si el equipo no existe', async () => {
      const { service, equipoRepository, aficionadoEquipoRepository } = armar();
      equipoRepository.existsBy.mockResolvedValue(false);

      const error = await errorDe(service.listarAficionadosPorEquipo(999));

      expect(error.errorCase).toBe(ErrorCase.NOT_FOUND);
      expect(aficionadoEquipoRepository.find).not.toHaveBeenCalled();
    });

    it('devuelve los aficionados que siguen al equipo ordenados por nombre', async () => {
      const { service, equipoRepository, aficionadoEquipoRepository } = armar();
      equipoRepository.existsBy.mockResolvedValue(true);
      aficionadoEquipoRepository.find.mockResolvedValue([crearRelacion()]);

      const res = await service.listarAficionadosPorEquipo(4);

      expect(aficionadoEquipoRepository.find).toHaveBeenCalledWith({
        where: { equipo: { id: 4 } },
        relations: { aficionado: true },
        order: { aficionado: { nombre: 'ASC' } },
      });
      expect(res).toEqual([
        {
          id: 3,
          usuarioId: 15,
          nombre: 'Dairo Moreno',
          correo: 'dairo@gmail.com',
          telefono: '3001234567',
          fechaAsociacion: '2026-12-06T14:20:00',
        },
      ]);
    });
  });
});
