import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { UsuarioActual } from '../common/seguridad/usuario-actual.decorator';
import { UsuarioToken } from '../common/seguridad/usuario-token';
import { ApuestaService } from './apuesta.service';
import { CrearApuestaDto } from './dto/crear-apuesta.dto';
import { CrearCuotaPartidoDto } from './dto/crear-cuota-partido.dto';
import { FiltrosApuestaDto } from './dto/filtros-apuesta.dto';

@Controller()
export class ApuestaController {
  constructor(private readonly apuestaService: ApuestaService) {}

  @Put('partidos/:partidoId/cuotas')
  actualizarCuotas(
    @Param('partidoId', ParseIntPipe) partidoId: number,
    @Body() dto: CrearCuotaPartidoDto,
  ) {
    return this.apuestaService.actualizarCuotas(partidoId, dto);
  }

  @Get('apuestas/partidos-disponibles')
  listarPartidosDisponibles() {
    return this.apuestaService.listarPartidosDisponibles();
  }

  @Post('mis-apuestas')
  crear(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: CrearApuestaDto,
  ) {
    return this.apuestaService.crear(usuario, dto);
  }

  @Get('mis-apuestas')
  listarMisApuestas(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Query() filtros: FiltrosApuestaDto,
  ) {
    return this.apuestaService.listarMisApuestas(usuario, filtros);
  }

  @Patch('mis-apuestas/:id/cancelacion')
  cancelar(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.apuestaService.cancelar(usuario, id);
  }

  @Get('partidos/:partidoId/apuestas')
  listarPorPartido(@Param('partidoId', ParseIntPipe) partidoId: number) {
    return this.apuestaService.listarPorPartido(partidoId);
  }

  @Post('partidos/:partidoId/apuestas/liquidacion')
  liquidar(@Param('partidoId', ParseIntPipe) partidoId: number) {
    return this.apuestaService.liquidar(partidoId);
  }
}
