"""Laboratorio: catálogo de componentes, circuitos listos y simulación (análisis nodal en continua y alterna, con componentes ideales)."""
import cmath
import math

MAX_PARTES, MAX_CABLES = 60, 150
SUFIJOS = {"p": 1e-12, "n": 1e-9, "u": 1e-6, "µ": 1e-6, "m": 1e-3, "k": 1e3, "K": 1e3, "M": 1e6, "R": 1.0, "": 1.0}


def numero(texto):
    """«4k7», «22p», «68 nH», «0,5 m», «470» → número en la unidad base."""
    t = str(texto).strip().replace(",", ".").replace(" ", "")
    for cola in ("ohm", "Ω", "H", "F", "V", "W"):
        if t.endswith(cola):
            t = t[: -len(cola)]
    i = next((i for i, c in enumerate(t) if not (c.isdigit() or c == ".")), len(t))
    cifras, suf, resto = t[:i], t[i:i + 1], t[i + 1:]
    if suf not in SUFIJOS or (resto and (not resto.isdigit() or "." in cifras)):
        raise ValueError(f"No entiendo el valor «{texto}».")
    try:
        v = float(cifras + ("." + resto if resto else "")) * SUFIJOS[suf]
    except ValueError:
        raise ValueError(f"No entiendo el valor «{texto}».") from None
    if not 0 <= v <= 1e12:
        raise ValueError(f"El valor «{texto}» está fuera de rango.")
    return v


def _c(nombre, letra, grupo, patas, patillas, valor="", unidad="", cuerpo=(8, 4), simula=True, polar=False, info=""):
    """patas: posiciones en el esquema (px). patillas: agujeros en la placa (mm, respecto del centro)."""
    return dict(nombre=nombre, letra=letra, grupo=grupo, patas=patas, patillas=patillas, valor=valor, unidad=unidad, cuerpo=cuerpo, simula=simula, polar=polar, info=info)


DOS = [(-40, 0), (40, 0)]


def _dip(n):
    m = n // 2
    patas = [(-40, -10 * (m - 1) + 20 * i) for i in range(m)] + [(40, 10 * (m - 1) - 20 * i) for i in range(m)]
    x0 = -1.27 * (m - 1)
    mm = [(x0 + 2.54 * i, 3.81) for i in range(m)] + [(-x0 - 2.54 * i, -3.81) for i in range(m)]
    return patas, mm


