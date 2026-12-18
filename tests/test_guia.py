import os
import tempfile
import unittest

import antenas
import api
import guia


class Guia(unittest.TestCase):
    def test_todas_las_antenas_tienen_paso_a_paso(self):
        for ident, m in antenas.MODELOS.items():
            with self.subTest(ident):
                g = guia.guia(m, antenas.valores_de_fabrica(m))
                self.assertGreaterEqual(len(g["pasos"]), 6)
                self.assertTrue(g["piezas"] and all(c > 0 and largo > 0 for _, c, largo in g["piezas"]), g["piezas"])
                self.assertTrue(all(p["textos"] and p["dibujo"]["tipo"] for p in g["pasos"]))

    def test_las_medidas_de_la_guia_son_las_mias(self):
        m = antenas.MODELOS["yagi23"]
        g = guia.guia(m, antenas.valores_de_fabrica(m) | {"l0": 1100, "p4": 512})
        self.assertIn(["Reflector 2 m", 1, 1100], g["piezas"])
        regla = next(p for p in g["pasos"] if p["dibujo"]["tipo"] == "regla")
        self.assertIn(["Director 2 70 cm", 512], regla["dibujo"]["marcas"])

    def test_guardar_avance_y_quitar(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["ANTENERO_DATOS"] = d
            try:
                a = api.Api()
                pedido = {"nombre": "La mía", "modelo": "gp2m", "valores": {"v": 500, "r": 480}}
                a.guardar_armado(pedido)
                lista = a.guardar_armado(pedido | {"hechos": [0, 2, 99, "x"], "notas": "n" * 5000})["armados"]
                self.assertEqual((len(lista), lista[0]["hechos"], len(lista[0]["notas"])), (1, [0, 2], 2000))
                api._guardar("armados.json", [{"nombre": str(i)} for i in range(api.MAX_ARMADOS)])
                with self.assertRaises(ValueError):
                    a.guardar_armado(pedido)
                self.assertEqual(len(a.quitar_armado({"nombre": "0"})["armados"]), api.MAX_ARMADOS - 1)
            finally:
                os.environ.pop("ANTENERO_DATOS")


if __name__ == "__main__":
    unittest.main()
