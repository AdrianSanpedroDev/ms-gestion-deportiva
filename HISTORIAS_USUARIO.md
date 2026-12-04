# Historias de usuario: Entrega 3

> Texto tomado de los anexos del curso (**Anexo 3: Módulo Gestión de Competencias** y **Anexo 4: Módulo Gestión de Escenarios**) y de las indicaciones del docente para el chat y el registro.
> **Cómo se implementa cada una (rutas, tablas, reglas y dueño) está en [`ACUERDOS.md`](./ACUERDOS.md), Parte II (secciones 14 a 22).** Si este archivo y `ACUERDOS.md` parecen contradecirse, gana `ACUERDOS.md`, que es la interpretación acordada por el equipo.

> **Entrega 3 (35 %): sustentación por equipos e individual el miércoles 09/12/2026.** · A = Nicolás · B = Adrián · C = Andrei

> **Qué entra:** Anexo 3 (HU-GC-08 a HU-GC-11), Anexo 4 (HU-GE-01 a HU-GE-05), chat entre usuarios (HU-GH-01) y el registro con perfil de hincha o jugador. **El Anexo 5 (IA generativa, HU-IA-01 a HU-IA-03) NO se hace.**
> Además: **todos los microservicios, las bases de datos y el frontend deben correr en contenedores Docker**, un **video en inglés** que explique la arquitectura con los conceptos vistos en clase y un **video tutorial** para "venderle" el sistema a un cliente sin conocimientos técnicos, en el que **aparecen los tres**.

> **Nota sobre la numeración:** en el Anexo 3 hay dos historias rotuladas "HU-GC-08". Una es "Gestionar inscripciones de equipos en torneos" (aquí **HU-GC-02**, ya entregada) y la otra es "Consultar desarrollo de un torneo". Cuando el docente dice "HU-GC-08" en esta entrega, se refiere a **consultar desarrollo**.

> **"Aficionado" = "hincha".** Es un usuario de `ms_security` con el rol `HINCHA` y su perfil de hincha en `ms-gestion-deportiva` (`ACUERDOS.md`, 15.1). Una misma persona puede ser hincha y jugador a la vez (caso Dairo Moreno).

## Resumen

| HU | Nombre | Dueño | Interfaz | Endpoints en ACUERDOS.md |
|---|---|---|---|---|
| — | Registro y perfiles hincha / jugador | C | ✅ Backend + frontend | 17.6 |
| HU-GH-01 | Chat individual entre usuarios | C | ✅ Backend + frontend (sockets) | 17.7 y 18.2 |
| HU-GE-05 | Gestionar equipos de interés de los aficionados | C | ✅ Backend + frontend | 17.8 |
| HU-GC-08 | Consultar desarrollo de un torneo | C | ✅ Ya implementada (Entrega 2): verificar e integrar | 9.17 |
| HU-GC-09 | Realizar seguimiento deportivo del partido | B | ✅ Backend + frontend (sockets + script Python) | 17.4 y 18.1 |
| HU-GE-01 | Gestionar escenarios deportivos | B | ❌ Solo Postman | 17.1 |
| HU-GE-02 | Asignar escenarios a torneos | B | ❌ Solo Postman | 17.2 |
| HU-GE-03 | Gestionar localidades de un escenario | B | ❌ Solo Postman | 17.3 |
| HU-GC-10 | Gestionar métodos de pago | A | ❌ Solo Postman | 17.9 |
| HU-GC-11 | Gestionar apuestas sobre partidos | A | ✅ Backend + frontend | 17.10 |
| HU-GE-04 | Gestionar venta de entradas (ePayco) | A | ✅ Backend + frontend | 17.11 y 19 |

**Entregas anteriores (ya en `main`, no se vuelven a implementar):**

