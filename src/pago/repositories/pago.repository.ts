import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class PagoRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async tieneOperaciones(metodoPagoAficionadoId: number): Promise<boolean> {
    const filas: { cantidad: number | string }[] =
      await this.dataSource.query(
        `SELECT
          (SELECT COUNT(*) FROM apuesta WHERE metodo_pago_aficionado_id = ?) +
          (SELECT COUNT(*) FROM boleto WHERE metodo_pago_aficionado_id = ?) AS cantidad`,
        [metodoPagoAficionadoId, metodoPagoAficionadoId],
      );
    return Number(filas[0]?.cantidad ?? 0) > 0;
  }
}
