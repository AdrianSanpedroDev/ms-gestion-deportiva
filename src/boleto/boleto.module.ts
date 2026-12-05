import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PagoModule } from '../pago/pago.module';
import { MetodoPagoAficionado } from '../pago/entities/metodo-pago-aficionado.entity';
import { Partido } from '../partido/entities/partido.entity';
import { BoletoController } from './boleto.controller';
import { BoletoService } from './boleto.service';
import { Boleto } from './entities/boleto.entity';
import { BoletoRepository } from './repositories/boleto.repository';
import { EpaycoClient } from './epayco-client';

@Module({
  imports: [
    PagoModule,
    TypeOrmModule.forFeature([Boleto, Partido, MetodoPagoAficionado]),
  ],
  controllers: [BoletoController],
  providers: [BoletoService, BoletoRepository, EpaycoClient],
})
export class BoletoModule {}
