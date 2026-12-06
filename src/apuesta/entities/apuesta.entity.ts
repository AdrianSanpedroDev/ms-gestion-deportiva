import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Aficionado } from '../../aficionado/entities/aficionado.entity';
import { MetodoPagoAficionado } from '../../pago/entities/metodo-pago-aficionado.entity';
import { Partido } from '../../partido/entities/partido.entity';
import { EstadoApuesta } from './estado-apuesta.enum';
import { SeleccionApuesta } from './seleccion-apuesta.enum';

@Entity('apuesta')
export class Apuesta {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Aficionado, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'aficionado_id' })
  aficionado!: Aficionado;

  @ManyToOne(() => Partido, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'partido_id' })
  partido!: Partido;

  @ManyToOne(() => MetodoPagoAficionado, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'metodo_pago_aficionado_id' })
  metodoPagoAficionado!: MetodoPagoAficionado;

  @Column({ type: 'varchar', length: 10 })
  seleccion!: SeleccionApuesta;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  valor!: string;

  @Column({ type: 'decimal', precision: 6, scale: 2 })
  cuota!: string;

  @Column({ type: 'varchar', length: 12 })
  estado!: EstadoApuesta;

  @Column({
    name: 'valor_pagado',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  valorPagado!: string | null;

  @CreateDateColumn({
    name: 'fecha_apuesta',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaApuesta!: Date;

  @Column({ name: 'fecha_liquidacion', type: 'datetime', nullable: true })
  fechaLiquidacion!: Date | null;
}
