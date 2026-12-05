import { MigrationInterface, QueryRunner } from 'typeorm';

// Migración 7 del orden de ACUERDOS 16.5. Requiere las migraciones C3PerfilesChat y
// B3EscenariosSeguimiento porque usa aficionado y localidad (sus dueños son C y B).
export class A3Pagos1795800000000 implements MigrationInterface {
  name = 'A3Pagos1795800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE \`metodo_pago\` (
      \`id\` int NOT NULL AUTO_INCREMENT,
      \`codigo\` varchar(30) NOT NULL,
      \`nombre\` varchar(60) NOT NULL,
      \`activo\` tinyint NOT NULL DEFAULT 1,
      UNIQUE INDEX \`UQ_metodo_pago_codigo\` (\`codigo\`),
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB`);

    await queryRunner.query(`INSERT INTO \`metodo_pago\` (\`codigo\`, \`nombre\`, \`activo\`) VALUES
      ('TARJETA_CREDITO', 'Tarjeta de crédito', 1),
      ('TARJETA_DEBITO', 'Tarjeta débito', 1),
      ('PSE', 'PSE', 1),
      ('NEQUI', 'Nequi', 1)`);

    await queryRunner.query(`CREATE TABLE \`metodo_pago_aficionado\` (
      \`id\` int NOT NULL AUTO_INCREMENT,
      \`aficionado_id\` int NOT NULL,
      \`metodo_pago_id\` int NOT NULL,
      \`alias\` varchar(60) NOT NULL,
      \`titular\` varchar(150) NOT NULL,
      \`ultimos_digitos\` varchar(4) NULL,
      \`banco\` varchar(60) NULL,
      \`telefono\` varchar(20) NULL,
      \`activo\` tinyint NOT NULL DEFAULT 1,
      \`fecha_creacion\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      CONSTRAINT \`FK_metodo_pago_aficionado_aficionado\`
        FOREIGN KEY (\`aficionado_id\`) REFERENCES \`aficionado\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
      CONSTRAINT \`FK_metodo_pago_aficionado_metodo\`
        FOREIGN KEY (\`metodo_pago_id\`) REFERENCES \`metodo_pago\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    ) ENGINE=InnoDB`);

    await queryRunner.query(`CREATE TABLE \`cuota_partido\` (
      \`id\` int NOT NULL AUTO_INCREMENT,
      \`partido_id\` int NOT NULL,
      \`cuota_local\` decimal(6,2) NOT NULL,
      \`cuota_empate\` decimal(6,2) NOT NULL,
      \`cuota_visitante\` decimal(6,2) NOT NULL,
      \`apuestas_abiertas\` tinyint NOT NULL DEFAULT 1,
      UNIQUE INDEX \`UQ_cuota_partido_partido\` (\`partido_id\`),
      PRIMARY KEY (\`id\`),
      CONSTRAINT \`FK_cuota_partido_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partido\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    ) ENGINE=InnoDB`);

    await queryRunner.query(`CREATE TABLE \`apuesta\` (
      \`id\` int NOT NULL AUTO_INCREMENT,
      \`aficionado_id\` int NOT NULL,
      \`partido_id\` int NOT NULL,
      \`metodo_pago_aficionado_id\` int NOT NULL,
      \`seleccion\` varchar(10) NOT NULL,
      \`valor\` decimal(12,2) NOT NULL,
      \`cuota\` decimal(6,2) NOT NULL,
      \`estado\` varchar(12) NOT NULL,
      \`valor_pagado\` decimal(12,2) NULL,
      \`fecha_apuesta\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`fecha_liquidacion\` datetime(0) NULL,
      INDEX \`IDX_apuesta_partido_estado\` (\`partido_id\`, \`estado\`),
      INDEX \`IDX_apuesta_aficionado\` (\`aficionado_id\`),
      PRIMARY KEY (\`id\`),
      CONSTRAINT \`FK_apuesta_aficionado\`
        FOREIGN KEY (\`aficionado_id\`) REFERENCES \`aficionado\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
      CONSTRAINT \`FK_apuesta_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partido\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
      CONSTRAINT \`FK_apuesta_metodo_pago\`
        FOREIGN KEY (\`metodo_pago_aficionado_id\`) REFERENCES \`metodo_pago_aficionado\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    ) ENGINE=InnoDB`);

    await queryRunner.query(`CREATE TABLE \`boleto\` (
      \`id\` int NOT NULL AUTO_INCREMENT,
      \`aficionado_id\` int NOT NULL,
      \`partido_id\` int NOT NULL,
      \`localidad_id\` int NOT NULL,
      \`metodo_pago_aficionado_id\` int NOT NULL,
      \`valor\` decimal(12,2) NOT NULL,
      \`estado\` varchar(15) NOT NULL,
      \`referencia\` varchar(40) NOT NULL,
      \`ref_payco\` varchar(40) NULL,
      \`codigo_respuesta\` int NULL,
      \`fecha_compra\` datetime(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`fecha_pago\` datetime(0) NULL,
      UNIQUE INDEX \`UQ_boleto_referencia\` (\`referencia\`),
      INDEX \`IDX_boleto_partido_localidad_estado\` (\`partido_id\`, \`localidad_id\`, \`estado\`),
      INDEX \`IDX_boleto_aficionado\` (\`aficionado_id\`),
      PRIMARY KEY (\`id\`),
      CONSTRAINT \`FK_boleto_aficionado\`
        FOREIGN KEY (\`aficionado_id\`) REFERENCES \`aficionado\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
      CONSTRAINT \`FK_boleto_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partido\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
      CONSTRAINT \`FK_boleto_localidad\`
        FOREIGN KEY (\`localidad_id\`) REFERENCES \`localidad\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
      CONSTRAINT \`FK_boleto_metodo_pago\`
        FOREIGN KEY (\`metodo_pago_aficionado_id\`) REFERENCES \`metodo_pago_aficionado\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    ) ENGINE=InnoDB`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `boleto`');
    await queryRunner.query('DROP TABLE `apuesta`');
    await queryRunner.query('DROP TABLE `cuota_partido`');
    await queryRunner.query('DROP TABLE `metodo_pago_aficionado`');
    await queryRunner.query('DROP TABLE `metodo_pago`');
  }
}
