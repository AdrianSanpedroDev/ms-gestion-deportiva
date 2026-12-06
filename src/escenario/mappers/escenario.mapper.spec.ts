import { Escenario } from '../entities/escenario.entity';
import { EscenarioMapper } from './escenario.mapper';

// Contrato 17.1: EscenarioResponse
const base = (extra: Partial<Escenario> = {}): Escenario =>
  ({
    id: 4,
    nombre: 'Cancha de futsal (Coliseo Mayor)',
    direccion: 'Cra 23 # 70-50',
    ciudad: 'Manizales',
    capacidad: 800,
    activo: true,
    fechaCreacion: new Date(2026, 11, 5, 10, 0, 0),
    escenarioPadre: null,
    ...extra,
  }) as Escenario;

describe('EscenarioMapper', () => {
  describe('aResponse', () => {
    it('copia los campos simples', () => {
      const r = EscenarioMapper.aResponse(base());
      expect(r).toMatchObject({
        id: 4,
        nombre: 'Cancha de futsal (Coliseo Mayor)',
        direccion: 'Cra 23 # 70-50',
        ciudad: 'Manizales',
        capacidad: 800,
        activo: true,
      });
    });

    it('formatea fechaCreacion como yyyy-MM-ddTHH:mm:ss (hora local, sin zona ni milisegundos)', () => {
      const r = EscenarioMapper.aResponse(base());
      expect(r.fechaCreacion).toBe('2026-12-05T10:00:00');
    });

    it('rellena con cero mes, día, hora, minuto y segundo', () => {
      const r = EscenarioMapper.aResponse(
        base({ fechaCreacion: new Date(2026, 0, 2, 3, 4, 5) }),
      );
      expect(r.fechaCreacion).toBe('2026-01-02T03:04:05');
    });

    it('sin padre devuelve escenarioPadre null', () => {
      expect(EscenarioMapper.aResponse(base()).escenarioPadre).toBeNull();
    });

    it('con padre devuelve solo { id, nombre } del padre', () => {
      const padre = {
        id: 1,
        nombre: 'Coliseo Mayor',
        capacidad: 3000,
        activo: true,
      } as Escenario;
      const r = EscenarioMapper.aResponse(base({ escenarioPadre: padre }));
      expect(r.escenarioPadre).toEqual({ id: 1, nombre: 'Coliseo Mayor' });
    });

    it('si los subescenarios no están cargados devuelve []', () => {
      const r = EscenarioMapper.aResponse(base());
      expect(r.subescenarios).toEqual([]);
    });

    it('con subescenarios cargados devuelve solo { id, nombre } de cada uno', () => {
      const hijos = [
        { id: 5, nombre: 'Tenis', capacidad: 100 },
        { id: 6, nombre: 'Baloncesto', capacidad: 200 },
      ] as Escenario[];
      const r = EscenarioMapper.aResponse(base({ subescenarios: hijos }));
      expect(r.subescenarios).toEqual([
        { id: 5, nombre: 'Tenis' },
        { id: 6, nombre: 'Baloncesto' },
      ]);
    });

    it('conserva los null de direccion, ciudad y capacidad', () => {
      const r = EscenarioMapper.aResponse(
        base({ direccion: null, ciudad: null, capacidad: null }),
      );
      expect(r.direccion).toBeNull();
      expect(r.ciudad).toBeNull();
      expect(r.capacidad).toBeNull();
    });

    it('no filtra campos extra de la entidad', () => {
      const r = EscenarioMapper.aResponse(base());
      expect(Object.keys(r).sort()).toEqual(
        [
          'activo',
          'capacidad',
          'ciudad',
          'direccion',
          'escenarioPadre',
          'fechaCreacion',
          'id',
          'nombre',
          'subescenarios',
        ].sort(),
      );
    });
  });

  describe('aResumen', () => {
    it('devuelve solo { id, nombre }', () => {
      expect(EscenarioMapper.aResumen(base())).toEqual({
        id: 4,
        nombre: 'Cancha de futsal (Coliseo Mayor)',
      });
    });
  });
});
