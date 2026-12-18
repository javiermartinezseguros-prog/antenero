"""Mapa, alturas del terreno y cobertura estimada. Lo único que sale a internet son los pedidos de cuadros de mapa de la zona elegida."""
import math
import os
import struct
import threading
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from version import VERSION

CAPAS = {
    "relieve": ("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", "image/png"),
    "satelite": ("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg", "image/jpeg"),
    "calles": ("https://tile.openstreetmap.org/{z}/{x}/{y}.png", "image/png"),
}
TOPE_CACHE = 150 * 1024 * 1024
RT = 6371.0  # km
AZIMUTS, TRAMOS = 120, 150
SENSIBILIDAD = -117.0  # dBm: señal FM apenas entendible en un equipo común


def _bajar(url):
    pedido = urllib.request.Request(url, headers={"User-Agent": f"Antenero/{VERSION}"})
    for intento in (1, 2):  # los servidores de mapas fallan cada tanto: un reintento
        try:
            with urllib.request.urlopen(pedido, timeout=20) as r:
                return r.read(2 * 1024 * 1024)
        except OSError:
            if intento == 2:
                raise


class Mapas:
    def __init__(self, carpeta, tope=TOPE_CACHE, bajar=_bajar):
        self.carpeta, self.tope, self.bajar = Path(carpeta), tope, bajar
        self.candado = threading.Lock()

    def pieza(self, capa, z, x, y):
        """Los bytes de un cuadro de mapa de 256 × 256, de la copia local o de internet."""
        if capa not in CAPAS or not 0 <= z <= 14 or not (0 <= x < 2 ** z and 0 <= y < 2 ** z):
            raise ValueError("Cuadro de mapa inexistente.")
        archivo = self.carpeta / capa / f"{z}-{x}-{y}"
        try:
            return archivo.read_bytes()
        except OSError:
            pass
        try:
            datos = self.bajar(CAPAS[capa][0].format(z=z, x=x, y=y))
        except OSError:
            raise ValueError("No pude bajar el mapa. Revisá la conexión a internet y probá de nuevo.") from None
        with self.candado:
            archivo.parent.mkdir(parents=True, exist_ok=True)
            temporal = archivo.with_suffix(".tmp")
            temporal.write_bytes(datos)
            temporal.replace(archivo)
        return datos

    def podar(self):
        with self.candado:
            todos = sorted((p for p in self.carpeta.rglob("*") if p.is_file()), key=os.path.getmtime, reverse=True)
            total = 0
            for p in todos:
                total += p.stat().st_size
                if total > self.tope:
                    p.unlink(missing_ok=True)


def _paeth(a, b, c):
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    return a if pa <= pb and pa <= pc else b if pb <= pc else c


