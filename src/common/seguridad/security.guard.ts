import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import axios from 'axios';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { UsuarioToken } from './usuario-token';

interface PermissionValidationResponse {
  allowed: boolean;
}

interface JwtPayload {
  sub?: unknown;
  email?: unknown;
}

type RequestConUsuario = Request & { usuario?: UsuarioToken };

@Injectable()
export class SecurityGuard implements CanActivate {
  private readonly logger = new Logger(SecurityGuard.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<RequestConUsuario>();
    if (
      this.configService.get<string>('SEGURIDAD_HABILITADA', 'true') === 'false'
    ) {
      request.usuario = this.usuarioDePrueba();
      return true;
    }

    const token = this.extractBearerToken(request.headers.authorization);

    const securityBaseUrl = this.configService
      .get<string>('MS_SECURITY')
      ?.replace(/\/+$/, '');
    if (!securityBaseUrl) {
      this.logger.error('MS_SECURITY no está configurada');
      throw new ServiceUnavailableException(
        'Servicio de seguridad no configurado',
      );
    }

    try {
      const response = await axios.post<PermissionValidationResponse>(
        `${securityBaseUrl}/api/internal/security/permissions-validation`,
        {
          // No incluye query string porque los permisos en ms_security se registran por ruta y método.
          url: request.path,
          method: request.method,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        },
      );

      if (response.data.allowed === true) {
        request.usuario = this.usuarioDelToken(token);
        return true;
      }

      throw new ForbiddenException(
        'No tiene permiso para acceder a este recurso',
      );
    } catch (error) {
      if (
        error instanceof ForbiddenException ||
        error instanceof UnauthorizedException
      ) {
        throw error;
      }

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        this.logger.warn(
          `Validación de permisos rechazada: ${status ?? error.code ?? 'sin respuesta'}`,
        );

        if (status === 401) {
          throw new UnauthorizedException('Token inválido o expirado');
        }
        if (status === 403) {
          throw new ForbiddenException(
            'No tiene permiso para acceder a este recurso',
          );
        }
      }

      this.logger.error('No fue posible consultar el servicio de seguridad');
      throw new ServiceUnavailableException(
        'Servicio de seguridad no disponible',
      );
    }
  }

  private extractBearerToken(authorization?: string): string {
    if (!authorization) {
      throw new UnauthorizedException('Token de autorización faltante');
    }

    const parts = authorization.split(' ');
    const [scheme, token] = parts;
    if (scheme !== 'Bearer' || !token || parts.length !== 2) {
      throw new UnauthorizedException('Formato de Authorization inválido');
    }

    return token;
  }

  private usuarioDelToken(token: string): UsuarioToken {
    const payloadEncoded = token.split('.')[1];
    if (!payloadEncoded) {
      throw new UnauthorizedException('El token no contiene un usuario válido');
    }

    let payload: JwtPayload;
    try {
      const decoded: unknown = JSON.parse(
        Buffer.from(payloadEncoded, 'base64url').toString('utf8'),
      );
      if (typeof decoded !== 'object' || decoded === null) {
        throw new Error('El payload del token no es un objeto');
      }
      payload = decoded as JwtPayload;
    } catch {
      throw new UnauthorizedException('El token no contiene un usuario válido');
    }

    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || id < 1 || typeof payload.email !== 'string') {
      throw new UnauthorizedException('El token no contiene un usuario válido');
    }

    const correo = payload.email.trim();
    if (!correo) {
      throw new UnauthorizedException('El token no contiene un usuario válido');
    }

    return { id, correo };
  }

  private usuarioDePrueba(): UsuarioToken | undefined {
    const id = Number(this.configService.get<string>('USUARIO_PRUEBA_ID'));
    const correo = this.configService
      .get<string>('USUARIO_PRUEBA_CORREO')
      ?.trim();

    if (!Number.isSafeInteger(id) || id < 1 || !correo) return undefined;
    return { id, correo };
  }
}
