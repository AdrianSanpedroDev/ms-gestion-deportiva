# ---------- Etapa 1: build (compila TypeScript a JavaScript) ----------
# Imagen ligera de Node 22 sobre Alpine Linux
FROM node:22-alpine AS build
# Carpeta de trabajo dentro del contenedor
WORKDIR /app
# Se copian primero solo los package*.json: si no cambian, Docker reutiliza la cache de npm ci
COPY package.json package-lock.json ./
# Instala TODAS las dependencias (incluidas las de desarrollo, que necesita nest build)
RUN npm ci
# Ahora si se copia el codigo (lo excluido en .dockerignore no entra)
COPY . .
# Compila a /app/dist (tambien compila las migraciones a dist/migrations/*.js)
RUN npm run build

# ---------- Etapa 2: runtime (la imagen final, sin herramientas de desarrollo) ----------
FROM node:22-alpine AS runtime
# Modo produccion
ENV NODE_ENV=production
# Hora de Bogota: el mapper de partidos arma las fechas con la hora LOCAL del proceso.
# Sin esto el contenedor corre en UTC y un partido de las 15:30 se correria 5 horas.
ENV TZ=America/Bogota
# La carpeta se crea ya con dueno "node" (usuario sin privilegios que trae la imagen)
WORKDIR /app
RUN chown node:node /app
# Desde aqui todo corre como "node", no como root (y no hace falta un chown -R que duplique capas)
USER node
# Solo dependencias de produccion (typeorm y mysql2 estan ahi: hacen falta para migrar)
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
# Trae unicamente el resultado de la compilacion desde la etapa anterior
COPY --chown=node:node --from=build /app/dist ./dist
# DataSource en JS para ejecutar las migraciones sin ts-node
COPY --chown=node:node docker/migraciones.data-source.js ./docker/migraciones.data-source.js
# Puerto en el que escucha Nest (informativo; se publica en docker-compose.yml)
EXPOSE 8182
# Primero migra; si las migraciones fallan, "&&" impide que el servidor arranque.
# "exec" reemplaza al shell por node: asi node recibe la senal de apagado (docker compose down).
CMD ["sh", "-c", "node node_modules/typeorm/cli.js migration:run -d docker/migraciones.data-source.js && exec node dist/main"]
