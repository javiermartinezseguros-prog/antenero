"""Catálogo y modelos. Cada modelo dice qué medidas se pueden cambiar y con qué forma (formas.py) se arma.
`fidelidad`: «autor» = medidas publicadas por quien la diseñó · «formula» = medidas calculadas por Antenero con la fórmula usual.
`nota` = lo que NEC2 no puede representar de esa antena. `sin_roe` = por qué la ROE calculada no sirve (falta el adaptador en el modelo).
Fuentes en maqueta/FUENTES.md; textos y dibujos son propios."""


def banda(nombre, desde, hasta, centro=None):
    return {"nombre": nombre, "desde": desde, "hasta": hasta, "centro": centro or round((desde + hasta) / 2, 3)}


DOS = banda("2 m", 144.0, 146.0)
SETENTA = banda("70 cm", 430.0, 440.0)
HF = {"80": banda("80 m", 3.5, 3.8), "40": banda("40 m", 6.9, 7.3, 7.1), "30": banda("30 m", 10.1, 10.15), "20": banda("20 m", 14.0, 14.35),
      "17": banda("17 m", 18.068, 18.168), "15": banda("15 m", 21.0, 21.45), "12": banda("12 m", 24.89, 24.99), "10": banda("10 m", 28.0, 29.0),
      "6": banda("6 m", 50.0, 52.0)}
BANDAS = HF | {"2": DOS, "70": SETENTA}

MODELOS = {}


def _param(ident, fila, valor, columna="Medida", unidad="mm"):
    posicion = columna == "Posición"
    return {"id": ident, "fila": fila, "columna": columna, "valor": valor, "unidad": unidad,
            "min": 0 if posicion else round(valor * 0.4, 1), "max": max(6000, round(valor * 2.5)) if posicion else round(valor * 2.5, 1)}


def modelo(ident, tipo, nombre, autor, bandas, params, diametro, fidelidad="autor", **extra):
    MODELOS[ident] = {"tipo": tipo, "nombre": nombre, "autor": autor, "bandas": bandas, "params": params, "diametro": diametro,
                      "fidelidad": fidelidad, **extra}
    return ident


def _medidas(*filas):
    return [_param(*f) for f in filas]


def yagi(ident, nombre, autor, diametro, bandas, excitado, elementos, **extra):
    """elementos = [(nombre, largo, posición)]; `excitado` = índice (o lista, uno por banda) del alimentado."""
    params = []
    for i, (n, largo, pos) in enumerate(elementos):
        params += [_param(f"l{i}", n, largo, "Largo"), _param(f"p{i}", n, pos, "Posición")]
    alimentados = excitado if isinstance(excitado, list) else [excitado]
    return modelo(ident, "yagi", nombre, autor, bandas, params, diametro, n=len(elementos), alimentados=alimentados, montaje=True, **extra)


# ---------- Yagis y direccionales de VHF / UHF ----------
R2, R7, D2m, D7, EXC = "Reflector 2 m", "Reflector 70 cm", "Director {} 2 m", "Director {} 70 cm", "Excitado"

yagi("yagi23", "Yagi bibanda 2+3", "DK7ZB", 6, [DOS, SETENTA], 2,
     [(R2, 1022, 0), (R7, 320, 230), (EXC, 939, 370), (D7.format(1), 323, 399), (D7.format(2), 297, 500)])
yagi("yagi45", "Yagi bibanda 4+5", "DK7ZB", 3.2, [DOS, banda("70 cm", 430.0, 434.0)], 2,
     [(R2, 1022, 0), (R7, 329, 110), (EXC, 977, 260), (D7.format(1), 322, 300), (D7.format(2), 320, 440), (D2m.format(1), 935, 470),
      (D7.format(3), 285, 750), (D7.format(4), 297, 965), (D2m.format(2), 915, 985)], diametro_excitado=4)
yagi("yagi58", "Yagi bibanda 5+8", "DK7ZB", 3.2, [DOS, banda("70 cm", 430.0, 434.0)], 2,
     [(R2, 1035, 0), (R7, 326, 160), (EXC, 995, 280), (D7.format(1), 329, 304), (D7.format(2), 320, 405), (D2m.format(1), 954, 430),
      (D7.format(3), 292, 550), (D7.format(4), 280, 800), (D2m.format(2), 944, 950), (D7.format(5), 310, 980), (D7.format(6), 284, 1160),
      (D7.format(7), 299, 1450), (D2m.format(3), 929, 1480)], diametro_excitado=4)