TIPOS = {
    "res": _c("Resistencia", "R", "Pasivos", DOS, [(-5, 0), (5, 0)], "470", "Ω", (7, 3), info="Las franjas de color dicen el valor. No tiene polaridad."),
    "cap": _c("Capacitor cerámico", "C", "Pasivos", DOS, [(-2.5, 0), (2.5, 0)], "100p", "F", (5, 3), info="No tiene polaridad."),
    "elec": _c("Capacitor electrolítico", "C", "Pasivos", DOS, [(-2.5, 0), (2.5, 0)], "100u", "F", (7, 7), polar=True, info="Tiene polaridad: la franja marca el negativo."),
    "var": _c("Capacitor variable", "C", "Pasivos", DOS, [(-3.5, 0), (3.5, 0)], "30p", "F", (8, 7), info="Se ajusta con un destornillador no metálico."),
    "bob": _c("Bobina al aire", "L", "Pasivos", DOS, [(-5, 0), (5, 0)], "68n", "H", (10, 6), info="Raspá el esmalte de las puntas antes de soldar."),
    "tor": _c("Bobina en toroide", "L", "Pasivos", DOS, [(-6, 0), (6, 0)], "1u", "H", (13, 7), info="Raspá el esmalte de las puntas antes de soldar."),
    "trafo": _c("Transformador / balun", "T", "Pasivos", [(-40, -20), (-40, 20), (40, -20), (40, 20)], [(-6, -3), (-6, 3), (6, -3), (6, 3)], "1:4", "", (13, 9), info="La relación es de impedancias."),
    "pot": _c("Potenciómetro", "P", "Pasivos", [(-40, 0), (40, 0), (0, -40)], [(-5, 0), (5, 0), (0, 0)], "10k", "Ω", (12, 10), info="La pata del medio es el cursor."),
    "diodo": _c("Diodo", "D", "Activos", DOS, [(-5, 0), (5, 0)], "", "", (6, 3), polar=True, info="La franja marca el cátodo."),
    "led": _c("LED", "D", "Activos", DOS, [(-1.27, 0), (1.27, 0)], "", "", (5, 5), polar=True, info="La pata larga es el positivo."),
    "tran": _c("Transistor", "Q", "Activos", [(-40, 0), (20, -40), (20, 40)], [(-2.54, 0), (0, 0), (2.54, 0)], "2N2222", "", (5, 4), polar=True, info="NPN. Elegí el modelo: el orden de las patas cambia de uno a otro."),
    "mosfet": _c("Transistor MOSFET", "Q", "Activos", [(-40, 0), (20, -40), (20, 40)], [(-2.54, 0), (0, 0), (2.54, 0)], "BS170", "", (5, 4), polar=True, info="Canal N. Cuidado con la estática al manipularlo."),
    "zener": _c("Diodo zener", "D", "Activos", DOS, [(-5, 0), (5, 0)], "5,1", "V", (6, 3), polar=True, info="Se conecta al revés: fija la tensión."),
    "ci8": _c("Integrado de 8 patas", "U", "Activos", *_dip(8), "NE602", "", (10, 6), simula=False, polar=True, info="El punto o la muesca marca la pata 1."),
    "ci14": _c("Integrado de 14 patas", "U", "Activos", *_dip(14), "74HC00", "", (18, 6), simula=False, polar=True, info="El punto o la muesca marca la pata 1."),
    "cristal": _c("Cristal", "Y", "Activos", DOS, [(-2.5, 0), (2.5, 0)], "7030 kHz", "", (11, 4), info="No lo sobrecalientes al soldar."),
    "entrada": _c("Entrada (generador 50 Ω)", "J", "Conexión", [(30, 0), (0, 40)], [(0, -2.5), (0, 2.5)], "50", "Ω", (6, 8), info="Conector SMA: el centro es la señal, el cuerpo la masa."),
    "salida": _c("Salida (carga)", "J", "Conexión", [(-30, 0), (0, 40)], [(0, -2.5), (0, 2.5)], "50", "Ω", (6, 8), info="Conector SMA: el centro es la señal, el cuerpo la masa."),
    "masa": _c("Masa (tierra)", "G", "Conexión", [(0, -20)], [], info="Une todo lo que va a masa."),
    "llave": _c("Llave", "S", "Conexión", DOS, [(-3, 0), (3, 0)], "cerrada", "", (9, 5), info="Elegí si está cerrada o abierta."),
    "rele": _c("Relé (bobina y contacto)", "K", "Conexión", [(-40, -20), (-40, 20), (40, -20), (40, 20)], [(-6, -4), (-6, 4), (6, -4), (6, 4)], "200", "Ω", (16, 11), simula=False, info="Verificá la tensión de la bobina."),
    "pila": _c("Pila o fuente", "BT", "Alimentación", DOS, [(-2.54, 0), (2.54, 0)], "9", "V", (10, 6), polar=True, info="Cable rojo al positivo, negro al negativo."),
    "parlante": _c("Parlante", "LS", "Alimentación", DOS, [(-2.54, 0), (2.54, 0)], "8", "Ω", (8, 6), info="Se conecta con dos cables."),
}
# en los dipolos polarizados la pata 0 es el positivo (ánodo)


def _parte(i, tipo, x, y, valor=None, giro=0):
    return dict(id=i, tipo=tipo, x=x, y=y, giro=giro, valor=TIPOS[tipo]["valor"] if valor is None else valor)


def _escalera(valores, desde, hasta, marca):
    """Pasabajos C-L-C-L-C."""
    c1, l1, c2, l2, c3 = valores
    partes = [_parte("J1", "entrada", 60, 100), _parte("C1", "cap", 160, 160, c1, 90), _parte("L1", "bob" if marca > 50 else "tor", 260, 100, l1),
              _parte("C2", "cap", 360, 160, c2, 90), _parte("L2", "bob" if marca > 50 else "tor", 460, 100, l2), _parte("C3", "cap", 560, 160, c3, 90),
              _parte("J2", "salida", 660, 100), _parte("G1", "masa", 360, 260)]
    cables = [["J1", 0, "C1", 0], ["J1", 0, "L1", 0], ["L1", 1, "C2", 0], ["L1", 1, "L2", 0], ["L2", 1, "C3", 0], ["L2", 1, "J2", 0],
              ["C1", 1, "G1", 0], ["C2", 1, "G1", 0], ["C3", 1, "G1", 0]]
    return dict(partes=partes, cables=cables, desde=desde, hasta=hasta, marca=marca)


def _atenuador(r_paralelo, r_serie):
    partes = [_parte("J1", "entrada", 100, 100), _parte("R1", "res", 220, 170, r_paralelo, 90), _parte("R2", "res", 320, 100, r_serie),
              _parte("R3", "res", 420, 170, r_paralelo, 90), _parte("J2", "salida", 540, 100), _parte("G1", "masa", 320, 270)]
    cables = [["J1", 0, "R1", 0], ["J1", 0, "R2", 0], ["R2", 1, "R3", 0], ["R2", 1, "J2", 0], ["R1", 1, "G1", 0], ["R3", 1, "G1", 0]]
    return dict(partes=partes, cables=cables, desde=1, hasta=500, marca=145)