| Entrega | HU | Dónde vive |
|---|---|---|
| 1 (03/11) | HU-SE-01 a HU-SE-10 (seguridad) | `ms_security`, `ms-notifications`, `frontend-app` |
| 2 (24/11) | GD-01, GD-02, GD-03, GC-01, GC-02 (A) · GD-04, GD-05, GD-06, GC-06, GC-07 (B) · GD-07, GD-08, GC-03, GC-04, GC-05, GC-08 (C) | `ms-gestion-deportiva` y `frontend-app`. Contrato: `ACUERDOS.md`, Parte I (secciones 1 a 13). El texto de esas HU está en el historial de git de este archivo (commit `600a9c8`) |

Los criterios de GC-06 y GC-07 que hablaban de aficionados con boleto o apuesta ahora **sí se pueden cumplir**: en esta entrega `DestinatariosService` deja de usar los correos de prueba y busca a los hinchas reales (`ACUERDOS.md`, 20).

---

## Persona C (Andrei): Chat

### Registro y perfiles hincha / jugador

**Dueño:** Persona C · **Alcance:** ✅ Backend + frontend · **Endpoints:** `ACUERDOS.md`, sección 17.6 · *(No viene en los anexos: sale de las indicaciones del docente)*

**Historia de usuario:**

Como usuario nuevo de la plataforma, quiero registrarme con mi correo y completar mi perfil como hincha, como jugador o como ambos, para poder usar las funciones que me corresponden (chat, equipos de interés, apuestas y entradas).

**Criterios de aceptación:**

- El usuario se registra con su correo (registro de `ms_security`, HU-SE-07 de la entrega 1).
- Después del registro, el usuario completa su perfil como **hincha**, como **jugador** o como **ambos**.
- Una misma persona puede tener los dos perfiles a la vez. Caso límite: **Dairo Moreno**, que es jugador y también hincha del Once Caldas.
- No se puede crear dos veces el mismo perfil para el mismo usuario.
- El perfil de jugador se enlaza con un registro de `jugador` (HU-GD-04) y no duplica sus datos.
- El usuario puede consultar sus perfiles.

> **Nota del docente:** va a revisar otra vez la página de registro. Hay que alinear el diseño con lo que explicó en clase: un **Usuario base** con los perfiles **Hincha** y **Jugador** (`ACUERDOS.md`, 15.1).

---

### HU-GH-01: Chat individual entre usuarios

**Dueño:** Persona C · **Alcance:** ✅ Backend + frontend (sockets obligatorios) · **Endpoints:** `ACUERDOS.md`, secciones 17.7 y 18.2 · *(Módulo de chat de la tabla de la entrega)*

**Historia de usuario:**

Como hincha o jugador, quiero conversar en privado con otro hincha o jugador de la plataforma, para comunicarme con él en tiempo real.

**Criterios de aceptación:**

- El usuario inicia una conversación escribiendo el **correo** del destinatario.
- El sistema valida que el destinatario exista y que tenga perfil de **hincha o jugador**.
- Solo hay **una conversación por pareja de usuarios**. Si ya existe, se retoma en lugar de crear otra.
- El historial de mensajes es **persistente** y lo ven **solo los dos participantes**.
- No se permiten mensajes vacíos (ni con solo espacios).
- Los mensajes llegan en tiempo real por **WebSocket** (Socket.IO), sin recargar la página.
- El usuario ve la lista de sus conversaciones, con el último mensaje y la hora.
- Las conversaciones son privadas entre dos personas.

> **Nota del docente:** los sockets son obligatorios. **La demo se hace con Chrome y Firefox, cada uno con un usuario distinto.** Mockup de referencia: "Chat de hinchas" (lista de conversaciones, conversación abierta y panel "Iniciar conversación" con el correo del destinatario).

---

### HU-GE-05: Gestionar equipos de interés de los aficionados

**Dueño:** Persona C · **Alcance:** ✅ Backend + frontend · **Endpoints:** `ACUERDOS.md`, sección 17.8

**Historia de usuario:**

Como aficionado, quiero asociarme con uno o varios equipos de mi interés, para identificar los equipos que sigo dentro de la plataforma.

**Criterios de aceptación:**

