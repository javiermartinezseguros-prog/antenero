import math
import os
import struct
import tempfile
import unittest
import zlib

import terreno


def png(filas):
    """PNG RGB de 8 bits con los cinco filtros posibles, para probar el lector."""
    ancho, alto = len(filas[0]), len(filas)
    crudo, previa = b"", bytes(ancho * 3)
    for y, fila in enumerate(filas):
        linea = bytes(c for px in fila for c in px)
        f = y % 5
        salida = bytearray()
        for i, v in enumerate(linea):
            a, b, c = linea[i - 3] if i >= 3 else 0, previa[i], previa[i - 3] if i >= 3 else 0
            pred = [0, a, b, (a + b) // 2, terreno._paeth(a, b, c)][f]
            salida.append((v - pred) & 255)
        crudo += bytes([f]) + salida
        previa = linea
    trozo = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + trozo(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 8, 2, 0, 0, 0)) + trozo(b"IDAT", zlib.compress(crudo)) + trozo(b"IEND", b"")


OMNI = [2.15] * 61
YAGI = [6.3 - 16 * min(1, abs(((i * 6 + 180) % 360) - 180) / 120) for i in range(61)]  # máximo al frente (0°)


class Lector(unittest.TestCase):
    def test_lee_los_cinco_filtros(self):
        filas = [[((x * 7 + y) % 256, (x + y * 13) % 256, (x * y) % 256) for x in range(8)] for y in range(10)]
        ancho, alto, datos = terreno.leer_png(png(filas))
        self.assertEqual((ancho, alto), (8, 10))
        self.assertEqual(datos, bytes(c for f in filas for px in f for c in px))


class Lugar(unittest.TestCase):
    def test_localizador(self):
        lat, lon = terreno.de_localizador("GF05sk")
        self.assertAlmostEqual(lat, -34.56, delta=0.05)
        self.assertAlmostEqual(lon, -58.46, delta=0.1)
        for malo in ("", "ZZ99", "GF5", "hola"):
            with self.subTest(malo), self.assertRaises(ValueError):
                terreno.de_localizador(malo)

    def test_destino(self):
        lat, lon = terreno.destino(-31.0, -64.0, 0, 111.2)
        self.assertAlmostEqual(lat, -30.0, delta=0.01)
        self.assertAlmostEqual(lon, -64.0, delta=0.01)


def calcular(altura_de, ganancias=OMNI, rumbo=0, **k):
    base = dict(lat=-31.0, lon=-64.0, altura=8, rumbo=rumbo, potencia=10, radio=100, mhz=145.0, ganancias=ganancias, altura_de=altura_de)
    return terreno.cobertura(**(base | k))


class Cobertura(unittest.TestCase):
    def test_llano_omni_es_redondo_y_razonable(self):
        c = calcular(lambda la, lo: 100.0)
        self.assertEqual(len(c["alcance"]), 120)
        self.assertLess(max(c["alcance"]) - min(c["alcance"]), 2)
        self.assertTrue(15 < c["alcance"][0] < 90, c["alcance"][0])

    def test_direccional_llega_mas_adonde_apunta(self):
        c = calcular(lambda la, lo: 0.0, YAGI, rumbo=90)
        self.assertGreater(c["alcance"][30], c["alcance"][90] + 5)

    def test_una_loma_al_norte_tapa(self):
        loma = lambda la, lo: 600.0 if -30.9 < la < -30.85 else 0.0
        c = calcular(loma)
        self.assertLess(c["alcance"][0], c["alcance"][60] - 10)

    def test_subir_la_antena_ayuda(self):
        self.assertGreater(calcular(lambda a, b: 0.0, altura=30)["alcance"][0], calcular(lambda a, b: 0.0, altura=3)["alcance"][0])

    def test_datos_imposibles(self):
        for malo in ({"lat": 95}, {"lon": "x"}, {"altura": 0}, {"potencia": 0}, {"radio": 5000}):
            with self.subTest(malo), self.assertRaises(ValueError):
                calcular(lambda a, b: 0.0, **malo)


class Cache(unittest.TestCase):
    def test_no_crece_sin_tope(self):
        with tempfile.TemporaryDirectory() as d:
            pedidos = []
            m = terreno.Mapas(d, tope=5000, bajar=lambda url: pedidos.append(url) or b"x" * 1000)
            for i in range(20):
                m.pieza("calles", 10, i, 1)
                os.utime(os.path.join(d, "calles", f"10-{i}-1"), (i, i))  # horas distintas: en una PC rápida quedan todas iguales
            m.podar()
            total = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(d) for f in fs)
            self.assertLessEqual(total, 5000)
            m.pieza("calles", 10, 19, 1)
            self.assertEqual(len(pedidos), 20)  # la última ya estaba guardada
            for malo in (("otra", 1, 0, 0), ("calles", 30, 0, 0), ("calles", 2, 9, 0)):
                with self.subTest(malo), self.assertRaises(ValueError):
                    m.pieza(*malo)


if __name__ == "__main__":
    unittest.main()
