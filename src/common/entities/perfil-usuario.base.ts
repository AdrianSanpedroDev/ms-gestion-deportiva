import { Column, CreateDateColumn, PrimaryGeneratedColumn } from 'typeorm';

// Superclase abstracta sin @Entity (Concrete Table Inheritance / MappedSuperclass).
// Aficionado y Jugador heredan estos campos comunes pero mantienen sus propias tablas en MySQL
// (aficionado y jugador) para permitir que un mismo usuario tenga ambos perfiles a la vez.
export abstract class PerfilUsuario {
  @PrimaryGeneratedColumn()
  id!: number;

  // Cada subclase declara su @Column porque en aficionado es NOT NULL y en jugador es NULL.
  abstract usuarioId: number | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  // DATETIME sin microsegundos (ACUERDOS 5.5): TypeORM 1.1.2 lo hidrata como Date.
  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  fechaCreacion!: Date;
}