- El aficionado debe estar previamente registrado en el sistema.
- El equipo debe estar previamente registrado en el sistema.
- El sistema debe permitir al aficionado consultar los equipos disponibles.
- El aficionado debe poder asociarse con uno o varios equipos.
- Un equipo puede estar asociado con varios aficionados.
- No se debe permitir registrar más de una vez la misma asociación entre un aficionado y un equipo.
- El sistema debe permitir consultar los equipos asociados con un aficionado.
- El sistema debe permitir consultar los aficionados asociados con un equipo cuando el administrador deportivo lo requiera.
- El aficionado debe poder retirar su asociación con un equipo.
- Retirar la asociación no debe eliminar al aficionado ni al equipo del sistema.
- Los cambios realizados deben quedar almacenados correctamente.

> **Implementación:** se apoya directamente en el perfil de hincha (`aficionado`, 15.1). También alimenta el correo de "nuevo partido" de HU-GC-06: los aficionados de los dos equipos (`ACUERDOS.md`, 20).

---

### HU-GC-08: Consultar desarrollo de un torneo

**Dueño:** Persona C · **Alcance:** ✅ **Ya implementada en la Entrega 2** (`GET /api/torneos/{torneoId}/desarrollo` y la pantalla `/torneos/:id/desarrollo`) · **Endpoints:** `ACUERDOS.md`, sección 9.17

**Historia de usuario:**

Como administrador deportivo, quiero consultar la estructura y el desarrollo de un torneo, para conocer de manera centralizada el estado de la competencia.

**Criterios de aceptación:**

- El sistema debe permitir seleccionar un torneo registrado.
- Se debe mostrar la información general del torneo.
- Se deben mostrar las fases que conforman la competencia.
- En las fases de grupos se deben mostrar los grupos y los equipos que los conforman.
  - Si son grupos, la tabla de posiciones.
  - Si es fase final, a manera de llaves.
- Se deben mostrar los partidos asociados con cada fase.
- Se debe indicar cuáles partidos tienen resultados registrados y cuáles están pendientes.
- Se deben poder consultar las anotaciones correspondientes a cada partido.
- La información presentada debe corresponder únicamente al torneo seleccionado.

> **Para esta entrega:** solo hay que verificar que siga funcionando con los datos nuevos y que corra dentro de Docker. El docente dijo que muchos ya la habían hecho.

---

## Persona B (Adrián): Sockets y escenarios

### HU-GC-09: Realizar seguimiento deportivo del partido

**Dueño:** Persona B · **Alcance:** ✅ Backend + frontend (sockets + script Python) · **Endpoints:** `ACUERDOS.md`, secciones 17.4 y 18.1

**Historia de usuario:**

Como administrador deportivo e hincha, quiero visualizar y actualizar la posición de los jugadores y de la pelota sobre una representación gráfica del campo de juego, para realizar seguimiento espacial al desarrollo de un partido.

**Criterios de aceptación:**

- El partido debe estar previamente registrado en el sistema.
- El sistema debe permitir acceder a una pizarra que represente gráficamente el espacio de juego correspondiente al deporte.
- En la pizarra se deben visualizar los jugadores que participan en el partido.
- Cada jugador debe poder ser identificado visualmente dentro de la pizarra.
- El sistema debe diferenciar los jugadores de cada equipo participante.
- La pelota debe visualizarse de manera independiente de los jugadores.
- El sistema debe permitir registrar y actualizar la posición espacial de cada jugador dentro del campo de juego (desde un script que simula posiciones).
- El sistema debe permitir registrar y actualizar la posición espacial de la pelota (desde un script que simula posiciones).
- Cuando cambie la posición de un jugador, su ubicación debe actualizarse en la pizarra.
- Cuando cambie la posición de la pelota, su ubicación debe actualizarse en la pizarra.
- Las posiciones registradas deben estar asociadas con el partido correspondiente.
- Cada registro de posición debe permitir identificar a qué jugador o pelota pertenece.
- El sistema debe conservar los registros de posición necesarios para representar el seguimiento realizado durante el partido.
- Solo se deben mostrar en la pizarra los jugadores que participan en el encuentro seleccionado.
- La pelota mostrada debe corresponder a la utilizada en el partido.
- La finalización del seguimiento no debe eliminar la información del partido, los jugadores ni la pelota.

