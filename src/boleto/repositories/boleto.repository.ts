import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';

export interface LocalidadPago {
  id: number | string;
  escenarioId: number | string;
  nombre: string;
  capacidad: number | string;
  precio: number | string;
  activo: boolean | number;
}

export interface LocalidadConDisponibilidad extends LocalidadPago {
  vendidos: number | string;
}

@Injectable()
export class BoletoRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async buscarLocalidad(
    localidadId: number,
    manager?: EntityManager,
    bloquear = false,
  ): Promise<LocalidadPago | null> {
    const sql = `SELECT id, escenario_id AS escenarioId, nombre, capacidad, precio, activo
      FROM localidad WHERE id = ?${bloquear ? ' FOR UPDATE' : ''}`;
    const filas: LocalidadPago[] = await (manager ?? this.dataSource).query(
      sql,
      [localidadId],
    );
    return filas[0] ?? null;
  }

  async listarLocalidadesActivas(
    partidoId: number,
    escenarioId: number,
  ): Promise<LocalidadConDisponibilidad[]> {
    return this.dataSource.query(
      `SELECT l.id, l.escenario_id AS escenarioId, l.nombre, l.capacidad,
        l.precio, l.activo, COUNT(b.id) AS vendidos
      FROM localidad l
      LEFT JOIN boleto b
        ON b.localidad_id = l.id
        AND b.partido_id = ?
        AND b.estado IN (?, ?)
      WHERE l.escenario_id = ? AND l.activo = 1
      GROUP BY l.id, l.escenario_id, l.nombre, l.capacidad, l.precio, l.activo
      ORDER BY l.nombre ASC`,
      [partidoId, 'PENDIENTE_PAGO', 'PAGADO', escenarioId],
    );
  }

  async escenarioActivo(
    escenarioId: number,
    manager?: EntityManager,
  ): Promise<boolean> {
    const filas: { activo: boolean | number }[] =
      await (manager ?? this.dataSource).query(
        'SELECT activo FROM escenario WHERE id = ? LIMIT 1',
        [escenarioId],
      );
    return filas.length > 0 && Boolean(Number(filas[0].activo));
  }
}
