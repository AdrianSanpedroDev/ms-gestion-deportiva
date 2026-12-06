import { Column, Entity, Unique } from 'typeorm';
import { PerfilUsuario } from '../../common/entities/perfil-usuario.base';

@Entity('aficionado')
@Unique(['usuarioId'])
@Unique(['correo'])
export class Aficionado extends PerfilUsuario {
  @Column({ name: 'usuario_id', type: 'int' })
  usuarioId!: number;

  @Column({ type: 'varchar', length: 150 })
  correo!: string;

  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefono!: string | null;
}