def _oscilador():
    """Clapp (un Colpitts con capacitor en serie con la bobina), cerca de 7 MHz."""
    partes = [_parte("BT1", "pila", 60, 180, "12", 90), _parte("R1", "res", 180, 80, "47k", 90), _parte("R2", "res", 180, 260, "22k", 90),
              _parte("C3", "cap", 260, 180, "68p"), _parte("L1", "tor", 260, 260, "11u3", 90), _parte("Q1", "tran", 360, 180),
              _parte("C1", "cap", 440, 180, "220p", 90), _parte("C2", "cap", 440, 280, "220p", 90), _parte("R3", "res", 520, 280, "4k7", 90),
              _parte("C4", "cap", 580, 220, "47p"), _parte("J2", "salida", 700, 220, "50"), _parte("G1", "masa", 340, 380)]
    base, emisor, vcc = ["Q1", 0], ["Q1", 2], ["BT1", 0]
    cables = [[*vcc, "R1", 0], [*vcc, "Q1", 1], ["R1", 1, *base], ["R2", 0, *base], ["C3", 1, *base], ["C3", 0, "L1", 0], ["C1", 0, *base], ["C1", 1, *emisor],
              ["C2", 0, *emisor], ["R3", 0, *emisor], ["C4", 0, *emisor], ["C4", 1, "J2", 0],
              ["BT1", 1, "G1", 0], ["R2", 1, "G1", 0], ["L1", 1, "G1", 0], ["C2", 1, "G1", 0], ["R3", 1, "G1", 0]]
    return dict(partes=partes, cables=cables, desde=1, hasta=30, marca=7)


def _listos():
    pasabanda = dict(partes=[_parte("J1", "entrada", 60, 100), _parte("C1", "cap", 160, 100, "5p6"), _parte("L1", "bob", 220, 180, "47n", 90),
                             _parte("C2", "cap", 280, 180, "18p", 90), _parte("C3", "cap", 340, 100, "1p5"), _parte("L2", "bob", 400, 180, "47n", 90),
                             _parte("C4", "cap", 460, 180, "18p", 90), _parte("C5", "cap", 520, 100, "5p6"), _parte("J2", "salida", 620, 100), _parte("G1", "masa", 340, 280)],
                     cables=[["J1", 0, "C1", 0], ["C1", 1, "L1", 0], ["C1", 1, "C2", 0], ["C1", 1, "C3", 0], ["C3", 1, "L2", 0], ["C3", 1, "C4", 0], ["C3", 1, "C5", 0],
                             ["C5", 1, "J2", 0], ["L1", 1, "G1", 0], ["C2", 1, "G1", 0], ["L2", 1, "G1", 0], ["C4", 1, "G1", 0]], desde=80, hasta=250, marca=145)
    adaptador = dict(partes=[_parte("J1", "entrada", 100, 100), _parte("L1", "tor", 240, 100, "1u"), _parte("C1", "cap", 340, 170, "100p", 90),
                             _parte("J2", "salida", 460, 100, "200"), _parte("G1", "masa", 300, 270)],
                     cables=[["J1", 0, "L1", 0], ["L1", 1, "C1", 0], ["L1", 1, "J2", 0], ["C1", 1, "G1", 0]], desde=1, hasta=30, marca=14.15)

    def balun(relacion, carga):
        return dict(partes=[_parte("J1", "entrada", 120, 100), _parte("T1", "trafo", 260, 120, relacion), _parte("J2", "salida", 420, 100, carga), _parte("G1", "masa", 200, 240)],
                    cables=[["J1", 0, "T1", 0], ["T1", 1, "G1", 0], ["T1", 2, "J2", 0], ["T1", 3, "G1", 0]], desde=1, hasta=60, marca=7.1)
    puente = dict(partes=[_parte("J1", "entrada", 80, 120), _parte("R1", "res", 220, 80, "51"), _parte("J2", "salida", 500, 80), _parte("R2", "res", 220, 200, "51"),
                          _parte("R3", "res", 360, 260, "51", 90), _parte("R4", "res", 360, 140, "10k", 90), _parte("G1", "masa", 440, 340)],
                  cables=[["J1", 0, "R1", 0], ["J1", 0, "R2", 0], ["R1", 1, "J2", 0], ["R2", 1, "R3", 0], ["R4", 0, "R1", 1], ["R4", 1, "R2", 1], ["R3", 1, "G1", 0]],
                  desde=1, hasta=150, marca=145)
    carga = dict(partes=[_parte("J1", "entrada", 100, 100)] + [_parte(f"R{i}", "res", 160 + 90 * i, 170, "200", 90) for i in range(1, 5)] + [_parte("G1", "masa", 380, 270)],
                 cables=[c for i in range(1, 5) for c in (["J1", 0, f"R{i}", 0], [f"R{i}", 1, "G1", 0])], desde=1, hasta=500, marca=145)
    return [("oscilador", "Oscilador 7 MHz", _oscilador()), ("filtro2m", "Filtro pasabajos 2 m", _escalera(("22p", "68n", "39p", "68n", "22p"), 20, 500, 145)),
            ("filtrohf", "Filtro pasabajos 40 m", _escalera(("470p", "1u4", "820p", "1u4", "470p"), 1, 30, 7.1)),
            ("pasabanda", "Filtro pasabanda 2 m", pasabanda),
            ("att3", "Atenuador 3 dB", _atenuador("300", "18")), ("att6", "Atenuador 6 dB", _atenuador("150", "39")),
            ("att10", "Atenuador 10 dB", _atenuador("100", "68")), ("att20", "Atenuador 20 dB", _atenuador("62", "240")),
            ("adaptador", "Adaptador L de antena", adaptador), ("balun1", "Balun 1:1", balun("1:1", "50")), ("balun4", "Balun 4:1", balun("1:4", "200")),
            ("puente", "Puente medidor de ROE", puente), ("carga", "Carga fantasma 50 Ω", carga)]


