# Estado del proyecto: Entrega 3 (`ms-gestion-deportiva` + Docker)

> Tablero de avance **del equipo**. El contrato (rutas, tablas, reglas, dueños) está en [`ACUERDOS.md`](./ACUERDOS.md), **Parte II (secciones 14 a 22)**. Las historias están en [`HISTORIAS_USUARIO.md`](./HISTORIAS_USUARIO.md). Aquí solo se marca **qué está hecho y qué bloquea a quién**.
> **Sustentación por equipos e individual: miércoles 09/12/2026.** · A = Nicolás (Pagos) · B = Adrián (Sockets y escenarios) · C = Andrei (Chat)

**Última actualización:** 06/12/2026 · por Andrei (perfiles hincha/jugador, HU-GE-05 y HU-GH-01 en backend y frontend)

**Leyenda:** ✅ hecho · 🔀 en PR · 🟡 en curso (rama o local) · ⬜ pendiente · ⛔ bloqueado

> **Entrega 2: cerrada el 24/11/2026** (16 HU, 60 suites Jest, commit `600a9c8` en `main`). Su tablero completo está en el historial de git de este archivo.

---

## 1. Resumen rápido

| Fase | Plan (ACUERDOS 22) | Estado real |
|---|---|---|
| Acuerdos | Vie 04/12 | 🟡 Parte II de `ACUERDOS.md`, `HISTORIAS_USUARIO.md` y este tablero escritos por B. **Falta que A y C los validen** |
| 0: migraciones, `common/` y Seeder | Sáb 05/12 | 🟡 Migraciones C3, B3 y A3 listas (B3 en PR). Falta lo del front de A y ePayco/ngrok |
| 1: HU en paralelo | Sáb 05 – Lun 07/12 | 🟡 A avanzó GC-10, GC-11 y GE-04; B cerró GE-01, GE-02, GE-03 y `mi-perfil`; C cerró backend y front de Perfiles, GE-05 y GH-01 (falta Plan 4: Postman, demo Chrome↔Firefox y verificar GC-08) |
| 2: Docker, integración y videos | Mar 08/12 | ⬜ |
| Sustentación | Mié 09/12 | ⬜ |

---

## 2. Fase 0

| Tarea | Dueño | Estado |
|---|---|---|
| Migración `C3PerfilesChat` (`aficionado`, `aficionado_equipo`, `conversacion`, `mensaje`) **va primero** | C | ✅ |
| Migración `B3EscenariosSeguimiento` (cambios en `escenario` y `jugador`, `escenario_torneo`, `localidad`, `pelota`, `posicion_espacial`) | B | 🔀 `feature/B-fase0-escenarios` (con `migration:run` C3 → B3 → A3 probado en local) |
| Migración `A3Pagos` (`metodo_pago` + 4 filas, `metodo_pago_aficionado`, `cuota_partido`, `apuesta`, `boleto`) | A | ✅ (en `main`; corre solo después de B3 porque `boleto` apunta a `localidad`) |
| `src/escenario/**` pasa de A a B | A → B | 🔀 B ya trabaja la carpeta en `feature/B-fase0-escenarios` |
| Guard: `context.getType() !== 'http'` (18.3) + `request.usuario` y `@UsuarioActual()` (14.4) | A (`common/`) | ✅ |
| Variables nuevas en `.env.example` (21.2) y módulos nuevos en `app.module.ts` | A | 🟡 Falta `SIMULADOR_API_KEY` en `.env.example` y registrar `AficionadoModule`, `ChatModule` (y luego `SeguimientoModule`) |
| Front: `socket.io-client`, `VITE_GESTION_SOCKET_URL`, rutas, menú y permisos (14.3) | A *(completado por C para sus rutas)* | ✅ (falta solo ruta/menú de pizarra de B) |
| Cuenta de pruebas de ePayco + **prueba de ngrok y del webhook** | A | ⬜ |
| Permisos nuevos en el `DatabaseSeeder` de `ms_security` (a `ADMINISTRADOR DEPORTIVO` y `USUARIO INICIAL`) | C | ✅ |

