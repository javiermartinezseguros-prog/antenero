import io
import math
import os
import tempfile
import unittest
import zipfile

import api
import circuitos
import placa
import radio


def probar(ident, **cambios):
    return circuitos.simular(circuitos.limpiar(circuitos.LISTOS[ident] | cambios), puntos=41)


class Circuitos(unittest.TestCase):
    def test_valores_como_se_escriben(self):
        for texto, v in (("470", 470), ("4k7", 4700), ("22p", 22e-12), ("68 nH", 68e-9), ("1u4", 1.4e-6), ("0,5 m", 5e-4), ("9 V", 9)):
            self.assertAlmostEqual(circuitos.numero(texto), v, msg=texto, delta=v * 1e-9)
        for malo in ("", "abc", "4x7", "-3"):
            with self.assertRaises(ValueError):
                circuitos.numero(malo)

    def test_los_listos_hacen_lo_que_dicen(self):
        for ident, db in (("filtro2m", 0), ("filtrohf", 0), ("att3", -3), ("att6", -6), ("att10", -10), ("att20", -20), ("adaptador", 0), ("balun1", 0), ("balun4", 0)):
            with self.subTest(ident):
                m = probar(ident)["alterna"]["marca"]
                self.assertAlmostEqual(m["db"], db, delta=0.5)
                self.assertLess(m["roe"], 1.2)
        self.assertLess(probar("filtro2m")["alterna"]["armonicos"][0]["db"], -25)
        banda = probar("pasabanda", marca=145)["alterna"]["marca"]
        self.assertGreater(banda["db"], -1)
        self.assertLess(banda["roe"], 1.4)
        self.assertLess(probar("carga")["alterna"]["marca"]["roe"], 1.02)
        self.assertLess(probar("puente")["puente"], 0.02)  # con 50 Ω el puente está equilibrado

    def test_led_con_pila(self):
        c = {"partes": [{"id": "BT1", "tipo": "pila", "valor": "9", "x": 0, "y": 0}, {"id": "S1", "tipo": "llave", "valor": "cerrada", "x": 100, "y": 0},
                        {"id": "R1", "tipo": "res", "valor": "470", "x": 200, "y": 0}, {"id": "D1", "tipo": "led", "x": 300, "y": 0}],
             "cables": [["BT1", 0, "S1", 0], ["S1", 1, "R1", 0], ["R1", 1, "D1", 0], ["D1", 1, "BT1", 1]]}
        r = circuitos.simular(circuitos.limpiar(c))
        led = next(m for m in r["continua"] if m["id"] == "D1")
        self.assertAlmostEqual(led["ma"], 14.9, delta=1)
        c["partes"][2]["valor"] = "47"
        self.assertTrue(any("queman" in a for a in circuitos.simular(circuitos.limpiar(c))["avisos"]))
        c["partes"][1]["valor"] = "abierta"
        self.assertTrue(any("no prende" in a for a in circuitos.simular(circuitos.limpiar(c))["avisos"]))

    def test_explica_lo_que_no_se_puede(self):
        res = {"id": "R1", "tipo": "res", "valor": "1k", "x": 0, "y": 0}
        for c, texto in (({"partes": [res]}, "Entrada"), ({"partes": [res | {"tipo": "nada"}]}, "mal cargado"), ({"partes": [res], "cables": [["R1", 5, "R1", 0]]}, "cable"),
                         ({"partes": [res, res]}, "mal cargado")):
            with self.subTest(texto), self.assertRaisesRegex(ValueError, texto):
                circuitos.simular(circuitos.limpiar(c))


class Placa(unittest.TestCase):
    def test_todos_los_listos_se_trazan_sin_cruces(self):
        for ident, c in circuitos.LISTOS.items():
            with self.subTest(ident):
                t = placa.trazar(circuitos.limpiar(c))
                self.assertLessEqual(len(t["puentes"]), 1 if ident == "oscilador" else 0)
                self.assertEqual([r for r in t["revision"] if not (ident == "oscilador" and "puente" in r)], [])
                # ninguna pista de una red pasa por una pata de otra
                for pista in t["pistas"]:
                    for (ax, ay), (bx, by) in zip(pista["puntos"], pista["puntos"][1:]):
                        for p in t["pads"]:
                            if p["nodo"] != pista["red"]:
                                lejos = max(min(ax, bx) - p["x"], 0, p["x"] - max(ax, bx)) + max(min(ay, by) - p["y"], 0, p["y"] - max(ay, by))
                                self.assertGreater(lejos, 1.2, (ident, p))

    def test_archivos_para_fabricar(self):
        datos = placa.zip_de(circuitos.limpiar(circuitos.LISTOS["filtro2m"]))
        z = zipfile.ZipFile(io.BytesIO(datos))
        self.assertEqual(len(z.namelist()), 6)
        cobre = z.read(next(n for n in z.namelist() if n.endswith("cobre.gbr"))).decode()
        self.assertIn("%FSLAX46Y46*%", cobre)
        self.assertTrue(cobre.endswith("M02*\n"))
        kicad = z.read(next(n for n in z.namelist() if n.endswith(".kicad_pcb"))).decode()
        self.assertEqual(kicad.count("("), kicad.count(")"))


