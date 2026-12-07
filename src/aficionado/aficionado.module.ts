import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipo } from '../equipo/entities/equipo.entity';
import { Jugador } from '../jugador/entities/jugador.entity';
import { AficionadoEquipoController } from './aficionado-equipo.controller';
import { AficionadoEquipoService } from './aficionado-equipo.service';
import { AficionadoEquipo } from './entities/aficionado-equipo.entity';
import { Aficionado } from './entities/aficionado.entity';
import { PerfilUsuarioController } from './perfil-usuario.controller';
import { PerfilUsuarioService } from './perfil-usuario.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Aficionado, AficionadoEquipo, Equipo, Jugador]),
  ],
  controllers: [PerfilUsuarioController, AficionadoEquipoController],
  providers: [PerfilUsuarioService, AficionadoEquipoService],
})
export class AficionadoModule {}
