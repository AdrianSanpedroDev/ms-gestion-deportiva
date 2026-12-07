import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
// Todas las entidades son de B (seguimiento/, partido/ y jugador/): no hay entidades ajenas.
import { EquipoJugador } from '../jugador/entities/equipo-jugador.entity';
import { Partido } from '../partido/entities/partido.entity';
import { Pelota } from './entities/pelota.entity';
import { PosicionEspacial } from './entities/posicion-espacial.entity';
import { PosicionRepository } from './repositories/posicion.repository';
import { SeguimientoController } from './seguimiento.controller';
import { SeguimientoGateway } from './seguimiento.gateway';
import { SeguimientoService } from './seguimiento.service';

// Módulo de B: seguimiento del partido / pizarra (GC-09). A lo importa en app.module.ts.
// El service y el gateway se necesitan entre sí (forwardRef en los dos).
@Module({
  imports: [
    TypeOrmModule.forFeature([Pelota, PosicionEspacial, Partido, EquipoJugador]),
  ],
  controllers: [SeguimientoController],
  providers: [SeguimientoService, SeguimientoGateway, PosicionRepository],
})
export class SeguimientoModule {}
