import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Aficionado } from '../aficionado/entities/aficionado.entity';
import { MetodoPagoAficionado } from './entities/metodo-pago-aficionado.entity';
import { MetodoPago } from './entities/metodo-pago.entity';
import { MetodoPagoController } from './metodo-pago.controller';
import { AficionadoPagoRepository } from './repositories/aficionado-pago.repository';
import { PagoRepository } from './repositories/pago.repository';
import { AficionadoPagoService } from './services/aficionado-pago.service';
import { PagoService } from './pago.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Aficionado, MetodoPago, MetodoPagoAficionado]),
  ],
  controllers: [MetodoPagoController],
  providers: [
    PagoService,
    PagoRepository,
    AficionadoPagoRepository,
    AficionadoPagoService,
  ],
  exports: [AficionadoPagoService],
})
export class PagoModule {}
