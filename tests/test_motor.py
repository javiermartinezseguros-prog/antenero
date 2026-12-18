import unittest

import antenas
import motor


def sim(ident, cambios=None, altura=0):
    m = antenas.MODELOS[ident]
    v = antenas.valores_de_fabrica(m)
    v.update(cambios or {})
    return motor.simular(m, v, altura)


class Yagi(unittest.TestCase):
    def test_coincide_con_el_autor(self):
        r = sim("yagi23")
        dos, setenta = r["bandas"]
        self.assertAlmostEqual(dos["ganancia"], 6.3, delta=0.15)
        self.assertAlmostEqual(setenta["ganancia"], 8.4, delta=0.2)
        self.assertLess(dos["roe"], 1.1)
        self.assertEqual(len(dos["barrido"]), 21)
        self.assertEqual((len(dos["esfera"]), len(dos["esfera"][0])), (31, 61))

    def test_cada_yagi_coincide_con_la_ganancia_publicada(self):
        for ident, publicadas in {"yagi45": (9.3, 10.2), "yagi5_2m": (10.7,), "yagi7_70": (12.5,)}.items():
            for banda, g in zip(sim(ident)["bandas"], publicadas):
                with self.subTest(ident, banda=banda["nombre"]):
                    self.assertAlmostEqual(banda["ganancia"], g, delta=0.2)

    def test_alargar_el_excitado_sube_la_roe(self):
        self.assertGreater(sim("yagi23", {"l2": 959})["bandas"][0]["roe"], 1.35)

    def test_con_suelo_solo_media_esfera(self):
        e = sim("yagi23", altura=5)["bandas"][0]["esfera"]
        self.assertEqual(len(e), 16)


class Todos(unittest.TestCase):
    def test_cada_modelo_se_simula(self):
        for ident, m in antenas.MODELOS.items():
            with self.subTest(ident):
                for b in sim(ident)["bandas"]:
                    self.assertGreater(b["ganancia"], -1)
                    if not m.get("sin_roe"):
                        self.assertLess(b["roe"], 6, f"{ident} {b['nombre']}")

    def test_el_catalogo_apunta_a_modelos_que_existen(self):
        for a in antenas.CATALOGO:
            if a["modelo"]:
                self.assertIn(a["modelo"], antenas.MODELOS)


class Errores(unittest.TestCase):
    def test_valor_imposible(self):
        for malo in ({"l0": -5}, {"l0": "abc"}, {"l0": 1e9}, {"p1": 0}, {"l0": float("nan")}):
            with self.subTest(malo), self.assertRaises(ValueError):
                sim("yagi23", malo)

    def test_altura_que_entierra_la_antena(self):
        with self.assertRaises(ValueError):
            sim("yagi23", altura=-1)


if __name__ == "__main__":
    unittest.main()


class TodasLasAntenas(unittest.TestCase):
    def test_cada_variante_del_catalogo_simula(self):
        ids = [i for a in antenas.CATALOGO for _, i in a["variantes"]]
        self.assertEqual(sorted(set(ids)), sorted(antenas.MODELOS), "hay modelos sin catálogo o catálogo sin modelo")
        for ident in ids:
            m = antenas.MODELOS[ident]
            with self.subTest(ident):
                r = motor.simular(m, antenas.valores_de_fabrica(m), m.get("altura", 0), 3)
                for b in r["bandas"]:
                    self.assertTrue(-2 < b["ganancia"] < 17, b["ganancia"])
                    if not m.get("sin_roe") and m["fidelidad"] == "autor":
                        self.assertLess(b["roe"], 5.5)

    def test_coincide_con_lo_publicado(self):
        for ident, ganancias in (("yagimano", (7.8, 11.7)), ("yagi58", (10.6, 11.0)), ("moxon2", (6.1, 7.5)), ("dipduo", (4.8, 6.8)),
                                 ("hb9cv", (6.3,)), ("jpole_cobre2", (3.1,))):
            m = antenas.MODELOS[ident]
            r = motor.simular(m, antenas.valores_de_fabrica(m), 0, 3)
            for b, g in zip(r["bandas"], ganancias):
                with self.subTest(ident, banda=b["nombre"]):
                    self.assertAlmostEqual(b["ganancia"], g, delta=0.35)
