import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IniciarConversacionDto } from './iniciar-conversacion.dto';

async function validar(body: object) {
  const dto = plainToInstance(IniciarConversacionDto, body);
  const errores = await validate(dto);
  return { dto, errores };
}

describe('IniciarConversacionDto', () => {
  it('normaliza correo con trim y minúsculas', async () => {
    const { dto, errores } = await validar({
      correoDestinatario: '  Juan.Perez@Ejemplo.COM  ',
    });

    expect(errores).toHaveLength(0);
    expect(dto.correoDestinatario).toBe('juan.perez@ejemplo.com');
  });

  it('rechaza correo vacío o con formato inválido', async () => {
    const { errores: vacio } = await validar({ correoDestinatario: '   ' });
    const { errores: invalido } = await validar({
      correoDestinatario: 'no-es-correo',
    });

    expect(vacio.map((e) => e.property)).toContain('correoDestinatario');
    expect(invalido.map((e) => e.property)).toContain('correoDestinatario');
  });

  it('rechaza correo con más de 150 caracteres', async () => {
    const correoLargo = `${'a'.repeat(142)}@test.com`;
    const { errores } = await validar({ correoDestinatario: correoLargo });

    expect(errores.map((e) => e.property)).toContain('correoDestinatario');
  });
});
