import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GuardarHinchaDto } from './guardar-hincha.dto';

async function validar(body: object) {
  const dto = plainToInstance(GuardarHinchaDto, body);
  const errores = await validate(dto);
  return { dto, errores };
}

describe('GuardarHinchaDto', () => {
  it('acepta un nombre válido sin teléfono', async () => {
    const { dto, errores } = await validar({ nombre: 'Dairo Moreno' });
    expect(errores).toHaveLength(0);
    expect(dto.nombre).toBe('Dairo Moreno');
    expect(dto.telefono).toBeUndefined();
  });

  it('recorta espacios en nombre y teléfono', async () => {
    const { dto, errores } = await validar({
      nombre: '  Dairo Moreno  ',
      telefono: '  3001234567  ',
    });
    expect(errores).toHaveLength(0);
    expect(dto.nombre).toBe('Dairo Moreno');
    expect(dto.telefono).toBe('3001234567');
  });

  it('convierte teléfono vacío o de solo espacios en null sin error', async () => {
    const { dto: dtoVacio, errores: erroresVacio } = await validar({
      nombre: 'Dairo Moreno',
      telefono: '',
    });
    const { dto: dtoEspacios, errores: erroresEspacios } = await validar({
      nombre: 'Dairo Moreno',
      telefono: '   ',
    });

    expect(erroresVacio).toHaveLength(0);
    expect(dtoVacio.telefono).toBeNull();
    expect(erroresEspacios).toHaveLength(0);
    expect(dtoEspacios.telefono).toBeNull();
  });

  it('rechaza nombre vacío o de solo espacios con el mensaje de obligatorio', async () => {
    const { errores } = await validar({ nombre: '   ' });
    const mensajes = errores.flatMap((e) => Object.values(e.constraints ?? {}));
    expect(errores.map((e) => e.property)).toContain('nombre');
    expect(mensajes).toContain('El nombre es obligatorio');
  });

  it('rechaza nombre con más de 150 caracteres', async () => {
    const { errores } = await validar({ nombre: 'a'.repeat(151) });
    expect(errores.map((e) => e.property)).toContain('nombre');
  });

  it('rechaza teléfono con más de 20 caracteres o que no sea texto', async () => {
    const { errores: erroresLargo } = await validar({
      nombre: 'Dairo Moreno',
      telefono: '1'.repeat(21),
    });
    const { errores: erroresTipo } = await validar({
      nombre: 'Dairo Moreno',
      telefono: 3001234567,
    });

    expect(erroresLargo.map((e) => e.property)).toContain('telefono');
    expect(erroresTipo.map((e) => e.property)).toContain('telefono');
  });
});
