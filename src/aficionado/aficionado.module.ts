import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipo } from '../equipo/entities/equipo.entity';
import { Aficionado } from './entities/aficionado.entity';
import { AficionadoEquipo } from './entities/aficionado-equipo.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Aficionado, AficionadoEquipo, Equipo])],
})
export class AficionadoModule {}
