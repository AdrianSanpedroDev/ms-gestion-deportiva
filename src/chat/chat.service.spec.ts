import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { Aficionado } from '../aficionado/entities/aficionado.entity';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { Jugador } from '../jugador/entities/jugador.entity';
import { ChatService } from './chat.service';
import { Conversacion } from './entities/conversacion.entity';
import { Mensaje } from './entities/mensaje.entity';

describe('ChatService', () => {
  let service: ChatService;
  let conversacionRepo: {
    findOneBy: jest.Mock;
    find: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let mensajeRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    count: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let aficionadoRepo: {
    existsBy: jest.Mock;
    findOneBy: jest.Mock;
    find: jest.Mock;
  };
  let jugadorRepo: {
    existsBy: jest.Mock;
    findOneBy: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
  };
  let dataSource: {
    transaction: jest.Mock;
  };

  const remitenteHincha: UsuarioToken = {
    id: 15,
    correo: 'laura@ejemplo.com',
  };

  const makeAficionado = (overrides: Partial<Aficionado> = {}): Aficionado =>
    ({
      id: 1,
      usuarioId: 9,
      correo: 'dairo@ejemplo.com',
      nombre: 'Dairo Moreno',
      telefono: null,
      activo: true,
      fechaCreacion: new Date('2026-12-05T10:00:00'),
      ...overrides,
    }) as Aficionado;

  const makeJugador = (overrides: Partial<Jugador> = {}): Jugador =>
    ({
      id: 7,
      usuarioId: 9,
      nombres: 'Dairo',
      apellidos: 'Moreno',
      email: 'dairo@ejemplo.com',
      activo: true,
      fechaCreacion: new Date('2026-12-05T10:00:00'),
      ...overrides,
    }) as Jugador;

  const makeConversacion = (
    overrides: Partial<Conversacion> = {},
  ): Conversacion =>
    ({
      id: 12,
      usuarioMenorId: 9,
      usuarioMenorCorreo: 'dairo@ejemplo.com',
      usuarioMayorId: 15,
      usuarioMayorCorreo: 'laura@ejemplo.com',
      fechaCreacion: new Date('2026-12-05T11:00:00'),
      fechaUltimoMensaje: null,
      ...overrides,
    }) as Conversacion;

  const makeMensaje = (overrides: Partial<Mensaje> = {}): Mensaje =>
    ({
      id: 300,
      conversacion: makeConversacion(),
      remitenteId: 15,
      contenido: '¡Vamos con toda!',
      fechaEnvio: new Date('2026-12-05T11:24:00'),
      leido: false,
      ...overrides,
    }) as Mensaje;

  beforeEach(() => {
    conversacionRepo = {
      findOneBy: jest.fn(),
      find: jest.fn(),
      create: jest.fn((data: Partial<Conversacion>) => data),
      save: jest.fn(),
    };
    mensajeRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      count: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    aficionadoRepo = {
      existsBy: jest.fn().mockResolvedValue(true),
      findOneBy: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
    };
    jugadorRepo = {
      existsBy: jest.fn().mockResolvedValue(false),
      findOneBy: jest.fn().mockResolvedValue(null),
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
    };
    dataSource = {
      transaction: jest.fn(),
    };

    service = new ChatService(
      conversacionRepo as unknown as Repository<Conversacion>,
      mensajeRepo as unknown as Repository<Mensaje>,
      aficionadoRepo as unknown as Repository<Aficionado>,
      jugadorRepo as unknown as Repository<Jugador>,
      dataSource as unknown as DataSource,
    );
  });

  describe('iniciarORetomarConversacion', () => {
    it('crea una conversación nueva ordenando la pareja (menor, mayor) y consolida perfiles HINCHA + JUGADOR', async () => {
      const aficionadoDest = makeAficionado({ usuarioId: 9 });
      const jugadorDest = makeJugador({ usuarioId: 9 });

      aficionadoRepo.findOneBy
        .mockResolvedValueOnce(aficionadoDest) // buscarDestinatarioPorCorreo
        .mockResolvedValueOnce(aficionadoDest); // resolverPerfilPorUsuarioId
      jugadorRepo.findOne.mockResolvedValueOnce(jugadorDest);
      jugadorRepo.findOneBy.mockResolvedValueOnce(jugadorDest);
      conversacionRepo.findOneBy.mockResolvedValueOnce(null);
      conversacionRepo.save.mockResolvedValueOnce(makeConversacion({ id: 25 }));

      const resultado = await service.iniciarORetomarConversacion(
        remitenteHincha,
        '  DAIRO@ejemplo.com ',
      );

      expect(resultado.creada).toBe(true);
      expect(conversacionRepo.create).toHaveBeenCalledWith({
        usuarioMenorId: 9,
        usuarioMenorCorreo: 'dairo@ejemplo.com',
        usuarioMayorId: 15,
        usuarioMayorCorreo: 'laura@ejemplo.com',
        fechaUltimoMensaje: null,
      });
      expect(resultado.conversacion).toEqual({
        id: 25,
        otroUsuario: {
          id: 9,
          correo: 'dairo@ejemplo.com',
          nombre: 'Dairo Moreno',
          perfiles: ['HINCHA', 'JUGADOR'],
        },
        ultimoMensaje: null,
        noLeidos: 0,
      });
    });

    it('retoma una conversación existente sin importar el orden de los participantes', async () => {
      const remitenteMenor: UsuarioToken = {
        id: 9,
        correo: 'dairo@ejemplo.com',
      };
      const aficionadoLaura = makeAficionado({
        usuarioId: 15,
        correo: 'laura@ejemplo.com',
        nombre: 'Laura Gómez',
      });
      const existente = makeConversacion({
        id: 12,
        usuarioMenorId: 9,
        usuarioMayorId: 15,
        fechaUltimoMensaje: new Date('2026-12-05T11:24:00'),
      });
      const ultimo = makeMensaje({ id: 300, remitenteId: 15 });

      aficionadoRepo.findOneBy
        .mockResolvedValueOnce(aficionadoLaura)
        .mockResolvedValueOnce(aficionadoLaura);
      conversacionRepo.findOneBy.mockResolvedValueOnce(existente);
      mensajeRepo.findOne.mockResolvedValueOnce(ultimo);
      mensajeRepo.count.mockResolvedValueOnce(2);

      const resultado = await service.iniciarORetomarConversacion(
        remitenteMenor,
        'laura@ejemplo.com',
      );

      expect(conversacionRepo.findOneBy).toHaveBeenCalledWith({
        usuarioMenorId: 9,
        usuarioMayorId: 15,
      });
      expect(conversacionRepo.save).not.toHaveBeenCalled();
      expect(resultado).toEqual({
        creada: false,
        conversacion: {
          id: 12,
          otroUsuario: {
            id: 15,
            correo: 'laura@ejemplo.com',
            nombre: 'Laura Gómez',
            perfiles: ['HINCHA'],
          },
          ultimoMensaje: {
            contenido: '¡Vamos con toda!',
            fechaEnvio: '2026-12-05T11:24:00',
            remitenteId: 15,
          },
          noLeidos: 2,
        },
      });
    });

    it('maneja condición de carrera ER_DUP_ENTRY releyendo la conversación existente', async () => {
      const aficionadoDest = makeAficionado({ usuarioId: 9 });
      const existente = makeConversacion({ id: 12 });

      aficionadoRepo.findOneBy
        .mockResolvedValueOnce(aficionadoDest)
        .mockResolvedValueOnce(aficionadoDest);
      conversacionRepo.findOneBy
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existente);
      conversacionRepo.save.mockRejectedValueOnce(
        new QueryFailedError('INSERT', [], { code: 'ER_DUP_ENTRY' }),
      );
      mensajeRepo.findOne.mockResolvedValueOnce(null);
      mensajeRepo.count.mockResolvedValueOnce(0);

      const resultado = await service.iniciarORetomarConversacion(
        remitenteHincha,
        'dairo@ejemplo.com',
      );

      expect(resultado.creada).toBe(false);
      expect(resultado.conversacion.id).toBe(12);
    });

    it('lanza 401 si no llega usuario autenticado', async () => {
      await expect(
        service.iniciarORetomarConversacion(undefined, 'dairo@ejemplo.com'),
      ).rejects.toMatchObject({
        errorCase: ErrorCase.UNAUTHORIZED,
      });
    });

    it('lanza 403 si el remitente no tiene perfil de hincha ni de jugador', async () => {
      aficionadoRepo.existsBy.mockResolvedValueOnce(false);
      jugadorRepo.existsBy.mockResolvedValueOnce(false);

      await expect(
        service.iniciarORetomarConversacion(
          remitenteHincha,
          'dairo@ejemplo.com',
        ),
      ).rejects.toEqual(
        new ApplicationException(
          ErrorCase.FORBIDDEN,
          'Complete su perfil de hincha o jugador para usar el chat',
        ),
      );
    });

    it('lanza 404 si el destinatario no tiene perfil de hincha ni jugador con cuenta', async () => {
      aficionadoRepo.findOneBy.mockResolvedValueOnce(null);
      jugadorRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.iniciarORetomarConversacion(
          remitenteHincha,
          'nadie@ejemplo.com',
        ),
      ).rejects.toEqual(
        new ApplicationException(
          ErrorCase.NOT_FOUND,
          'No hay un hincha o jugador con ese correo',
        ),
      );
    });

    it('lanza 400 si intenta iniciar una conversación consigo mismo', async () => {
      const propio = makeAficionado({
        usuarioId: 15,
        correo: 'laura@ejemplo.com',
        nombre: 'Laura Gómez',
      });
      aficionadoRepo.findOneBy
        .mockResolvedValueOnce(propio)
        .mockResolvedValueOnce(propio);

      await expect(
        service.iniciarORetomarConversacion(
          remitenteHincha,
          'laura@ejemplo.com',
        ),
      ).rejects.toEqual(
        new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'No puedes iniciar una conversación contigo mismo',
        ),
      );
    });
  });

  describe('listarConversaciones', () => {
    it('ordena por COALESCE(fechaUltimoMensaje, fechaCreacion) DESC y resuelve perfiles en bloque con In(...)', async () => {
      const convAntiguaConMensaje = makeConversacion({
        id: 1,
        usuarioMenorId: 9,
        usuarioMenorCorreo: 'mateo@ejemplo.com',
        usuarioMayorId: 15,
        usuarioMayorCorreo: 'laura@ejemplo.com',
        fechaCreacion: new Date('2026-12-01T08:00:00'),
        fechaUltimoMensaje: new Date('2026-12-05T09:00:00'),
      });
      const convNuevaSinMensaje = makeConversacion({
        id: 2,
        usuarioMenorId: 15,
        usuarioMenorCorreo: 'laura@ejemplo.com',
        usuarioMayorId: 20,
        usuarioMayorCorreo: 'sara@ejemplo.com',
        fechaCreacion: new Date('2026-12-05T12:00:00'),
        fechaUltimoMensaje: null,
      });

      conversacionRepo.find.mockResolvedValueOnce([
        convAntiguaConMensaje,
        convNuevaSinMensaje,
      ]);
      aficionadoRepo.find.mockResolvedValueOnce([
        makeAficionado({
          usuarioId: 20,
          correo: 'sara@ejemplo.com',
          nombre: 'Sara Ruiz',
        }),
      ]);
      jugadorRepo.find.mockResolvedValueOnce([
        makeJugador({
          usuarioId: 9,
          nombres: 'Mateo',
          apellidos: 'Rivera',
          email: 'mateo@ejemplo.com',
        }),
      ]);
      mensajeRepo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(
          makeMensaje({
            id: 50,
            remitenteId: 9,
            contenido: 'Hola Laura',
            fechaEnvio: new Date('2026-12-05T09:00:00'),
          }),
        );
      mensajeRepo.count.mockResolvedValueOnce(0).mockResolvedValueOnce(3);

      const lista = await service.listarConversaciones(remitenteHincha);

      expect(aficionadoRepo.find).toHaveBeenCalledTimes(1);
      expect(jugadorRepo.find).toHaveBeenCalledTimes(1);
      expect(lista.map((c) => c.id)).toEqual([2, 1]);
      expect(lista[0]).toEqual({
        id: 2,
        otroUsuario: {
          id: 20,
          correo: 'sara@ejemplo.com',
          nombre: 'Sara Ruiz',
          perfiles: ['HINCHA'],
        },
        ultimoMensaje: null,
        noLeidos: 0,
      });
      expect(lista[1]).toEqual({
        id: 1,
        otroUsuario: {
          id: 9,
          correo: 'mateo@ejemplo.com',
          nombre: 'Mateo Rivera',
          perfiles: ['JUGADOR'],
        },
        ultimoMensaje: {
          contenido: 'Hola Laura',
          fechaEnvio: '2026-12-05T09:00:00',
          remitenteId: 9,
        },
        noLeidos: 3,
      });
    });
  });

  describe('listarMensajes', () => {
    it('devuelve 404 por privacidad cuando un tercero consulta una conversación ajena', async () => {
      const tercero: UsuarioToken = { id: 99, correo: 'tercero@ejemplo.com' };
      conversacionRepo.findOneBy.mockResolvedValueOnce(
        makeConversacion({ id: 12, usuarioMenorId: 9, usuarioMayorId: 15 }),
      );

      await expect(service.listarMensajes(tercero, 12)).rejects.toMatchObject({
        errorCase: ErrorCase.NOT_FOUND,
      });
      expect(mensajeRepo.find).not.toHaveBeenCalled();
    });

    it('devuelve los mensajes de la conversación ordenados cronológicamente', async () => {
      conversacionRepo.findOneBy.mockResolvedValueOnce(
        makeConversacion({ id: 12, usuarioMenorId: 9, usuarioMayorId: 15 }),
      );
      mensajeRepo.find.mockResolvedValueOnce([
        makeMensaje({
          id: 1,
          remitenteId: 9,
          contenido: 'Hola',
          fechaEnvio: new Date('2026-12-05T11:20:00'),
          leido: true,
        }),
        makeMensaje({
          id: 2,
          remitenteId: 15,
          contenido: '¿Cómo vas?',
          fechaEnvio: new Date('2026-12-05T11:21:00'),
          leido: false,
        }),
      ]);

      const mensajes = await service.listarMensajes(remitenteHincha, 12);

      expect(mensajes).toEqual([
        {
          id: 1,
          conversacionId: 12,
          remitenteId: 9,
          contenido: 'Hola',
          fechaEnvio: '2026-12-05T11:20:00',
          leido: true,
        },
        {
          id: 2,
          conversacionId: 12,
          remitenteId: 15,
          contenido: '¿Cómo vas?',
          fechaEnvio: '2026-12-05T11:21:00',
          leido: false,
        },
      ]);
    });
  });

  describe('enviarMensaje', () => {
    it('rechaza mensaje vacío o de solo espacios con 400 INVALID_OPERATION', async () => {
      await expect(
        service.enviarMensaje(remitenteHincha, 12, '   \n\t '),
      ).rejects.toEqual(
        new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'El mensaje no puede estar vacío',
        ),
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('rechaza mensaje mayor a 1000 caracteres con 400 INVALID_OPERATION', async () => {
      await expect(
        service.enviarMensaje(remitenteHincha, 12, 'x'.repeat(1001)),
      ).rejects.toMatchObject({
        errorCase: ErrorCase.INVALID_OPERATION,
      });
    });

    it('rechaza con 404 si el usuario no participa en la conversación', async () => {
      const tercero: UsuarioToken = { id: 99, correo: 'tercero@ejemplo.com' };
      conversacionRepo.findOneBy.mockResolvedValueOnce(
        makeConversacion({ id: 12, usuarioMenorId: 9, usuarioMayorId: 15 }),
      );

      await expect(
        service.enviarMensaje(tercero, 12, 'Hola'),
      ).rejects.toMatchObject({
        errorCase: ErrorCase.NOT_FOUND,
      });
    });

    it('guarda mensaje y actualiza fechaUltimoMensaje dentro de una transacción', async () => {
      const conv = makeConversacion({
        id: 12,
        usuarioMenorId: 9,
        usuarioMayorId: 15,
      });
      const fechaEnvio = new Date('2026-12-05T11:24:00');
      const mensajeGuardado = makeMensaje({
        id: 300,
        conversacion: conv,
        remitenteId: 15,
        contenido: '¡Vamos con toda!',
        fechaEnvio,
        leido: false,
      });

      const txMensajeRepo = {
        create: jest.fn((data: Partial<Mensaje>) => data),
        save: jest.fn().mockResolvedValue(mensajeGuardado),
      };
      const txConversacionRepo = {
        save: jest.fn().mockResolvedValue(conv),
      };

      conversacionRepo.findOneBy.mockResolvedValueOnce(conv);
      dataSource.transaction.mockImplementationOnce(
        async (
          cb: (manager: { getRepository: jest.Mock }) => Promise<Mensaje>,
        ) =>
          cb({
            getRepository: jest.fn((entity: unknown) =>
              entity === Mensaje ? txMensajeRepo : txConversacionRepo,
            ),
          }),
      );

      const resultado = await service.enviarMensaje(
        remitenteHincha,
        12,
        '  ¡Vamos con toda!  ',
      );

      expect(txMensajeRepo.create).toHaveBeenCalledWith({
        conversacion: conv,
        remitenteId: 15,
        contenido: '¡Vamos con toda!',
        leido: false,
      });
      expect(txConversacionRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 12,
          fechaUltimoMensaje: fechaEnvio,
        }),
      );
      expect(resultado).toEqual({
        mensaje: {
          id: 300,
          conversacionId: 12,
          remitenteId: 15,
          contenido: '¡Vamos con toda!',
          fechaEnvio: '2026-12-05T11:24:00',
          leido: false,
        },
        participantes: [9, 15],
      });
    });
  });

  describe('marcarLeidos', () => {
    it('actualiza como leídos los mensajes del otro participante y retorna datos del evento', async () => {
      const execute = jest.fn().mockResolvedValue({ affected: 2 });
      const qb = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute,
      };
      conversacionRepo.findOneBy.mockResolvedValueOnce(
        makeConversacion({ id: 12, usuarioMenorId: 9, usuarioMayorId: 15 }),
      );
      mensajeRepo.createQueryBuilder.mockReturnValueOnce(qb);

      const resultado = await service.marcarLeidos(remitenteHincha, 12);

      expect(qb.set).toHaveBeenCalledWith({ leido: true });
      expect(qb.where).toHaveBeenCalledWith(
        'conversacion_id = :conversacionId',
        { conversacionId: 12 },
      );
      expect(qb.andWhere).toHaveBeenCalledWith('remitente_id <> :usuarioId', {
        usuarioId: 15,
      });
      expect(qb.andWhere).toHaveBeenCalledWith('leido = :leido', {
        leido: false,
      });
      expect(execute).toHaveBeenCalledTimes(1);
      expect(resultado).toEqual({
        conversacionId: 12,
        participantes: [9, 15],
        lectorId: 15,
      });
    });

    it('lanza 404 si un tercero intenta marcar mensajes leídos en conversación ajena', async () => {
      const tercero: UsuarioToken = { id: 99, correo: 'tercero@ejemplo.com' };
      conversacionRepo.findOneBy.mockResolvedValueOnce(
        makeConversacion({ id: 12, usuarioMenorId: 9, usuarioMayorId: 15 }),
      );

      await expect(service.marcarLeidos(tercero, 12)).rejects.toMatchObject({
        errorCase: ErrorCase.NOT_FOUND,
      });
    });
  });
});