def leer_png(datos):
    """(ancho, alto, bytes RGB) de un PNG de 8 bits sin entrelazado, RGB o RGBA: el formato de los cuadros de alturas."""
    if datos[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("El cuadro de alturas llegó dañado.")
    i, idat, cabecera = 8, b"", None
    while i + 8 <= len(datos):
        largo, tipo = struct.unpack(">I4s", datos[i:i + 8])
        cuerpo = datos[i + 8:i + 8 + largo]
        if tipo == b"IHDR":
            cabecera = struct.unpack(">IIBBBBB", cuerpo)
        elif tipo == b"IDAT":
            idat += cuerpo
        i += 12 + largo
    if not cabecera or cabecera[2] != 8 or cabecera[3] not in (2, 6) or cabecera[6] or cabecera[0] > 1024 or cabecera[1] > 1024:
        raise ValueError("El cuadro de alturas tiene un formato inesperado.")
    ancho, alto, n = cabecera[0], cabecera[1], 3 if cabecera[3] == 2 else 4
    crudo, paso = zlib.decompress(idat), ancho * n
    salida, previa, k = bytearray(), bytearray(paso), 0
    for _ in range(alto):
        filtro, linea = crudo[k], bytearray(crudo[k + 1:k + 1 + paso])
        k += 1 + paso
        if filtro:
            for j in range(paso):
                a = linea[j - n] if j >= n else 0
                b = previa[j]
                c = previa[j - n] if j >= n else 0
                linea[j] = (linea[j] + (a if filtro == 1 else b if filtro == 2 else (a + b) // 2 if filtro == 3 else _paeth(a, b, c))) & 255
        salida += linea
        previa = linea
    if n == 4:
        del salida[3::4]
    return ancho, alto, bytes(salida)


def mosaico(lat, lon, z):
    """Posición en cuadros (con decimales) de un punto, en la proyección de los mapas web."""
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


class Alturas:
    """Altura del terreno en metros (formato «terrarium»)."""

    def __init__(self, mapas, z):
        self.mapas, self.z, self.cuadros = mapas, z, {}

    def precargar(self, lat, lon, radio):
        norte, _ = destino(lat, lon, 0, radio * 1.05)
        sur, _ = destino(lat, lon, 180, radio * 1.05)
        dlon = math.degrees(radio * 1.05 / RT / math.cos(math.radians(lat)))
        x0, y0 = mosaico(norte, lon - dlon, self.z)
        x1, y1 = mosaico(sur, lon + dlon, self.z)
        claves = [(x, y) for x in range(int(x0), int(x1) + 1) for y in range(int(y0), int(y1) + 1)]
        with ThreadPoolExecutor(8) as hilos:
            for clave, datos in zip(claves, hilos.map(lambda c: self._cuadro(*c), claves)):
                self.cuadros[clave] = datos

    def _cuadro(self, x, y):
        n = 2 ** self.z
        return leer_png(self.mapas.pieza("relieve", self.z, x % n, min(max(y, 0), n - 1)))[2]

    def __call__(self, lat, lon):
        fx, fy = mosaico(lat, lon, self.z)
        clave = int(fx), int(fy)
        if clave not in self.cuadros:
            self.cuadros[clave] = self._cuadro(*clave)
        d = self.cuadros[clave]
        i = (int((fy % 1) * 256) * 256 + int((fx % 1) * 256)) * 3
        return max(d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768, -430.0)


def de_localizador(texto):
    """Centro de un localizador Maidenhead de 4 o 6 caracteres (ej. GF05sk) como (latitud, longitud)."""
    t = str(texto).strip().upper()
    ok = len(t) in (4, 6) and "A" <= t[0] <= "R" and "A" <= t[1] <= "R" and t[2:4].isdigit() and (len(t) == 4 or all("A" <= c <= "X" for c in t[4:]))
    if not ok:
        raise ValueError("Localizador no válido. Ejemplo: GF05sk.")
    lon = (ord(t[0]) - 65) * 20 - 180 + int(t[2]) * 2
    lat = (ord(t[1]) - 65) * 10 - 90 + int(t[3])
    if len(t) == 6:
        return lat + (ord(t[5]) - 65 + 0.5) / 24, lon + (ord(t[4]) - 65 + 0.5) / 12
    return lat + 0.5, lon + 1.0


def destino(lat, lon, rumbo, km):
    """El punto que está a `km` del inicial en esa dirección (0 = norte, 90 = este)."""
    f, l, a, d = math.radians(lat), math.radians(lon), math.radians(rumbo), km / RT
    f2 = math.asin(math.sin(f) * math.cos(d) + math.cos(f) * math.sin(d) * math.cos(a))
    l2 = l + math.atan2(math.sin(a) * math.sin(d) * math.cos(f), math.cos(d) - math.sin(f) * math.sin(f2))
    return math.degrees(f2), (math.degrees(l2) + 540) % 360 - 180


def _perdida_filo(v):
    """Pérdida por un obstáculo afilado (ITU-R P.526)."""
    return 0.0 if v <= -0.78 else 6.9 + 20 * math.log10(math.sqrt((v - 0.1) ** 2 + 1) + v - 0.1)


def _obstaculo(dist, alto, i0, i1, onda):
    """El peor obstáculo entre dos puntos del perfil: (parámetro v, índice)."""
    peor, donde = -9.0, None
    d0, h0, d1, h1 = dist[i0], alto[i0], dist[i1], alto[i1]
    largo = d1 - d0
    for i in range(i0 + 1, i1):
        a, b = dist[i] - d0, d1 - dist[i]
        sobra = alto[i] + a * b / (2 * 8500e3) - (h0 + (h1 - h0) * a / largo)  # 8500 km: radio terrestre con refracción normal
        v = sobra * math.sqrt(2 * largo / (onda * a * b))
        if v > peor:
            peor, donde = v, i
    return peor, donde


def _difraccion(dist, alto, fin, onda):
    """Método de Deygout: el obstáculo principal y uno a cada lado."""
    v, i = _obstaculo(dist, alto, 0, fin, onda)
    if i is None or v <= -0.78:
        return 0.0
    total = _perdida_filo(v)
    for a, b in ((0, i), (i, fin)):
        v2, j = _obstaculo(dist, alto, a, b, onda)
        if j is not None and v2 > 0:
            total += _perdida_filo(v2)
    return min(total, 60.0)


def _numero(x, minimo, maximo, que):
    try:
        x = float(x)
    except (TypeError, ValueError):
        raise ValueError(f"{que}: tiene que ser un número.") from None
    if not minimo <= x <= maximo:
        raise ValueError(f"{que}: va de {minimo} a {maximo}.")
    return x


def cobertura(lat, lon, altura, rumbo, potencia, radio, mhz, ganancias, altura_de, altura_otro=2, sensibilidad=SENSIBILIDAD):
    """Señal estimada alrededor. `ganancias` = dBi en 61 direcciones cada 6° (0 = frente de la antena); `altura_de(lat, lon)` = metros sobre el mar.
    El otro extremo: antena de 2,15 dBi a `altura_otro` metros (2 = handy), con la misma polarización."""
    lat, lon = _numero(lat, -80, 80, "Latitud"), _numero(lon, -180, 180, "Longitud")
    altura = _numero(altura, 1, 200, "Altura de la antena (m)")
    rumbo = _numero(rumbo, 0, 360, "Rumbo (grados)")
    potencia = _numero(potencia, 0.1, 1500, "Potencia (W)")
    radio = _numero(radio, 10, 150, "Radio (km)")
    altura_otro = _numero(altura_otro, 1, 200, "Altura de la otra antena (m)")
    sensibilidad = _numero(sensibilidad, -130, -90, "Señal mínima (dBm)")
    onda, ptx = 299.8 / mhz, 10 * math.log10(potencia * 1000)
    base = altura_de(lat, lon)
    paso = radio / TRAMOS
    dist = [i * paso * 1000 for i in range(TRAMOS + 1)]
    niveles, alcance, perfiles = [], [], []
    # la misma distancia sobre tierra lisa: ya está contada en «reflexion», así que el relieve solo suma lo que la supera
    liso = [0.0] + [_difraccion(dist, [altura] + [0.0] * (n - 1) + [altura_otro], n, onda) for n in range(1, TRAMOS + 1)]
    for k in range(AZIMUTS):
        az = k * 360 / AZIMUTS
        suelo = [base] + [altura_de(*destino(lat, lon, az, i * paso)) for i in range(1, TRAMOS + 1)]
        g = ganancias[round(((rumbo - az) % 360) / 6) % 60]  # el patrón de NEC cuenta en sentido contrario a la brújula
        fila, lejos, suma = [], 0.0, base
        for n in range(1, TRAMOS + 1):
            suma += suelo[n]
            d = dist[n]
            perfil_alto = suelo[:n + 1]
            perfil_alto[0] = base + altura
            perfil_alto[n] = suelo[n] + altura_otro
            medio = suma / (n + 1)
            ht, hr = max(base + altura - medio, altura), max(suelo[n] + altura_otro - medio, altura_otro)
            libre = 32.44 + 20 * math.log10(mhz) + 20 * math.log10(d / 1000)
            reflexion = 40 * math.log10(d) - 20 * math.log10(ht * hr)  # tierra plana: manda lejos y con antenas bajas
            margen = ptx + g + 2.15 - max(libre + liso[n], reflexion) - sensibilidad
            if margen > 0:  # el relieve solo puede quitar: si ya no llega, no hace falta calcularlo
                margen -= max(0.0, _difraccion(dist, perfil_alto, n, onda) - liso[n])
            nivel = 3 if margen >= 30 else 2 if margen >= 15 else 1 if margen > 0 else 0
            fila.append(nivel)
            if nivel:
                lejos = n * paso
        niveles.append("".join(map(str, fila)))
        alcance.append(round(lejos, 1))
        perfiles.append(suelo)
    k = round(rumbo / (360 / AZIMUTS)) % AZIMUTS
    return {"lat": lat, "lon": lon, "radio": radio, "altura": altura, "rumbo": rumbo, "base": round(base), "niveles": niveles, "alcance": alcance,
            "perfil": [round(h) for h in perfiles[k]]}


def grilla(lat, lon, radio, altura_de, n=81):
    """Alturas en una grilla cuadrada de ±radio km, de norte a sur y de oeste a este."""
    dlat = math.degrees(radio / RT)
    dlon = dlat / math.cos(math.radians(lat))
    return [[round(altura_de(lat + dlat * (1 - 2 * j / (n - 1)), lon - dlon * (1 - 2 * i / (n - 1)))) for i in range(n)] for j in range(n)]
