"""La placa: acomoda los componentes, traza las pistas (una cara, de abajo), la revisa y arma los archivos para fabricar."""
import heapq
import io
import json
import math
import uuid
import zipfile

import circuitos

PASO = 1.27  # grilla de trazado, en mm
ANCHO_PISTA = 1.2


def _tipos(propios):
    return circuitos.TIPOS | {p["clave"]: p for p in propios}


def _patillas(p, tipos):
    """Agujeros del componente. En los transistores, el orden real de las patas depende del modelo."""
    huecos = tipos[p["tipo"]]["patillas"]
    modelo = circuitos.MODELOS.get(p["tipo"], {}).get(str(p.get("valor", "")).upper())
    if not modelo:
        return huecos
    letras = "BCE" if p["tipo"] == "tran" else "GDS"
    return [huecos[modelo["patas"].index(c)] for c in letras]


def _girar(x, y, giro):
    a = math.radians(giro)
    return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))


def acomodar(circ, propios=()):
    """Posiciones iniciales siguiendo el orden del esquema, sin encimar."""
    tipos = _tipos(propios)
    partes = [p for p in circ["partes"] if tipos[p["tipo"]]["patillas"]]
    if not partes:
        return {"ancho": 40, "alto": 30, "pos": {}}
    x0, y0 = min(p["x"] for p in partes), min(p["y"] for p in partes)
    pos, cajas = {}, []
    for p in sorted(partes, key=lambda p: (p["y"], p["x"])):
        giro = p["giro"] % 360
        ancho, alto = tipos[p["tipo"]]["cuerpo"]
        if p["tipo"] in ("entrada", "salida"):
            giro, ancho, alto = 0, 6, 8
        xs = [abs(_girar(x, y, giro)[0]) for x, y in _patillas(p, tipos)]
        ys = [abs(_girar(x, y, giro)[1]) for x, y in _patillas(p, tipos)]
        if giro in (90, 270):
            ancho, alto = alto, ancho
        hx, hy = max(ancho / 2, max(xs) + 1.3), max(alto / 2, max(ys) + 1.3)
        x, y = 6 + (p["x"] - x0) * 0.11, 6 + (p["y"] - y0) * 0.14
        x, y = round(x / PASO) * PASO, round(y / PASO) * PASO
        while any(abs(x - cx) < hx + chx + 1 and abs(y - cy) < hy + chy + 1 for cx, cy, chx, chy in cajas):
            x += 2 * PASO
        cajas.append((x, y, hx, hy))
        pos[p["id"]] = [round(x, 2), round(y, 2), giro]
    ancho = max(x + hx for x, _, hx, _ in cajas) + 4
    alto = max(y + hy for _, y, _, hy in cajas) + 4
    return {"ancho": int(math.ceil(max(ancho, 30) / 5) * 5), "alto": int(math.ceil(max(alto, 25) / 5) * 5), "pos": pos}


