import { Injectable } from '@nestjs/common';
import { ApplicationException } from '../../common/errores/application.exception';
import { ErrorCase } from '../../common/errores/error-case.enum';
import { UsuarioToken } from '../../common/seguridad/usuario-token';
import {
  AficionadoPagoRepository,
  PerfilAficionadoPago,
} from '../repositories/aficionado-pago.repository';

@Injectable()
export class AficionadoPagoService {
  constructor(private readonly repository: AficionadoPagoRepository) {}

  async requerido(usuario?: UsuarioToken): Promise<PerfilAficionadoPago> {
    if (!usuario) {
      throw new ApplicationException(
        ErrorCase.FORBIDDEN,
        'No fue posible identificar al usuario actual',
      );
    }

    const perfil = await this.repository.buscarActivoPorUsuario(usuario.id);
    if (!perfil) {
      throw new ApplicationException(
        ErrorCase.FORBIDDEN,
        'Complete su perfil de hincha para realizar esta operación',
      );
    }
    return perfil;
  }

  buscarPorId(aficionadoId: number): Promise<PerfilAficionadoPago | null> {
    return this.repository.buscarPorId(aficionadoId);
  }
}
