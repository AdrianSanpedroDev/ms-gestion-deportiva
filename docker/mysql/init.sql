-- Se ejecuta UNA sola vez, cuando el volumen de MySQL esta vacio (primer arranque).
-- Crea las dos bases del proyecto. Las tablas las crean despues las migraciones
-- (ms-gestion-deportiva) y el seeder (ms_security).
CREATE DATABASE IF NOT EXISTS proyecto_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS gestion_deportiva_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
