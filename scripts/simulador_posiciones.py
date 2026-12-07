#!/usr/bin/env python3
"""Simulador de un partido (HU-GC-09, ACUERDOS 17.4 y 18.1).

Las coordenadas SALEN de este script: simula un partido sencillo (los jugadores persiguen la
pelota, la conducen, se la quitan, pasan, tiran y anotan) y envía cada fotograma al backend
(POST /api/partidos/{id}/posiciones). El backend las guarda y las retransmite por socket a la
pizarra. El front no inventa nada.

Cancha de 100 x 100 (en %). x = largo. El equipo local ataca hacia x=100 y el visitante hacia
x=0. Los arcos están en x=0 y x=100, con y entre 40 y 60.

Uso:
    python scripts/simulador_posiciones.py --partido 20 --intervalo 1 [--pasos 30] [--semilla 7]
    python scripts/simulador_posiciones.py --seco --pasos 50 [--jugadores 5] [--semilla 7]

Variables de entorno:
    API_URL             por defecto http://localhost:8182/api
    SIMULADOR_API_KEY   obligatoria (la misma del .env del backend). No hace falta con --seco
    API_TOKEN           opcional: Bearer solo para el GET /pizarra inicial
                        (no hace falta con SEGURIDAD_HABILITADA=false)
"""
import argparse
import math
import os
import random
import sys
import time

import requests

# ---------------------------------------------------------------- constantes
TIMEOUT = 10  # segundos de espera por respuesta HTTP

TICKS_POR_FOTOGRAMA = 10  # ticks internos que se simulan por cada fotograma enviado
VELOCIDAD_JUGADOR = 0.7  # máximo que avanza un jugador por tick (en % del campo)
FACTOR_VELOCIDAD_BASE = 0.7  # los que vuelven a su puesto van más lento que los que persiguen
RUIDO = 0.15  # temblor al azar que se suma a cada movimiento de jugador
FRICCION = 0.88  # la pelota libre conserva este porcentaje de su velocidad en cada tick

DIST_CONTROL = 2.5  # distancia a la que un jugador toma la pelota libre
DIST_DISPUTA = 2.0  # distancia a la que un rival puede intentar quitarle la pelota
DIST_BALON_ADELANTE = 1.2  # a qué distancia delante del poseedor va la pelota
AMPLITUD_ZIGZAG = 15.0  # cuánto se aleja de y=50 el poseedor al avanzar

PROB_ROBO = 0.30  # probabilidad de robo por cada tick de contacto
PROB_PASE = 0.03  # probabilidad de pasar por tick (si hay compañero más adelantado)
PROB_TIRO = 0.15  # probabilidad de tirar por tick (si está cerca del arco)
DISTANCIA_TIRO = 25.0  # a esta distancia del arco rival ya puede tirar

ESPERA_PATEO = 4  # ticks en que nadie puede tomar la pelota tras un pase o tiro
ESPERA_ROBO = 3  # ticks sin control tras un robo
ESPERA_SAQUE = 2  # ticks sin control tras salir por la línea de fondo

ARCO_Y_MIN = 40.0  # el arco ocupa y entre 40 y 60
ARCO_Y_MAX = 60.0
AVANCE_ATAQUE = 12.0  # cuánto adelanta la línea un equipo que tiene la pelota
SEGUIR_PELOTA_X = 0.35  # fracción del movimiento de la pelota (en x) que siguen los demás
SEGUIR_PELOTA_Y = 0.20  # idem en y


# ---------------------------------------------------------------- utilidades
def clamp(valor, minimo=0.0, maximo=100.0):
    """Mantiene el valor dentro de [minimo, maximo]."""
    return max(minimo, min(maximo, valor))


def distancia(ax, ay, bx, by):
    """Distancia en línea recta entre dos puntos."""
    return math.hypot(bx - ax, by - ay)


def sentido(equipo):
    """+1 si ataca hacia x=100 (local), -1 si ataca hacia x=0 (visitante)."""
    return 1 if equipo == "local" else -1


def arco_rival_x(equipo):
    """Coordenada x del arco al que ataca el equipo."""
    return 100.0 if equipo == "local" else 0.0


def contrario(equipo):
    return "visitante" if equipo == "local" else "local"


def salir(mensaje):
    print(f"ERROR: {mensaje}", file=sys.stderr)
    sys.exit(1)


# ---------------------------------------------------------------- red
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


