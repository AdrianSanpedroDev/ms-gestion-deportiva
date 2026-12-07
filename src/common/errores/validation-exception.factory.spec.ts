import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { plainToInstance, Type } from 'class-transformer';
import { IsString, ValidateNested, validate } from 'class-validator';
import { HttpExceptionFilter } from './http-exception.filter';
import { validationExceptionFactory } from './validation-exception.factory';

class PosicionDto {
  @IsString({ message: 'El tipo debe ser texto' })
  tipo!: string;
}

class PosicionesDto {
  @ValidateNested({ each: true })
  @Type(() => PosicionDto)
  posiciones!: PosicionDto[];
}

describe('validationExceptionFactory', () => {
  it('incluye errores de campos dentro de DTOs anidados usando la ruta del campo', async () => {
    const dto = plainToInstance(PosicionesDto, {
      posiciones: [{ tipo: 42 }],
    });
    const errors = await validate(dto);
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;

    new HttpExceptionFilter().catch(validationExceptionFactory(errors), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      'posiciones.0.tipo': 'El tipo debe ser texto',
    });
  });
});
