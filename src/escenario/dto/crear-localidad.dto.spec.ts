import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CrearLocalidadDto } from './crear-localidad.dto';
import { FiltrosLocalidadDto } from './filtros-localidad.dto';

// Simula el ValidationPipe global (transform + whitelist + forbidNonWhitelisted). ACUERDOS 15.4 y 17.3.
async function validarCrear(body: object) {
  const dto = plainToInstance(CrearLocalidadDto, body);
  const errores = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errores };
}
async function validarFiltros(query: object) {
  const dto = plainToInstance(FiltrosLocalidadDto, query);
  const errores = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errores };
}
const campos = (errores: { property: string }[]) =>
  errores.map((e) => e.property);

const valido = { nombre: 'Oriental Norte', capacidad: 5000, precio: 45000 };

describe('CrearLocalidadDto', () => {
  it('acepta el body del contrato 17.3', async () => {
    const { errores } = await validarCrear(valido);
    expect(errores).toHaveLength(0);
  });

  describe('nombre', () => {
    it('es obligatorio', async () => {
      const { errores } = await validarCrear({ capacidad: 1, precio: 0 });
      expect(campos(errores)).toContain('nombre');
    });

    it('recorta espacios', async () => {
      const { dto, errores } = await validarCrear({
        ...valido,
        nombre: '  VIP  ',
      });
      expect(errores).toHaveLength(0);
      expect(dto.nombre).toBe('VIP');
    });

    it.each(['', '   '])('rechaza %p (vacío o solo espacios)', async (n) => {
      const { errores } = await validarCrear({ ...valido, nombre: n });
      expect(campos(errores)).toContain('nombre');
    });

    it('rechaza un nombre que no es texto', async () => {
      const { errores } = await validarCrear({ ...valido, nombre: 123 });
      expect(campos(errores)).toContain('nombre');
    });

    it('acepta 60 caracteres y rechaza 61', async () => {
      expect(
        (await validarCrear({ ...valido, nombre: 'a'.repeat(60) })).errores,
      ).toHaveLength(0);
      expect(
        campos(
          (await validarCrear({ ...valido, nombre: 'a'.repeat(61) })).errores,
        ),
      ).toContain('nombre');
    });
  });

  describe('capacidad', () => {
    it('es obligatoria', async () => {
      const { errores } = await validarCrear({ nombre: 'Sur', precio: 1 });
      expect(campos(errores)).toContain('capacidad');
    });

    it('acepta 1 (el mínimo)', async () => {
      expect(
        (await validarCrear({ ...valido, capacidad: 1 })).errores,
      ).toHaveLength(0);
    });

    it.each([0, -5])('rechaza %p (menor a 1)', async (capacidad) => {
      const { errores } = await validarCrear({ ...valido, capacidad });
      expect(campos(errores)).toContain('capacidad');
    });

    it('rechaza un decimal', async () => {
      const { errores } = await validarCrear({ ...valido, capacidad: 10.5 });
      expect(campos(errores)).toContain('capacidad');
    });

    it('rechaza un texto', async () => {
      const { errores } = await validarCrear({ ...valido, capacidad: 'mil' });
      expect(campos(errores)).toContain('capacidad');
    });
  });

  describe('precio', () => {
    it('es obligatorio', async () => {
      const { errores } = await validarCrear({ nombre: 'Sur', capacidad: 1 });
      expect(campos(errores)).toContain('precio');
    });

    it('acepta 0 (localidad gratuita)', async () => {
      expect(
        (await validarCrear({ ...valido, precio: 0 })).errores,
      ).toHaveLength(0);
    });

    it('acepta hasta 2 decimales', async () => {
      expect(
        (await validarCrear({ ...valido, precio: 45000.5 })).errores,
      ).toHaveLength(0);
      expect(
        (await validarCrear({ ...valido, precio: 45000.55 })).errores,
      ).toHaveLength(0);
    });

    it('rechaza 3 decimales', async () => {
      const { errores } = await validarCrear({ ...valido, precio: 10.123 });
      expect(campos(errores)).toContain('precio');
    });

    it('rechaza un precio negativo', async () => {
      const { errores } = await validarCrear({ ...valido, precio: -1 });
      expect(campos(errores)).toContain('precio');
    });

    it('rechaza un texto', async () => {
      const { errores } = await validarCrear({ ...valido, precio: 'barato' });
      expect(campos(errores)).toContain('precio');
    });
  });

  it('forbidNonWhitelisted rechaza campos desconocidos (p. ej. activo o escenarioId)', async () => {
    const a = await validarCrear({ ...valido, activo: false });
    expect(campos(a.errores)).toContain('activo');
    const b = await validarCrear({ ...valido, escenarioId: 3 });
    expect(campos(b.errores)).toContain('escenarioId');
  });
});

describe('FiltrosLocalidadDto', () => {
  it('sin filtros es válido y activo queda undefined', async () => {
    const { dto, errores } = await validarFiltros({});
    expect(errores).toHaveLength(0);
    expect(dto.activo).toBeUndefined();
  });

  it('"true" pasa a true y "false" pasa a false', async () => {
    const a = await validarFiltros({ activo: 'true' });
    expect(a.errores).toHaveLength(0);
    expect(a.dto.activo).toBe(true);
    const b = await validarFiltros({ activo: 'false' });
    expect(b.errores).toHaveLength(0);
    expect(b.dto.activo).toBe(false);
  });

  it('un valor que no es booleano da error', async () => {
    const { errores } = await validarFiltros({ activo: 'quizas' });
    expect(campos(errores)).toContain('activo');
  });

  it('forbidNonWhitelisted rechaza parámetros desconocidos', async () => {
    const { errores } = await validarFiltros({ nombre: 'VIP' });
    expect(campos(errores)).toContain('nombre');
  });
});