def pizarra_sintetica(jugadores_por_equipo):
    """Pizarra inventada para el modo --seco (no usa red)."""
    local = [{"id": n} for n in range(1, jugadores_por_equipo + 1)]
    visitante = [{"id": 100 + n} for n in range(1, jugadores_por_equipo + 1)]
    return {
        "equipoLocal": {"nombre": "local", "jugadores": local},
        "equipoVisitante": {"nombre": "visitante", "jugadores": visitante},
        "ultimasPosiciones": [],
    }


# ---------------------------------------------------------------- estado inicial
def posicion_base(equipo, indice, cantidad):
    """Puesto del jugador en su mitad: columnas de 3 y filas repartidas a lo ancho.

    Con 1 jugador queda en (30, 50) si es local o (70, 50) si es visitante.
    """
    x = 20.0 + 10.0 * (indice % 3)
    y = 100.0 * (indice + 1) / (cantidad + 1)
    if equipo == "visitante":
        x = 100.0 - x
    return x, y


def posiciones_iniciales(pizarra):
    """Arma el estado de la simulación.

    Arranca desde ultimasPosiciones si existen; si no, cada jugador parte de su posición base
    y la pelota del centro. Los jugadores quedan en una lista (primero locales, luego
    visitantes); la pelota es un diccionario con posición y velocidad.
    """
    ultimas = {}
    for posicion in pizarra["ultimasPosiciones"]:
        if posicion["tipo"] == "JUGADOR":
            ultimas[f"J-{posicion['jugadorId']}"] = posicion
        else:
            ultimas["PELOTA"] = posicion

    nombres = {}
    jugadores = []
    lados = [("local", pizarra["equipoLocal"]), ("visitante", pizarra["equipoVisitante"])]
    for equipo, datos in lados:
        nombres[equipo] = datos.get("nombre") or equipo
        lista = datos["jugadores"]
        for indice, jugador in enumerate(lista):
            base_x, base_y = posicion_base(equipo, indice, len(lista))
            ultima = ultimas.get(f"J-{jugador['id']}")
            if ultima:
                x, y = ultima["x"], ultima["y"]
            else:
                x, y = base_x, base_y
            jugadores.append({
                "id": jugador["id"], "equipo": equipo,
                "x": float(x), "y": float(y), "vx": 0.0, "vy": 0.0,
                "base_x": base_x, "base_y": base_y,
            })

    if "PELOTA" in ultimas:
        pelota = {"x": float(ultimas["PELOTA"]["x"]), "y": float(ultimas["PELOTA"]["y"])}
    else:
        pelota = {"x": 50.0, "y": 50.0}
    pelota["vx"] = 0.0
    pelota["vy"] = 0.0

    return {
        "jugadores": jugadores,
        "pelota": pelota,
        "poseedor": None,  # el jugador (diccionario) que lleva la pelota, o None si está libre
        "espera": 0,  # ticks restantes en que nadie puede tomar la pelota
        "tick": 0,
        "marcador": {"local": 0, "visitante": 0},
        "nombres": nombres,
    }


# ---------------------------------------------------------------- movimiento de jugadores
def mover_hacia(jugador, destino_x, destino_y, velocidad_maxima):
    """Acerca al jugador al destino, como mucho velocidad_maxima por tick, con un poco de ruido."""
    dx = destino_x - jugador["x"]
    dy = destino_y - jugador["y"]
    d = math.hypot(dx, dy)
    if d > velocidad_maxima:
        dx = dx / d * velocidad_maxima
        dy = dy / d * velocidad_maxima
    dx += random.uniform(-RUIDO, RUIDO)
    dy += random.uniform(-RUIDO, RUIDO)
    jugador["vx"] = dx
    jugador["vy"] = dy
    jugador["x"] = clamp(jugador["x"] + dx)
    jugador["y"] = clamp(jugador["y"] + dy)


def elegir_perseguidores(sim):
    """El jugador de cada equipo más cercano a la pelota (sin contar al poseedor).

    Devuelve {'local': jugador o None, 'visitante': jugador o None}.
    """
    pelota = sim["pelota"]
    perseguidores = {"local": None, "visitante": None}
    mejor = {"local": None, "visitante": None}
    for jugador in sim["jugadores"]:
        if jugador is sim["poseedor"]:
            continue  # el poseedor ya tiene la pelota: conduce, no persigue
        d = distancia(jugador["x"], jugador["y"], pelota["x"], pelota["y"])
        equipo = jugador["equipo"]
        if mejor[equipo] is None or d < mejor[equipo]:
            mejor[equipo] = d
            perseguidores[equipo] = jugador
    return perseguidores


