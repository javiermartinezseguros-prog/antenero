import os
import tempfile
import unittest

import antenas
import api
import dibujo

DIPOLO = {"alambres": [{"a": [0, -0.49, 0], "b": [0, 0.49, 0], "d": 6}], "alim": {"i": 0, "pos": 50}, "desde": 144, "hasta": 146}


class Dibujo(unittest.TestCase):
    def test_un_dipolo_dibujado_da_lo_esperado(self):
        r = dibujo.simular(DIPOLO, 5)
        self.assertAlmostEqual(r["bandas"][0]["ganancia"], 2.15, delta=0.2)
        self.assertLess(r["bandas"][0]["roe"], 2)

    def test_vertical_sobre_suelo_perfecto(self):
        r = dibujo.simular(DIPOLO | {"alambres": [{"a": [0, 0, 0], "b": [0, 0, 0.49], "d": 6}], "alim": {"i": 0, "pos": 0}, "suelo": "perfecto"}, 5)
        self.assertAlmostEqual(r["bandas"][0]["ganancia"], 5.2, delta=0.5)

    def test_explica_lo_que_no_se_puede(self):
        cruzados = [{"a": [0, -1, 0], "b": [0, 1, 0]}, {"a": [-1, 0, 0], "b": [1, 0, 0]}]
        for malo, texto in (({"alambres": []}, "al menos"), ({"alambres": cruzados}, "cruzan"), ({"alambres": cruzados[:1] * 2}, "encima"),
                            ({"hasta": 100}, "final"), ({"suelo": "real"}, "suelo"), ({"alim": {"i": 3}}, "alimentación"),
                            ({"alambres": [{"a": [0, 0, 0], "b": [0, 500, 0]}]}, "grande"), ({"alambres": [{"a": [0, 0]}]}, "incompleto")):
            with self.subTest(texto), self.assertRaisesRegex(ValueError, texto):
                dibujo.simular(DIPOLO | malo)

    def test_traer_del_catalogo_guardar_y_quitar(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["ANTENERO_DATOS"] = d
            try:
                a = api.Api()
                for ident in antenas.MODELOS:
                    with self.subTest(ident):
                        self.assertTrue(a.forma({"modelo": ident})["alambres"])
                f = a.forma({"modelo": "yagi5_2m"})
                self.assertAlmostEqual(a.simular_dibujo(f)["bandas"][0]["ganancia"], 10.7, delta=0.2)
                self.assertEqual(len(a.guardar_dibujo(f | {"nombre": "prueba"})["dibujos"]), 1)
                a.borrador(f)
                self.assertEqual(len(a.inicio({})["borrador"]["alambres"]), 5)
                self.assertEqual(a.quitar_dibujo({"nombre": "prueba"})["dibujos"], [])
            finally:
                os.environ.pop("ANTENERO_DATOS")


if __name__ == "__main__":
    unittest.main()
