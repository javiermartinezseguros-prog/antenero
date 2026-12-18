"""Cómo se convierte cada antena en alambres para NEC2.

Cada forma recibe (v, m): las medidas en mm y el modelo. Devuelve un dict:
  alambres = [(p1, p2, diámetro_mm)] en metros · alimentacion = función(banda) -> (alambre, fracción del largo)
  lineas = [(alambre1, alambre2, Z0, largo_m)] líneas de fase (Z0 negativo = cruzada) · cargas = [(alambre, fracción, henrios)]
Eje X = hacia adelante, Y = hacia la izquierda, Z = arriba."""
import math


def _r(alambres, alim=0, fraccion=0.5, lineas=(), cargas=()):
    return {"alambres": alambres, "alimentacion": lambda banda: (alim, fraccion), "lineas": list(lineas), "cargas": list(cargas)}


def yagi(v, m):
    d, cruzados = m["diametro"], m.get("cruzados", ())
    alim = m["alimentados"]
    w = []
    for i in range(m["n"]):
        x, a = v[f"p{i}"] / 1000, v[f"l{i}"] / 2000
        grueso = m.get("diametro_excitado", d) if i in alim else d
        if i in cruzados:  # elementos en el plano perpendicular (antenas con un juego por plano)
            w.append(((x, 0, -a), (x, 0, a), m.get("diametro_cruzados", grueso)))
        else:
            w.append(((x, -a, 0), (x, a, 0), grueso))
    for grupo in (cruzados, [i for i in range(m["n"]) if i not in cruzados]):
        posiciones = sorted(v[f"p{i}"] for i in grupo)
        if any(b - a < d * 2 for a, b in zip(posiciones, posiciones[1:])):
            raise ValueError("Hay dos elementos encimados: separá sus posiciones.")
    r = _r(w)
    r["alimentacion"] = lambda banda: (alim[min(banda, len(alim) - 1)], 0.5)
    return r


def yagi_j(v, m):
    """Yagi económica (WA5VJB): el excitado es una varilla doblada en J, alimentada en el doblez del centro."""
    L, ancho, x = v["de"] / 2000, m["ancho_j"] / 1000, v["pde"] / 1000
    d = m["diametro_excitado"]
    w = [((x, -L, 0), (x, 0, 0), d), ((x, 0, 0), (x, L, 0), d), ((x, L, 0), (x + ancho, L, 0), d), ((x + ancho, L, 0), (x + ancho, 0, 0), d),
         ((x + ancho, 0, 0), (x, 0, 0), d)]
    for i in range(m["n"]):
        a, p = v[f"l{i}"] / 2000, v[f"p{i}"] / 1000
        w.append(((p, -a, 0), (p, a, 0), m["diametro"]))
    return _r(w, 4)


def moxon2(v, m):
    """Moxon bibanda DK7ZB: Moxon en 2 m, más reflector y manga (acoplada) para 70 cm."""
    d = m["diametro"]
    A, Bp, Dp = v["a"] / 2000, v["b"] / 1000, v["d"] / 1000
    x, x7, xm, xr = v["pe"] / 1000, v["pr7"] / 1000, v["pm"] / 1000, 0.0
    if x - Bp <= xr + Dp:
        raise ValueError("Las puntas del reflector y del excitado se tocan: separalos más.")
    w = [((x, -A, 0), (x, A, 0), d), ((x - Bp, -A, 0), (x, -A, 0), d), ((x, A, 0), (x - Bp, A, 0), d),
         ((xr, -A, 0), (xr, A, 0), d), ((xr, -A, 0), (xr + Dp, -A, 0), d), ((xr, A, 0), (xr + Dp, A, 0), d),
         ((x7, -v["r7"] / 2000, 0), (x7, v["r7"] / 2000, 0), d), ((xm, -v["m7"] / 2000, 0), (xm, v["m7"] / 2000, 0), d)]
    return _r(w)


def moxon(v, m):
    d = m["diametro"]
    A, B, D, E = v["a"] / 2000, v["b"] / 1000, v["d"] / 1000, v["e"] / 1000
    if E - B <= D:
        raise ValueError("Las puntas se tocan: el largo del boom tiene que ser mayor que las dos puntas juntas.")
    w = [((E, -A, 0), (E, A, 0), d), ((E - B, -A, 0), (E, -A, 0), d), ((E, A, 0), (E - B, A, 0), d),
         ((0, -A, 0), (0, A, 0), d), ((0, -A, 0), (D, -A, 0), d), ((0, A, 0), (D, A, 0), d)]
    return _r(w)