def posicion_objetivo(sim, jugador):
    """Dónde debe estar un jugador que no persigue: su puesto desplazado según la pelota."""
    pelota = sim["pelota"]
    x = jugador["base_x"] + (pelota["x"] - 50.0) * SEGUIR_PELOTA_X
    y = jugador["base_y"] + (pelota["y"] - 50.0) * SEGUIR_PELOTA_Y
    poseedor = sim["poseedor"]
    if poseedor is not None and poseedor["equipo"] == jugador["equipo"]:
        # el equipo ataca: adelanta la línea hacia el arco rival
        x += sentido(jugador["equipo"]) * AVANCE_ATAQUE
    return clamp(x, 1.0, 99.0), clamp(y, 1.0, 99.0)


def conducir(sim, jugador):
    """El poseedor avanza hacia el arco rival con algo de zigzag."""
    destino_x = arco_rival_x(jugador["equipo"])
    destino_y = 50.0 + AMPLITUD_ZIGZAG * math.sin(sim["tick"] * 0.2 + jugador["id"])
    mover_hacia(jugador, destino_x, destino_y, VELOCIDAD_JUGADOR)


def actualizar_jugadores(sim):
    """Un tick de movimiento: poseedor conduce, perseguidores van a la pelota, el resto a su puesto."""
    pelota = sim["pelota"]
    perseguidores = elegir_perseguidores(sim)
    for jugador in sim["jugadores"]:
        if jugador is sim["poseedor"]:
            conducir(sim, jugador)
        elif jugador is perseguidores[jugador["equipo"]]:
            mover_hacia(jugador, pelota["x"], pelota["y"], VELOCIDAD_JUGADOR)
        else:
            destino_x, destino_y = posicion_objetivo(sim, jugador)
            mover_hacia(jugador, destino_x, destino_y, VELOCIDAD_JUGADOR * FACTOR_VELOCIDAD_BASE)


# ---------------------------------------------------------------- acciones con la pelota
def soltar_pelota(sim, vx, vy, espera):
    """La pelota queda libre con esa velocidad y nadie la puede tomar durante 'espera' ticks."""
    sim["pelota"]["vx"] = vx
    sim["pelota"]["vy"] = vy
    sim["poseedor"] = None
    sim["espera"] = espera


def patear_hacia(sim, destino_x, destino_y, factor):
    """Patea la pelota hacia un punto. Con factor=1 llega más o menos al punto (la fricción la frena)."""
    pelota = sim["pelota"]
    dx = destino_x - pelota["x"]
    dy = destino_y - pelota["y"]
    d = math.hypot(dx, dy)
    if d == 0:
        d = 0.001
    # distancia total recorrida = velocidad inicial / (1 - FRICCION)
    velocidad = d * (1.0 - FRICCION) * factor
    soltar_pelota(sim, dx / d * velocidad, dy / d * velocidad, ESPERA_PATEO)


def intentar_robo(sim):
    """Si un rival está pegado al poseedor, con probabilidad PROB_ROBO la pelota sale despedida."""
    poseedor = sim["poseedor"]
    for rival in sim["jugadores"]:
        if rival["equipo"] == poseedor["equipo"]:
            continue
        if distancia(rival["x"], rival["y"], poseedor["x"], poseedor["y"]) < DIST_DISPUTA:
            if random.random() < PROB_ROBO:
                angulo = random.uniform(0, 2 * math.pi)
                velocidad = random.uniform(1.0, 2.5)
                soltar_pelota(sim, math.cos(angulo) * velocidad, math.sin(angulo) * velocidad, ESPERA_ROBO)
            return True  # hubo contacto (aunque no robara)
    return False


def intentar_tiro(sim):
    """Si está cerca del arco rival, con probabilidad PROB_TIRO dispara a un punto del arco."""
    poseedor = sim["poseedor"]
    arco_x = arco_rival_x(poseedor["equipo"])
    if distancia(poseedor["x"], poseedor["y"], arco_x, 50.0) >= DISTANCIA_TIRO:
        return False
    if random.random() >= PROB_TIRO:
        return False
    destino_y = random.uniform(38.0, 62.0)  # algunos quedan fuera del arco (40..60)
    patear_hacia(sim, arco_x, destino_y, 1.5)  # 1.5: que cruce la línea aunque se frene
    return True


def intentar_pase(sim):
    """Con probabilidad PROB_PASE pasa al compañero más adelantado (si hay uno más adelante)."""
    poseedor = sim["poseedor"]
    if random.random() >= PROB_PASE:
        return False
    signo = sentido(poseedor["equipo"])
    mi_avance = poseedor["x"] * signo
    elegido = None
    mejor_avance = mi_avance
    for companero in sim["jugadores"]:
        if companero is poseedor or companero["equipo"] != poseedor["equipo"]:
            continue
        avance = companero["x"] * signo
        if avance > mejor_avance:  # más adelantado que el poseedor y que los vistos antes
            mejor_avance = avance
            elegido = companero
    if elegido is None:
        return False
    patear_hacia(sim, elegido["x"], elegido["y"], 1.0)
    return True


