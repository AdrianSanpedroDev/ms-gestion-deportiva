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
import { CrearEscenarioDto } from './dto/crear-escenario.dto';
import { EscenarioResponseDto } from './dto/escenario-response.dto';
import { FiltrosEscenarioDto } from './dto/filtros-escenario.dto';
import { EscenarioService } from './escenario.service';

// HU-GE-01 · ACUERDOS 17.1. Solo recibe HTTP y responde: las reglas están en el service.
@Controller('escenarios')
export class EscenarioController {
  constructor(private readonly escenarioService: EscenarioService) {}

  @Post() // 201 por defecto en los POST de Nest
  crear(@Body() dto: CrearEscenarioDto): Promise<EscenarioResponseDto> {
    return this.escenarioService.crear(dto);
  }

  @Get()
  listar(
    @Query() filtros: FiltrosEscenarioDto,
  ): Promise<EscenarioResponseDto[]> {
    return this.escenarioService.listar(filtros);
  }

  @Get(':id')
  obtener(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<EscenarioResponseDto> {
    return this.escenarioService.obtener(id);
  }

  @Get(':id/subescenarios')
  subescenarios(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<EscenarioResponseDto[]> {
    return this.escenarioService.subescenarios(id);
  }

  @Put(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearEscenarioDto,
  ): Promise<EscenarioResponseDto> {
    return this.escenarioService.actualizar(id, dto);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstadoDto,
  ): Promise<EscenarioResponseDto> {
    return this.escenarioService.cambiarEstado(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT) // 204 sin cuerpo
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.escenarioService.eliminar(id);
  }
}
