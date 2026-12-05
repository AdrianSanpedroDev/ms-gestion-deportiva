import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('metodo_pago')
@Unique(['codigo'])
export class MetodoPago {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 30 })
  codigo!: string;

  @Column({ type: 'varchar', length: 60 })
  nombre!: string;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;
}