def resolver_poseedor(sim):
    """Qué le pasa al poseedor en este tick: robo, tiro o pase (en ese orden de prioridad)."""
    if sim["poseedor"] is None:
        return
    intentar_robo(sim)
    if sim["poseedor"] is None:
        return
    if intentar_tiro(sim):
        return
    intentar_pase(sim)


def actualizar_pelota(sim):
    """Pelota conducida: pegada delante del poseedor. Libre: avanza y la fricción la frena."""
    pelota = sim["pelota"]
    poseedor = sim["poseedor"]
    if poseedor is not None:
        # unitario hacia el arco rival; la pelota va un poco delante del jugador
        destino_x = arco_rival_x(poseedor["equipo"])
        dx = destino_x - poseedor["x"]
        dy = 50.0 - poseedor["y"]
        d = math.hypot(dx, dy)
        if d == 0:
            d = 0.001
        pelota["x"] = poseedor["x"] + dx / d * DIST_BALON_ADELANTE
        pelota["y"] = poseedor["y"] + dy / d * DIST_BALON_ADELANTE
        pelota["vx"] = 0.0
        pelota["vy"] = 0.0
    else:
        pelota["x"] += pelota["vx"]
        pelota["y"] += pelota["vy"]
        pelota["vx"] *= FRICCION
        pelota["vy"] *= FRICCION


def detectar_gol(sim):
    """Revisa los límites. Devuelve 'local' o 'visitante' si hubo gol de ese equipo; si no, None.

    Bandas (y<=0, y>=100): rebote. Línea de fondo (x<=0, x>=100): gol si y está en el arco;
    si no, la pelota sale y se saca desde cerca de esa línea.
    """
    pelota = sim["pelota"]
    if pelota["y"] <= 0.0:
        pelota["y"] = -pelota["y"]
        pelota["vy"] = -pelota["vy"]
    elif pelota["y"] >= 100.0:
        pelota["y"] = 200.0 - pelota["y"]
        pelota["vy"] = -pelota["vy"]
    pelota["y"] = clamp(pelota["y"])

    if pelota["x"] <= 0.0 or pelota["x"] >= 100.0:
        if ARCO_Y_MIN <= pelota["y"] <= ARCO_Y_MAX:
            return "visitante" if pelota["x"] <= 0.0 else "local"
        # salió por el fondo fuera del arco: queda libre cerca de la línea
        pelota["x"] = 3.0 if pelota["x"] <= 0.0 else 97.0
        pelota["y"] = clamp(pelota["y"], 2.0, 98.0)
        soltar_pelota(sim, 0.0, 0.0, ESPERA_SAQUE)
    return None


def reiniciar_saque(sim, equipo_que_recibio):
    """Tras un gol: todos a su puesto, pelota al centro y saca el equipo que recibió el gol."""
    for jugador in sim["jugadores"]:
        jugador["x"] = jugador["base_x"]
        jugador["y"] = jugador["base_y"]
        jugador["vx"] = 0.0
        jugador["vy"] = 0.0
    pelota = sim["pelota"]
    pelota["x"] = 50.0
    pelota["y"] = 50.0
    pelota["vx"] = 0.0
    pelota["vy"] = 0.0
    sim["poseedor"] = None
    sim["espera"] = 0
    for jugador in sim["jugadores"]:
        if jugador["equipo"] == equipo_que_recibio:
            jugador["x"] = 50.0
            jugador["y"] = 50.0
            sim["poseedor"] = jugador  # el primero de ese equipo saca desde el centro
            break


def asignar_control(sim):
    """Si la pelota está libre y alguien está a menos de DIST_CONTROL, el más cercano la toma."""
    if sim["poseedor"] is not None or sim["espera"] > 0:
        return
    pelota = sim["pelota"]
    mejor = None
    mejor_distancia = DIST_CONTROL
    for jugador in sim["jugadores"]:
        d = distancia(jugador["x"], jugador["y"], pelota["x"], pelota["y"])
        if d < mejor_distancia:
            mejor_distancia = d
            mejor = jugador
    if mejor is not None:
        sim["poseedor"] = mejor


def etiqueta_poseedor(sim):
    """Texto corto de quién tiene la pelota, para la línea de consola."""
    poseedor = sim["poseedor"]
    if poseedor is None:
        return "libre"
    return f"J-{poseedor['id']} ({poseedor['equipo']})"