class Radio(unittest.TestCase):
    def test_bobinas_y_toroides(self):
        b = radio.bobina_aire({"uh": 0.068, "diametro": 6, "alambre": 1})
        self.assertEqual(b["espiras"], 3)
        self.assertAlmostEqual(b["largo"], 3.3, delta=0.4)
        self.assertEqual(radio.toroide({"uh": 1, "nucleo": "T50-6", "alambre": 0.5})["espiras"], 16)

    def test_cadena(self):
        t = radio.transmitir({"potencia": 5, "mhz": 146, "metros": 10, "coaxial": "RG-58", "filtro": 0.1, "antena": 10.7})
        self.assertAlmostEqual(t["llega"], 3.15, delta=0.1)
        self.assertGreater(t["rg213"], t["llega"])
        base = {"senal": -110, "mhz": 146, "metros": 30}
        self.assertGreater(radio.recibir(base | {"previo": 20})["snr"], radio.recibir(base)["snr"])

    def test_medicion(self):
        # antena que resuena en 142,8 MHz
        filas = "".join(f"{f / 10} {((f / 10 - 142.8) / 20)} 0.05\n" for f in range(1380, 1521))
        r = radio.analizar({"archivo": "# MHZ S RI R 50\n! prueba\n" + filas, "mhz": 145.5, "largo": 494})
        self.assertEqual(r["fmin"], 142.8)
        self.assertEqual(r["nuevo"], 485)
        with self.assertRaises(ValueError):
            radio.analizar({"archivo": "hola", "mhz": 145, "largo": 494})


class Guardado(unittest.TestCase):
    def test_proyectos_cuaderno_y_componentes(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["ANTENERO_DATOS"] = d
            try:
                a = api.Api()
                ini = a.lab_inicio({})
                self.assertIn("filtro2m", ini["listos"])
                c = ini["listos"]["filtro2m"]
                self.assertEqual(len(a.lab_guardar({"circuito": c, "nombre": "Mi filtro"})["proyectos"]), 1)
                self.assertTrue(a.lab_fabricar({"circuito": c})["zip"])
                a.lab_inventario({"lista": [{"tipo": "cap", "valor": "22p", "cantidad": 4}, {"tipo": "cap", "valor": "39pF", "cantidad": 1},
                                            {"tipo": "bob", "valor": "68n", "cantidad": 2}, {"tipo": "entrada", "valor": "50", "cantidad": 1}, {"tipo": "salida", "valor": "50", "cantidad": 1}]})
                puedo = {r["nombre"]: r["falta"] for r in a.lab_puedo({})["circuitos"]}
                self.assertEqual(puedo["Filtro pasabajos 2 m"], [])
                self.assertTrue(puedo["Atenuador 10 dB"])
                self.assertIn("propio1", a.lab_componente({"nombre": "Módulo", "patas": 5})["tipos"])
                qso = {"senal": "qq1aaa", "fecha": "2026-12-19", "hora": "14:05", "banda": "2 m", "mhz": "145,5", "modo": "fm", "nota": "Prueba ñ"}
                a.cuaderno_guardar({"contacto": qso})
                adif = a.cuaderno_adif({})["texto"]
                self.assertIn("<CALL:6>QQ1AAA", adif)
                r = a.cuaderno_importar({"archivo": adif + "<CALL:6>QQ2BBB<QSO_DATE:8>20261220<TIME_ON:6>003500<EOR><CALL:1>X<EOR>"})
                self.assertEqual((r["sumados"], r["repetidos"], r["malos"], len(r["contactos"])), (1, 1, 1, 2))
                with self.assertRaises(ValueError):
                    a.cuaderno_guardar({"contacto": qso | {"senal": "<b>"}})
                self.assertEqual(len(a.cuaderno_quitar({"indice": 0})["contactos"]), 1)
            finally:
                os.environ.pop("ANTENERO_DATOS")


class Servidor(unittest.TestCase):
    def test_el_servidor_atiende_las_acciones_del_laboratorio(self):
        from api import Api
        for nombre in ("lab_inicio", "lab_simular", "lab_placa", "cuaderno", "cuaderno_guardar"):
            self.assertTrue(hasattr(Api, nombre), nombre)

if __name__ == "__main__":
    unittest.main()


class Equipo(unittest.TestCase):
    def test_se_guarda_lo_bueno_y_se_rechaza_lo_malo(self):
        import equipo
        e = {"caja": {"ancho": 160, "fondo": 110, "alto": 55}, "piezas": [{"id": "M1", "tipo": "interruptor", "pared": "frente", "u": 20, "z": 27}],
             "cables": [{"de": "M1", "a": "noesta", "tipo": "rf"}]}
        limpio = equipo.limpiar(e)
        self.assertEqual(len(limpio["piezas"]), 1)
        self.assertEqual(limpio["cables"], [])
        for malo in (None, {}, e | {"piezas": [{"id": "M1", "tipo": "cohete"}]}, e | {"piezas": e["piezas"] * 41}):
            with self.assertRaises(ValueError):
                equipo.limpiar(malo)