> **Nota del docente (es la historia estrella):** un **script de Python manda coordenadas al azar al backend** y **el backend las retransmite por socket al front**. **Si todo se simula en el frontend, no se acepta.** Las coordenadas pueden ser aleatorias y no hace falta mostrar goles.

---

### HU-GE-01: Gestionar escenarios deportivos

**Dueño:** Persona B · **Alcance:** ❌ Solo Postman · **Endpoints:** `ACUERDOS.md`, sección 17.1

**Historia de usuario:**

Como administrador deportivo, quiero gestionar los escenarios deportivos disponibles en la plataforma, para mantener actualizada la información de los lugares donde pueden desarrollarse los diferentes partidos.

**Criterios de aceptación:**

- El sistema debe permitir registrar un escenario deportivo con su información requerida.
- Los campos obligatorios deben ser validados antes de guardar la información.
- El sistema debe permitir consultar los escenarios registrados.
- Se debe poder consultar la información detallada de un escenario.
- Se debe permitir actualizar la información de un escenario existente.
- Se debe permitir eliminar o desactivar un escenario cuando las reglas del sistema lo permitan.
- Antes de eliminar un escenario, el sistema debe validar si tiene torneos, partidos, localidades u otra información asociada.
- Si existen relaciones que impidan la eliminación, el sistema debe informar al usuario.
- El sistema debe permitir identificar la ubicación y demás información necesaria para reconocer cada escenario.
- Los cambios realizados deben quedar almacenados correctamente.
- Es de aclarar que existen escenarios que tienen por dentro a otros escenarios, por ejemplo, existe un coliseo múltiple que sirve para jugar un partido de futbol, pero luego ese escenario se puede partir en 3 para que sea una cancha de tenis, una de baloncesto y otra de futsal.

> **Implementación:** relación **padre-hijo** sobre la misma tabla (`escenario.escenario_padre_id`, que ya existe desde la Entrega 2). La tabla pasa de A a B (`ACUERDOS.md`, 15.2).

---

### HU-GE-02: Asignar escenarios a torneos

**Dueño:** Persona B · **Alcance:** ❌ Solo Postman · **Endpoints:** `ACUERDOS.md`, sección 17.2

**Historia de usuario:**

Como administrador deportivo, quiero asignar uno o varios escenarios deportivos a un torneo, para definir los lugares disponibles para el desarrollo de los partidos de la competencia.

**Criterios de aceptación:**

- El torneo debe estar previamente registrado en el sistema.
- El escenario debe estar previamente registrado y disponible para su utilización.
- El sistema debe permitir asignar uno o varios escenarios a un torneo.
- Un mismo escenario debe poder ser utilizado en diferentes torneos.
- Un torneo debe poder utilizar diferentes escenarios.
- No se debe permitir registrar dos veces la misma asociación entre un torneo y un escenario.
- El sistema debe permitir consultar los escenarios asignados a un torneo.
- El sistema debe permitir consultar los torneos en los que se encuentra asignado un escenario.
- Se debe permitir retirar un escenario de un torneo cuando las condiciones de la competencia lo permitan.
- Retirar la asociación no debe eliminar el escenario ni el torneo del sistema.
- Si el escenario ya se encuentra asociado con partidos programados del torneo, el sistema debe validar si puede retirarse.
- El sistema debe informar al usuario cuando la asignación o el retiro de un escenario se haya realizado correctamente.

---

### HU-GE-03: Gestionar localidades de un escenario

**Dueño:** Persona B · **Alcance:** ❌ Solo Postman · **Endpoints:** `ACUERDOS.md`, sección 17.3

**Historia de usuario:**

Como administrador deportivo, quiero gestionar las localidades disponibles dentro de cada escenario deportivo, para organizar las diferentes zonas destinadas a la asistencia del público.

**Criterios de aceptación:**