yagi("yagimano", "Yagi bibanda de mano", "SQ5CBA", 6, [DOS, SETENTA], [5, 2],
     [(R2, 1009, 0), (R7, 346, 39), ("Excitado 70 cm", 326, 144), (D7.format(1), 305, 228), (D7.format(2), 298, 381), ("Excitado 2 m", 969, 408),
      (D7.format(3), 294, 615), (D2m.format(1), 878, 761), (D7.format(4), 284, 798)], cruzados=[1, 2, 3, 4, 6, 8], diametro_cruzados=4,
     nota="Los dos juegos van cruzados (uno horizontal y otro vertical) y cada banda tiene su propio cable.")
yagi("yagi5_2m", "Yagi 5 elementos 2 m", "SQ5CBA", 8, [DOS], 1,
     [("Reflector", 1018, 0), (EXC, 992, 336), ("Director 1", 931, 573), ("Director 2", 924, 1083), ("Director 3", 886, 1601)])
yagi("yagi7_70", "Yagi 7 elementos 70 cm", "SQ5CBA", 6, [SETENTA], 1,
     [("Reflector", 342, 0), (EXC, 328, 81), ("Director 1", 303, 127), ("Director 2", 297, 274), ("Director 3", 289, 476),
      ("Director 4", 289, 704), ("Director 5", 283, 900)])
yagi("cinta3", "Yagi de cinta métrica 3 elementos", "WB2HOL", 12.7, [DOS], 1,
     [("Reflector", 1051, 0), (EXC, 914, 203), ("Director", 892, 521)],
     nota="La cinta se representa como una varilla de 12,7 mm.", sin_roe="lleva una horquilla de alambre en la alimentación que no está en el modelo")


def pulgadas(*v):
    return [round(x * 25.4) for x in v]


def economica(ident, nombre, bandas, de, ancho, posicion_de, largos, posiciones, diametro, grueso_de):
    nombres = ["Reflector"] + [f"Director {i}" for i in range(1, len(largos))]
    params = [_param("de", EXC, round(de * 25.4), "Largo"), _param("pde", EXC, round(posicion_de * 25.4), "Posición")]
    for i, (n, largo, pos) in enumerate(zip(nombres, pulgadas(*largos), pulgadas(*posiciones))):
        params += [_param(f"l{i}", n, largo, "Largo"), _param(f"p{i}", n, pos, "Posición")]
    return modelo(ident, "yagi_j", nombre, "WA5VJB", bandas, params, diametro, n=len(largos), ancho_j=ancho * 25.4, diametro_excitado=grueso_de,
                  montaje=True, nota="El excitado doblado en J se representa con la forma del dibujo del autor; el punto exacto del coaxial puede variar.")


BAJO2 = [banda("2 m", 144.0, 146.0, 144.2)]
economica("eco2_3", "Yagi económica 2 m, 3 elementos", BAJO2, 38.5, 1, 8.5, [41, 37], [0, 20], 4.8, 3.2)
economica("eco2_4", "Yagi económica 2 m, 4 elementos", BAJO2, 38.5, 1, 8.5, [41, 37.5, 33], [0, 19.25, 40.5], 4.8, 3.2)
economica("eco2_6", "Yagi económica 2 m, 6 elementos", BAJO2, 38.5, 1, 7.5, [40.5, 37.5, 36.5, 36.5, 32.75], [0, 16.5, 34, 52, 70], 4.8, 3.2)
BAJO70 = [banda("70 cm", 430.0, 440.0, 432.0)]
economica("eco70_6", "Yagi económica 70 cm, 6 elementos", BAJO70, 13, 0.5, 2.5, [13.5, 12.5, 12, 12, 11], [0, 5.5, 11.25, 17.5, 24], 3.2, 2.6)
economica("eco70_8", "Yagi económica 70 cm, 8 elementos", BAJO70, 13, 0.5, 2.5, [13.5, 12.5, 12, 12, 12, 12, 11.25],
          [0, 5.5, 11.25, 17.5, 24, 30.75, 38], 3.2, 2.6)
