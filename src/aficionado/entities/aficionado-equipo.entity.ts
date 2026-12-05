import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Equipo } from '../../equipo/entities/equipo.entity';
import { Aficionado } from './aficionado.entity';

@Entity('aficionado_equipo')
@Unique(['aficionado', 'equipo'])
export class AficionadoEquipo {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Aficionado, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'aficionado_id' })
  aficionado!: Aficionado;

  @ManyToOne(() => Equipo, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'equipo_id' })
  equipo!: Equipo;

  @CreateDateColumn({
    name: 'fecha_asociacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaAsociacion!: Date;
}