- El escenario debe estar previamente registrado en el sistema.
- El sistema debe permitir registrar una o varias localidades para un escenario (norte, sur, VIP, etc).
- Cada localidad debe quedar asociada con el escenario correspondiente.
- El sistema debe permitir consultar las localidades disponibles en un escenario.
- Se debe poder consultar la información detallada de cada localidad.
- Se debe permitir actualizar la información de una localidad.
- Se debe permitir eliminar o desactivar una localidad cuando las reglas del sistema lo permitan.
- Antes de eliminar una localidad, se debe validar si tiene boletos u otra información asociada.
- La eliminación de una localidad no debe eliminar el escenario al que pertenece.
- El sistema debe impedir el registro de localidades duplicadas dentro del mismo escenario cuando correspondan al mismo espacio.
- Los cambios realizados deben quedar almacenados correctamente.

> **Implementación:** la localidad guarda `capacidad` y `precio`, que son los que usa la venta de entradas (HU-GE-04, de A).

---

## Persona A (Nicolás): Pagos

### HU-GC-10: Gestionar métodos de pago

**Dueño:** Persona A · **Alcance:** ❌ Solo Postman · **Endpoints:** `ACUERDOS.md`, sección 17.9 · **Se hace primero: es la base de GC-11 y GE-04.**

**Historia de usuario:**

Como aficionado, quiero gestionar mis métodos de pago, para disponer de diferentes opciones al momento de realizar operaciones dentro de la plataforma.

**Criterios de aceptación:**

- El aficionado debe estar previamente registrado en el sistema.
- El sistema debe permitir registrar uno o varios métodos de pago para un aficionado.
- Cada método de pago debe quedar asociado con el aficionado correspondiente.
- El sistema debe permitir consultar los métodos de pago registrados por el aficionado.
- Se debe permitir actualizar la información de un método de pago cuando corresponda.
- Se debe permitir eliminar o desactivar un método de pago cuando no existan restricciones que lo impidan.
- El sistema debe validar los datos obligatorios según el tipo de método de pago registrado.
- No se debe permitir utilizar un método de pago que no pertenezca al aficionado.
- La eliminación de un método de pago no debe eliminar las operaciones realizadas previamente con dicho método.
- Los cambios realizados deben quedar almacenados correctamente.

---

### HU-GC-11: Gestionar apuestas sobre partidos

**Dueño:** Persona A · **Alcance:** ✅ Backend + frontend · **Endpoints:** `ACUERDOS.md`, sección 17.10 · **Depende de HU-GC-10.**

**Historia de usuario:**

Como aficionado, quiero realizar apuestas sobre los partidos disponibles utilizando uno de mis métodos de pago y consultar posteriormente su liquidación, para conocer el resultado de mi apuesta y el valor correspondiente en caso de resultar ganadora.

**Criterios de aceptación:**

- El aficionado debe estar previamente registrado en el sistema.
- El partido debe estar previamente registrado y habilitado para recibir apuestas.
- El sistema debe permitir consultar los partidos disponibles para apostar.
- El aficionado debe poder seleccionar el partido sobre el cual desea realizar la apuesta.
- El sistema debe permitir registrar la selección realizada, el valor apostado y la cuota correspondiente.
- La apuesta debe quedar asociada con el aficionado y el partido seleccionados.
- El aficionado debe seleccionar uno de sus métodos de pago registrados para realizar la apuesta.
- No se debe permitir utilizar un método de pago perteneciente a otro aficionado.
- El sistema debe validar que el valor de la apuesta cumpla con las condiciones establecidas.
- No se deben permitir nuevas apuestas cuando el partido haya iniciado o cuando las apuestas se encuentren cerradas.
- La cuota de la apuesta debe quedar almacenada al momento de realizarla y no debe modificarse posteriormente.
- El aficionado debe poder consultar las apuestas realizadas y el estado de cada una.
- El administrador deportivo debe poder consultar las apuestas realizadas sobre un partido.
- Una apuesta registrada no debe poder modificarse después de que el partido haya iniciado.
- La cancelación de una apuesta solo debe permitirse cuando las reglas establecidas lo permitan.
- La apuesta solo debe poder liquidarse cuando el partido haya finalizado y tenga un resultado oficial registrado.
- Al finalizar el partido, el sistema debe comparar la selección realizada por el aficionado con el resultado oficial.
- Si la selección coincide con el resultado correspondiente, la apuesta debe quedar en estado ganada.
- Si la selección no coincide con el resultado correspondiente, la apuesta debe quedar en estado perdida.
- Si el partido es cancelado o se presenta una condición que invalide la apuesta, esta debe quedar en estado anulada, según las reglas establecidas.
- Para una apuesta ganadora, el sistema debe calcular el valor a pagar mediante la fórmula: valor apostado × cuota.
- Para una apuesta perdida, el valor a pagar debe ser cero.
- Para una apuesta anulada, se debe devolver al aficionado el valor originalmente apostado.
- La liquidación debe realizarse utilizando la cuota registrada al momento de realizar la apuesta.
- Una misma apuesta no debe poder liquidarse más de una vez.
- Una vez liquidada, el sistema debe almacenar el estado final y el valor pagado o devuelto.
- El aficionado debe poder consultar el resultado y la liquidación de sus apuestas.
- El sistema debe notificar al aficionado cuando una apuesta sea registrada y cuando sea liquidada.