LISTOS = {i: c | {"nombre": n, "listo": i} for i, n, c in _listos()}


# ---------- validación ----------
def limpiar(d, propios=()):
    """El circuito con todo comprobado. `propios`: componentes creados por la persona."""
    tipos = TIPOS | {p["clave"]: p for p in propios}
    partes, cables = d.get("partes", []), d.get("cables", [])
    if not isinstance(partes, list) or not isinstance(cables, list) or len(partes) > MAX_PARTES or len(cables) > MAX_CABLES:
        raise ValueError(f"Un circuito lleva hasta {MAX_PARTES} componentes y {MAX_CABLES} cables.")
    limpio, ids = [], {}
    for p in partes:
        try:
            i, tipo = str(p["id"])[:8], p["tipo"]
            if tipo not in tipos or i in ids or not i.isalnum():
                raise KeyError
            q = dict(id=i, tipo=tipo, x=max(0, min(2000, round(float(p["x"])))), y=max(0, min(1200, round(float(p["y"])))), giro=int(p.get("giro", 0)) % 360 // 90 * 90,
                     valor=str(p.get("valor", ""))[:16])
            if tipo == "pot":
                q["pos"] = max(0, min(100, float(p.get("pos", 50))))
        except (KeyError, TypeError, ValueError):
            raise ValueError("Hay un componente mal cargado.") from None
        limpio.append(q)
        ids[i] = len(tipos[tipo]["patas"])
    buenos = []
    for c in cables:
        if not (isinstance(c, list) and len(c) == 4 and c[0] in ids and c[2] in ids and isinstance(c[1], int) and isinstance(c[3], int) and 0 <= c[1] < ids[c[0]] and 0 <= c[3] < ids[c[2]]):
            raise ValueError("Hay un cable que no está unido a ningún componente.")
        if (c[0], c[1]) != (c[2], c[3]):
            buenos.append([c[0], c[1], c[2], c[3]])
    rango = {}
    for k, v in (("desde", 1), ("hasta", 500), ("marca", 145)):
        try:
            rango[k] = max(0.001, min(3000, float(d.get(k, v))))
        except (TypeError, ValueError):
            rango[k] = v
    res = dict(nombre=str(d.get("nombre", "Mi circuito"))[:60], partes=limpio, cables=buenos, **rango)
    if d.get("listo") in LISTOS:
        res["listo"] = d["listo"]
    if isinstance(d.get("placa"), dict):
        res["placa"] = d["placa"]
    return res


