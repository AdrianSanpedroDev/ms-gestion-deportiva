import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { UsuarioActual } from '../common/seguridad/usuario-actual.decorator';
import type { UsuarioToken } from '../common/seguridad/usuario-token';
import type { AficionadoResponseDto } from './dto/aficionado-response.dto';
import { GuardarHinchaDto } from './dto/guardar-hincha.dto';
import type { MisPerfilesResponseDto } from './dto/mis-perfiles-response.dto';
import { PerfilUsuarioService } from './perfil-usuario.service';

// ACUERDOS 17.6. Solo recibe HTTP, extrae @UsuarioActual() y delega al service.
@Controller('mis-perfiles')
export class PerfilUsuarioController {
  constructor(private readonly perfilUsuarioService: PerfilUsuarioService) {}

  @Get()
  obtenerMisPerfiles(
    @UsuarioActual() usuario: UsuarioToken | undefined,
  ): Promise<MisPerfilesResponseDto> {
    return this.perfilUsuarioService.obtenerMisPerfiles(usuario);
  }

  @Post('hincha')
  crearPerfilHincha(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: GuardarHinchaDto,
  ): Promise<AficionadoResponseDto> {
    return this.perfilUsuarioService.crearPerfilHincha(usuario, dto);
  }

  @Put('hincha')
  actualizarPerfilHincha(
    @UsuarioActual() usuario: UsuarioToken | undefined,
    @Body() dto: GuardarHinchaDto,
  ): Promise<AficionadoResponseDto> {
    return this.perfilUsuarioService.actualizarPerfilHincha(usuario, dto);
  }
}