def _limpiar(circ, propios):
    tipos = _tipos(propios)
    auto = acomodar(circ, propios)
    d = circ.get("placa") or {}
    try:
        ancho = max(20, min(200, float(d.get("ancho", auto["ancho"]))))
        alto = max(15, min(160, float(d.get("alto", auto["alto"]))))
        pos = {}
        for p in circ["partes"]:
            if tipos[p["tipo"]]["patillas"]:
                x, y, g = (d.get("pos") or {}).get(p["id"]) or auto["pos"][p["id"]]
                pos[p["id"]] = [round(max(0, min(ancho, float(x))) / PASO) * PASO, round(max(0, min(alto, float(y))) / PASO) * PASO, int(g) % 360 // 90 * 90]
    except (TypeError, ValueError):
        raise ValueError("Las medidas de la placa tienen que ser números.") from None
    return ancho, alto, pos


def _camino(inicio, metas, libre, nx, ny):
    """A* sobre la grilla, con un pequeño castigo por doblar."""
    mx, my = sum(m[0] for m in metas) / len(metas), sum(m[1] for m in metas) / len(metas)
    cola, visto = [(0, 0, inicio, (0, 0), None)], {}
    vueltas = 0
    while cola and vueltas < 40000:
        _, costo, c, rumbo, desde = heapq.heappop(cola)
        if (c, rumbo) in visto:
            continue
        visto[c, rumbo] = desde
        vueltas += 1
        if c in metas:
            ruta, clave = [c], desde
            while clave:
                ruta.append(clave[0])
                clave = visto[clave]
            return ruta[::-1]
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            s = (c[0] + d[0], c[1] + d[1])
            if 0 < s[0] < nx and 0 < s[1] < ny and (s in metas or libre(s)) and (s, d) not in visto:
                n = costo + 1 + (0.4 if rumbo not in ((0, 0), d) else 0)
                heapq.heappush(cola, (n + abs(s[0] - mx) * 0.6 + abs(s[1] - my) * 0.6, n, s, d, (c, rumbo)))
    return None


def trazar(circ, propios=()):
    tipos = _tipos(propios)
    ancho, alto, pos = _limpiar(circ, propios)
    nodo, _ = circuitos.nodos(circ, propios)
    pads = []
    for p in circ["partes"]:
        if p["id"] not in pos:
            continue
        x, y, g = pos[p["id"]]
        for k, (dx, dy) in enumerate(_patillas(p, tipos)):
            rx, ry = _girar(dx, dy, g)
            pads.append({"id": p["id"], "pata": k, "x": round(x + rx, 3), "y": round(y + ry, 3), "nodo": nodo[p["id"], k]})
    redes = {}
    unidas = {(a, i) for a, i, b, j in circ["cables"]} | {(b, j) for a, i, b, j in circ["cables"]}
    for pad in pads:
        if (pad["id"], pad["pata"]) in unidas or pad["nodo"] == 0 and next(p for p in circ["partes"] if p["id"] == pad["id"])["tipo"] in ("entrada", "salida"):
            redes.setdefault(pad["nodo"], []).append(pad)
    nx, ny = int(ancho / PASO), int(alto / PASO)
    celda = lambda x, y: (round(x / PASO), round(y / PASO))
    ocupado = {}  # celda -> redes que no dejan pasar a las demás

    def ocupar(c, red, margen=1):
        for i in range(-margen, margen + 1):
            for j in range(-margen, margen + 1):
                if not (i and j):
                    ocupado.setdefault((c[0] + i, c[1] + j), set()).add(red)

    for pad in pads:
        ocupar(celda(pad["x"], pad["y"]), (pad["id"], pad["pata"]) if pad["nodo"] not in redes or pad not in redes[pad["nodo"]] else pad["nodo"])
    pistas, puentes = [], []
    orden = sorted(redes, key=lambda r: (r == 0, len(redes[r])))  # la masa al final
    for red in orden:
        grupo = redes[red]
        if len(grupo) < 2:
            continue
        arbol = {celda(grupo[0]["x"], grupo[0]["y"])}
        falta = grupo[1:]
        while falta:
            pad = min(falta, key=lambda p: min(abs(celda(p["x"], p["y"])[0] - a) + abs(celda(p["x"], p["y"])[1] - b) for a, b in arbol))
            falta.remove(pad)
            ini = celda(pad["x"], pad["y"])
            ruta = [ini] if ini in arbol else _camino(ini, arbol, lambda c: not (ocupado.get(c, set()) - {red}), nx, ny)
            if ruta is None:
                a, b = min(arbol, key=lambda c: abs(c[0] - ini[0]) + abs(c[1] - ini[1]))
                puentes.append([[pad["x"], pad["y"]], [round(a * PASO, 3), round(b * PASO, 3)]])
                arbol.add(ini)
                continue
            for c in ruta:
                ocupar(c, red)
            arbol.update(ruta)
            puntos = [ruta[0]] + [b for a, b, c in zip(ruta, ruta[1:], ruta[2:]) if (b[0] - a[0], b[1] - a[1]) != (c[0] - b[0], c[1] - b[1])] + [ruta[-1]]
            if len(ruta) > 1:
                pistas.append({"red": red, "puntos": [[round(a * PASO, 3), round(b * PASO, 3)] for a, b in puntos]})

    cuerpos = []
    for p in circ["partes"]:
        if p["id"] in pos:
            x, y, g = pos[p["id"]]
            w, h = tipos[p["tipo"]]["cuerpo"]
            if g in (90, 270):
                w, h = h, w
            cuerpos.append((p["id"], x, y, w, h))
    revision = []
    for i, (a, x, y, w, h) in enumerate(cuerpos):
        revision += [f"{a} y {b} se enciman." for b, x2, y2, w2, h2 in cuerpos[i + 1:] if abs(x - x2) < (w + w2) / 2 - 0.3 and abs(y - y2) < (h + h2) / 2 - 0.3]
    revision += sorted({f"{p['id']} tiene una pata fuera de la placa." for p in pads if not (1 <= p["x"] <= ancho - 1 and 1 <= p["y"] <= alto - 1)})
    if puentes:
        revision.append(f"{len(puentes)} conexiones van con un puente de alambre (línea de rayas). Mové componentes para evitarlo.")
    return {"ancho": ancho, "alto": alto, "pos": pos, "pads": pads, "pistas": pistas, "puentes": puentes, "revision": revision}


# ---------- fabricación ----------
def _gerber(aperturas, cuerpo, funcion):
    n = lambda v: str(round(v * 1_000_000))
    lineas = ["%TF.GenerationSoftware,Antenero*%", f"%TF.FileFunction,{funcion}*%", "%FSLAX46Y46*%", "%MOMM*%"]
    lineas += [f"%ADD{10 + i}C,{d:.3f}*%" for i, d in enumerate(aperturas)] + ["G01*"]
    for ap, puntos in cuerpo:
        lineas.append(f"D{10 + ap}*")
        if len(puntos) == 1:
            lineas.append(f"X{n(puntos[0][0])}Y{n(puntos[0][1])}D03*")
        else:
            lineas.append(f"X{n(puntos[0][0])}Y{n(puntos[0][1])}D02*")
            lineas += [f"X{n(x)}Y{n(y)}D01*" for x, y in puntos[1:]]
    return "\n".join(lineas + ["M02*", ""])


def _rect(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)]


