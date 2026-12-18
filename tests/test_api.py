import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

import api
import motor
from servidor import Servidor


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ANTENERO_DATOS"] = self.tmp.name
        self.api = api.Api()

    def tearDown(self):
        os.environ.pop("ANTENERO_DATOS", None)
        self.tmp.cleanup()


class Datos(Base):
    def test_simular_devuelve_original_y_mia(self):
        r = self.api.simular({"modelo": "yagi5_2m", "valores": {**api.antenas.valores_de_fabrica(api.antenas.MODELOS["yagi5_2m"]), "l1": 1010}})
        self.assertNotEqual(r["mia"]["bandas"][0]["roe"], r["original"]["bandas"][0]["roe"])
        with self.assertRaises(ValueError):
            self.api.simular({"modelo": "no-existe"})

    def test_guardar_quitar_y_tope(self):
        d = {"modelo": "gp2m", "nombre": "La del techo", "valores": {"v": 500, "r": 480}}
        self.assertEqual(len(self.api.guardar_mia(d)["mias"]), 1)
        self.assertEqual(len(self.api.guardar_mia(d)["mias"]), 1)  # mismo nombre: reemplaza
        api._guardar("mias.json", [{"nombre": str(i)} for i in range(api.MAX_MIAS)])
        with self.assertRaises(ValueError):
            self.api.guardar_mia(d)
        self.assertEqual(len(self.api.quitar_mia({"nombre": "0"})["mias"]), api.MAX_MIAS - 1)

    def test_ajustes_con_limites(self):
        self.assertEqual(self.api.guardar_ajustes({"letra": 20})["letra"], 20)
        for malo in ({"letra": 5}, {"puntos": 1000}, {"tema": "rosa"}, {"paso": "x"}):
            with self.subTest(malo), self.assertRaises(ValueError):
                self.api.guardar_ajustes(malo)

    def test_archivo_roto_no_impide_abrir(self):
        (api.carpeta_datos() / "mias.json").write_text("{roto", encoding="utf-8")
        self.assertEqual(self.api.inicio({})["mias"], [])


class Cobertura(Base):
    def setUp(self):
        super().setUp()
        from tests.test_terreno import png  # cuadro de alturas todo a 100 m, sin internet
        llano = png([[(128, 100, 0)] * 256] * 256)
        self.api.mapas.bajar = lambda url: llano
        self.pedido = {"modelo": "yagi23", "lat": -31.4, "lon": -64.5, "radio": 30, "rumbo": 90}

    def test_con_la_yagi_apuntando_al_este(self):
        for montaje in ("horizontal", "vertical"):
            with self.subTest(montaje):
                r = self.api.cobertura(self.pedido | {"polarizacion": montaje})
                self.assertEqual((r["base"], len(r["grilla"]), r["vertical"]), (100, 81, montaje == "vertical"))
                self.assertGreaterEqual(r["alcance"][30], r["alcance"][90])
        self.assertEqual(self.api.inicio({})["ubicacion"]["lat"], -31.4)
        self.api.olvidar_ubicacion({})
        self.assertEqual(self.api.inicio({})["ubicacion"], {})
        self.assertFalse(self.api.mapas.carpeta.exists())

    def test_rechaza_lo_que_no_se_puede(self):
        for malo in ({"modelo": "dipolo40"}, {"lat": None}, {"banda": 7}, {"radio": 9999}):
            with self.subTest(malo), self.assertRaises(ValueError):
                self.api.cobertura(self.pedido | malo)


class ElServidor(Base):
    def setUp(self):
        super().setUp()
        self.s = Servidor(self.api, motor.RAIZ / "web")
        threading.Thread(target=self.s.serve_forever, daemon=True).start()

    def tearDown(self):
        self.s.shutdown()
        self.s.server_close()
        super().tearDown()

    def pedir(self, ruta, clave=None, cuerpo=b"{}"):
        p = urllib.request.Request(self.s.url + ruta, data=cuerpo if clave is not None else None, headers={"X-Clave": clave or ""})
        with urllib.request.urlopen(p, timeout=10) as r:
            return r.read()

    def test_solo_atiende_con_la_clave(self):
        self.assertIn(self.s.clave.encode(), self.pedir(""))
        self.assertIn("catalogo", json.loads(self.pedir("api/inicio", self.s.clave)))
        for ruta, clave in (("api/inicio", "otra"), ("api/_ajustes", self.s.clave), ("../api.py", None)):
            with self.subTest(ruta), self.assertRaises(urllib.error.HTTPError) as e:
                self.pedir(ruta, clave)
            e.exception.close()


if __name__ == "__main__":
    unittest.main()
