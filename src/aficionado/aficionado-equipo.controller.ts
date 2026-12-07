import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { UsuarioActual } from '../common/seguridad/usuario-actual.decorator';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import { AficionadoEquipoService } from './aficionado-equipo.service';
import type { AficionadoResumenDto } from './dto/aficionado-resumen.dto';
import { AgregarEquipoInteresDto } from './dto/agregar-equipo-interes.dto';
import type { EquipoInteresResponseDto } from './dto/equipo-interes-response.dto';

// HU-GE-05 · ACUERDOS 17.8. Solo recibe HTTP, valida parámetros y delega al service.
@Controller()
export class AficionadoEquipoController {
  constructor(
    private readonly aficionadoEquipoService: AficionadoEquipoService,
  ) {}

  @Get('mis-equipos')
  listarMisEquipos(
    @UsuarioActual() usuario: UsuarioToken | undefined,
  ): Promise<EquipoInteresResponseDto[]> {
    return this.aficionadoEquipoService.listarMisEquipos(usuario);
  }

  @Post('mis-equipos')
  agregarEquipo(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: AgregarEquipoInteresDto,
  ): Promise<EquipoInteresResponseDto> {
    return this.aficionadoEquipoService.agregarEquipo(usuario, dto.equipoId);
  }

  @Delete('mis-equipos/:equipoId')
  @HttpCode(HttpStatus.OK)
  retirarEquipo(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Param('equipoId', ParseIntPipe) equipoId: number,
  ): Promise<{ mensaje: string }> {
    return this.aficionadoEquipoService.retirarEquipo(usuario, equipoId);
  }

  @Get('equipos/:equipoId/aficionados')
  listarAficionadosPorEquipo(
    @Param('equipoId', ParseIntPipe) equipoId: number,
  ): Promise<AficionadoResumenDto[]> {
    return this.aficionadoEquipoService.listarAficionadosPorEquipo(equipoId);
  }
}
