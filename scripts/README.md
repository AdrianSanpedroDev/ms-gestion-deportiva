# Simulador de posiciones (HU-GC-09)

Genera las coordenadas de los jugadores y de la pelota de un partido `EN_JUEGO` y las envía al backend, que las guarda y las retransmite por socket a la pizarra.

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

Sin `--pasos` corre hasta que se pare con `Ctrl+C`. Imprime el código de cada respuesta (`201` = guardado). Termina con un mensaje claro si recibe `401` (clave mala) o `400` (partido no `EN_JUEGO` o jugador sin contrato).