economica("eco70_11", "Yagi económica 70 cm, 11 elementos", BAJO70, 13, 0.5, 2.5, [13.5, 12.5, 12, 12, 12, 12, 12, 11.75, 11.75, 11],
          [0, 5.5, 11.25, 17.5, 24, 30.75, 38, 45.5, 53, 59.5], 3.2, 2.6)

modelo("moxon2", "moxon2", "Moxon bibanda compacta", "DK7ZB", [DOS, SETENTA],
       _medidas(("a", "Ancho 2 m", 745), ("b", "Puntas del excitado", 95), ("d", "Puntas del reflector", 138), ("pe", "Posición del excitado", 280),
                ("r7", "Reflector 70 cm", 315), ("pr7", "Posición reflector 70 cm", 120), ("m7", "Manga 70 cm", 313), ("pm", "Posición de la manga", 302)),
       4, montaje=True)
modelo("hb9cv", "hb9cv", "HB9CV 2 m", "DK7ZB (fórmulas)", [DOS],
       _medidas(("r", "Reflector", 1034), ("f", "Excitado delantero", 959), ("s", "Separación", 258)), 6, z_linea=75, montaje=True,
       nota="Las líneas de fase se representan ideales y en el centro de los elementos.", sin_roe="el capacitor de ajuste y la toma corrida no están en el modelo")
modelo("quagi", "quagi", "Quagi 6 elementos 2 m", "colección LU9JZX", [DOS],
       _medidas(("r", "Lado del cuadro reflector", 549), ("e", "Lado del cuadro excitado", 521), ("pe", "Posición del excitado", 533),
                ("l0", "Director 1", 913), ("p0", "Posición director 1", 933), ("l1", "Director 2", 908), ("p1", "Posición director 2", 1771),
                ("l2", "Director 3", 903), ("p2", "Posición director 3", 2216), ("l3", "Director 4", 899), ("p3", "Posición director 4", 2879)),
       3.2, montaje=True)

# ---------- omnidireccionales de VHF / UHF ----------
modelo("flower2", "flowerpot", "Flowerpot 2 m", "VK2ZOI", [DOS], _medidas(("arriba", "Elemento de arriba", 457), ("abajo", "Hasta la bobina", 447)), 3,
       nota="La bobina de coaxial se supone perfecta: el modelo es un dipolo.", sin_roe="el plástico del coaxial y la bobina cambian la resonancia y el modelo no los incluye")
modelo("flower2_70", "flowerpot", "Flowerpot bibanda", "VK2ZOI", [DOS, SETENTA],
       _medidas(("arriba", "Elemento de arriba", 457), ("abajo", "Hasta la bobina", 447), ("manga", "Manga de aluminio", 235),
                ("pmanga", "De la bobina a la manga", 324)), 3,
       nota="NEC2 no puede modelar la manga que envuelve el caño: en 70 cm el resultado es solo orientativo.",
       sin_roe="la manga y la bobina de coaxial no se pueden representar")


def jp(ident, nombre, autor, bandas, l1, l2, s, t, diametro, fidelidad="autor", ranura=None, **extra):
    filas = [("l1", "Vara larga", l1), ("l2", "Vara corta", l2), ("s", "Separación entre varas", s), ("t", "Altura de la toma", t)]
    if ranura:
        filas.append(("ranura", "Ranura", ranura))
    return modelo(ident, "jpole", nombre, autor, bandas, _medidas(*filas), diametro, fidelidad, tramos=60, **extra)


jp("jpole_cobre2", "J-pole de caño de cobre 2 m", "SQ5CBA", [DOS], 1471, 500, 50, 50, 15, nota="La altura de la toma la ajustó Antenero en simulación.")
jp("jpole_cobre70", "J-pole de caño de cobre 70 cm", "SQ5CBA (escalada)", [SETENTA], 490, 165, 25, 20, 10, "formula")
jp("jpole_cinta", "J-pole bibanda de cinta", "WB6IQN", [DOS, SETENTA], 1245, 419, 8, 32, 1, vf=0.8,
   nota="El plástico de la cinta se representa alargando las medidas un 25 %; el tramo de coaxial de 70 cm no está en el modelo.",
   sin_roe="la adaptación depende del plástico y del coaxial, que el modelo solo aproxima")
