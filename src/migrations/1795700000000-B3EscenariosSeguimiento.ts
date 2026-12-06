import { MigrationInterface, QueryRunner } from 'typeorm';

// Migración Fase 0 Entrega 3 (Persona B): escenarios, localidades, pelota y posiciones.
// Timestamp 1795700000000: corre después de C3PerfilesChat (1795600000000)
// y antes de A3Pagos (1795800000000), porque boleto.localidad_id tiene una FK hacia localidad(id)
// y esa tabla tiene que existir ya cuando A3Pagos se ejecute.
export class B3EscenariosSeguimiento1795700000000 implements MigrationInterface {
  name = 'B3EscenariosSeguimiento1795700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Columnas nuevas en tablas que YA tienen filas: por eso activo y fecha_creacion llevan DEFAULT.
    await queryRunner.query(
      `ALTER TABLE \`escenario\`
        ADD \`ciudad\` varchar(100) NULL,
        ADD \`activo\` tinyint NOT NULL DEFAULT 1,
        ADD \`fecha_creacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP`,
    );

    // usuario_id NULL = jugador creado por el administrador sin cuenta (ACUERDOS 15.1).
    await queryRunner.query(
      `ALTER TABLE \`jugador\`
        ADD \`usuario_id\` int NULL,
        ADD UNIQUE INDEX \`UQ_jugador_usuario\` (\`usuario_id\`)`,
    );

    await queryRunner.query(
      `CREATE TABLE \`escenario_torneo\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`escenario_id\` int NOT NULL,
        \`torneo_id\` int NOT NULL,
        \`fecha_asignacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE INDEX \`UQ_escenario_torneo\` (\`escenario_id\`, \`torneo_id\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `CREATE TABLE \`localidad\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`escenario_id\` int NOT NULL,
        \`nombre\` varchar(60) NOT NULL,
        \`capacidad\` int NOT NULL,
        \`precio\` decimal(12,2) NOT NULL,
        \`activo\` tinyint NOT NULL DEFAULT 1,
        \`fecha_creacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE INDEX \`UQ_localidad_escenario_nombre\` (\`escenario_id\`, \`nombre\`),
        CONSTRAINT \`CHK_localidad_capacidad\` CHECK (\`capacidad\` > 0),
        CONSTRAINT \`CHK_localidad_precio\` CHECK (\`precio\` >= 0),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `CREATE TABLE \`pelota\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`partido_id\` int NOT NULL,
        \`descripcion\` varchar(100) NULL,
        \`fecha_creacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE INDEX \`UQ_pelota_partido\` (\`partido_id\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    await queryRunner.query(
      `CREATE TABLE \`posicion_espacial\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`partido_id\` int NOT NULL,
        \`tipo\` varchar(10) NOT NULL,
        \`jugador_id\` int NULL,
        \`pelota_id\` int NULL,
        \`x\` decimal(5,2) NOT NULL,
        \`y\` decimal(5,2) NOT NULL,
        \`registrada_en\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX \`IDX_posicion_partido_fecha\` (\`partido_id\`, \`registrada_en\`),
        CONSTRAINT \`CHK_posicion_x\` CHECK (\`x\` >= 0 AND \`x\` <= 100),
        CONSTRAINT \`CHK_posicion_y\` CHECK (\`y\` >= 0 AND \`y\` <= 100),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB`,
    );

    // FK al final, cuando todas las tablas ya existen.
    await queryRunner.query(
      `ALTER TABLE \`escenario_torneo\` ADD CONSTRAINT \`FK_escenario_torneo_escenario\`
        FOREIGN KEY (\`escenario_id\`) REFERENCES \`escenario\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`escenario_torneo\` ADD CONSTRAINT \`FK_escenario_torneo_torneo\`
        FOREIGN KEY (\`torneo_id\`) REFERENCES \`torneo\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`localidad\` ADD CONSTRAINT \`FK_localidad_escenario\`
        FOREIGN KEY (\`escenario_id\`) REFERENCES \`escenario\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`pelota\` ADD CONSTRAINT \`FK_pelota_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partido\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`posicion_espacial\` ADD CONSTRAINT \`FK_posicion_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partido\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`posicion_espacial\` ADD CONSTRAINT \`FK_posicion_jugador\`
        FOREIGN KEY (\`jugador_id\`) REFERENCES \`jugador\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`posicion_espacial\` ADD CONSTRAINT \`FK_posicion_pelota\`
        FOREIGN KEY (\`pelota_id\`) REFERENCES \`pelota\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Primero las tablas hijas (con sus FK), después las que ellas referencian.
    await queryRunner.query(
      `ALTER TABLE \`posicion_espacial\` DROP FOREIGN KEY \`FK_posicion_pelota\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`posicion_espacial\` DROP FOREIGN KEY \`FK_posicion_jugador\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`posicion_espacial\` DROP FOREIGN KEY \`FK_posicion_partido\``,
    );
    await queryRunner.query(`DROP TABLE \`posicion_espacial\``);

    await queryRunner.query(
      `ALTER TABLE \`pelota\` DROP FOREIGN KEY \`FK_pelota_partido\``,
    );
    await queryRunner.query(`DROP TABLE \`pelota\``);

    await queryRunner.query(
      `ALTER TABLE \`localidad\` DROP FOREIGN KEY \`FK_localidad_escenario\``,
    );
    await queryRunner.query(`DROP TABLE \`localidad\``);

    await queryRunner.query(
      `ALTER TABLE \`escenario_torneo\` DROP FOREIGN KEY \`FK_escenario_torneo_torneo\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`escenario_torneo\` DROP FOREIGN KEY \`FK_escenario_torneo_escenario\``,
    );
    await queryRunner.query(`DROP TABLE \`escenario_torneo\``);

    await queryRunner.query(
      `ALTER TABLE \`jugador\` DROP INDEX \`UQ_jugador_usuario\``,
    );
    await queryRunner.query(`ALTER TABLE \`jugador\` DROP COLUMN \`usuario_id\``);

    await queryRunner.query(
      `ALTER TABLE \`escenario\`
        DROP COLUMN \`fecha_creacion\`,
        DROP COLUMN \`activo\`,
        DROP COLUMN \`ciudad\``,
    );
  }
}