# ---------- nodos ----------
def nodos(circ, propios=()):
    """{(id, pata): número de nodo}; 0 es la masa (si la hay)."""
    tipos = TIPOS | {p["clave"]: p for p in propios}
    padre = {}

    def raiz(a):
        while padre.setdefault(a, a) != a:
            padre[a] = padre[padre[a]]
            a = padre[a]
        return a

    def unir(a, b):
        padre[raiz(a)] = raiz(b)
    masa = ("*", 0)
    raiz(masa)
    for p in circ["partes"]:
        for k in range(len(tipos[p["tipo"]]["patas"])):
            raiz((p["id"], k))
        if p["tipo"] == "masa":
            unir((p["id"], 0), masa)
        elif p["tipo"] in ("entrada", "salida"):
            unir((p["id"], 1), masa)
    for a, i, b, j in circ["cables"]:
        unir((a, i), (b, j))
    if not any(p["tipo"] in ("masa", "entrada", "salida") for p in circ["partes"]):
        pila = next((p for p in circ["partes"] if p["tipo"] == "pila"), None)
        if pila:
            unir((pila["id"], 1), masa)
    numeros = {raiz(masa): 0}
    res = {}
    for clave in list(padre):
        if clave != masa:
            res[clave] = numeros.setdefault(raiz(clave), len(numeros))
    return res, len(numeros)


def _resolver(a, b):
    n = len(b)
    for c in range(n):
        piv = max(range(c, n), key=lambda f: abs(a[f][c]))
        if abs(a[piv][c]) < 1e-18:
            raise ValueError("El circuito no se puede calcular: revisá que no haya dos fuentes enfrentadas o un corto sobre la pila.")
        a[c], a[piv], b[c], b[piv] = a[piv], a[c], b[piv], b[c]
        for f in range(c + 1, n):
            m = a[f][c] / a[c][c]
            if m:
                for k in range(c, n):
                    a[f][k] -= m * a[c][k]
                b[f] -= m * b[c]
    x = [0] * n
    for f in range(n - 1, -1, -1):
        x[f] = (b[f] - sum(a[f][k] * x[k] for k in range(f + 1, n))) / a[f][f]
    return x


class _Matriz:
    def __init__(self, nn, extra):
        self.nn = nn
        n = nn - 1 + extra
        self.a = [[0j] * n for _ in range(n)]
        self.b = [0j] * n
        for i in range(nn - 1):
            self.a[i][i] += 1e-12  # ningún nodo queda flotando

    def g(self, i, j, y):
        for p, q in ((i, j), (j, i)):
            if p:
                self.a[p - 1][p - 1] += y
                if q:
                    self.a[p - 1][q - 1] -= y

    def corriente(self, i, j, amp):  # entra en j, sale de i
        if i:
            self.b[i - 1] -= amp
        if j:
            self.b[j - 1] += amp

    def fuente(self, k, i, j, v):  # v(i) - v(j) = v
        f = self.nn - 1 + k
        for nodo, s in ((i, 1), (j, -1)):
            if nodo:
                self.a[nodo - 1][f] += s
                self.a[f][nodo - 1] += s
        self.b[f] += v

    def trafo(self, k, p1, p2, s1, s2, n):  # vs = n · vp
        f = self.nn - 1 + k
        for nodo, coef in ((s1, 1), (s2, -1), (p1, -n), (p2, n)):
            if nodo:
                self.a[f][nodo - 1] += coef
                self.a[nodo - 1][f] += coef

    def resolver(self):
        return [0j] + _resolver(self.a, self.b)


def _relacion(texto):
    try:
        a, b = str(texto).replace(",", ".").split(":")
        r = float(b) / float(a)
        if not 0.01 <= r <= 100:
            raise ValueError
    except ValueError:
        raise ValueError("La relación del transformador va como «1:4».") from None
    return math.sqrt(r)


def _positivo(p, texto):
    v = numero(p["valor"])
    if v <= 0:
        raise ValueError(f"{p['id']}: {texto} tiene que ser mayor que cero.")
    return v


def _alterna(circ, nn, nodo, f):
    w = 2 * math.pi * f * 1e6
    extra = [p for p in circ["partes"] if p["tipo"] in ("pila", "trafo")]
    m = _Matriz(nn, len(extra))
    k = 0
    for p in circ["partes"]:
        t, i = p["tipo"], p["id"]
        n = lambda j: nodo[i, j]
        if t == "res":
            m.g(n(0), n(1), 1 / _positivo(p, "la resistencia"))
        elif t in ("cap", "elec", "var"):
            m.g(n(0), n(1), 1j * w * _positivo(p, "la capacidad"))
        elif t in ("bob", "tor"):
            m.g(n(0), n(1), 1 / (1j * w * _positivo(p, "la inductancia")))
        elif t == "parlante":
            m.g(n(0), n(1), 1 / _positivo(p, "la impedancia"))
        elif t == "cristal":
            lc, cs, rs, cp = cristal(p["valor"])
            m.g(n(0), n(1), 1j * w * cp + 1 / (rs + 1j * w * lc + 1 / (1j * w * cs)))
        elif t == "llave" and p["valor"] != "abierta":
            m.g(n(0), n(1), 100)
        elif t == "pot":
            r, x = _positivo(p, "la resistencia"), p.get("pos", 50) / 100
            m.g(n(0), n(2), 1 / max(r * x, 0.1))
            m.g(n(2), n(1), 1 / max(r * (1 - x), 0.1))
        elif t == "salida":
            m.g(n(0), 0, 1 / _positivo(p, "la carga"))
        elif t == "entrada":
            m.g(n(0), 0, 1 / _positivo(p, "la impedancia"))
            m.corriente(0, n(0), 2 / _positivo(p, "la impedancia"))  # 2 V detrás de 50 Ω: 1 V sobre una carga adaptada
        elif t == "pila":
            m.fuente(k, n(0), n(1), 0)
            k += 1
        elif t == "trafo":
            m.trafo(k, n(0), n(1), n(2), n(3), _relacion(p["valor"]))
            k += 1
    return m.resolver()


