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
import { CrearLocalidadDto } from './dto/crear-localidad.dto';
import { FiltrosLocalidadDto } from './dto/filtros-localidad.dto';
import { LocalidadResponseDto } from './dto/localidad-response.dto';
import { LocalidadService } from './localidad.service';

// HU-GE-03 · ACUERDOS 17.3. Solo recibe HTTP y responde: las reglas están en el service.
// Sin prefijo en @Controller() porque las rutas viven bajo dos raíces: escenarios/... y localidades/...
@Controller()
export class LocalidadController {
  constructor(private readonly localidadService: LocalidadService) {}

  @Post('escenarios/:escenarioId/localidades') // 201 por defecto en los POST de Nest
  crear(
    @Param('escenarioId', ParseIntPipe) escenarioId: number,
    @Body() dto: CrearLocalidadDto,
  ): Promise<LocalidadResponseDto> {
    return this.localidadService.crear(escenarioId, dto);
  }

  @Get('escenarios/:escenarioId/localidades')
  listar(
    @Param('escenarioId', ParseIntPipe) escenarioId: number,
    @Query() filtros: FiltrosLocalidadDto,
  ): Promise<LocalidadResponseDto[]> {
    return this.localidadService.listar(escenarioId, filtros);
  }

  @Get('localidades/:id')
  obtener(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<LocalidadResponseDto> {
    return this.localidadService.obtener(id);
  }

  @Put('localidades/:id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearLocalidadDto,
  ): Promise<LocalidadResponseDto> {
    return this.localidadService.actualizar(id, dto);
  }

  @Patch('localidades/:id/estado')
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstadoDto,
  ): Promise<LocalidadResponseDto> {
    return this.localidadService.cambiarEstado(id, dto);
  }

  @Delete('localidades/:id')
  @HttpCode(HttpStatus.NO_CONTENT) // 204 sin cuerpo
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.localidadService.eliminar(id);
  }
}
