# Docker: guía del equipo

Todo el sistema (MySQL, `ms-security`, `ms-notifications`, `ms-gestion-deportiva` y el front) se levanta con un solo `docker-compose.yml`, que está en la raíz de este repo.

## Requisitos
- Docker Desktop encendido (Compose v2 o superior).
- Los 4 repos clonados **uno al lado del otro**, con estos nombres:
  ```
  Backend/
    ms-gestion-deportiva/   <- aquí vive docker-compose.yml
    ms-seguridad/
    ms-notifications/
    frontend-app/
  ```
- Un `.env` en `ms-gestion-deportiva` con **`DB_PASSWORD` no vacía** (es la clave de root de MySQL en Docker).
- Antes de levantar, **apaga los procesos locales** que usen los puertos 8181, 8182, 5000 y 5173. El MySQL local en 3306 no choca: el contenedor se publica en **3307**.

## Comandos
```bash
docker compose up --build                          # todo el sistema
docker compose up --build mysql ms-gestion-deportiva   # solo B, mientras A y C terminan sus Dockerfile
docker compose logs -f ms-gestion-deportiva        # ver migraciones y arranque
docker compose down                                # apaga y conserva la base (volumen mysql_data)
docker compose down -v                             # apaga y BORRA la base
```
Para pruebas sin seguridad: `SEGURIDAD_HABILITADA=false docker compose up -d mysql ms-gestion-deportiva`.

### Variables del front (Firebase y ePayco)
Las `VITE_*` se leen al **construir**. Compose las toma del shell o de un archivo que le indiques:
```bash
docker compose --env-file .env --env-file ../frontend-app/.env up --build
```

## Cómo viaja la información
- Entre contenedores: nombre del servicio (`mysql:3306`, `ms-security:8181`, `ms-notifications:5000`).
- Navegador -> servicios: `localhost` (por eso las `VITE_*` apuntan a `localhost`).
- La base arranca **vacía**: `init.sql` crea `proyecto_db` y `gestion_deportiva_db`; las migraciones (B) y el seeder de `ms_security` (A/C) crean tablas y permisos. Los datos de la demo se crean desde el front o Postman.
- El simulador de Python se corre igual que hoy, en tu PC, contra `http://localhost:8182`.

## Qué espera el compose de cada compañero
Estos ejemplos son una guía; B no escribe en esos repos. Cada repo lleva además su `.dockerignore` (sin `.env`, `node_modules`, `target`, `credentials/`).

### Nicolás: `ms-seguridad/Dockerfile` (Maven -> JRE 17)
```dockerfile
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8181
ENTRYPOINT ["java", "-jar", "app.jar"]
```
- Sobrescribimos desde el compose: `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `EMAIL_SERVICE_URL`, `CORS_ALLOWED_ORIGINS`. Ojo: `application.properties` no debería llevar la contraseña escrita en el repo.

### Nicolás: `ms-notifications/Dockerfile` (Flask)
```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["python", "app.py"]
```
- `credentials/` NO se copia (va en `.dockerignore`): el compose la monta en `/app/credentials` (con escritura: `mailer.py` reescribe `token.pickle` al refrescar el token de Gmail). Su `.dockerignore` debe excluir también `__pycache__` y `*.pickle`.
- El compose fuerza `EMAIL_SERVICE_HOST=0.0.0.0`; con `127.0.0.1` el servicio no sería alcanzable desde otros contenedores.

### Andrei: `frontend-app/Dockerfile` (Vite -> nginx)
```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Las VITE_* llegan como build args desde el compose
ARG VITE_API_URL
ARG VITE_GESTION_API_URL
ARG VITE_GESTION_SOCKET_URL
ARG VITE_USE_MOCKS
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_EPAYCO_PUBLIC_KEY
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```
`nginx.conf` (para que las rutas de React Router no den 404 al recargar):
```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;
  location / {
    try_files $uri /index.html;
  }
}
```

## Advertencias
- `.env` y `credentials/` nunca se suben ni se copian a una imagen.
- Si cambias `init.sql` o `DB_PASSWORD` después del primer arranque, el volumen ya existe y no se vuelve a aplicar: usa `docker compose down -v`.
- Si las migraciones fallan, el backend no arranca (revisa `docker compose logs ms-gestion-deportiva`).
