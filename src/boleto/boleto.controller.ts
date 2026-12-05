import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { Public } from '../common/seguridad/public.decorator';
import { UsuarioActual } from '../common/seguridad/usuario-actual.decorator';
import { UsuarioToken } from '../common/seguridad/usuario-token';
import { BoletoService } from './boleto.service';
import { CrearBoletoDto } from './dto/crear-boleto.dto';
import { EpaycoConfirmacionDto } from './dto/epayco-confirmacion.dto';

@Controller()
export class BoletoController {
  constructor(private readonly boletoService: BoletoService) {}

  @Get('entradas/partidos-disponibles')
  listarPartidosDisponibles() {
    return this.boletoService.listarPartidosDisponibles();
  }

  @Get('partidos/:partidoId/localidades-disponibles')
  listarLocalidadesDisponibles(
    @Param('partidoId', ParseIntPipe) partidoId: number,
  ) {
    return this.boletoService.listarLocalidadesDisponibles(partidoId);
  }

  @Post('mis-boletos')
  comprar(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: CrearBoletoDto,
  ) {
    return this.boletoService.comprar(usuario, dto);
  }

  @Get('mis-boletos')
  listarMisBoletos(@UsuarioActual() usuario: UsuarioToken | undefined) {
    return this.boletoService.listarMisBoletos(usuario);
  }

  @Get('mis-boletos/:id')
  obtenerMiBoleto(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.boletoService.obtenerMiBoleto(usuario, id);
  }

  @Get('partidos/:partidoId/boletos')
  listarPorPartido(@Param('partidoId', ParseIntPipe) partidoId: number) {
    return this.boletoService.listarPorPartido(partidoId);
  }

  @Public()
  @Post('pagos/epayco/confirmacion')
  @HttpCode(HttpStatus.OK)
  confirmarPago(@Body() dto: EpaycoConfirmacionDto) {
    return this.boletoService.confirmarPago(dto);
  }
}
