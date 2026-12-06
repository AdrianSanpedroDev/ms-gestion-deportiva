import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Jugador } from '../../jugador/entities/jugador.entity';
import { Partido } from '../../partido/entities/partido.entity';
import { Pelota } from './pelota.entity';
import { TipoPosicion } from './tipo-posicion.enum';

// Tabla posicion_espacial (15.6): historial de posiciones (x, y en % del campo). Nunca se borra.
@Entity('posicion_espacial')
export class PosicionEspacial {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Partido, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'partido_id' })
  partido!: Partido;

  @Column({ type: 'varchar', length: 10 })
  tipo!: TipoPosicion;

  // Solo se llena si tipo = JUGADOR.
  @ManyToOne(() => Jugador, { nullable: true, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'jugador_id' })
  jugador!: Jugador | null;

  // Solo se llena si tipo = PELOTA.
  @ManyToOne(() => Pelota, { nullable: true, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'pelota_id' })
  pelota!: Pelota | null;

  // DECIMAL(5,2) llega como texto; el rango 0 a 100 lo valida el CHECK y el DTO.
  @Column({ type: 'decimal', precision: 5, scale: 2 })
  x!: string;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  y!: string;

  @CreateDateColumn({
    name: 'registrada_en',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  registradaEn!: Date;
}
