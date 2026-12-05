import { aFechaHoraIso } from '../../common/utils/fechas';
import { MetodoPagoAficionadoResponseDto } from '../dto/metodo-pago-aficionado-response.dto';
import { MetodoPagoResponseDto } from '../dto/metodo-pago-response.dto';
import { MetodoPagoAficionado } from '../entities/metodo-pago-aficionado.entity';
import { MetodoPago } from '../entities/metodo-pago.entity';

export class MetodoPagoMapper {
  static aCatalogo(metodo: MetodoPago): MetodoPagoResponseDto {
    return {
      id: metodo.id,
      codigo: metodo.codigo,
      nombre: metodo.nombre,
    };
  }

  static aAficionado(
    metodo: MetodoPagoAficionado,
  ): MetodoPagoAficionadoResponseDto {
    return {
      id: metodo.id,
      metodoPago: this.aCatalogo(metodo.metodoPago),
      alias: metodo.alias,
      titular: metodo.titular,
      ultimosDigitos: metodo.ultimosDigitos,
      banco: metodo.banco,
      telefono: metodo.telefono,
      activo: metodo.activo,
      fechaCreacion: aFechaHoraIso(metodo.fechaCreacion),
    };
  }
}
