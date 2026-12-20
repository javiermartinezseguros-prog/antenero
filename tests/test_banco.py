"""El motor del banco de pruebas (web/motor_banco.js), corrido con node."""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

import circuitos

RAIZ = Path(__file__).resolve().parent.parent
JS = """const M = require(process.argv[1]); const [red, opciones] = JSON.parse(require("fs").readFileSync(0, "utf8"));
const s = M.simularTiempo(red, opciones); const l = {}; for (const k in red.pads) l[k] = M.lectura(s, red.pads[k]);
console.log(JSON.stringify({ l, promedio: s.promedio }));"""


def correr(circuito, **opciones):
    pedido = json.dumps([circuitos.netlist(circuito), opciones])
    r = subprocess.run(["node", "-e", JS, str(RAIZ / "web" / "motor_banco.js")], input=pedido, capture_output=True, text=True, timeout=120)
    if r.returncode:
        raise AssertionError(r.stderr)
    return json.loads(r.stdout)


def parte(i, tipo, valor=None, **mas):
    return dict(id=i, tipo=tipo, x=0, y=0, giro=0, valor=circuitos.TIPOS[tipo]["valor"] if valor is None else valor, **mas)


def armar(partes, cables, marca=7.0):
    return dict(nombre="prueba", partes=partes, cables=cables, desde=1, hasta=30, marca=marca)


@unittest.skipUnless(shutil.which("node"), "hace falta node")
class Banco(unittest.TestCase):
    def test_divisor_con_pila(self):
        c = armar([parte("BT1", "pila", "9"), parte("R1", "res", "1k"), parte("R2", "res", "2k"), parte("G1", "masa")],
                  [["BT1", 0, "R1", 0], ["R1", 1, "R2", 0], ["R2", 1, "G1", 0], ["BT1", 1, "G1", 0]])
        r = correr(c)
        self.assertAlmostEqual(r["l"]["R1:1"]["cc"], 6.0, 2)
        self.assertAlmostEqual(r["promedio"]["BT1"], 0.003, 5)

    def test_el_oscilador_oscila_cerca_de_7_MHz(self):
        r = correr(circuitos.LISTOS["oscilador"])
        salida = r["l"]["J2:0"]
        self.assertTrue(6.8e6 < salida["frec"] < 7.3e6, salida)
        self.assertGreater(salida["vpp"], 0.1)

    def test_sin_realimentacion_no_oscila(self):
        d = json.loads(json.dumps(circuitos.LISTOS["oscilador"]))
        d["cables"] = [c for c in d["cables"] if "R1" not in (c[0], c[2])]
        self.assertLess(correr(d)["l"]["J2:0"]["vpp"], 0.02)

    def test_generador_sobre_carga_adaptada(self):
        c = armar([parte("J1", "entrada"), parte("J2", "salida")], [["J1", 0, "J2", 0]])
        self.assertAlmostEqual(correr(c)["l"]["J2:0"]["vpp"], 2.0, 2)

    def test_mosfet_y_zener(self):
        c = armar([parte("BT1", "pila", "12"), parte("R1", "res", "1k"), parte("D1", "zener", "5,1"), parte("G1", "masa")],
                  [["BT1", 0, "R1", 0], ["R1", 1, "D1", 1], ["D1", 0, "G1", 0], ["BT1", 1, "G1", 0]])
        self.assertTrue(4.9 < correr(c)["l"]["R1:1"]["cc"] < 5.6)
        c = armar([parte("BT1", "pila", "12"), parte("R1", "res", "1k"), parte("Q1", "mosfet"), parte("G1", "masa")],
                  [["BT1", 0, "R1", 0], ["R1", 1, "Q1", 1], ["BT1", 0, "Q1", 0], ["Q1", 2, "G1", 0], ["BT1", 1, "G1", 0]])
        self.assertLess(correr(c)["l"]["Q1:1"]["cc"], 0.5)  # conduce: el drenador queda casi a masa


class Netlist(unittest.TestCase):
    def test_modelo_desconocido_y_patas_reales(self):
        import placa
        d = json.loads(json.dumps(circuitos.LISTOS["oscilador"]))
        t = placa.trazar(d)
        pads = {p["pata"]: p["x"] for p in t["pads"] if p["id"] == "Q1"}
        self.assertEqual(len(set(pads.values()) | {p["y"] for p in t["pads"] if p["id"] == "Q1"}) >= 3, True)
        self.assertTrue(circuitos.simular(d)["banco"])
        next(p for p in d["partes"] if p["id"] == "Q1")["valor"] = "XYZ"
        with self.assertRaises(ValueError):
            circuitos.netlist(d)




class NombresDeLaPantalla(unittest.TestCase):
    def test_ningun_archivo_pisa_una_funcion_de_otro(self):
        import re
        vistos = {}
        for archivo in sorted((RAIZ / "web").glob("*.js")):
            for nombre in re.findall(r"^(?:const|let|async function|function) +([\w$]+)", archivo.read_text(encoding="utf-8"), re.M):
                self.assertNotIn(nombre, vistos, f"{nombre}: {vistos.get(nombre)} y {archivo.name}")
                vistos[nombre] = archivo.name