def simular_tick(sim):
    """Un tick completo: mover jugadores, acciones del poseedor, mover pelota, gol, control."""
    sim["tick"] += 1
    if sim["espera"] > 0:
        sim["espera"] -= 1
    actualizar_jugadores(sim)
    resolver_poseedor(sim)
    actualizar_pelota(sim)
    ganador = detectar_gol(sim)
    if ganador is not None:
        sim["marcador"][ganador] += 1
        marcador = sim["marcador"]
        print(f"¡GOL de {sim['nombres'][ganador]}! Marcador {marcador['local']}-{marcador['visitante']}")
        reiniciar_saque(sim, contrario(ganador))
        return
    asignar_control(sim)


def avanzar_fotograma(sim):
    """Simula TICKS_POR_FOTOGRAMA ticks seguidos para que el movimiento sea continuo."""
    for _ in range(TICKS_POR_FOTOGRAMA):
        simular_tick(sim)


def construir_fotograma(sim):
    """Arma el body del POST con el estado final: coordenadas dentro de 0..100 y 2 decimales."""
    posiciones = []
    for jugador in sim["jugadores"]:
        posiciones.append({
            "tipo": "JUGADOR", "jugadorId": jugador["id"],
            "x": round(clamp(jugador["x"]), 2), "y": round(clamp(jugador["y"]), 2),
        })
    pelota = sim["pelota"]
    posiciones.append({
        "tipo": "PELOTA", "x": round(clamp(pelota["x"]), 2), "y": round(clamp(pelota["y"]), 2),
    })
    return {"posiciones": posiciones}


def linea_resumen(sim, paso, estado_http):
    marcador = sim["marcador"]
    return (f"[{paso}] {estado_http} | pelota: {etiqueta_poseedor(sim)} | "
            f"marcador {marcador['local']}-{marcador['visitante']}")


# ---------------------------------------------------------------- programa principal
def main():
    parser = argparse.ArgumentParser(description="Simula un partido EN_JUEGO y envía las posiciones.")
    parser.add_argument("--partido", type=int, help="id del partido (obligatorio salvo con --seco)")
    parser.add_argument("--intervalo", type=float, default=1.0, help="segundos entre fotogramas (1)")
    parser.add_argument("--pasos", type=int, default=None, help="cantidad de fotogramas (infinito si no se indica)")
    parser.add_argument("--semilla", type=int, default=None, help="semilla del azar (demos reproducibles)")
    parser.add_argument("--seco", action="store_true",
                        help="simula e imprime sin conectarse ni enviar nada (pizarra inventada)")
    parser.add_argument("--jugadores", type=int, default=5,
                        help="jugadores por equipo en --seco (5)")
    args = parser.parse_args()

    if args.semilla is not None:
        random.seed(args.semilla)

    if args.seco:
        if args.pasos is None:
            salir("Con --seco indica --pasos (si no, no termina nunca).")
        sim = posiciones_iniciales(pizarra_sintetica(args.jugadores))
        for paso in range(1, args.pasos + 1):
            avanzar_fotograma(sim)
            construir_fotograma(sim)  # se arma igual que en el modo real, pero no se envía
            print(linea_resumen(sim, paso, "SECO"))
        return

    if args.partido is None:
        parser.error("falta --partido (o usa --seco)")
    api_url = os.environ.get("API_URL", "http://localhost:8182/api").rstrip("/")
    clave = os.environ.get("SIMULADOR_API_KEY")
    token = os.environ.get("API_TOKEN")
    if not clave:
        salir("Falta la variable de entorno SIMULADOR_API_KEY.")
    if args.intervalo <= 0:
        salir("--intervalo debe ser mayor que 0.")

    pizarra = obtener_pizarra(api_url, args.partido, token)
    sim = posiciones_iniciales(pizarra)
    print(f"Partido {args.partido}: {len(sim['jugadores'])} jugadores y la pelota. Ctrl+C para parar.")

    url = f"{api_url}/partidos/{args.partido}/posiciones"
    cabeceras = {"X-Simulador-Key": clave}
    paso = 0
    try:
        while args.pasos is None or paso < args.pasos:
            paso += 1
            avanzar_fotograma(sim)
            try:
                respuesta = requests.post(
                    url, json=construir_fotograma(sim), headers=cabeceras, timeout=TIMEOUT
                )
            except requests.RequestException as error:
                salir(f"No se pudo conectar con {api_url}: {error}")

            print(linea_resumen(sim, paso, respuesta.status_code))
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
