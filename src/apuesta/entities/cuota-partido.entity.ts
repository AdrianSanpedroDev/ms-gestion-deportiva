import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Partido } from '../../partido/entities/partido.entity';

@Entity('cuota_partido')
@Unique(['partido'])
export class CuotaPartido {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Partido, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'partido_id' })
  partido!: Partido;

  @Column({ name: 'cuota_local', type: 'decimal', precision: 6, scale: 2 })
  cuotaLocal!: string;

  @Column({ name: 'cuota_empate', type: 'decimal', precision: 6, scale: 2 })
  cuotaEmpate!: string;

  @Column({ name: 'cuota_visitante', type: 'decimal', precision: 6, scale: 2 })
  cuotaVisitante!: string;

  @Column({ name: 'apuestas_abiertas', type: 'boolean', default: true })
  apuestasAbiertas!: boolean;
}