DIODOS = {"diodo": (1e-14, 1.0), "led": (2.4e-19, 2.0)}


def _continua(circ, nn, nodo):
    extra = [p for p in circ["partes"] if p["tipo"] in ("pila", "trafo")]
    diodos = [p for p in circ["partes"] if p["tipo"] in DIODOS]
    vd = {p["id"]: 0.6 for p in diodos}
    for _ in range(200):
        m = _Matriz(nn, len(extra))
        k = 0
        for p in circ["partes"]:
            t, i = p["tipo"], p["id"]
            n = lambda j: nodo[i, j]
            if t == "res":
                m.g(n(0), n(1), 1 / _positivo(p, "la resistencia"))
            elif t in ("bob", "tor"):
                m.g(n(0), n(1), 1e3)
            elif t == "parlante":
                m.g(n(0), n(1), 1 / _positivo(p, "la impedancia"))
            elif t == "llave" and p["valor"] != "abierta":
                m.g(n(0), n(1), 1e3)
            elif t == "pot":
                r, x = _positivo(p, "la resistencia"), p.get("pos", 50) / 100
                m.g(n(0), n(2), 1 / max(r * x, 0.1))
                m.g(n(2), n(1), 1 / max(r * (1 - x), 0.1))
            elif t in DIODOS:
                corte, emision = DIODOS[t]
                vt = 0.02585 * emision
                e = corte * math.exp(min(vd[i] / vt, 80))
                g = e / vt + 1e-12
                m.g(n(0), n(1), g)
                m.corriente(n(0), n(1), (e - corte + 1e-12 * vd[i]) - g * vd[i])
            elif t == "pila":
                m.fuente(k, n(0), n(1), numero(p["valor"]))
                k += 1
            elif t == "trafo":
                m.g(n(0), n(1), 1e3)
                m.g(n(2), n(3), 1e3)
                m.fuente(k, 0, 0, 0)
                m.a[nn - 1 + k][nn - 1 + k] = 1
                k += 1
        v = m.resolver()
        cambio = 0
        for p in diodos:
            corte, emision = DIODOS[p["tipo"]]
            vt = 0.02585 * emision
            nuevo = (v[nodo[p["id"], 0]] - v[nodo[p["id"], 1]]).real
            critico = vt * math.log(vt / (math.sqrt(2) * corte))
            viejo = vd[p["id"]]
            if nuevo > critico and nuevo - viejo > 2 * vt:  # sin este freno la exponencial se dispara
                nuevo = viejo + vt * math.log(1 + (nuevo - viejo) / vt)
            cambio = max(cambio, abs(nuevo - viejo))
            vd[p["id"]] = nuevo
        if cambio < 1e-6:
            return [x.real for x in v]
    raise ValueError("No pude calcular la corriente: revisá el diodo y la pila.")


def _db(x):
    return 20 * math.log10(max(x, 1e-6))


# Modelos aproximados para el banco de pruebas: corriente de saturación, ganancia, capacidades, disipación máxima y orden de las patas.
NPN = {"2N2222": dict(i_s=1e-14, bf=200, br=3, cbe=25e-12, cbc=8e-12, pmax=0.5, patas="EBC"),
       "2N3904": dict(i_s=6.7e-15, bf=150, br=2, cbe=8e-12, cbc=4e-12, pmax=0.35, patas="EBC"),
       "BC547": dict(i_s=1.8e-14, bf=300, br=4, cbe=11e-12, cbc=4e-12, pmax=0.5, patas="CBE"),
       "BD139": dict(i_s=2.4e-13, bf=100, br=4, cbe=110e-12, cbc=25e-12, pmax=1.25, patas="ECB")}
