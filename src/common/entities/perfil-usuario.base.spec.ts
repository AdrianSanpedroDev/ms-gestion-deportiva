import { getMetadataArgsStorage } from 'typeorm';
import { Aficionado } from '../../aficionado/entities/aficionado.entity';
import { Jugador } from '../../jugador/entities/jugador.entity';
import { PerfilUsuario } from './perfil-usuario.base';

describe('PerfilUsuario (herencia de perfiles)', () => {
  it('Aficionado y Jugador heredan de PerfilUsuario', () => {
    expect(new Aficionado()).toBeInstanceOf(PerfilUsuario);
    expect(new Jugador()).toBeInstanceOf(PerfilUsuario);
  });

  it('PerfilUsuario no se registra como @Entity pero hereda columnas a Aficionado y Jugador', () => {
    const storage = getMetadataArgsStorage();

    const tablaBase = storage.tables.find((t) => t.target === PerfilUsuario);
    expect(tablaBase).toBeUndefined();

    const tablaAficionado = storage.tables.find((t) => t.target === Aficionado);
    const tablaJugador = storage.tables.find((t) => t.target === Jugador);
    expect(tablaAficionado?.name).toBe('aficionado');
    expect(tablaJugador?.name).toBe('jugador');

    const columnasBase = storage.columns
      .filter((c) => c.target === PerfilUsuario)
      .map((c) => c.propertyName);
    expect(columnasBase).toEqual(
      expect.arrayContaining(['id', 'activo', 'fechaCreacion']),
    );

    const usuarioAficionado = storage.columns.find(
      (c) => c.target === Aficionado && c.propertyName === 'usuarioId',
    );
    const usuarioJugador = storage.columns.find(
      (c) => c.target === Jugador && c.propertyName === 'usuarioId',
    );
    expect(usuarioAficionado?.options.nullable).toBeUndefined();
    expect(usuarioJugador?.options.nullable).toBe(true);
    expect(usuarioJugador?.options.unique).toBe(true);
  });
});
