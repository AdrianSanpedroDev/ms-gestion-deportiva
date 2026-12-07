import type { UsuarioToken } from '../../common/seguridad/usuario-token';
import type { Equipo } from '../../equipo/entities/equipo.entity';
import type { Jugador } from '../../jugador/entities/jugador.entity';
import { TipoDocumento } from '../../jugador/entities/tipo-documento.enum';
import type { AficionadoEquipo } from '../entities/aficionado-equipo.entity';
import type { Aficionado } from '../entities/aficionado.entity';
import { AficionadoMapper } from './aficionado.mapper';

const usuario: UsuarioToken = { id: 15, correo: 'dairo@gmail.com' };

const aficionado: Aficionado = {
  id: 3,
  usuarioId: 15,
  correo: 'dairo@gmail.com',
  nombre: 'Dairo Moreno',
  telefono: '3001234567',
  activo: true,
  fechaCreacion: new Date(2026, 11, 5, 9, 5, 7),
};

const jugador: Jugador = {
  id: 7,
  tipoDocumento: TipoDocumento.CC,
  numeroDocumento: '1053000000',
  nombres: 'Dairo',
  apellidos: 'Moreno',
  fechaNacimiento: '1985-09-16',
  email: 'dairo@gmail.com',
  telefono: '3001234567',
  usuarioId: 15,
  activo: true,
  fechaCreacion: new Date(2026, 11, 1, 8, 0, 0),
};

const equipo: Equipo = {
  id: 4,
  nombre: 'Once Caldas',
  ciudad: 'Manizales',
  fechaFundacion: '1961-01-15',
  descripcion: null,
  activo: true,
  fechaCreacion: new Date(2026, 10, 1, 8, 0, 0),
};

const relacion: AficionadoEquipo = {
  id: 10,
  aficionado,
  equipo,
  fechaAsociacion: new Date(2026, 11, 6, 18, 45, 30),
};

describe('AficionadoMapper', () => {
  it('aResponse transforma entidad Aficionado y formatea fechaCreacion en ISO', () => {
    expect(AficionadoMapper.aResponse(aficionado)).toEqual({
      id: 3,
      usuarioId: 15,
      correo: 'dairo@gmail.com',
      nombre: 'Dairo Moreno',
      telefono: '3001234567',
      activo: true,
      fechaCreacion: '2026-12-05T09:05:07',
    });
  });

  it('aMisPerfiles construye ambos perfiles (caso Dairo Moreno)', () => {
    expect(AficionadoMapper.aMisPerfiles(usuario, aficionado, jugador)).toEqual(
      {
        usuarioId: 15,
        correo: 'dairo@gmail.com',
        hincha: {
          id: 3,
          nombre: 'Dairo Moreno',
          telefono: '3001234567',
        },
        jugador: {
          id: 7,
          nombreCompleto: 'Dairo Moreno',
          tipoDocumento: 'CC',
          numeroDocumento: '1053000000',
        },
      },
    );
  });

  it('aMisPerfiles retorna null cuando faltan perfiles', () => {
    expect(AficionadoMapper.aMisPerfiles(usuario, null, null)).toEqual({
      usuarioId: 15,
      correo: 'dairo@gmail.com',
      hincha: null,
      jugador: null,
    });
  });

  it('aEquipoInteres mapea relación AficionadoEquipo con EquipoResumen y fecha ISO', () => {
    expect(AficionadoMapper.aEquipoInteres(relacion)).toEqual({
      id: 10,
      equipo: {
        id: 4,
        nombre: 'Once Caldas',
        activo: true,
      },
      fechaAsociacion: '2026-12-06T18:45:30',
    });
  });

  it('aAficionadoResumen mapea datos del aficionado y fechaAsociacion en ISO', () => {
    expect(AficionadoMapper.aAficionadoResumen(relacion)).toEqual({
      id: 3,
      usuarioId: 15,
      nombre: 'Dairo Moreno',
      correo: 'dairo@gmail.com',
      telefono: '3001234567',
      fechaAsociacion: '2026-12-06T18:45:30',
    });
  });
});