MOSFET = {"BS170": dict(vt=2.0, k=0.08, cgs=24e-12, cgd=7e-12, pmax=0.8, patas="DGS"),
          "2N7000": dict(vt=2.1, k=0.07, cgs=20e-12, cgd=5e-12, pmax=0.4, patas="SGD"),
          "IRF510": dict(vt=3.7, k=0.9, cgs=150e-12, cgd=30e-12, pmax=2.0, patas="GDS")}
MODELOS = {"tran": NPN, "mosfet": MOSFET}
Q_BOBINA = 120  # calidad de una bobina casera real; con bobinas ideales todo oscila


def cristal(texto):
    """«7030 kHz» → (L, C, R en serie, C en paralelo) del cristal."""
    t = str(texto).lower().replace(",", ".").replace(" ", "")
    factor = 1e6 if t.endswith("mhz") else 1e3
    try:
        f = float(t.removesuffix("mhz").removesuffix("khz")) * factor
        if not 30e3 <= f <= 200e6:
            raise ValueError
    except ValueError:
        raise ValueError("El cristal va como «7030 kHz» o «10 MHz».") from None
    cs = 20e-15
    return 1 / ((2 * math.pi * f) ** 2 * cs), cs, 20.0, 4e-12


def netlist(circ, propios=()):
    """Lo que necesita el banco de pruebas: elementos con sus nodos y valores ya en unidades base."""
    tipos = TIPOS | {p["clave"]: p for p in propios}
    nodo, nn = nodos(circ, propios)
    elementos, sin_simular = [], []
    marca = circ["marca"] * 1e6
    for p in circ["partes"]:
        t, i = p["tipo"], p["id"]
        n = [nodo[i, k] for k in range(len(tipos[t]["patas"]))]
        e = {"id": i, "t": t, "n": n}
        if t in ("res", "parlante"):
            e |= {"t": "res", "v": _positivo(p, "la resistencia")}
        elif t in ("cap", "elec", "var"):
            e |= {"t": "cap", "v": _positivo(p, "la capacidad")}
        elif t in ("bob", "tor"):  # con su resistencia, para que no sea perfecta
            v = _positivo(p, "la inductancia")
            elementos.append({"id": i + "r", "t": "res", "n": [n[0], nn], "v": max(2 * math.pi * marca * v / Q_BOBINA, 1e-3), "interno": True})
            e |= {"t": "bob", "v": v, "n": [nn, n[1]]}
            nn += 1
        elif t in ("diodo", "led"):
            corte, emision = DIODOS[t]
            e |= {"t": "diodo", "is": corte, "vt": 0.02585 * emision}
        elif t == "zener":
            e |= {"t": "diodo", "is": 1e-14, "vt": 0.02585, "vz": _positivo(p, "la tensión del zener")}
        elif t in MODELOS:
            modelo = MODELOS[t].get(str(p["valor"]).upper())
            if not modelo:
                raise ValueError(f"{i}: no conozco el transistor «{p['valor']}». Elegí: {', '.join(MODELOS[t])}.")
            e |= modelo | {"is": modelo.get("i_s"), "modelo": str(p["valor"]).upper()}
        elif t == "pot":
            r, x = _positivo(p, "la resistencia"), p.get("pos", 50) / 100
            elementos.append({"id": i + "a", "t": "res", "n": [n[0], n[2]], "v": max(r * x, 0.1), "interno": True})
            e |= {"t": "res", "n": [n[2], n[1]], "v": max(r * (1 - x), 0.1), "interno": True}
        elif t == "llave":
            if p["valor"] == "abierta":
                continue
            e |= {"t": "res", "v": 0.05, "interno": True}
        elif t == "pila":
            e |= {"t": "fuente", "v": numero(p["valor"])}
        elif t == "entrada":
            e |= {"t": "generador", "v": _positivo(p, "la impedancia")}
        elif t == "salida":
            e |= {"t": "salida", "v": _positivo(p, "la carga")}
        elif t == "trafo":
            e |= {"v": _relacion(p["valor"])}
        elif t == "cristal":
            lc, cs, rs, cp = cristal(p["valor"])
            elementos += [{"id": i + "r", "t": "res", "n": [n[0], nn], "v": rs, "interno": True}, {"id": i + "l", "t": "bob", "n": [nn, nn + 1], "v": lc, "interno": True},
                          {"id": i + "c", "t": "cap", "n": [nn + 1, n[1]], "v": cs, "interno": True}]
            e |= {"t": "cap", "v": cp, "interno": True}
            nn += 2
        elif t == "masa":
            continue
        else:
            sin_simular.append(i)
            continue
        elementos.append(e)
    if not any(e["t"] in ("fuente", "generador") for e in elementos):
        raise ValueError("Para probarlo hace falta una Pila (o fuente) o una Entrada de señal.")
    return {"nodos": nn, "elementos": elementos, "marca": marca, "sin_simular": sin_simular,
            "pads": {f"{i}:{k}": v for (i, k), v in nodo.items()}}


