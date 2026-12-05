import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { EstadoDto } from '../common/dto/estado.dto';
import { UsuarioActual } from '../common/seguridad/usuario-actual.decorator';
import { UsuarioToken } from '../common/seguridad/usuario-token';
import { CrearMetodoPagoAficionadoDto } from './dto/crear-metodo-pago-aficionado.dto';
import { FiltrosMetodoPagoDto } from './dto/filtros-metodo-pago.dto';
import { PagoService } from './pago.service';

@Controller()
export class MetodoPagoController {
  constructor(private readonly pagoService: PagoService) {}

  @Get('metodos-pago')
  listarCatalogo() {
    return this.pagoService.listarCatalogo();
  }

  @Get('mis-metodos-pago')
  listarMisMetodos(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Query() filtros: FiltrosMetodoPagoDto,
  ) {
    return this.pagoService.listarMisMetodos(usuario, filtros);
  }

  @Post('mis-metodos-pago')
  crear(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: CrearMetodoPagoAficionadoDto,
  ) {
    return this.pagoService.crear(usuario, dto);
  }

  @Get('mis-metodos-pago/:id')
  obtener(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.pagoService.obtener(usuario, id);
  }

  @Put('mis-metodos-pago/:id')
  actualizar(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearMetodoPagoAficionadoDto,
  ) {
    return this.pagoService.actualizar(usuario, id, dto);
  }

  @Patch('mis-metodos-pago/:id/estado')
  cambiarEstado(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstadoDto,
  ) {
    return this.pagoService.cambiarEstado(usuario, id, dto);
  }

  @Delete('mis-metodos-pago/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.pagoService.eliminar(usuario, id);
  }
}
