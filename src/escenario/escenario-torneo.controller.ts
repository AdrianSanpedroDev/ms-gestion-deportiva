import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { AsignarEscenarioDto } from './dto/asignar-escenario.dto';
import { EscenarioTorneoResponseDto } from './dto/escenario-torneo-response.dto';
import { MensajeResponseDto } from './dto/mensaje-response.dto';
import { EscenarioTorneoService } from './escenario-torneo.service';

// HU-GE-02 · ACUERDOS 17.2. Solo recibe HTTP y responde: las reglas están en el service.
// Sin prefijo: las rutas viven bajo dos raíces (torneos/... y escenarios/...).
@Controller()
export class EscenarioTorneoController {
  constructor(
    private readonly escenarioTorneoService: EscenarioTorneoService,
  ) {}

  @Post('torneos/:torneoId/escenarios') // 201 por defecto
  asignar(
    @Param('torneoId', ParseIntPipe) torneoId: number,
    @Body() dto: AsignarEscenarioDto,
  ): Promise<EscenarioTorneoResponseDto> {
    return this.escenarioTorneoService.asignar(torneoId, dto);
  }

  @Get('torneos/:torneoId/escenarios')
  listarPorTorneo(
    @Param('torneoId', ParseIntPipe) torneoId: number,
  ): Promise<EscenarioTorneoResponseDto[]> {
    return this.escenarioTorneoService.listarPorTorneo(torneoId);
  }

  @Get('escenarios/:escenarioId/torneos')
  listarPorEscenario(
    @Param('escenarioId', ParseIntPipe) escenarioId: number,
  ): Promise<EscenarioTorneoResponseDto[]> {
    return this.escenarioTorneoService.listarPorEscenario(escenarioId);
  }

  @Delete('torneos/:torneoId/escenarios/:escenarioId') // 200 con mensaje
  retirar(
    @Param('torneoId', ParseIntPipe) torneoId: number,
    @Param('escenarioId', ParseIntPipe) escenarioId: number,
  ): Promise<MensajeResponseDto> {
    return this.escenarioTorneoService.retirar(torneoId, escenarioId);
  }
}