def hb9cv(v, m):
    d, s = m["diametro"], v["s"] / 1000
    w = [((0, -v["r"] / 2000, 0), (0, v["r"] / 2000, 0), d), ((s, -v["f"] / 2000, 0), (s, v["f"] / 2000, 0), d)]
    return _r(w, 1, lineas=[(1, 0, -m["z_linea"], s)])


def turnstile(v, m):
    d, a = m["diametro"], v["l"] / 2000
    w = [((-a, 0, 0), (a, 0, 0), d), ((0, -a, 0.02), (0, a, 0.02), d)]
    return _r(w, 0, lineas=[(0, 1, 75, v["fase"] / 1000 / m["vf"])])


def dipolo_manga(v, m):
    """Dipolo vertical bibanda DK7ZB delante del mástil, con manga para 70 cm (y reflector opcional)."""
    d, xd, xm = m["diametro"], v["pd"] / 1000, v["pm"] / 1000
    w = [((xd, 0, -v["l"] / 2000), (xd, 0, v["l"] / 2000), d), ((xm, 0, -v["m7"] / 2000), (xm, 0, v["m7"] / 2000), d),
         ((-0.02, 0, -1), (-0.02, 0, 1), 40)]
    if "r7" in v:
        w.append(((v["pr7"] / 1000, 0, -v["r7"] / 2000), (v["pr7"] / 1000, 0, v["r7"] / 2000), d))
    return _r(w)


def flowerpot(v, m):
    d, a, b = m["diametro"], v["abajo"] / 1000, v["arriba"] / 1000
    w = [((0, 0, -a), (0, 0, b), d)]
    if "manga" in v:  # el manguito de aluminio, representado como un conductor al lado
        z = -a + v["pmanga"] / 1000
        w.append(((0.016, 0, z), (0.016, 0, z + v["manga"] / 1000), 4))
    return _r(w, 0, a / (a + b))


def jpole(v, m):
    """J-pole (y Slim Jim si el modelo lo dice): vara larga, vara corta, puente abajo y toma del coaxial."""
    d, L1, L2, s, t = m["diametro"], v["l1"] / 1000, v["l2"] / 1000, v["s"] / 1000, v["t"] / 1000
    if m.get("vf"):  # línea con plástico: eléctricamente más larga que lo que mide
        L1, L2, t = L1 / m["vf"], L2 / m["vf"], t / m["vf"]
    if not t < L2 < L1:
        raise ValueError("La toma tiene que estar más abajo que la vara corta, y esta más baja que la larga.")
    w = [((0, 0, t), (s, 0, t), d), ((0, 0, 0), (s, 0, 0), d), ((0, 0, 0), (0, 0, t), d), ((0, 0, t), (0, 0, L1), d),
         ((s, 0, 0), (s, 0, t), d), ((s, 0, t), (s, 0, L2), d)]
    if m.get("slim"):
        fin = L2 + v["ranura"] / 1000
        if fin >= L1:
            raise ValueError("La ranura no entra: acortala o alargá la vara larga.")
        w += [((0, 0, L1), (s, 0, L1), d), ((s, 0, L1), (s, 0, fin), d)]
    return _r(w, 0)


