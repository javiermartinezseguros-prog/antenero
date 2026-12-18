"""Arma el archivo de entrada de NEC2, corre nec2c y lee ROE, ganancia y el lóbulo de radiación."""
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import formas

RAIZ = Path(getattr(sys, "_MEIPASS", Path(__file__).parent))
NEC2C = RAIZ / "bin" / ("nec2c.exe" if sys.platform == "win32" else "nec2c")
NUMERO = re.compile(r"[-+]?\d+(?:\.\d+)?(?:[Ee][-+]?\d+)?")
SIN_CONSOLA = {"creationflags": 0x08000000} if sys.platform == "win32" else {}


def _validar(modelo, valores, altura):
    limpio = {}
    for p in modelo["params"]:
        try:
            v = float(valores[p["id"]])
        except (KeyError, TypeError, ValueError):
            raise ValueError(f"Falta un número en «{p['fila']}: {p['columna']}».") from None
        if not p["min"] <= v <= p["max"]:  # también rechaza NaN
            raise ValueError(f"«{p['fila']}: {p['columna']}» tiene que estar entre {p['min']} y {p['max']} {p.get('unidad', 'mm')}.")
        limpio[p["id"]] = v
    try:
        altura = float(altura)
    except (TypeError, ValueError):
        raise ValueError("La altura tiene que ser un número.") from None
    if not 0 <= altura <= 100:
        raise ValueError("La altura va de 0 (espacio libre) a 100 m.")
    return limpio, altura


def armar(modelo, v):
    return getattr(formas, modelo["tipo"])(v, modelo)


def _colocar(alambres, altura):
    """Con suelo, la antena se apoya a esa altura (y se levanta lo necesario para que nada quede enterrado)."""
    if not altura:
        return alambres
    sube = max(altura, 0.05 - min(min(a[2], b[2]) for a, b, _ in alambres))
    return [((a[0], a[1], a[2] + sube), (b[0], b[1], b[2] + sube), d) for a, b, d in alambres]


def _segmentos(forma, modelo):
    """Cuántos tramos lleva cada alambre: unos 20 por longitud de onda de la frecuencia más alta; impar donde se alimenta al medio."""
    onda = 299.8 / max(b["hasta"] for b in modelo["bandas"])
    medios = {forma["alimentacion"](i)[0] for i in range(len(modelo["bandas"]))} | {x for linea in forma["lineas"] for x in linea[:2]}
    res = []
    for i, (a, b, _) in enumerate(forma["alambres"]):
        largo = math.dist(a, b)
        por_onda = modelo.get("tramos", 20)  # las líneas de dos conductores (J-pole) piden tramos más cortos y parejos
        n = math.ceil(largo / (onda / por_onda))
        if largo > onda / 10 and por_onda == 20:
            n = max(n, 9)
        if i in medios:
            n = max(n, 1) | 1
        res.append(min(max(n, 1), 201))
    return res


def _en(n, fraccion):
    return min(n, int(fraccion * n + 1e-6) + 1)


def _entrada(forma, alambres, segmentos, ib, banda, puntos, suelo, pedido):
    tarjetas = ["CM Antenero", "CE"]
    for i, ((a, b, d), n) in enumerate(zip(alambres, segmentos), 1):
        tarjetas.append(f"GW {i} {n} " + " ".join(f"{c:.5f}" for c in (*a, *b)) + f" {d / 2000:.5f}")
    tarjetas.append("GE 1" if suelo else "GE 0")
    if suelo:
        tarjetas.append("GN 1" if suelo == "perfecto" else "GN 2 0 0 0 13 0.005")  # real = suelo medio
    for i, fraccion, henrios in forma["cargas"]:
        s = _en(segmentos[i], fraccion)
        tarjetas.append(f"LD 0 {i + 1} {s} {s} 0 {henrios:.4e} 0")
    for i, j, z0, largo in forma["lineas"]:
        tarjetas.append(f"TL {i + 1} {(segmentos[i] + 1) // 2} {j + 1} {(segmentos[j] + 1) // 2} {z0} {largo:.5f} 0 0 0 0")
    alim, fraccion = forma["alimentacion"](ib)
    tarjetas.append(f"EX 0 {alim + 1} {_en(segmentos[alim], fraccion)} 0 1 0")
    if pedido == "barrido":
        paso = (banda["hasta"] - banda["desde"]) / (puntos - 1)
        tarjetas += [f"FR 0 {puntos} 0 0 {banda['desde']} {paso:.6f}", "XQ"]
    else:  # esfera entera, o media si hay suelo
        tarjetas += [f"FR 0 1 0 0 {banda['centro']} 0", f"RP 0 {16 if suelo else 31} 61 1000 0 0 6 6"]
    return "\n".join([*tarjetas, "EN", ""])


