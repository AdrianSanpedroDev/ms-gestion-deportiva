import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity('conversacion')
@Unique(['usuarioMenorId', 'usuarioMayorId'])
@Check('`usuario_menor_id` < `usuario_mayor_id`')
export class Conversacion {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'usuario_menor_id', type: 'int' })
  usuarioMenorId!: number;

  @Column({ name: 'usuario_menor_correo', type: 'varchar', length: 150 })
  usuarioMenorCorreo!: string;

  @Column({ name: 'usuario_mayor_id', type: 'int' })
  usuarioMayorId!: number;

  @Column({ name: 'usuario_mayor_correo', type: 'varchar', length: 150 })
  usuarioMayorCorreo!: string;

  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaCreacion!: Date;

  @Column({
    name: 'fecha_ultimo_mensaje',
    type: 'datetime',
    precision: 0,
    nullable: true,
  })
  fechaUltimoMensaje!: Date | null;
}
