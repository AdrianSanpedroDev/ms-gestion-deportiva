import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Conversacion } from './conversacion.entity';

@Entity('mensaje')
export class Mensaje {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Conversacion, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'conversacion_id' })
  conversacion!: Conversacion;

  @Column({ name: 'remitente_id', type: 'int' })
  remitenteId!: number;

  @Column({ type: 'varchar', length: 1000 })
  contenido!: string;

  @CreateDateColumn({
    name: 'fecha_envio',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaEnvio!: Date;

  @Column({ type: 'boolean', default: false })
  leido!: boolean;
}