jp("slimjim", "Slim Jim 2 m", "fórmula", [DOS], 1500, 490, 45, 60, 6, "formula", ranura=25, slim=True)
modelo("dipduo", "dipolo_manga", "Dipolo vertical bibanda", "DK7ZB", [DOS, SETENTA],
       _medidas(("l", "Dipolo 2 m", 936), ("pd", "Distancia del dipolo al mástil", 280), ("m7", "Manga 70 cm", 316), ("pm", "Distancia de la manga", 307)),
       10, nota="El mástil se representa como un caño de 40 mm y 2 m.")
modelo("dipduo_r", "dipolo_manga", "Dipolo vertical bibanda con reflector", "DK7ZB", [DOS, SETENTA],
       _medidas(("l", "Dipolo 2 m", 936), ("pd", "Distancia del dipolo al mástil", 280), ("m7", "Manga 70 cm", 313), ("pm", "Distancia de la manga", 309),
                ("r7", "Reflector 70 cm", 324), ("pr7", "Distancia del reflector", 150)), 10, nota="El mástil se representa como un caño de 40 mm y 2 m.")
modelo("vbobina", "vertical_bobina", "Vertical bibanda con bobina", "colección LU9JZX", [DOS, SETENTA],
       _medidas(("abajo", "Varilla de abajo (UHF)", 490), ("arriba", "Varilla de arriba (VHF)", 970), ("r", "Radiales (4)", 500))
       + [_param("uh", "Bobina", 4.8, unidad="µH")], 6,
       nota="La bobina (2,03 m de alambre) se representa como una inductancia; la real se comporta distinto en estas bandas.",
       sin_roe="la bobina no se puede representar con exactitud")
modelo("discono", "discono", "Discono multibanda", "EA4AEB (colección LU9JZX)", [DOS, SETENTA],
       _medidas(("disco", "Diámetro del disco", 364), ("cono", "Varillas del cono", 520)), 6,
       nota="A 2 m el cono está en su límite de tamaño: la ROE alta ahí es propia de estas medidas.")
modelo("colineal", "colineal", "Colineal de caño de cobre 2 m", "colección LU9JZX", [DOS],
       _medidas(("abajo", "Tramo de abajo", 530), ("arriba", "Tramo de arriba", 1040), ("stub", "Largo del stub", 450), ("ais", "Aislador", 50),
                ("r", "Radiales (4)", 520)), 10, sin_roe="el adaptador gamma no está en el modelo")
modelo("turnstile", "turnstile", "Turnstile 2 m", "EA4EOZ", [DOS], _medidas(("l", "Cada dipolo", 974), ("fase", "Coaxial de fase RG-59", 343)), 8, vf=0.66)


def gp(ident, nombre, bandas, v, r, autor="fórmula", fidelidad="formula", diametro=2.4, **extra):
    return modelo(ident, "gp", nombre, autor, bandas, _medidas(("v", "Vertical", v), ("r", "Radiales (4, a 45°)", r)), diametro, fidelidad, **extra)


gp("gp2m", "Ground plane 2 m", [DOS], 491, 475, "K5HEP", "autor")
gp("gp70", "Ground plane 70 cm", [SETENTA], 164, 172)
gp("vert2", "Vertical 1/4 de onda 2 m", [DOS], 492, 516)
gp("vert70", "Vertical 1/4 de onda 70 cm", [SETENTA], 164, 172)
for _b in ("40", "20", "15", "10"):
    _f = HF[_b]["centro"]
    gp(f"vert{_b}", f"Vertical 1/4 de onda {HF[_b]['nombre']}", [HF[_b]], round(71300 / _f), round(75000 / _f), altura=3 if _b == "40" else 5)