> **Es la lógica más delicada:** cuota congelada al apostar; estados ganada, perdida y anulada; **nunca se liquida dos veces** (`ACUERDOS.md`, 16.3 y 17.10).

---

### HU-GE-04: Gestionar venta de entradas

**Dueño:** Persona A · **Alcance:** ✅ Backend + frontend · **Endpoints:** `ACUERDOS.md`, secciones 17.11 y 19 · **Depende de HU-GE-01 y HU-GE-03 (B) y de HU-GC-10.**

**Historia de usuario:**

Como aficionado, quiero adquirir boletos para los partidos disponibles seleccionando una localidad del escenario, para asistir a los encuentros deportivos de mi interés.

**Criterios de aceptación:**

- El aficionado debe estar previamente registrado en el sistema.
- El partido debe estar previamente registrado y habilitado para la venta de entradas.
- El partido debe tener un escenario deportivo asignado.
- El escenario debe contar con localidades disponibles para el partido, no se puede vender mas de la capacidad máxima.
- El sistema debe permitir consultar los partidos que tienen venta de entradas habilitada.
- El sistema debe permitir seleccionar el partido al que el aficionado desea asistir.
- El sistema debe mostrar las localidades disponibles para el escenario donde se realizará el partido.
- El aficionado debe poder seleccionar la localidad correspondiente antes de realizar la compra.
- El sistema debe validar la disponibilidad de entradas para la localidad seleccionada.
- El boleto generado debe quedar asociado con el partido, la localidad seleccionada y el aficionado que realizó la compra.
- El sistema no debe permitir generar boletos para localidades que no correspondan al escenario donde se realizará el partido.
- El sistema no debe permitir vender entradas cuando se haya alcanzado la capacidad disponible de la localidad.
- El sistema debe permitir consultar los boletos adquiridos por un aficionado.
- El sistema debe permitir consultar los boletos vendidos para un partido.
- Cada boleto debe permitir identificar, como mínimo, el partido, la localidad y el aficionado asociado.
- Una vez realizada correctamente la compra, el sistema debe confirmar la generación del boleto.
- Si la compra no puede completarse, el sistema debe informar al aficionado el motivo correspondiente.
- Se debe permitir pagar de manera electrónica el boleto haciendo uso de Epayco o algún servicio de tercero parecido, según el método de pago seleccionado por el aficionado.

> **Nota del docente: revisará el flujo completo de ePayco:**
> 1. Se envía a ePayco el valor a pagar.
> 2. El usuario paga con una tarjeta ficticia de ePayco.
> 3. ePayco manda el correo de confirmación.
> 4. La base de datos del proyecto registra que ePayco confirmó el pago.
>
> Para el paso 4 hace falta un **endpoint de confirmación (webhook)** al que ePayco pueda llamar. **Hay que probarlo temprano con un túnel tipo ngrok** (`ACUERDOS.md`, 19).
