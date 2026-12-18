"""Dibujo libre: alambres hechos a mano, simulados con NEC2."""
import math

import motor

MAX_ALAMBRES, MAX_TRAMOS, MAX_DIBUJOS = 100, 1200, 100
SUELOS = ("no", "perfecto", "real")


def _n(x, minimo, maximo, que):
    try:
        x = float(x)
    except (TypeError, ValueError):
        raise ValueError(f"{que}: tiene que ser un número.") from None
    if not minimo <= x <= maximo:
        raise ValueError(f"{que}: va de {minimo} a {maximo}.")
    return x


def limpiar(d):
    """El dibujo con sus números comprobados (sirve igual para guardarlo aunque todavía no se pueda simular)."""
    alambres = d.get("alambres")
    if not isinstance(alambres, list) or len(alambres) > MAX_ALAMBRES:
        raise ValueError(f"Un dibujo lleva hasta {MAX_ALAMBRES} alambres.")
    lista = []
    for i, w in enumerate(alambres, 1):
        try:
            a, b = ([_n(c, -500, 500, f"Alambre {i}, coordenada") for c in w[k]] for k in ("a", "b"))
            diametro = _n(w.get("d", 2), 0.1, 100, f"Alambre {i}, diámetro (mm)")
        except (KeyError, TypeError):
            raise ValueError(f"Alambre {i}: está incompleto.") from None
        if len(a) != 3 or len(b) != 3:
            raise ValueError(f"Alambre {i}: está incompleto.")
        carga = _n(w.get("uh", 0), 0, 1000, f"Alambre {i}, bobina (µH)")
        lista.append({"a": a, "b": b, "d": diametro, "uh": carga, "pos": _n(w.get("pos", 50), 0, 100, f"Alambre {i}, posición de la bobina (%)")})
    alim = d.get("alim") or {}
    return {"alambres": lista, "alim": {"i": int(_n(alim.get("i", 0), 0, MAX_ALAMBRES, "Alimentación")), "pos": _n(alim.get("pos", 50), 0, 100, "Posición de la alimentación (%)")},
            "desde": _n(d.get("desde", 144), 1, 1300, "Frecuencia inicial (MHz)"), "hasta": _n(d.get("hasta", 146), 1, 1300, "Frecuencia final (MHz)"),
            "suelo": d.get("suelo") if d.get("suelo") in SUELOS else "no", "z0": _n(d.get("z0", 50), 1, 5000, "Impedancia de referencia (Ω)")}


def _distancia(p1, q1, p2, q2):
    """Distancia mínima entre dos tramos rectos."""
    resta = lambda a, b: [x - y for x, y in zip(a, b)]
    punto = lambda a, b: sum(x * y for x, y in zip(a, b))
    u, v, w = resta(q1, p1), resta(q2, p2), resta(p1, p2)
    a, b, c, d, e = punto(u, u), punto(u, v), punto(v, v), punto(u, w), punto(v, w)
    den = a * c - b * b
    s = min(max((b * e - c * d) / den, 0), 1) if den > 1e-12 else 0.0
    t = (b * s + e) / c
    if t < 0:
        t, s = 0.0, min(max(-d / a, 0), 1)
    elif t > 1:
        t, s = 1.0, min(max((b - d) / a, 0), 1)
    return math.dist([x + s * y for x, y in zip(p1, u)], [x + t * y for x, y in zip(p2, v)])


def _revisar(dib):
    w = dib["alambres"]
    if not w:
        raise ValueError("Dibujá al menos un alambre.")
    if dib["alim"]["i"] >= len(w):
        raise ValueError("Elegí en qué alambre va la alimentación.")
    if dib["hasta"] <= dib["desde"] or dib["hasta"] / dib["desde"] > 3:
        raise ValueError("La frecuencia final tiene que ser mayor que la inicial, y no más del triple.")
    for i, x in enumerate(w):
        if math.dist(x["a"], x["b"]) < 0.005:
            raise ValueError(f"El alambre {i + 1} mide menos de 5 mm.")
        if dib["suelo"] != "no" and (min(x["a"][2], x["b"][2]) < 0 or max(x["a"][2], x["b"][2]) < 0.01):
            raise ValueError(f"El alambre {i + 1} queda enterrado o acostado en el suelo: subilo o elegí «Sin suelo».")
    for i, x in enumerate(w):
        for j in range(i + 1, len(w)):
            y = w[j]
            unidos = any(math.dist(p, q) < 1e-6 for p in (x["a"], x["b"]) for q in (y["a"], y["b"]))
            if unidos:
                if {tuple(x["a"]), tuple(x["b"])} == {tuple(y["a"]), tuple(y["b"])}:
                    raise ValueError(f"Los alambres {i + 1} y {j + 1} están uno encima del otro.")
            elif _distancia(x["a"], x["b"], y["a"], y["b"]) < (x["d"] + y["d"]) / 2000:
                raise ValueError(f"Los alambres {i + 1} y {j + 1} se cruzan o se tocan sin unirse: dividilos en ese punto o separalos.")


def simular(d, puntos=21):
    dib = limpiar(d)
    _revisar(dib)
    w = dib["alambres"]
    banda = {"nombre": "", "desde": dib["desde"], "hasta": dib["hasta"], "centro": round((dib["desde"] + dib["hasta"]) / 2, 4)}
    forma = {"alambres": [(tuple(x["a"]), tuple(x["b"]), x["d"]) for x in w], "alimentacion": lambda _: (dib["alim"]["i"], dib["alim"]["pos"] / 100),
             "lineas": [], "cargas": [(i, x["pos"] / 100, x["uh"] / 1e6) for i, x in enumerate(w) if x["uh"]]}
    modelo = {"bandas": [banda], "z0": dib["z0"]}
    segmentos = motor._segmentos(forma, modelo)
    tramo = 299.8 / dib["hasta"] / 20  # más largo que esto y NEC2 pierde precisión
    if sum(segmentos) > MAX_TRAMOS or any(math.dist(a, b) / n > tramo * 1.01 for (a, b, _), n in zip(forma["alambres"], segmentos)):
        raise ValueError("El dibujo es demasiado grande para esta frecuencia: achicalo, bajá la frecuencia o usá menos alambres.")
    r = motor.calcular(modelo, forma, forma["alambres"], segmentos, puntos, dib["suelo"])
    return r | {"altura": 0 if dib["suelo"] == "no" else 1, "tramos": sum(segmentos)}
