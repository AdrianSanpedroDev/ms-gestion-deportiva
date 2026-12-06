import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity('escenario')
@Unique(['nombre'])
export class Escenario {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  direccion!: string | null;

  @Column({ type: 'int', nullable: true })
  capacidad!: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ciudad!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  // DATETIME sin microsegundos; las filas viejas recibieron CURRENT_TIMESTAMP en la migración.
  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaCreacion!: Date;

  @ManyToOne(() => Escenario, (escenario) => escenario.subescenarios, {
    nullable: true,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'escenario_padre_id' })
  escenarioPadre!: Escenario | null;

  @OneToMany(() => Escenario, (escenario) => escenario.escenarioPadre)
  subescenarios!: Escenario[];
}
