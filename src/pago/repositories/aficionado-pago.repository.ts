import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export interface PerfilAficionadoPago {
  id: number;
  nombre: string;
  correo: string;
}

@Injectable()
export class AficionadoPagoRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async buscarActivoPorUsuario(
    usuarioId: number,
  ): Promise<PerfilAficionadoPago | null> {
    const filas: {
      id: number | string;
      nombre: string;
      correo: string;
    }[] = await this.dataSource.query(
      'SELECT id, nombre, correo FROM aficionado WHERE usuario_id = ? AND activo = 1 LIMIT 1',
      [usuarioId],
    );
    const perfil = filas[0];
    return perfil
      ? {
          id: Number(perfil.id),
          nombre: perfil.nombre,
          correo: perfil.correo,
        }
      : null;
  }

  async buscarPorId(aficionadoId: number): Promise<PerfilAficionadoPago | null> {
    const filas: {
      id: number | string;
      nombre: string;
      correo: string;
    }[] = await this.dataSource.query(
      'SELECT id, nombre, correo FROM aficionado WHERE id = ? LIMIT 1',
      [aficionadoId],
    );
    const perfil = filas[0];
    return perfil
      ? {
          id: Number(perfil.id),
          nombre: perfil.nombre,
          correo: perfil.correo,
        }
      : null;
  }
}