# ---------- HF ----------
for _b in ("80", "40", "20", "15", "10", "6"):
    _f = HF[_b]["centro"]
    modelo(f"dipolo{_b}", "dipolo", f"Dipolo {HF[_b]['nombre']}", "fórmula", [HF[_b]], _medidas(("l", "Largo total", round(143000 / _f))), 2, "formula", altura=10)
    modelo(f"vinv{_b}", "dipolo", f"V invertida {HF[_b]['nombre']}", "fórmula", [HF[_b]], _medidas(("l", "Largo total", round(141000 / _f))), 2,
           "formula", altura=12 if _b == "80" else 10, caida=30)
for _b in ("40", "20", "10", "6", "2"):
    _f = BANDAS[_b]["centro"]
    modelo(f"loop{_b}", "cuadro", f"Loop cuadrado {BANDAS[_b]['nombre']}", "fórmula", [BANDAS[_b]], _medidas(("lado", "Lado", round(306000 / _f / 4))),
           2, "formula", altura=10, nota="Su impedancia ronda los 120 Ω: en la práctica lleva adaptador.")
for _b in ("20", "10", "6", "2"):
    _f = BANDAS[_b]["centro"]
    modelo(f"cuadra{_b}", "cuadro", f"Cuadra de 2 elementos {BANDAS[_b]['nombre']}", "fórmula", [BANDAS[_b]],
           _medidas(("lado", "Lado excitado", round(306000 / _f / 4)), ("lado_r", "Lado reflector", round(315000 / _f / 4)),
                    ("sep", "Separación", round(0.17 * 299800 / _f))), 2, "formula", altura=10, montaje=True)
for _b in ("80", "40", "20"):
    _f = HF[_b]["centro"]
    modelo(f"delta{_b}", "delta", f"Delta loop {HF[_b]['nombre']}", "fórmula", [HF[_b]], _medidas(("lado", "Lado", round(306000 / _f / 3))), 2, "formula",
           altura=3, nota="Su impedancia ronda los 110 Ω: en la práctica lleva adaptador.")
for _b, _a, _bb, _d, _e in (("20", 7720, 1195, 1425, 2800), ("17", 6060, 910, 1100, 2200), ("15", 5160, 790, 950, 1870), ("12", 4400, 660, 800, 1600),
                            ("10", 3860, 590, 715, 1400)):
    modelo(f"moxon{_b}", "moxon", f"Moxon de alambre {HF[_b]['nombre']}", "DK7ZB", [HF[_b]],
           _medidas(("a", "Ancho", _a), ("b", "Puntas del excitado", _bb), ("d", "Puntas del reflector", _d), ("e", "Fondo (boom)", _e)), 1, altura=10, montaje=True)
for _ident, _bandas, _nombre in (("abanico40", ("40", "20", "10"), "40/20/10 m"), ("abanico20", ("20", "15", "10"), "20/15/10 m")):
    modelo(_ident, "abanico", f"Dipolos en abanico {_nombre}", "fórmula", [HF[b] for b in _bandas],
           _medidas(*[(f"l{i}", f"Dipolo {HF[b]['nombre']}", round(142000 / HF[b]["centro"])) for i, b in enumerate(_bandas)]), 2, "formula", altura=10)
modelo("windom40", "windom", "Windom 40 m (40/20/10)", "fórmula", [HF["40"], HF["20"], HF["10"]],
       _medidas(("l", "Largo total", 20300)) + [_param("toma", "Alimentación desde una punta", 33, unidad="%")], 2, "formula", altura=10, z0=200,
       nota="La ROE es con un balun 4:1 (200 Ω).")
modelo("windom80", "windom", "Windom 80 m (80/40/20/10)", "fórmula", [HF["80"], HF["40"], HF["20"], HF["10"]],
       _medidas(("l", "Largo total", 40500)) + [_param("toma", "Alimentación desde una punta", 33, unidad="%")], 2, "formula", altura=12, z0=200,
       nota="La ROE es con un balun 4:1 (200 Ω).")
modelo("hilo40", "hilo", "Hilo de media onda 40 m con 49:1", "fórmula", [HF["40"], HF["20"], HF["15"], HF["10"]],
       _medidas(("l", "Largo del hilo", 20100), ("c", "Contrapeso", 2000)), 2, "formula", altura=8, z0=2450,
       nota="La ROE es a través del transformador 49:1 ideal, sin sus pérdidas.")


