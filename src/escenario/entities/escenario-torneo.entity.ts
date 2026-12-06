import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Torneo } from '../../torneo/entities/torneo.entity';
import { Escenario } from './escenario.entity';

// Tabla escenario_torneo (15.3): qué escenarios usa cada torneo. Un escenario no se repite en el mismo torneo.
@Entity('escenario_torneo')
@Unique(['escenario', 'torneo'])
export class EscenarioTorneo {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Escenario, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'escenario_id' })
  escenario!: Escenario;

  // Torneo es de otro módulo: solo se referencia la clase, sin @OneToMany allá.
  @ManyToOne(() => Torneo, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'torneo_id' })
  torneo!: Torneo;

  @CreateDateColumn({
    name: 'fecha_asignacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaAsignacion!: Date;
}
