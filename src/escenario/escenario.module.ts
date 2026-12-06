import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Boleto } from '../boleto/entities/boleto.entity';
import { Partido } from '../partido/entities/partido.entity';
import { EscenarioTorneo } from './entities/escenario-torneo.entity';
import { Escenario } from './entities/escenario.entity';
import { Localidad } from './entities/localidad.entity';
import { EscenarioController } from './escenario.controller';
import { EscenarioService } from './escenario.service';
import { LocalidadController } from './localidad.controller';
import { LocalidadService } from './localidad.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Escenario,
      EscenarioTorneo,
      Localidad,
      Partido,
      Boleto,
    ]),
  ],
  controllers: [EscenarioController, LocalidadController],
  providers: [EscenarioService, LocalidadService],
})
export class EscenarioModule {}
