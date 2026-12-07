# Simulador de posiciones (HU-GC-09)

Simula un partido de un partido `EN_JUEGO` (los jugadores persiguen la pelota, la conducen, se la quitan, pasan, tiran y hacen goles) y envía las coordenadas al backend, que las guarda y las retransmite por socket a la pizarra.

## Preparación

```
pip install requests
```

El partido debe estar `EN_JUEGO` y sus equipos deben tener jugadores con contrato activo.

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `SIMULADOR_API_KEY` | Sí | La misma clave que `SIMULADOR_API_KEY` del `.env` del backend |
| `API_URL` | No | Por defecto `http://localhost:8182/api` |
| `API_TOKEN` | No | Bearer solo para el `GET /pizarra` inicial. No hace falta con `SEGURIDAD_HABILITADA=false` |

## Ejemplo (PowerShell)

```powershell
$env:SIMULADOR_API_KEY = "la-clave-del-env"
python scripts/simulador_posiciones.py --partido 20 --intervalo 1 --pasos 30
```

Sin `--pasos` corre hasta que se pare con `Ctrl+C`. Por fotograma imprime una línea: `[n] 201 | pelota: J-7 (local) | marcador 1-0` (`201` = guardado) y, cuando hay gol, `¡GOL de <equipo>! Marcador a-b`. Termina con un mensaje claro si recibe `401` (clave mala), `400` (partido no `EN_JUEGO` o jugador sin contrato) o `404`.

## Opciones

| Opción | Descripción |
|---|---|
| `--partido` | Id del partido (obligatorio, salvo con `--seco`) |
| `--intervalo` | Segundos entre fotogramas (1) |
| `--pasos` | Cantidad de fotogramas (sin esto, infinito) |
| `--semilla` | Fija el azar: misma semilla, mismo partido (demos reproducibles) |
| `--seco` | Simula e imprime sin conectarse ni enviar nada, con una pizarra inventada. Exige `--pasos`. No necesita `SIMULADOR_API_KEY` |
| `--jugadores` | Jugadores por equipo en `--seco` (5) |

Prueba sin red: `python scripts/simulador_posiciones.py --seco --pasos 300 --semilla 5`

## Cómo simula

Cancha 100 x 100. El local ataca hacia x=100 y el visitante hacia x=0; los arcos tienen y entre 40 y 60. Cada fotograma enviado simula 10 ticks internos (movimiento continuo) y solo se envía el estado final. En cada tick: el jugador más cercano a la pelota de cada equipo la persigue; los demás vuelven a su puesto (adelantado si su equipo ataca); quien llega a menos de 2,5 de la pelota libre la toma y la conduce hacia el arco rival con zigzag; un rival pegado puede robarla (30 % por tick), el poseedor puede pasar a un compañero más adelantado o tirar si está a menos de 25 del arco. Los parámetros están como constantes al inicio del script. Funciona con cualquier cantidad de jugadores (1 contra 1, o un equipo vacío).
