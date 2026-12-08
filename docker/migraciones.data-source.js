// DataSource SOLO para correr migraciones dentro del contenedor (CommonJS).
// Por que existe aparte de typeorm.config.ts: ese archivo es TypeScript y apunta a src/,
// lo que obligaria a meter ts-node y las dependencias de desarrollo en la imagen.
// Aqui se apunta al codigo ya compilado (dist/), asi la imagen final queda pequena.
const { DataSource } = require('typeorm');

// Mismos valores por defecto que typeorm.config.ts; en Docker llegan por variables de entorno.
module.exports = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? '3306'),
  username: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE ?? 'gestion_deportiva_db',
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/migrations/*.js'],
  synchronize: false,
  dateStrings: true,
  timezone: '-05:00',
});
