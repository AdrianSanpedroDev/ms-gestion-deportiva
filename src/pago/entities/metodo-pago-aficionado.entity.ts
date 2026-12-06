import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Aficionado } from '../../aficionado/entities/aficionado.entity';
import { MetodoPago } from './metodo-pago.entity';

@Entity('metodo_pago_aficionado')
export class MetodoPagoAficionado {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Aficionado, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'aficionado_id' })
  aficionado!: Aficionado;

  @ManyToOne(() => MetodoPago, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'metodo_pago_id' })
  metodoPago!: MetodoPago;

  @Column({ type: 'varchar', length: 60 })
  alias!: string;

  @Column({ type: 'varchar', length: 150 })
  titular!: string;

  @Column({ name: 'ultimos_digitos', type: 'varchar', length: 4, nullable: true })
  ultimosDigitos!: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  banco!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefono!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaCreacion!: Date;
}