def simular(circ, propios=(), puntos=201):
    tipos = TIPOS | {p["clave"]: p for p in propios}
    nodo, nn = nodos(circ, propios)
    por = lambda t: [p for p in circ["partes"] if p["tipo"] == t]
    entradas, salidas, pilas = por("entrada"), por("salida"), por("pila")
    avisos = [f"{p['id']} ({tipos[p['tipo']]['nombre'].lower()}) se ve pero no se simula." for p in circ["partes"] if not tipos[p["tipo"]].get("simula", False)]
    unidas = {(a, i) for a, i, b, j in circ["cables"]} | {(b, j) for a, i, b, j in circ["cables"]}
    sueltas = [p["id"] for p in circ["partes"] if p["tipo"] not in ("masa", "entrada", "salida") and tipos[p["tipo"]].get("simula") and any((p["id"], k) not in unidas for k in range(2))]
    if sueltas:
        avisos.append("Con patas sin conectar: " + ", ".join(sueltas) + ".")
    if not entradas and not pilas:
        raise ValueError("Para probarlo agregá una Entrada (señal) o una Pila, desde el cajón.")
    if len(entradas) > 1 or len(salidas) > 1:
        raise ValueError("Poné una sola Entrada y una sola Salida.")
    res = {"avisos": avisos}
    if any(p["tipo"] in ("tran", "mosfet", "zener") for p in circ["partes"]):
        netlist(circ, propios)  # avisa los valores mal cargados
        return res | {"banco": True}
    if entradas:
        desde, hasta, marca = circ["desde"], circ["hasta"], circ["marca"]
        if hasta <= desde:
            raise ValueError("La frecuencia final tiene que ser mayor que la inicial.")
        z0 = numero(entradas[0]["valor"])
        je = nodo[entradas[0]["id"], 0]

        def punto(f):
            v = _alterna(circ, nn, nodo, f)
            ve = v[je]
            corriente = (2 - ve) / z0
            z = ve / corriente if abs(corriente) > 1e-12 else complex(1e9, 0)
            gamma = min(abs((z - z0) / (z + z0)), 0.999)
            r = {"f": round(f, 4), "roe": round((1 + gamma) / (1 - gamma), 3), "r": round(z.real, 2), "x": round(z.imag, 2)}
            if salidas:
                vs, rl = v[nodo[salidas[0]["id"], 0]], numero(salidas[0]["valor"])
                r |= {"db": round(10 * math.log10(max(4 * z0 * abs(vs) ** 2 / (4 * rl), 1e-12)), 3), "vpp": abs(vs), "fase": cmath.phase(vs) if vs else 0}
            return r

        res["alterna"] = {"puntos": [punto(desde + (hasta - desde) * i / (puntos - 1)) for i in range(puntos)], "marca": punto(marca),
                          "armonicos": [punto(marca * n) for n in (2, 3) if marca * n <= hasta], "salida": bool(salidas)}
        if circ.get("listo") == "puente" and any(p["id"] == "R4" for p in circ["partes"]):
            v = _alterna(circ, nn, nodo, marca)
            res["puente"] = round(abs(v[nodo["R4", 0]] - v[nodo["R4", 1]]), 4)
    if pilas:
        v = _continua(circ, nn, nodo)
        medidas = []
        for p in circ["partes"]:
            t, i = p["tipo"], p["id"]
            if t not in ("res", "led", "diodo", "parlante"):
                continue
            caida = v[nodo[i, 0]] - v[nodo[i, 1]]
            if t in DIODOS:
                corte, emision = DIODOS[t]
                amp = corte * (math.exp(min(caida / (0.02585 * emision), 80)) - 1)
            else:
                amp = caida / numero(p["valor"])
            medidas.append({"id": i, "tipo": t, "v": round(caida, 3), "ma": round(amp * 1000, 3)})
            if t == "led":
                if amp > 0.03:
                    avisos.append(f"⚠ {i}: {amp * 1000:.0f} mA queman el LED. Poné una resistencia más grande.")
                elif amp < 0.001:
                    avisos.append(f"{i} no prende: revisá la polaridad, la llave y la resistencia.")
            elif t == "res" and abs(caida * amp) > 0.25:
                avisos.append(f"⚠ {i} disipa {abs(caida * amp):.2f} W: usá una resistencia de más potencia.")
        res["continua"] = medidas
    return res