def _correr(texto):
    if not NEC2C.is_file():
        raise ValueError("Falta el motor de cálculo (bin/nec2c). Volvé a instalar Antenero.")
    with tempfile.TemporaryDirectory(prefix="antenero-") as d:
        Path(d, "a.nec").write_text(texto, encoding="ascii")
        try:
            subprocess.run([str(NEC2C), "-ia.nec", "-oa.out"], cwd=d, check=True, capture_output=True, timeout=60, **SIN_CONSOLA)
            return Path(d, "a.out").read_text(encoding="latin-1")
        except (subprocess.SubprocessError, OSError):
            raise ValueError("El motor no pudo calcular esta forma. Revisá que no haya alambres cruzados o encimados.") from None


def _impedancias(salida, etiqueta):
    """La impedancia de cada frecuencia, en orden."""
    res = []
    for bloque in salida.split("ANTENNA INPUT PARAMETERS")[1:]:
        for linea in bloque.splitlines():
            n = NUMERO.findall(linea)
            if len(n) >= 11 and n[0] == str(etiqueta):
                res.append(complex(float(n[6]), float(n[7])))
                break
    return res


def roe(z, z0=50):
    g = abs((z - z0) / (z + z0))
    return 99.0 if g >= 0.98 else (1 + g) / (1 - g)


def _esfera(salida, suelo):
    g = {}
    for linea in salida.split("RADIATION PATTERNS")[-1].splitlines():
        p = linea.split()
        if len(p) > 6:
            try:
                g[round(float(p[0])), round(float(p[1]))] = max(float(p[4]), -60.0)
            except ValueError:
                pass
    try:
        return [[round(g[t, f], 2) for f in range(0, 361, 6)] for t in range(0, 91 if suelo else 181, 6)]
    except KeyError:
        raise ValueError("No pude leer el lóbulo de radiación.") from None


def impedancias(modelo, valores, altura=0, puntos=3):
    """Solo la impedancia a lo largo de la primera banda (para afinar sin calcular el lóbulo)."""
    v, altura = _validar(modelo, valores, altura)
    forma = armar(modelo, v)
    texto = _entrada(forma, _colocar(forma["alambres"], altura), _segmentos(forma, modelo), 0, modelo["bandas"][0], puntos, altura > 0, "barrido")
    return _impedancias(_correr(texto), forma["alimentacion"](0)[0] + 1)


def calcular(modelo, forma, alambres, segmentos, puntos, suelo):
    """Barrido y lóbulo de cada banda. `suelo` = «no», «perfecto» o «real»."""
    tierra = {"no": False, "perfecto": "perfecto", "real": True}[suelo]
    z0 = modelo.get("z0", 50)
    bandas = []
    for ib, banda in enumerate(modelo["bandas"]):
        alim, fraccion = forma["alimentacion"](ib)
        z = _impedancias(_correr(_entrada(forma, alambres, segmentos, ib, banda, puntos, tierra, "barrido")), alim + 1)
        if len(z) != puntos:
            raise ValueError("El motor devolvió un resultado incompleto.")
        paso = (banda["hasta"] - banda["desde"]) / (puntos - 1)
        barrido = [[round(banda["desde"] + i * paso, 4), round(roe(x, z0), 3)] for i, x in enumerate(z)]
        salida = _correr(_entrada(forma, alambres, segmentos, ib, banda, puntos, tierra, "lobulo"))
        esfera = _esfera(salida, bool(tierra))
        centro = _impedancias(salida, alim + 1)[0]
        ganancia = max(map(max, esfera))
        i = max(range(len(esfera)), key=lambda k: max(esfera[k]))
        j = esfera[i].index(max(esfera[i]))
        fb = ganancia - esfera[i][(j + 30) % 60]
        bandas.append({"nombre": banda["nombre"], "centro": banda["centro"], "barrido": barrido, "roe": round(roe(centro, z0), 2),
                       "r": round(centro.real, 1), "x": round(centro.imag, 1), "ganancia": round(ganancia, 2), "fb": round(fb, 1), "esfera": esfera})
    return {"bandas": bandas, "alambres": [[list(a), list(b)] for a, b, _ in alambres], "alimentado": forma["alimentacion"](0)[0]}


def simular(modelo, valores, altura=0, puntos=21):
    v, altura = _validar(modelo, valores, altura)
    if (d := valores.get("diametro")) is not None and float(d) != modelo["diametro"]:
        d = float(d)
        if not 0.5 <= d <= 25:
            raise ValueError("El diámetro va de 0,5 a 25 mm.")
        modelo = {k: x for k, x in modelo.items() if k not in ("diametro_excitado", "diametro_cruzados")} | {"diametro": d}
    forma = armar(modelo, v)
    suelo = altura > 0
    alambres = _colocar(forma["alambres"], altura)
    segmentos = _segmentos(forma, modelo)
    return calcular(modelo, forma, alambres, segmentos, puntos, "real" if suelo else "no") | {"altura": altura}
