import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Aficionado } from '../../aficionado/entities/aficionado.entity';
import { MetodoPagoAficionado } from '../../pago/entities/metodo-pago-aficionado.entity';
import { Partido } from '../../partido/entities/partido.entity';
import { Localidad } from '../../escenario/entities/localidad.entity';
import { EstadoBoleto } from './estado-boleto.enum';

@Entity('boleto')
@Unique(['referencia'])
export class Boleto {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Aficionado, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'aficionado_id' })
  aficionado!: Aficionado;

  @ManyToOne(() => Partido, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'partido_id' })
  partido!: Partido;

  @ManyToOne(() => Localidad, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'localidad_id' })
  localidad!: Localidad;

  @ManyToOne(() => MetodoPagoAficionado, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'metodo_pago_aficionado_id' })
  metodoPagoAficionado!: MetodoPagoAficionado;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  valor!: string;

  @Column({ type: 'varchar', length: 15 })
  estado!: EstadoBoleto;

  @Column({ type: 'varchar', length: 40 })
  referencia!: string;

  @Column({ name: 'ref_payco', type: 'varchar', length: 40, nullable: true })
  refPayco!: string | null;

  @Column({ name: 'codigo_respuesta', type: 'int', nullable: true })
  codigoRespuesta!: number | null;

  @CreateDateColumn({
    name: 'fecha_compra',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaCompra!: Date;

  @Column({ name: 'fecha_pago', type: 'datetime', nullable: true })
  fechaPago!: Date | null;
}
