import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Partido } from '../../partido/entities/partido.entity';

// Tabla pelota (15.5): una sola pelota por partido (partido_id UNIQUE).
@Entity('pelota')
export class Pelota {
  @PrimaryGeneratedColumn()
  id!: number;

  // Uno a uno: la FK partido_id vive en ESTA tabla; sin lado inverso en Partido.
  @OneToOne(() => Partido, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'partido_id' })
  partido!: Partido;

  @Column({ type: 'varchar', length: 100, nullable: true })
  descripcion!: string | null;

  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaCreacion!: Date;
}
