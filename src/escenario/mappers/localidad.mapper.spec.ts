import { Escenario } from '../entities/escenario.entity';
import { Localidad } from '../entities/localidad.entity';
import { LocalidadMapper } from './localidad.mapper';

// Contrato 17.3: LocalidadResponse { id, escenario: {id, nombre}, nombre, capacidad, precio: number, activo }
const base = (extra: Partial<Localidad> = {}): Localidad =>
  ({
    id: 2,
    escenario: {
      id: 1,
      nombre: 'Estadio Palogrande',
      capacidad: 30000,
      activo: true,
    } as Escenario,
    nombre: 'Oriental Norte',
    capacidad: 5000,
    precio: '45000.00',
    activo: true,
    fechaCreacion: new Date(2026, 11, 5, 10, 0, 0),
    ...extra,
  }) as Localidad;

describe('LocalidadMapper', () => {
  describe('aResponse', () => {
    it('copia los campos simples', () => {
      expect(LocalidadMapper.aResponse(base())).toMatchObject({
        id: 2,
        nombre: 'Oriental Norte',
        capacidad: 5000,
        activo: true,
      });
    });

    it('convierte el precio de texto "45000.00" a número 45000', () => {
      const r = LocalidadMapper.aResponse(base());
      expect(typeof r.precio).toBe('number');
      expect(r.precio).toBe(45000);
    });

    it('conserva los decimales del precio', () => {
      expect(LocalidadMapper.aResponse(base({ precio: '12.50' })).precio).toBe(
        12.5,
      );
    });

    it('el precio "0.00" queda en 0', () => {
      expect(LocalidadMapper.aResponse(base({ precio: '0.00' })).precio).toBe(
        0,
      );
    });

    it('devuelve el escenario solo como { id, nombre }', () => {
      expect(LocalidadMapper.aResponse(base()).escenario).toEqual({
        id: 1,
        nombre: 'Estadio Palogrande',
      });
    });

    it('no filtra campos extra de la entidad (ni fechaCreacion)', () => {
      expect(Object.keys(LocalidadMapper.aResponse(base())).sort()).toEqual(
        ['activo', 'capacidad', 'escenario', 'id', 'nombre', 'precio'].sort(),
      );
    });
  });
});
