import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Aficionado } from '../aficionado/entities/aficionado.entity';
import { PagoModule } from '../pago/pago.module';
import { MetodoPagoAficionado } from '../pago/entities/metodo-pago-aficionado.entity';
import { Partido } from '../partido/entities/partido.entity';
import { ApuestaController } from './apuesta.controller';
import { ApuestaService } from './apuesta.service';
import { Apuesta } from './entities/apuesta.entity';
import { CuotaPartido } from './entities/cuota-partido.entity';

@Module({
  imports: [
    PagoModule,
    TypeOrmModule.forFeature([
      Aficionado,
      Apuesta,
      CuotaPartido,
      Partido,
      MetodoPagoAficionado,
    ]),
  ],
  controllers: [ApuestaController],
  providers: [ApuestaService],
})
export class ApuestaModule {}
