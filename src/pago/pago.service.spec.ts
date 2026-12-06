import { ErrorCase } from '../common/errores/error-case.enum';
import { PagoService } from './pago.service';

describe('PagoService', () => {
  const usuario = { id: 42, correo: 'hincha@example.test' };
  const aficionado = {
    id: 7,
    usuarioId: usuario.id,
    correo: usuario.correo,
    nombre: 'Hincha de prueba',
    activo: true,
  };
  const tarjeta = {
    id: 3,
    codigo: 'TARJETA_CREDITO',
    nombre: 'Tarjeta de crédito',
    activo: true,
  };

  it('creates a payment method linked to the active fan profile', async () => {
    const associationRepository = {
      create: jest.fn((entity) => entity),
      save: jest.fn(async (entity) => ({
        ...entity,
        id: 19,
        fechaCreacion: new Date('2026-12-06T12:00:00Z'),
      })),
    };
    const service = new PagoService(
      { find: jest.fn(), findOneBy: jest.fn().mockResolvedValue(tarjeta) } as never,
      associationRepository as never,
      { requerido: jest.fn().mockResolvedValue(aficionado) } as never,
      { tieneOperaciones: jest.fn() } as never,
    );

    await service.crear(usuario, {
      metodoPagoId: tarjeta.id,
      alias: 'Mi Visa',
      titular: 'Hincha de prueba',
      ultimosDigitos: '1234',
    });

    expect(associationRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        aficionado: { id: aficionado.id },
        metodoPago: tarjeta,
        ultimosDigitos: '1234',
        activo: true,
      }),
    );
    expect(associationRepository.save).toHaveBeenCalledTimes(1);
  });

  it('does not expose a payment method owned by another fan', async () => {
    const repository = {
      findOne: jest.fn().mockResolvedValue(null),
    };
    const service = new PagoService(
      {} as never,
      repository as never,
      {} as never,
      {} as never,
    );

    await expect(service.buscarPropio(19, aficionado.id)).rejects.toMatchObject({
      errorCase: ErrorCase.NOT_FOUND,
    });
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 19, aficionado: { id: aficionado.id } },
      relations: { metodoPago: true },
    });
  });
});