# Medidas de fórmula ajustadas en simulación para que de fábrica resuenen (mismas unidades que arriba).
AJUSTADAS = {
    "jpole_cobre70": {"l2": 157, "t": 17},
    "slimjim": {"l1": 1512, "l2": 516, "t": 68},
    "gp70": {"v": 156, "r": 169},
    "vert2": {"v": 472, "r": 533},
    "vert70": {"v": 156, "r": 169},
    "vert40": {"v": 10132, "r": 10230},
    "vert20": {"v": 5075, "r": 5226},
    "vert15": {"r": 3517},
    "vert10": {"r": 2530},
    "dipolo80": {"l": 39491},
    "vinv80": {"l": 39088},
    "dipolo40": {"l": 20302},
    "vinv40": {"l": 20333},
    "dipolo20": {"l": 10321},
    "vinv20": {"l": 10317},
    "dipolo15": {"l": 6791},
    "vinv15": {"l": 6776},
    "dipolo10": {"l": 5103},
    "vinv10": {"l": 5046},
    "dipolo6": {"l": 2826},
    "vinv6": {"l": 2751},
    "loop40": {"lado": 10990},
    "loop20": {"lado": 5581},
    "loop10": {"lado": 2784},
    "loop6": {"lado": 1562},
    "loop2": {"lado": 556},
    "cuadra20": {"lado": 5338, "lado_r": 5495, "sep": 2969},
    "cuadra10": {"lado": 2663, "lado_r": 2741, "sep": 1405},
    "cuadra6": {"lado": 1492, "lado_r": 1536, "sep": 779},
    "cuadra2": {"sep": 289},
    "delta80": {"lado": 28361},
    "delta40": {"lado": 14697},
    "delta20": {"lado": 7405},
    "abanico40": {"l0": 20092, "l1": 10603, "l2": 5320},
    "abanico20": {"l0": 10120, "l1": 7107, "l2": 5340},
    "windom40": {"l": 20889},
    "windom80": {"l": 41881},
    "hilo40": {"l": 21105, "c": 2798},
}
for _ident, _cambios in AJUSTADAS.items():
    for _p in MODELOS[_ident]["params"]:
        if _p["id"] in _cambios:
            _v = _cambios[_p["id"]]
            _p.update(valor=_v, min=round(_v * 0.4, 1), max=round(_v * 2.5, 1))


def valores_de_fabrica(m):
    return {p["id"]: p["valor"] for p in m["params"]}


def _a(nombre, bandas, tipo, ganancia, autor, *ids, guia=False, variantes=None):
    v = variantes or [[MODELOS[i]["nombre"], i] for i in ids]
    return {"nombre": nombre, "bandas": bandas, "tipo": tipo, "ganancia": ganancia, "autor": autor, "modelo": v[0][1], "variantes": v,
            "fidelidad": MODELOS[v[0][1]]["fidelidad"], "guia": guia}


def _v(pares):
    return [[t, i] for t, i in pares]


