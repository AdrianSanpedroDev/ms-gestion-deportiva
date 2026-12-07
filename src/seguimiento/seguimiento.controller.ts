import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Public } from '../common/seguridad/public.decorator';
import { FiltrosPosicionesDto } from './dto/filtros-posiciones.dto';
import { PelotaRequestDto } from './dto/pelota-request.dto';
import { PelotaResponseDto } from './dto/pelota-response.dto';
import { PizarraResponseDto } from './dto/pizarra-response.dto';
import { PosicionResponseDto } from './dto/posicion-response.dto';
import { PosicionesRequestDto } from './dto/posiciones-request.dto';
import { SeguimientoService } from './seguimiento.service';

// HU-GC-09 · ACUERDOS 17.4. Solo recibe HTTP y responde: las reglas están en el service.
// @Controller() sin prefijo: cada método lleva la ruta completa (como PartidoController).
@Controller()
export class SeguimientoController {
  constructor(private readonly seguimientoService: SeguimientoService) {}

  // @Public(): el SecurityGuard no pide token. La llama el script de Python, que se identifica
  // con la clave del encabezado X-Simulador-Key (un token de usuario dura 15 minutos y cortaría la demo).
  @Public()
  @Post('partidos/:partidoId/posiciones') // 201 por defecto en los POST de Nest
  registrarPosiciones(
    @Param('partidoId', ParseIntPipe) partidoId: number,
    @Headers('x-simulador-key') clave: string | undefined,
    @Body() dto: PosicionesRequestDto,
  ): Promise<PosicionResponseDto[]> {
    return this.seguimientoService.registrarPosiciones(partidoId, clave, dto);
  }

  @Get('partidos/:partidoId/pizarra')
  obtenerPizarra(
    @Param('partidoId', ParseIntPipe) partidoId: number,
  ): Promise<PizarraResponseDto> {
    return this.seguimientoService.obtenerPizarra(partidoId);
  }

  @Get('partidos/:partidoId/posiciones')
  listarPosiciones(
    @Param('partidoId', ParseIntPipe) partidoId: number,
    @Query() filtros: FiltrosPosicionesDto,
  ): Promise<PosicionResponseDto[]> {
    return this.seguimientoService.listarPosiciones(partidoId, filtros);
  }

  @Put('partidos/:partidoId/pelota') // 200 por defecto en los PUT
  asignarPelota(
    @Param('partidoId', ParseIntPipe) partidoId: number,
    @Body() dto: PelotaRequestDto,
  ): Promise<PelotaResponseDto> {
    return this.seguimientoService.asignarPelota(partidoId, dto);
  }
}
