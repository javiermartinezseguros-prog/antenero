import os
import tempfile
import unittest

import api
import calculo


class Calculadora(unittest.TestCase):
    def test_todas_las_familias_en_otra_frecuencia(self):
        for nombre, ids in calculo.FAMILIAS:
            f = calculo.antenas.MODELOS[ids[0]]["bandas"][0]["centro"] * 1.07
            with self.subTest(nombre):
                r = calculo.calcular(nombre, f, f)
                self.assertGreater(r["ganancia"], -2)
                self.assertTrue(all(p["min"] <= p["valor"] <= p["max"] for p in r["modelo"]["params"]))

    def test_dipolo_resuena_donde_se_pide(self):
        r = calculo.calcular("Dipolo", 10.1, 10.15)  # 30 m: no está en el catálogo
        self.assertLess(r["peor"], 2)
        self.assertAlmostEqual(r["modelo"]["params"][0]["valor"], 14100, delta=600)

    def test_yagi_llevada_a_otra_banda_sigue_adaptada(self):
        r = calculo.calcular("Yagi 5 elementos", 50.0, 50.4)
        self.assertLess(r["peor"], 2)
        self.assertGreater(r["ganancia"], 9)

    def test_rechaza_rangos_imposibles(self):
        for d, h in ((0.5, 1), (15, 14), (7, 30), ("x", 2), (None, None)):
            with self.subTest((d, h)), self.assertRaises(ValueError):
                calculo.calcular("Dipolo", d, h)
        with self.assertRaises(ValueError):
            calculo.calcular("Plato volador", 14, 14.3)

    def test_la_calculada_se_simula_modifica_y_guarda(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["ANTENERO_DATOS"] = d
            try:
                a = api.Api()
                r = a.calcular({"familia": "Ground plane", "desde": 150, "hasta": 152})
                v = calculo.antenas.valores_de_fabrica(r["modelo"])
                s = a.simular({"modelo": r["ident"], "calc": r["calc"], "valores": v | {"v": v["v"] + 30}})
                self.assertEqual(s["mia"]["bandas"][0]["centro"], 151)
                self.assertGreater(s["mia"]["bandas"][0]["roe"], s["original"]["bandas"][0]["roe"])
                mia = a.guardar_mia({"modelo": r["ident"], "nombre": "151", "valores": v, "calc": r["calc"]})["mias"][0]
                self.assertEqual(a.adaptado(mia)["modelo"]["params"], r["modelo"]["params"])
            finally:
                os.environ.pop("ANTENERO_DATOS")


if __name__ == "__main__":
    unittest.main()