def _agujero(tipo):
    return 1.3 if tipo in ("entrada", "salida") else 0.8 if tipo in ("ci8", "ci14", "tran", "led", "res", "cap", "diodo") else 1.0


def _kicad(circ, t, tipos):
    q = lambda s: json.dumps(str(s))
    redes = sorted({p["nodo"] for p in t["pads"]})
    num = {r: i + 1 for i, r in enumerate(redes)}
    nombre = lambda r: "GND" if r == 0 else f"N{r}"
    s = ['(kicad_pcb (version 20211014) (generator antenero)', '  (general (thickness 1.6))', '  (paper "A4")',
         '  (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (36 "B.SilkS" user) (37 "F.SilkS" user) (38 "B.Mask" user) (39 "F.Mask" user) (44 "Edge.Cuts" user))', '  (net 0 "")']
    s += [f"  (net {num[r]} {q(nombre(r))})" for r in redes]
    for p in circ["partes"]:
        if p["id"] not in t["pos"]:
            continue
        x, y, _ = t["pos"][p["id"]]
        s.append(f'  (footprint "Antenero:{p["tipo"]}" (layer "F.Cu") (at {x:.3f} {y:.3f})')
        s.append(f'    (fp_text reference {q(p["id"])} (at 0 -3) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))')
        s.append(f'    (fp_text value {q(p["valor"] or tipos[p["tipo"]]["nombre"])} (at 0 3) (layer "F.SilkS") hide (effects (font (size 1 1) (thickness 0.15))))')
        for pad in (a for a in t["pads"] if a["id"] == p["id"]):
            s.append(f'    (pad {q(pad["pata"] + 1)} thru_hole circle (at {pad["x"] - x:.3f} {pad["y"] - y:.3f}) (size 2 2) (drill {_agujero(p["tipo"])}) (layers *.Cu *.Mask) (net {num[pad["nodo"]]} {q(nombre(pad["nodo"]))}))')
        s.append("  )")
    for pista in t["pistas"]:
        for a, b in zip(pista["puntos"], pista["puntos"][1:]):
            s.append(f'  (segment (start {a[0]:.3f} {a[1]:.3f}) (end {b[0]:.3f} {b[1]:.3f}) (width {ANCHO_PISTA}) (layer "B.Cu") (net {num.get(pista["red"], 0)}))')
    borde = _rect(0, 0, t["ancho"], t["alto"])
    s += [f'  (gr_line (start {a[0]} {a[1]}) (end {b[0]} {b[1]}) (layer "Edge.Cuts") (width 0.1))' for a, b in zip(borde, borde[1:])]
    return "\n".join(s + [")", ""])