---

## 3. Avance por HU

| HU | Nombre | Dueño | Ent | API | Front | Perm | PM |
|---|---|---|---|---|---|---|---|
| — | Registro y perfiles hincha/jugador | C (+ B `POST /jugadores/mi-perfil`) | ✅ (herencia `PerfilUsuario`, PR #12) | ✅ (C PR #16 + B PR #15) | ✅ `/register`, `/mi-perfil` | ✅ (Seeder) | 🟡 B ok · ⬜ falta carpeta C |
| GH-01 | Chat individual (sockets) | C | ✅ | ✅ REST + gateway `/chat` | ✅ `/chat` | ✅ (Seeder) | ⬜ |
| GE-05 | Equipos de interés | C | ✅ | ✅ (PR #16) | ✅ `/mis-equipos` | ✅ (Seeder) | ⬜ |
| GC-08 | Desarrollo del torneo | C | ✅ | ✅ (Entrega 2) | ✅ `/torneos/:id/desarrollo` | ✅ | ✅ — ⬜ verificar en Docker |
| GC-09 | Seguimiento del partido (pizarra) | B | 🔀 | ✅ REST + gateway `/seguimiento` (PR #18) + simulador Python con lógica de juego | 🟡 `/partidos/:id/pizarra` hecha y probada (PR del front pendiente) | ⬜ | ⬜ |
| GE-01 | Escenarios (padre-hijo) | B | ✅ | ✅ (PR #13) | — *(Solo Postman)* | ✅ (Seeder) | ✅ |
| GE-02 | Escenarios ↔ torneos | B | ✅ | 🔀 `feature/B-torneos-miperfil` (4 rutas + regla en partidos) | — *(Solo Postman)* | ✅ (Seeder) | ✅ |
| GE-03 | Localidades | B | ✅ | ✅ (PR #14) | — *(Solo Postman)* | ✅ (Seeder) | ✅ |
| GC-10 | Métodos de pago | A | ✅ | ✅ | — *(Solo Postman)* | ⬜ | ⬜ |
| GC-11 | Apuestas (cuota congelada, liquidación única) | A | ✅ | ✅ | ✅ `/apuestas`, `/mis-apuestas` | ⬜ | ⬜ |
| GE-04 | Venta de entradas (ePayco + webhook) | A | ✅ | ✅ | ✅ `/entradas`, `/mis-entradas` | ⬜ | ⬜ |
| — | Correos nuevos + `DestinatariosService` con hinchas reales (20) | A | — | ⬜ | — | — | — |

---

## 4. Docker y videos

| Tarea | Dueño | Estado |
|---|---|---|
| `Dockerfile` + `.dockerignore` de `ms-gestion-deportiva` | **Por asignar** | ⬜ |
| `Dockerfile` de `ms_security` (`ms-seguridad`) | **Por asignar** | ⬜ |
| `Dockerfile` de `ms-notifications` (con `credentials/` como volumen) | **Por asignar** | ⬜ |
| `Dockerfile` de `frontend-app` (Vite → nginx) | **Por asignar** | ⬜ |
| `docker-compose.yml` + `docker/mysql/init.sql` en este repo | **Por asignar** | ⬜ |
| `docker compose up --build` levanta todo desde cero | Todos | ⬜ |
| Video en inglés: arquitectura | Todos | ⬜ |
| Video tutorial de venta (aparecen los tres) | Todos | ⬜ |

---

## 5. Bloqueos entre personas

| Quién espera | Qué necesita | De quién | Estado |
|---|---|---|---|
| A (GC-10, GC-11, GE-04) y C (GE-05) | Tabla y entidad `aficionado` | C | ✅ |
| A (GE-04) | CRUD de escenarios y `localidad` (GE-01, GE-03) | B | ✅ en `main` (PR #13 y #14) |
| A (GC-11, GE-04) | Métodos de pago (GC-10) | A | ⬜ |
| B (GC-09) y C (GH-01) | Guard ajustado para sockets (18.3) | A | ✅ |
| A y C ("mis" rutas) | `@UsuarioActual()` (14.4) | A | ✅ |
| C (registro como jugador) | `jugador.usuario_id` + `POST /api/jugadores/mi-perfil` | B | ✅ en `main` (PR #15) |
| C (activar módulos en Nest) | Importar `AficionadoModule` y `ChatModule` en `src/app.module.ts` | A | ⬜ |
| Todos | Permisos nuevos en el Seeder | C | ✅ |
| Todos (Fase 2) | Dueño de Docker | Grupo | ⛔ sin asignar |

---

## 6. Bitácora

| Fecha | Quién | Avance |
|---|---|---|
| 06/12 | Andrei | **Fase 1 de C (Planes 1, 2, 3 y 3B):** implementados backend de perfiles hincha/jugador (`GET/POST/PUT /api/mis-perfiles*`) y HU-GE-05 equipos de interés (PR #16), backend de HU-GH-01 chat individual (REST + `ChatGateway` en `/chat` con validación contra `ms_security`), y frontend en `frontend-app` (`/register` ampliado, `/mi-perfil`, `/mis-equipos`, `/chat` fiel al mockup, `socket.io-client`, `env.js`, `permissions.js`, `router.jsx`, `Sidebar.jsx` y fix de `authService.js`). **Pendiente (Plan 4):** registrar `AficionadoModule` y `ChatModule` en `app.module.ts` (coordinar con A), verificar HU-GC-08 con datos nuevos, agregar carpetas Postman de C y ejecutar demo en vivo Chrome ↔ Firefox. |
| 06/12 | Nicolás | **Pruebas focalizadas de GC-10, GC-11 y GE-04:** se añadieron 5 pruebas de servicio para asociación/propiedad del método de pago, relación del hincha y cuota congelada, liquidación única e idempotencia de la confirmación ePayco. Backend: runtime standalone **5/5**, build y **1.261/1.261 pruebas**; lint dirigido de las pruebas nuevas pasa. Frontend: runtime standalone **3/3** (build, ejecución con código 0 y ruta HTTP); `npm test -- --test-reporter=spec` confirma **3/3**. **Preparación manual:** lista para probar interfaz y APIs en local con datos y servicios disponibles; no se certifica el recorrido real del sandbox/webhook ePayco. Continúan los bloqueos ya registrados: perfil y datos deportivos activos, `ms_security`, `ms-notifications`, permisos y credenciales/URL pública HTTPS de ePayco. |
| 06/12 | Nicolás | **Revalidación de GC-10, GC-11 y GE-04:** se arregló la configuración ESM de Jest en `jest.config.ts` y sus globals; pasan **74 suites / 1.256 pruebas**. Se añadieron 3 pruebas frontend de contrato para métodos de pago, apuestas y checkout de boletos; pasan y compilan. Runtime standalone backend **5/5** (build, 1.256 tests y GET de métodos/apuestas/entradas); frontend **3/3** (build, tests y portada HTTP; el parser de la herramienta no interpreta los conteos TAP, pero `npm test -- --test-reporter=spec` muestra 3/3). Se aplicaron localmente las migraciones pendientes C3 → B3 → A3 en el orden de ACUERDOS. **La prueba integral desde el front y ePayco real aún no queda certificada:** la BD no tiene perfil activo para el usuario de prueba, partidos futuros programados, escenarios ni localidades activos; `ms_security` (8181) y `ms-notifications` (5000) tampoco están disponibles. No se crearon datos ni se modificaron entidades de B/C. Lint dirigido del front pasa; el lint completo aún falla por `no-unused-vars` preexistente en `src/services/authService.js:118`. |
| 06/12 | Nicolás | **Integración de HU-GC-10, HU-GC-11 y HU-GE-04 con entidades reales:** `MetodoPagoAficionado` y `Apuesta` relacionan `Aficionado`; `Boleto` relaciona `Aficionado` y `Localidad`, conservando las columnas FK de A3 y `onDelete: NO ACTION`. Servicios, módulos y mapper consultan/asignan estas relaciones; el contrato HTTP se conserva (`localidadId` sigue siendo el dato de entrada y la respuesta de boleto mantiene su forma). Se adaptó el conteo y el doble de prueba de localidades para consultar por relación. **Validación:** `npm run build` y lint dirigido del backend pasan; pasan las pruebas dirigidas de liquidación y firma ePayco (4 tests). El build y lint dirigido del frontend pasan; no requirió cambios porque sus páginas/servicios ya consumen el mismo contrato. Las pruebas Jest de `localidad.service` y `localidad.reglas` no arrancan por incompatibilidad ESM entre Jest/Nest con Node 22.22.3. Sin validación contra MySQL ni ePayco real; quedan pendientes permisos y prueba manual de extremo a extremo. |
| 06/12 | Adrián | **GE-02 + mi-perfil:** asignar/listar/retirar escenarios de un torneo (409 si hay partidos programados o en juego) y regla nueva: si el torneo tiene escenarios asignados, el partido debe jugarse en uno de ellos o en un subescenario. `POST /api/jugadores/mi-perfil` crea o enlaza el jugador con el usuario del token. |
| 07/12 | Adrián | **GC-09 front + simulador:** pantalla `/partidos/:id/pizarra` (cancha SVG, solo se mueve con `posicion_actualizada`) y simulador con lógica de juego (persiguen la pelota, conducen, pasan, roban, tiran y hacen gol; `--seco` y `--semilla` para la demo). También registrados `ChatModule` y `AficionadoModule` y `SIMULADOR_API_KEY` en `.env.example` (PR #19). |
| 07/12 | Adrián | **GC-09 backend:** `SeguimientoController` (POST posiciones `@Public()` + `X-Simulador-Key`, pizarra, historial, pelota), `SeguimientoGateway` `/seguimiento` (sala `partido:{id}`), `GET /api/partidos/en-juego` y `scripts/simulador_posiciones.py`. Probado en vivo: script → 201 → socket recibe `posicion_actualizada`. 1405 pruebas. **A:** el PR de B trae `SeguimientoModule` en `app.module.ts` (2 líneas); falta `SIMULADOR_API_KEY` en `.env.example`. |
| 06/12 | Adrián | **GE-03 Localidades:** CRUD de 6 rutas (17.3): nombre único por escenario, suma de aforos ≤ capacidad del escenario, eliminar solo sin boletos. Probado contra `GET /api/partidos/{id}/localidades-disponibles` de A: OK. |
| 06/12 | Adrián | **GE-01 Escenarios:** CRUD padre-hijo (7 rutas de 17.1): sin ciclos, capacidad de hijos ≤ padre, eliminar solo sin hijos/torneos/partidos/localidades (409 con detalle). 1082 pruebas, probado en vivo y carpeta de Postman. |
| 06/12 | Adrián | **Fase 0 de B:** migración `B3EscenariosSeguimiento` (columnas nuevas en `escenario` y `jugador.usuario_id`; tablas `escenario_torneo`, `localidad`, `pelota`, `posicion_espacial`) + entidades. Probado en local: `migration:run` C3 → B3 → **A3Pagos OK** (ya no falla la FK de `boleto` a `localidad`), revert/run OK, 977 pruebas en verde. **Después del merge: `git pull` + `npm run migration:run`.** |
| 04/12 | Adrián | **Arranque de la Entrega 3:** reparto acordado (A = Pagos, B = Sockets y escenarios, C = Chat). Escritos la Parte II de `ACUERDOS.md` (modelo, endpoints, sockets, ePayco, Docker y plan), `HISTORIAS_USUARIO.md` (Anexos 3 y 4 + chat y registro) y este tablero. **Pendiente: que A y C los validen.** |
| 24/11 | Equipo | Entrega 2 cerrada e integrada (ver historial de git). |
