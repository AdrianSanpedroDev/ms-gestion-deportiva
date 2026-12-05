import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { UsuarioToken } from './usuario-token';

type RequestConUsuario = Request & { usuario?: UsuarioToken };

export const UsuarioActual = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UsuarioToken | undefined => {
    const request = context
      .switchToHttp()
      .getRequest<RequestConUsuario>();
    return request.usuario;
  },
);
