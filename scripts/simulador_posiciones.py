#!/usr/bin/env python3
"""Simulador de posiciones de un partido (HU-GC-09, ACUERDOS 17.4 y 18.1).

Las coordenadas SALEN de este script: cada paso mueve un poco a cada jugador y a la pelota y
las envía al backend (POST /api/partidos/{id}/posiciones). El backend las guarda y las
retransmite por socket a la pizarra. El front no inventa nada.

Uso:
    python scripts/simulador_posiciones.py --partido 20 --intervalo 1 [--pasos 30]

Variables de entorno:
    API_URL             por defecto http://localhost:8182/api
    SIMULADOR_API_KEY   obligatoria (la misma del .env del backend)
    API_TOKEN           opcional: Bearer solo para el GET /pizarra inicial
                        (no hace falta con SEGURIDAD_HABILITADA=false)
"""
import argparse
import os
import random
import sys
import time

import requests

PASO_MAXIMO = 2.0  # cuánto se puede mover una coordenada por paso (en % del campo)
TIMEOUT = 10  # segundos de espera por respuesta


def clamp(valor, minimo=0.0, maximo=100.0):
    """Mantiene el valor dentro de [minimo, maximo]."""
    return max(minimo, min(maximo, valor))


def mover(valor):
    """Suma un desplazamiento pequeño al azar y lo deja entre 0 y 100, con 2 decimales."""
    return round(clamp(valor + random.uniform(-PASO_MAXIMO, PASO_MAXIMO)), 2)


def salir(mensaje):
    print(f"ERROR: {mensaje}", file=sys.stderr)
    sys.exit(1)


def obtener_pizarra(api_url, partido_id, token):
    """Pide la pizarra una vez para conocer los jugadores y su última posición."""
    cabeceras = {}
    if token:
        cabeceras["Authorization"] = f"Bearer {token}"
    try:
        respuesta = requests.get(
            f"{api_url}/partidos/{partido_id}/pizarra", headers=cabeceras, timeout=TIMEOUT
        )
    except requests.RequestException as error:
        salir(f"No se pudo conectar con {api_url}: {error}")
    if respuesta.status_code == 401:
        salir("La pizarra pide token (401). Define API_TOKEN o usa SEGURIDAD_HABILITADA=false.")
    if respuesta.status_code != 200:
        salir(f"No se pudo leer la pizarra ({respuesta.status_code}): {respuesta.text}")
    return respuesta.json()


def posiciones_iniciales(pizarra):
    """Devuelve {clave: {tipo, jugadorId, x, y}}. Clave: 'J-7' o 'PELOTA'.

    Arranca desde ultimasPosiciones si existen; si no, desde la mitad de cada lado
    (local cerca de x=25, visitante cerca de x=75).
    """
    ultimas = {}
    for posicion in pizarra["ultimasPosiciones"]:
        if posicion["tipo"] == "JUGADOR":
            ultimas[f"J-{posicion['jugadorId']}"] = posicion
        else:
            ultimas["PELOTA"] = posicion

    estado = {}
    lados = [(pizarra["equipoLocal"], 25.0), (pizarra["equipoVisitante"], 75.0)]
    for equipo, x_base in lados:
        for jugador in equipo["jugadores"]:
            clave = f"J-{jugador['id']}"
            if clave in ultimas:
                x, y = ultimas[clave]["x"], ultimas[clave]["y"]
            else:
                x, y = clamp(x_base + random.uniform(-10, 10)), random.uniform(10, 90)
            estado[clave] = {"tipo": "JUGADOR", "jugadorId": jugador["id"], "x": x, "y": y}

    if "PELOTA" in ultimas:
        x, y = ultimas["PELOTA"]["x"], ultimas["PELOTA"]["y"]
    else:
        x, y = 50.0, 50.0
    estado["PELOTA"] = {"tipo": "PELOTA", "x": x, "y": y}
    return estado


def armar_fotograma(estado):
    """Mueve cada elemento un poco y arma el body del POST."""
    posiciones = []
    for item in estado.values():
        item["x"] = mover(item["x"])
        item["y"] = mover(item["y"])
        posicion = {"tipo": item["tipo"], "x": item["x"], "y": item["y"]}
        if item["tipo"] == "JUGADOR":
            posicion["jugadorId"] = item["jugadorId"]
        posiciones.append(posicion)
    return {"posiciones": posiciones}


def main():
    parser = argparse.ArgumentParser(description="Simula las posiciones de un partido EN_JUEGO.")
    parser.add_argument("--partido", type=int, required=True, help="id del partido")
    parser.add_argument("--intervalo", type=float, default=1.0, help="segundos entre fotogramas (1)")
    parser.add_argument("--pasos", type=int, default=None, help="cantidad de fotogramas (infinito si no se indica)")
    args = parser.parse_args()

    api_url = os.environ.get("API_URL", "http://localhost:8182/api").rstrip("/")
    clave = os.environ.get("SIMULADOR_API_KEY")
    token = os.environ.get("API_TOKEN")
    if not clave:
        salir("Falta la variable de entorno SIMULADOR_API_KEY.")
    if args.intervalo <= 0:
        salir("--intervalo debe ser mayor que 0.")

    pizarra = obtener_pizarra(api_url, args.partido, token)
    estado = posiciones_iniciales(pizarra)
    jugadores = len(estado) - 1
    print(f"Partido {args.partido}: {jugadores} jugadores y la pelota. Ctrl+C para parar.")

    url = f"{api_url}/partidos/{args.partido}/posiciones"
    cabeceras = {"X-Simulador-Key": clave}
    paso = 0
    try:
        while args.pasos is None or paso < args.pasos:
            paso += 1
            try:
                respuesta = requests.post(
                    url, json=armar_fotograma(estado), headers=cabeceras, timeout=TIMEOUT
                )
            except requests.RequestException as error:
                salir(f"No se pudo conectar con {api_url}: {error}")

            print(f"[{paso}] {respuesta.status_code}")
            if respuesta.status_code == 401:
                salir("Clave rechazada (401): revisa SIMULADOR_API_KEY.")
            if respuesta.status_code == 400:
                salir(f"El backend rechazó el fotograma (400): {respuesta.text}")
            if respuesta.status_code == 404:
                salir(f"No existe el partido {args.partido} (404).")
            if respuesta.status_code >= 500:
                salir(f"Error del servidor ({respuesta.status_code}): {respuesta.text}")
            time.sleep(args.intervalo)
    except KeyboardInterrupt:
        print("\nSimulador detenido.")
    print(f"Fotogramas enviados: {paso}")


if __name__ == "__main__":
    main()