def gp(v, m):
    d, h, r = m["diametro"], v["v"] / 1000, v["r"] / 1000 * math.cos(math.pi / 4)
    w = [((0, 0, 0), (0, 0, h), d)]
    w += [((0, 0, 0), (x * r, y * r, -r), d) for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    return _r(w, 0, 0.0)


def vertical_bobina(v, m):
    d, a, b, r = m["diametro"], v["abajo"] / 1000, v["arriba"] / 1000, v["r"] / 1000
    w = [((0, 0, 0), (0, 0, a), d), ((0, 0, a), (0, 0, a + b), d)]
    w += [((0, 0, 0), (x * r, y * r, 0), d) for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    return _r(w, 0, 0.0, cargas=[(1, 0.0, v["uh"] / 1e6)])


def colineal(v, m):
    d, a, g, b = m["diametro"], v["abajo"] / 1000, v["ais"] / 1000, v["arriba"] / 1000
    s, r = v["stub"] / 1000, v["r"] / 1000
    w = [((0, 0, 0), (0, 0, a), d), ((0, 0, a + g), (0, 0, a + g + b), d),
         ((0, 0, a), (s, 0, a), 3), ((s, 0, a), (s, 0, a + g), 3), ((s, 0, a + g), (0, 0, a + g), 3)]
    w += [((0, 0, 0), (x * r, y * r, 0), d) for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    return _r(w, 0, 0.0)


def discono(v, m):
    d, R, B, h = m["diametro"], v["disco"] / 2000, v["cono"] / 1000, 0.015
    w = [((0, 0, 0), (0, 0, h), d)]
    for k in range(8):
        c, s = math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)
        w.append(((0, 0, h), (R * c, R * s, h), d))
        w.append(((0, 0, 0), (B * 0.5 * c, B * 0.5 * s, -B * math.cos(math.pi / 6)), d))
    return _r(w, 0)


def quagi(v, m):
    """Dos cuadros (reflector y excitado) y directores rectos."""
    w, d = [], m["diametro"]
    for nombre, pos, grueso in (("e", v["pe"], 2.5), ("r", 0, 2.5)):
        x, a = pos / 1000, v[nombre] / 2000
        w += [((x, -a, -a), (x, a, -a), grueso), ((x, a, -a), (x, a, a), grueso), ((x, a, a), (x, -a, a), grueso), ((x, -a, a), (x, -a, -a), grueso)]
    z = -v["e"] / 2000
    for i in range(4):  # los directores van a la altura del centro de los cuadros
        x, a = v[f"p{i}"] / 1000, v[f"l{i}"] / 2000
        w.append(((x, -a, 0), (x, a, 0), d))
    return _r(w, 0) if z else _r(w, 0)


def cuadro(v, m):
    """Loop cuadrado (y cuadra de 2 elementos si hay reflector), alimentado abajo al medio."""
    d, a = m["diametro"], v["lado"] / 2000
    lazo = lambda x, a: [((x, -a, -a), (x, a, -a), d), ((x, a, -a), (x, a, a), d), ((x, a, a), (x, -a, a), d), ((x, -a, a), (x, -a, -a), d)]
    w = lazo(0, a)
    if "lado_r" in v:
        w += lazo(-v["sep"] / 1000, v["lado_r"] / 2000)
    return _r(w, 0)


def delta(v, m):
    d, a = m["diametro"], v["lado"] / 1000
    alto = a * math.sqrt(3) / 2
    w = [((0, -a / 2, 0), (0, a / 2, 0), d), ((0, a / 2, 0), (0, 0, alto), d), ((0, 0, alto), (0, -a / 2, 0), d)]
    return _r(w, 0)


def dipolo(v, m):
    d, a, c = m["diametro"], v["l"] / 2000, math.radians(m.get("caida", 0))
    if not c:
        return _r([((0, -a, 0), (0, a, 0), d)])
    h, z = a * math.cos(c), -a * math.sin(c)  # V invertida: el vértice arriba
    g = 0.05
    return _r([((0, -g, 0), (0, g, 0), d), ((0, g, 0), (0, g + h, z), d), ((0, -g, 0), (0, -g - h, z), d)])


def abanico(v, m):
    d, g = m["diametro"], 0.05
    w = [((0, -g, 0), (0, g, 0), d)]
    for i, (dx, dz) in zip(range(3), ((0, -0.12), (0.22, -0.25), (-0.22, -0.25))):  # las puntas se abren para que no se toquen
        a = v[f"l{i}"] / 2000
        k = math.sqrt(1 - dx * dx - dz * dz)
        for lado in (1, -1):
            w.append(((0, lado * g, 0), (dx * a, lado * (g + k * a), dz * a), d))
    return _r(w)


def windom(v, m):
    d, total, f = m["diametro"], v["l"] / 1000, v["toma"] / 100
    corto = total * f
    return _r([((0, -corto, 0), (0, total - corto, 0), d)], 0, f)


def hilo(v, m):
    """Hilo alimentado en la punta, con un contrapeso corto colgando."""
    d, total, c = m["diametro"], v["l"] / 1000, v["c"] / 1000
    return _r([((0, 0, 0), (0, total, 0), d), ((0, 0, -c), (0, 0, 0), d)], 0, 0.0)