B, D, O, I = "2 m y 70 cm", "Direccional", "Omni", "Bidireccional"
CATALOGO = [
    _a("Yagi bibanda 2+3 elementos", B, D, "6,3 / 8,4", "DK7ZB", "yagi23", guia=True),
    _a("Yagi bibanda 4+5 elementos", B, D, "9,3 / 10,2", "DK7ZB", "yagi45"),
    _a("Yagi bibanda 5+8 elementos", B, D, "10,6 / 11,0", "DK7ZB", "yagi58"),
    _a("Yagi bibanda de mano (satélite)", B, D, "7,8 / 11,7", "SQ5CBA", "yagimano"),
    _a("Moxon bibanda compacta", B, D, "6,1 / 7,5", "DK7ZB", "moxon2"),
    _a("Flowerpot bibanda", B, O, "70 cm: 5,2", "VK2ZOI", "flower2_70", guia=True),
    _a("J-pole bibanda de cinta", B, O, "—", "WB6IQN", "jpole_cinta", guia=True),
    _a("Dipolo vertical bibanda", B, O, "4,8 / 6,8", "DK7ZB", variantes=_v([("Sin reflector", "dipduo"), ("Con reflector 70 cm", "dipduo_r")])),
    _a("Vertical bibanda con bobina", B, O, "—", "colección LU9JZX", "vbobina"),
    _a("Discone multibanda", "2 m, 70 cm y más", O, "—", "colección LU9JZX", "discono"),
    _a("Yagi de cinta métrica 3 elementos", "2 m", D, "—", "WB2HOL", "cinta3", guia=True),
    _a("Yagi económica 3, 4 o 6 elementos", "2 m", D, "—", "WA5VJB", guia=True,
       variantes=_v([("3 elementos", "eco2_3"), ("4 elementos", "eco2_4"), ("6 elementos", "eco2_6")])),
    _a("Yagi 5 elementos", "2 m", D, "10,7", "SQ5CBA", "yagi5_2m"),
    _a("HB9CV 2 elementos", "2 m", D, "6,3", "DK7ZB", "hb9cv"),
    _a("Quagi 6 elementos (cuadra + Yagi)", "2 m", D, "—", "colección LU9JZX", "quagi"),
    _a("Ground plane", "2 m o 70 cm", O, "—", "K5HEP", variantes=_v([("2 m", "gp2m"), ("70 cm (fórmula)", "gp70")]), guia=True),
    _a("Flowerpot", "2 m", O, "—", "VK2ZOI", "flower2", guia=True),
    _a("J-pole de caño de cobre", "2 m o 70 cm", O, "3,1", "SQ5CBA", variantes=_v([("2 m", "jpole_cobre2"), ("70 cm (fórmula)", "jpole_cobre70")]), guia=True),
    _a("Colineal de caño de cobre", "2 m", O, "—", "colección LU9JZX", "colineal"),
    _a("Slim Jim", "2 m", O, "—", "fórmula", "slimjim"),
    _a("Turnstile (satélite)", "2 m", O, "—", "EA4EOZ", "turnstile"),
    _a("Yagi económica 6, 8 u 11 elementos", "70 cm", D, "—", "WA5VJB", guia=True,
       variantes=_v([("6 elementos", "eco70_6"), ("8 elementos", "eco70_8"), ("11 elementos", "eco70_11")])),
    _a("Yagi 7 elementos", "70 cm", D, "12,5", "SQ5CBA", "yagi7_70"),
    _a("Dipolo y V invertida", "HF", I, "—", "fórmula", guia=True,
       variantes=_v([(f"{'Dipolo' if t == 'dipolo' else 'V invertida'} {b} m", f"{t}{b}") for b in ("40", "80", "20", "15", "10", "6") for t in ("dipolo", "vinv")])),
    _a("Vertical 1/4 de onda", "HF, 2 m, 70 cm", O, "—", "fórmula",
       variantes=_v([(f"{n}", f"vert{b}") for n, b in (("2 m", "2"), ("70 cm", "70"), ("10 m", "10"), ("15 m", "15"), ("20 m", "20"), ("40 m", "40"))])),
    _a("Loop y cuadra", "HF, 2 m", I, "—", "fórmula",
       variantes=_v([(f"Loop {BANDAS[b]['nombre']}", f"loop{b}") for b in ("2", "6", "10", "20", "40")]
                    + [(f"Cuadra 2 el. {BANDAS[b]['nombre']}", f"cuadra{b}") for b in ("2", "6", "10", "20")])),
    _a("Delta loop", "HF", I, "—", "fórmula", variantes=_v([(f"{b} m", f"delta{b}") for b in ("40", "80", "20")])),
    _a("Moxon de alambre", "HF: 10 a 20 m", D, "—", "DK7ZB", variantes=_v([(f"{b} m", f"moxon{b}") for b in ("20", "17", "15", "12", "10")])),
    _a("Dipolos en abanico", "HF multibanda", I, "—", "fórmula", variantes=_v([("40/20/10 m", "abanico40"), ("20/15/10 m", "abanico20")])),
    _a("Windom (alimentada fuera del centro)", "HF multibanda", I, "—", "fórmula", variantes=_v([("40 m", "windom40"), ("80 m", "windom80")])),
    _a("Hilo de media onda con 49:1", "HF multibanda", I, "—", "fórmula", "hilo40"),
]
