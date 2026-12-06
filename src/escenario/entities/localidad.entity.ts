import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Escenario } from './escenario.entity';

// Tabla localidad (15.4): zonas de un escenario con su aforo y precio (Norte, Sur, VIP...).
@Entity('localidad')
@Unique(['escenario', 'nombre'])
export class Localidad {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Escenario, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'escenario_id' })
  escenario!: Escenario;

  @Column({ type: 'varchar', length: 60 })
  nombre!: string;

  @Column({ type: 'int' })
  capacidad!: number;

  // DECIMAL llega como texto ("50000.00") para no perder precisión: por eso es string.
  @Column({ type: 'decimal', precision: 12, scale: 2 })
  precio!: string;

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
