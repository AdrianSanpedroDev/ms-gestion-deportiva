import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EscenarioTorneo } from './entities/escenario-torneo.entity';
import { Escenario } from './entities/escenario.entity';
import { Localidad } from './entities/localidad.entity';
import { EscenarioController } from './escenario.controller';
import { EscenarioService } from './escenario.service';

@Module({
  imports: [TypeOrmModule.forFeature([Escenario, EscenarioTorneo, Localidad])],
  controllers: [EscenarioController],
  providers: [EscenarioService],
})
export class EscenarioModule {}
