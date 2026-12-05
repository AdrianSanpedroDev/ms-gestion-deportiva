import { MigrationInterface, QueryRunner } from 'typeorm';

// Migración Fase 0 Entrega 3 (Persona C): tablas aficionado, aficionado_equipo, conversacion y mensaje.
// Timestamp 1795600000000: corre después de BPartidosAnotaciones (1795500000000),
// deja 1795700000000 libre para B3EscenariosSeguimiento (Persona B)
// y corre antes de A3Pagos (1795800000000, que referencia aficionado(id)).
export class C3PerfilesChat1795600000000 implements MigrationInterface {
  name = 'C3PerfilesChat1795600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`aficionado\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`usuario_id\` int NOT NULL,
        \`correo\` varchar(150) NOT NULL,
        \`nombre\` varchar(150) NOT NULL,
        \`telefono\` varchar(20) NULL,
        \`activo\` tinyint NOT NULL DEFAULT 1,
        \`fecha_creacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE INDEX \`UQ_aficionado_usuario\` (\`usuario_id\`),
        UNIQUE INDEX \`UQ_aficionado_correo\` (\`correo\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `CREATE TABLE \`aficionado_equipo\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`aficionado_id\` int NOT NULL,
        \`equipo_id\` int NOT NULL,
        \`fecha_asociacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE INDEX \`UQ_aficionado_equipo\` (\`aficionado_id\`, \`equipo_id\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `CREATE TABLE \`conversacion\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`usuario_menor_id\` int NOT NULL,
        \`usuario_menor_correo\` varchar(150) NOT NULL,
        \`usuario_mayor_id\` int NOT NULL,
        \`usuario_mayor_correo\` varchar(150) NOT NULL,
        \`fecha_creacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`fecha_ultimo_mensaje\` datetime(0) NULL,
        UNIQUE INDEX \`UQ_conversacion_pareja\` (\`usuario_menor_id\`, \`usuario_mayor_id\`),
        INDEX \`IDX_conversacion_usuario_mayor\` (\`usuario_mayor_id\`),
        CONSTRAINT \`CHK_conversacion_orden\` CHECK (\`usuario_menor_id\` < \`usuario_mayor_id\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `CREATE TABLE \`mensaje\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`conversacion_id\` int NOT NULL,
        \`remitente_id\` int NOT NULL,
        \`contenido\` varchar(1000) NOT NULL,
        \`fecha_envio\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`leido\` tinyint NOT NULL DEFAULT 0,
        INDEX \`IDX_mensaje_conversacion_fecha\` (\`conversacion_id\`, \`fecha_envio\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `ALTER TABLE \`aficionado_equipo\` ADD CONSTRAINT \`FK_aficionado_equipo_aficionado\`
        FOREIGN KEY (\`aficionado_id\`) REFERENCES \`aficionado\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`aficionado_equipo\` ADD CONSTRAINT \`FK_aficionado_equipo_equipo\`
        FOREIGN KEY (\`equipo_id\`) REFERENCES \`equipo\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE \`mensaje\` ADD CONSTRAINT \`FK_mensaje_conversacion\`
        FOREIGN KEY (\`conversacion_id\`) REFERENCES \`conversacion\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`mensaje\` DROP FOREIGN KEY \`FK_mensaje_conversacion\``,
    );
    await queryRunner.query(`DROP TABLE \`mensaje\``);

    await queryRunner.query(`DROP TABLE \`conversacion\``);

    await queryRunner.query(
      `ALTER TABLE \`aficionado_equipo\` DROP FOREIGN KEY \`FK_aficionado_equipo_equipo\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`aficionado_equipo\` DROP FOREIGN KEY \`FK_aficionado_equipo_aficionado\``,
    );
    await queryRunner.query(`DROP TABLE \`aficionado_equipo\``);

    await queryRunner.query(`DROP TABLE \`aficionado\``);
  }
}
