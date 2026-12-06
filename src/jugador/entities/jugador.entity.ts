import { Column, Entity, Unique } from 'typeorm';
import { PerfilUsuario } from '../../common/entities/perfil-usuario.base';
import { TipoDocumento } from './tipo-documento.enum';

@Entity('jugador')
@Unique(['tipoDocumento', 'numeroDocumento'])
export class Jugador extends PerfilUsuario {
  @Column({ name: 'tipo_documento', type: 'varchar', length: 20 })
  tipoDocumento!: TipoDocumento;

  @Column({ name: 'numero_documento', type: 'varchar', length: 20 })
  numeroDocumento!: string;

  @Column({ type: 'varchar', length: 100 })
  nombres!: string;

  @Column({ type: 'varchar', length: 100 })
  apellidos!: string;

  @Column({ name: 'fecha_nacimiento', type: 'date' })
  fechaNacimiento!: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefono!: string | null;

  // Id del usuario en ms_security (ACUERDOS 15.1). null = jugador creado por el admin sin cuenta.
  @Column({ name: 'usuario_id', type: 'int', nullable: true, unique: true })
  usuarioId!: number | null;
}