def archivos(circ, propios=()):
    """[(nombre de archivo, para qué es, contenido)] listos para mandar a una fábrica o abrir en KiCad."""
    tipos = _tipos(propios)
    t = trazar(circ, propios)
    base = "".join(c for c in circ.get("nombre", "placa").lower().replace(" ", "-") if c.isascii() and (c.isalnum() or c == "-"))[:30] or "placa"
    y = lambda v: t["alto"] - v  # en Gerber el eje Y va hacia arriba
    xy = lambda pts: [(a, y(b)) for a, b in pts]
    cobre = _gerber([ANCHO_PISTA, 2.0], [(0, xy(p["puntos"])) for p in t["pistas"]] + [(1, xy([(p["x"], p["y"])])) for p in t["pads"]], "Copper,L2,Bot")
    mascara = _gerber([2.2], [(0, xy([(p["x"], p["y"])])) for p in t["pads"]], "Soldermask,Bot")
    texto = []
    for p in circ["partes"]:
        if p["id"] in t["pos"]:
            px, py, g = t["pos"][p["id"]]
            w, h = tipos[p["tipo"]]["cuerpo"]
            if g in (90, 270):
                w, h = h, w
            texto.append((0, xy(_rect(px - w / 2, py - h / 2, w, h))))
    plano = _gerber([0.15], texto, "Legend,Top")
    borde = _gerber([0.1], [(0, _rect(0, 0, t["ancho"], t["alto"]))], "Profile,NP")
    mechas = {}
    for p in t["pads"]:
        tipo = next(q for q in circ["partes"] if q["id"] == p["id"])["tipo"]
        mechas.setdefault(_agujero(tipo), []).append(p)
    taladro = ["M48", "METRIC,TZ"] + [f"T{i}C{d:.2f}" for i, d in enumerate(sorted(mechas), 1)] + ["%", "G90", "G05"]
    for i, d in enumerate(sorted(mechas), 1):
        taladro += [f"T{i}"] + [f"X{p['x']:.3f}Y{y(p['y']):.3f}" for p in mechas[d]]
    lista = [("cobre.gbr", "Cobre (cara de abajo)", cobre), ("mascara.gbr", "Máscara de soldadura", mascara), ("texto.gbr", "Contorno de componentes", plano),
             ("borde.gbr", "Borde de la placa", borde), ("agujeros.drl", "Perforaciones", "\n".join(taladro + ["M30", ""])), (".kicad_pcb", "Para abrir en KiCad", _kicad(circ, t, tipos))]
    return t, [(base + (n if n.startswith(".") else "-" + n), que, contenido) for n, que, contenido in lista]


def zip_de(circ, propios=()):
    _, lista = archivos(circ, propios)
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w", zipfile.ZIP_DEFLATED) as z:
        for nombre, _, contenido in lista:
            z.writestr(nombre, contenido)
    return memoria.getvalue()
