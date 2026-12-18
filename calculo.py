"""Calculadora: medidas de una antena para el rango de frecuencias que se pida.

Se parte del diseño del catálogo más cercano en frecuencia, se escala en proporción y, si el modelo puede calcular la ROE, se afina con NEC2
(un solo factor para todas las medidas, así se conservan las proporciones del autor)."""
import math

import antenas
import motor

_HF_D = ("80", "40", "20", "15", "10", "6")
FAMILIAS = [(nombre, ids) for nombre, ids in (
    ("Dipolo", [f"dipolo{b}" for b in _HF_D]), ("V invertida", [f"vinv{b}" for b in _HF_D]),
    ("Vertical 1/4 de onda", ["vert40", "vert20", "vert15", "vert10", "vert2", "vert70"]), ("Ground plane", ["gp2m", "gp70"]),
    ("Yagi 3 elementos", ["eco2_3"]), ("Yagi 4 elementos", ["eco2_4"]), ("Yagi 5 elementos", ["yagi5_2m"]), ("Yagi 6 elementos", ["eco2_6", "eco70_6"]),
    ("Yagi 7 elementos", ["yagi7_70"]), ("Yagi 8 elementos", ["eco70_8"]), ("Yagi 11 elementos", ["eco70_11"]),
    ("Moxon", [f"moxon{b}" for b in ("20", "17", "15", "12", "10")]), ("HB9CV", ["hb9cv"]), ("Quagi 6 elementos", ["quagi"]),
    ("Loop cuadrado", [f"loop{b}" for b in ("40", "20", "10", "6", "2")]), ("Cuadra 2 elementos", [f"cuadra{b}" for b in ("20", "10", "6", "2")]),
    ("Delta loop", ["delta80", "delta40", "delta20"]), ("J-pole", ["jpole_cobre2", "jpole_cobre70"]), ("Slim Jim", ["slimjim"]),
    ("Flowerpot", ["flower2"]), ("Turnstile", ["turnstile"]), ("Colineal", ["colineal"]))]
MINIMA, MAXIMA, ANCHO = 1.8, 1300.0, 1.2


def _rango(c):
    try:
        desde, hasta = float(c["desde"]), float(c["hasta"])
    except (KeyError, TypeError, ValueError):
        raise ValueError("Escribí la frecuencia inicial y la final en MHz.") from None
    if not MINIMA <= desde <= hasta <= MAXIMA:
        raise ValueError(f"Las frecuencias van de {MINIMA} a {MAXIMA:g} MHz, y la inicial no puede ser mayor que la final.")
    if hasta / desde > ANCHO:
        raise ValueError("El rango es demasiado ancho para una sola antena: que la final no supere en más de un 20 % a la inicial.")
    if hasta - desde < 0.01:  # una sola frecuencia: se muestra un margen chico a cada lado
        desde, hasta = round(desde - 0.05, 3), round(hasta + 0.05, 3)
    return desde, hasta


def adaptar(ident, c):
    """El modelo `ident` llevado al rango de `c` = {desde, hasta, ajuste, diametro}: sus medidas «de fábrica» pasan a ser las calculadas."""
    if ident not in antenas.MODELOS or len(antenas.MODELOS[ident]["bandas"]) != 1:
        raise ValueError("Esa antena no se puede calcular por frecuencia.")
    base = antenas.MODELOS[ident]
    desde, hasta = _rango(c)
    try:
        ajuste = float(c.get("ajuste", 1))
        diametro = float(c["diametro"]) if c.get("diametro") not in (None, "") else None
    except (TypeError, ValueError):
        raise ValueError("El diámetro tiene que ser un número.") from None
    if not 0.85 <= ajuste <= 1.15:
        raise ValueError("Ajuste fuera de rango.")
    if diametro is not None and not 0.5 <= diametro <= 25:
        raise ValueError("El diámetro va de 0,5 a 25 mm.")
    centro = round((desde + hasta) / 2, 3)
    k = base["bandas"][0]["centro"] / centro * ajuste
    params = []
    for p in base["params"]:
        f = k if p["unidad"] == "mm" else 1
        params.append(p | {"valor": round(p["valor"] * f) if p["unidad"] == "mm" else p["valor"], "min": round(p["min"] * f, 1), "max": round(p["max"] * f, 1)})
    m = base | {"params": params, "bandas": [antenas.banda(f"{desde:g}–{hasta:g} MHz".replace(".", ","), desde, hasta, centro)]}
    if "ancho_j" in m:
        m["ancho_j"] = base["ancho_j"] * k
    if "altura" not in m and centro < 30:
        m["altura"] = 10
    if diametro is not None:
        m = {x: y for x, y in m.items() if x != "diametro_excitado"} | {"diametro": diametro}
    return m


def _roes(m, puntos):
    r = motor.simular(m, antenas.valores_de_fabrica(m), m.get("altura", 0), puntos)["bandas"][0]
    return [x[1] for x in r["barrido"]], r


def _costo(ident, c, ajuste):
    try:
        m = adaptar(ident, c | {"ajuste": ajuste})
        v = antenas.valores_de_fabrica(m)
        z = motor.impedancias(m, v, m.get("altura", 0), 3)
    except ValueError:
        return 1e9
    z0 = m.get("z0", 50)
    g = [abs((x - z0) / (x + z0)) for x in z]
    return max(g) + sum(g) / len(g) * 0.3


def calcular(nombre, desde, hasta, diametro=None):
    ids = dict(FAMILIAS).get(nombre)
    if not ids:
        raise ValueError("Elegí un tipo de antena.")
    c = {"desde": desde, "hasta": hasta, "diametro": diametro}
    d, h = _rango(c)
    centro = (d + h) / 2
    ident = min(ids, key=lambda i: abs(math.log(centro / antenas.MODELOS[i]["bandas"][0]["centro"])))
    ajuste = 1.0
    if not antenas.MODELOS[ident].get("sin_roe"):
        for paso in (0.03, 0.01, 0.003):  # de grueso a fino alrededor del mejor
            opciones = [round(ajuste + i * paso, 4) for i in (-2, -1, 0, 1, 2)]
            ajuste = min(opciones, key=lambda s: _costo(ident, c, s))
    c["ajuste"] = ajuste
    m = adaptar(ident, c)
    roes, r = _roes(m, 21)
    return {"ident": ident, "calc": c, "modelo": m, "roe": [roes[0], r["roe"], roes[-1]], "peor": max(roes), "barrido": r["barrido"],
            "ganancia": r["ganancia"], "desde": d, "hasta": h, "altura": m.get("altura", 0)}
