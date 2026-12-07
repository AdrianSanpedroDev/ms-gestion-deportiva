import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EnviarMensajeDto } from './enviar-mensaje.dto';

async function validar(body: object) {
  const dto = plainToInstance(EnviarMensajeDto, body);
  const errores = await validate(dto);
  return { dto, errores };
}

describe('EnviarMensajeDto', () => {
  it('acepta un mensaje válido y recorta espacios alrededor', async () => {
    const { dto, errores } = await validar({
      contenido: '  ¡Vamos con toda!  ',
    });

    expect(errores).toHaveLength(0);
    expect(dto.contenido).toBe('¡Vamos con toda!');
  });

  it('rechaza contenido vacío o de solo espacios con el mensaje esperado', async () => {
    const { errores: erroresVacio } = await validar({ contenido: '' });
    const { errores: erroresEspacios } = await validar({
      contenido: '   \t\n  ',
    });

    const mensajesVacio = erroresVacio.flatMap((e) =>
      Object.values(e.constraints ?? {}),
    );
    const mensajesEspacios = erroresEspacios.flatMap((e) =>
      Object.values(e.constraints ?? {}),
    );

    expect(erroresVacio.map((e) => e.property)).toContain('contenido');
    expect(mensajesVacio).toContain('El mensaje no puede estar vacío');
    expect(erroresEspacios.map((e) => e.property)).toContain('contenido');
    expect(mensajesEspacios).toContain('El mensaje no puede estar vacío');
  });

  it('rechaza contenido que supere 1000 caracteres', async () => {
    const { errores } = await validar({ contenido: 'a'.repeat(1001) });
    expect(errores.map((e) => e.property)).toContain('contenido');
  });

  it('acepta contenido exactamente de 1000 caracteres', async () => {
    const { errores } = await validar({ contenido: 'a'.repeat(1000) });
    expect(errores).toHaveLength(0);
  });

  it('rechaza contenido que no sea texto', async () => {
    const { errores } = await validar({ contenido: 12345 });
    expect(errores.map((e) => e.property)).toContain('contenido');
  });
});
