import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  const campos: Record<string, string> = {};

  const agregarErrores = (
    errores: ValidationError[],
    prefijo = '',
  ): void => {
    for (const error of errores) {
      const campo = prefijo
        ? `${prefijo}.${error.property}`
        : error.property;
      const mensaje = Object.values(error.constraints ?? {})[0];
      if (mensaje) campos[campo] = mensaje;
      if (error.children?.length) agregarErrores(error.children, campo);
    }
  };

  agregarErrores(errors);
  return new BadRequestException(campos);
}
