import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

// Repositorio propio de B (ACUERDOS 3 y 4.1): solo para SQL especial que Repository<T> no hace bien.
// Es el ÚNICO lugar de seguimiento/ con SQL escrito a mano, y siempre con parámetros (?), nunca concatenado.
@Injectable()
export class PosicionRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Ids de la ÚLTIMA posición de cada jugador y de la pelota de un partido (ACUERDOS 17.4).
  // - WHERE partido_id = ?     : solo las posiciones de este partido (el ? lo llena mysql2, no se concatena).
  // - GROUP BY tipo, jugador_id: un grupo por jugador y un grupo para la pelota
  //                              (en la pelota jugador_id es NULL y los NULL forman su propio grupo).
  // - MAX(id)                  : de cada grupo, la fila más reciente, porque id es autoincremental.
  async idsUltimasPosiciones(partidoId: number): Promise<number[]> {
    const filas: { id: number | string }[] = await this.dataSource.query(
      'SELECT MAX(id) AS id FROM posicion_espacial WHERE partido_id = ? GROUP BY tipo, jugador_id',
      [partidoId],
    );

    // Number(...) por si el driver devuelve el id como texto.
    const ids: number[] = [];
    for (const fila of filas) {
      ids.push(Number(fila.id));
    }
    return ids;
  }
}
