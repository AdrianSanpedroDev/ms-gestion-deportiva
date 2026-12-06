import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CrearEscenarioDto } from './crear-escenario.dto';
import { FiltrosEscenarioDto } from './filtros-escenario.dto';

// Simula el ValidationPipe global (transform + whitelist + forbidNonWhitelisted).
async function validarCrear(body: object) {
  const dto = plainToInstance(CrearEscenarioDto, body);
  const errores = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errores };
}
async function validarFiltros(query: object) {
  const dto = plainToInstance(FiltrosEscenarioDto, query);
  const errores = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errores };
}
const campos = (errores: { property: string }[]) =>
  errores.map((e) => e.property);

const valido = { nombre: 'Coliseo Mayor' };

describe('CrearEscenarioDto', () => {
  it('acepta solo el nombre (todo lo demás es opcional)', async () => {
    const { errores } = await validarCrear(valido);
    expect(errores).toHaveLength(0);
  });

  it('acepta el body completo del contrato 17.1', async () => {
    const { errores } = await validarCrear({
      nombre: 'Cancha de futsal (Coliseo Mayor)',
      direccion: 'Cra 23 # 70-50',
      ciudad: 'Manizales',
      capacidad: 800,
      escenarioPadreId: 1,
    });
    expect(errores).toHaveLength(0);
  });

  describe('nombre', () => {
    it('es obligatorio', async () => {
      const { errores } = await validarCrear({});
      expect(campos(errores)).toContain('nombre');
    });

    it('recorta espacios', async () => {
      const { dto, errores } = await validarCrear({ nombre: '  Coliseo  ' });
      expect(errores).toHaveLength(0);
      expect(dto.nombre).toBe('Coliseo');
    });

    it.each(['', '   '])(
      'rechaza %p (vacío o solo espacios)',
      async (nombre) => {
        const { errores } = await validarCrear({ nombre });
        expect(campos(errores)).toContain('nombre');
      },
    );

    it('rechaza un nombre que no es texto', async () => {
      const { errores } = await validarCrear({ nombre: 123 });
      expect(campos(errores)).toContain('nombre');
    });

    it('acepta 150 caracteres y rechaza 151', async () => {
      expect(
        (await validarCrear({ nombre: 'a'.repeat(150) })).errores,
      ).toHaveLength(0);
      expect(
        campos((await validarCrear({ nombre: 'a'.repeat(151) })).errores),
      ).toContain('nombre');
    });
  });

  describe('direccion y ciudad', () => {
    it('direccion: acepta 255 y rechaza 256', async () => {
      expect(
        (await validarCrear({ ...valido, direccion: 'a'.repeat(255) })).errores,
      ).toHaveLength(0);
      expect(
        campos(
          (await validarCrear({ ...valido, direccion: 'a'.repeat(256) }))
            .errores,
        ),
      ).toContain('direccion');
    });

    it('ciudad: acepta 100 y rechaza 101', async () => {
      expect(
        (await validarCrear({ ...valido, ciudad: 'a'.repeat(100) })).errores,
      ).toHaveLength(0);
      expect(
        campos(
          (await validarCrear({ ...valido, ciudad: 'a'.repeat(101) })).errores,
        ),
      ).toContain('ciudad');
    });
  });

  describe('capacidad', () => {
    it('acepta un entero >= 1', async () => {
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

  describe('escenarioPadreId', () => {
    it('acepta un entero >= 1', async () => {
      expect(
        (await validarCrear({ ...valido, escenarioPadreId: 1 })).errores,
      ).toHaveLength(0);
    });

    it('acepta null (escenario principal)', async () => {
      expect(
        (await validarCrear({ ...valido, escenarioPadreId: null })).errores,
      ).toHaveLength(0);
    });

    it.each([0, -1])('rechaza %p', async (escenarioPadreId) => {
      const { errores } = await validarCrear({ ...valido, escenarioPadreId });
      expect(campos(errores)).toContain('escenarioPadreId');
    });

    it('rechaza un texto', async () => {
      const { errores } = await validarCrear({
        ...valido,
        escenarioPadreId: 'uno',
      });
      expect(campos(errores)).toContain('escenarioPadreId');
    });
  });

  it('forbidNonWhitelisted rechaza campos desconocidos', async () => {
    const { errores } = await validarCrear({ ...valido, activo: false });
    expect(campos(errores)).toContain('activo');
  });
});

describe('FiltrosEscenarioDto', () => {
  it('sin filtros es válido y todo queda undefined', async () => {
    const { dto, errores } = await validarFiltros({});
    expect(errores).toHaveLength(0);
    expect(dto.activo).toBeUndefined();
    expect(dto.soloPrincipales).toBeUndefined();
  });

  it.each(['activo', 'soloPrincipales'] as const)(
    '%s: "true" pasa a true y "false" pasa a false',
    async (campo) => {
      const a = await validarFiltros({ [campo]: 'true' });
      expect(a.errores).toHaveLength(0);
      expect(a.dto[campo]).toBe(true);
      const b = await validarFiltros({ [campo]: 'false' });
      expect(b.errores).toHaveLength(0);
      expect(b.dto[campo]).toBe(false);
    },
  );

  it.each(['activo', 'soloPrincipales'] as const)(
    '%s: un valor que no es booleano da error',
    async (campo) => {
      const { errores } = await validarFiltros({ [campo]: 'quizas' });
      expect(campos(errores)).toContain(campo);
    },
  );

  it('forbidNonWhitelisted rechaza parámetros desconocidos', async () => {
    const { errores } = await validarFiltros({ ciudad: 'Manizales' });
    expect(campos(errores)).toContain('ciudad');
  });
});
