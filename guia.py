"""Guía de armado paso a paso: los textos y los datos de cada dibujo, con las medidas de la antena elegida (las dibuja web/guia.js)."""
import motor

BOOM = ("yagi", "yagi_j", "moxon2", "hb9cv", "quagi")
ALAMBRE = ("dipolo", "abanico", "windom", "hilo", "moxon", "cuadro", "delta")
VERTICAL = ("gp", "vertical_bobina", "colineal", "discono")


def _paso(titulo, textos, **dibujo):
    return {"titulo": titulo, "textos": textos, "dibujo": dibujo}


def _mm(v):
    return f"{round(v):,}".replace(",", ".") + " mm"


def piezas(m, v):
    """[(nombre, cantidad, largo en mm, material)] de todo lo que hay que cortar."""
    t, p = m["tipo"], []

    def una(nombre, cantidad, largo, material="varilla"):
        p.append((nombre, cantidad, round(largo), material))

    nombres = {x["id"]: x["fila"] for x in m["params"]}
    if t == "yagi":
        for i in range(m["n"]):
            if i in m["alimentados"]:
                una(f"{nombres[f'l{i}']} (2 mitades)", 2, (v[f"l{i}"] - 10) / 2)
            else:
                una(nombres[f"l{i}"], 1, v[f"l{i}"])
    elif t == "yagi_j":
        una("Excitado (una varilla, se dobla en J)", 1, v["de"] * 1.5 + m["ancho_j"])
        for i in range(m["n"]):
            una(nombres[f"l{i}"], 1, v[f"l{i}"])
    elif t == "moxon2":
        una("Excitado 2 m (2 mitades, dobladas en L)", 2, v["a"] / 2 - 9 + v["b"])
        una("Reflector 2 m (doblado en U)", 1, v["a"] + 2 * v["d"])
        una("Reflector 70 cm", 1, v["r7"])
        una("Manga 70 cm", 1, v["m7"])
    elif t == "moxon":
        una("Irradiante (2 mitades)", 2, v["a"] / 2 + v["b"], "alambre")
        una("Reflector", 1, v["a"] + 2 * v["d"], "alambre")
        una("Separadores entre puntas", 2, v["e"] - v["b"] - v["d"], "soga")
    elif t == "hb9cv":
        una("Reflector", 1, v["r"])
        una("Excitado delantero", 1, v["f"])
        una("Líneas de fase (se cruzan)", 2, v["s"], "alambre")
    elif t == "quagi":
        una("Cuadro excitado (perímetro)", 1, 4 * v["e"], "alambre")
        una("Cuadro reflector (perímetro)", 1, 4 * v["r"], "alambre")
        for i in range(4):
            una(f"Director {i + 1}", 1, v[f"l{i}"])
    elif t == "cuadro":
        una("Cuadro excitado (perímetro)", 1, 4 * v["lado"], "alambre")
        if "lado_r" in v:
            una("Cuadro reflector (perímetro)", 1, 4 * v["lado_r"], "alambre")
    elif t == "delta":
        una("Alambre del triángulo (perímetro)", 1, 3 * v["lado"], "alambre")
    elif t == "dipolo":
        una("Rama", 2, v["l"] / 2, "alambre")
    elif t == "abanico":
        for i in range(3):
            una(f"Rama · {nombres[f'l{i}']}", 2, v[f"l{i}"] / 2, "alambre")
    elif t == "windom":
        corto = v["l"] * v["toma"] / 100
        una("Tramo corto", 1, corto, "alambre")
        una("Tramo largo", 1, v["l"] - corto, "alambre")
    elif t == "hilo":
        una("Hilo irradiante", 1, v["l"], "alambre")
        una("Contrapeso", 1, v["c"], "alambre")
    elif t == "gp":
        una("Vertical", 1, v["v"])
        una("Radiales", 4, v["r"])
    elif t == "vertical_bobina":
        una("Varilla de abajo", 1, v["abajo"])
        una("Varilla de arriba", 1, v["arriba"])
        una("Radiales", 4, v["r"])
        una("Alambre de 1,5 mm para la bobina", 1, 2030, "alambre")
    elif t == "colineal":
        una("Tramo de abajo", 1, v["abajo"])
        una("Tramo de arriba", 1, v["arriba"])
        una("Stub de 3 mm (doblado en U)", 1, 2 * v["stub"] + v["ais"], "alambre")
        una("Radiales", 4, v["r"])
    elif t == "discono":
        una("Varillas del disco", 8, v["disco"] / 2)
        una("Varillas del cono", 8, v["cono"])
    elif t == "jpole":
        if m.get("vf"):
            una("Cinta plana de 300 Ω", 1, v["l1"] + 20, "cinta")
        else:
            una("Vara larga", 1, v["l1"])
            una("Vara corta (dejala 15 mm más larga)", 1, v["l2"] + 15)
            una("Puente de abajo", 1, v["s"])
            if m.get("slim"):
                una("Puente de arriba", 1, v["s"])
                una("Vuelta de arriba hacia abajo", 1, v["l1"] - v["l2"] - v["ranura"])
    elif t == "flowerpot":
        una("Coaxial: tramo a pelar arriba", 1, v["arriba"] + 10, "coaxial")
        una("Coaxial: desde la alimentación hasta la bobina", 1, v["abajo"], "coaxial")
        if "manga" in v:
            una("Manga de aluminio", 1, v["manga"], "lámina")
    elif t == "turnstile":
        una("Brazos de los dipolos", 4, (v["l"] - 10) / 2)
        una("Coaxial RG-59 de 75 Ω (fase)", 1, v["fase"], "coaxial")
    elif t == "dipolo_manga":
        una("Dipolo 2 m (2 mitades)", 2, (v["l"] - 10) / 2)
        una("Manga 70 cm", 1, v["m7"])
        if "r7" in v:
            una("Reflector 70 cm", 1, v["r7"])
    return p


def posiciones(m, v):
    """[(nombre, mm desde la primera marca)] sobre el boom."""
    t = m["tipo"]
    nombres = {x["id"]: x["fila"] for x in m["params"]}
    if t in ("yagi", "yagi_j"):
        r = [(nombres[f"p{i}"], v[f"p{i}"]) for i in range(m["n"])]
        if t == "yagi_j":
            r.append(("Excitado", v["pde"]))
    elif t == "moxon2":
        r = [("Reflector 2 m", 0), ("Reflector 70 cm", v["pr7"]), ("Excitado 2 m", v["pe"]), ("Manga 70 cm", v["pm"])]
    elif t == "hb9cv":
        r = [("Reflector", 0), ("Excitado delantero", v["s"])]
    elif t == "quagi":
        r = [("Cuadro reflector", 0), ("Cuadro excitado", v["pe"])] + [(f"Director {i + 1}", v[f"p{i}"]) for i in range(4)]
    else:
        return []
    return sorted(r, key=lambda x: x[1])


def guia(m, v):
    v, _ = motor._validar(m, v, 0)
    forma = motor.armar(m, v)
    t, corte, pos = m["tipo"], piezas(m, v), posiciones(m, v)
    d = m["diametro"]
    alambres = [[list(a), list(b)] for a, b, _ in forma["alambres"]]
    plano = dict(tipo="plano", alambres=alambres, alimentado=forma["alimentacion"](0)[0])
    centro = m["bandas"][0]["centro"]
    total = lambda material: sum(c * largo for _, c, largo, mat in corte if mat == material)

    materiales = []
    if total("varilla"):
        materiales.append(("varilla", f"Varilla o caño de {d:g} mm".replace(".", ","), f"{total('varilla') / 1000 * 1.1:.1f} m".replace(".", ",")))
    if total("alambre"):
        materiales.append(("alambre", "Alambre de cobre", f"{total('alambre') / 1000 * 1.1:.0f} m" if total("alambre") > 3000 else f"{total('alambre') / 1000 * 1.2:.1f} m".replace(".", ",")))
    if total("cinta"):
        materiales += [("cinta", "Cinta plana de 300 Ω", "1,5 m"), ("tubo", "Caño de PVC de 3/4 de pulgada y 2 tapas", "1,6 m")]
    if pos:
        materiales.append(("boom", "Boom de madera, PVC o aluminio", f"{(max(x for _, x in pos) + 150) / 1000:.2f} m".replace(".", ",")))
    if t in ALAMBRE:
        materiales += [("aislador", "Aisladores (centro y puntas)", "3 o más"), ("soga", "Soga de nylon para tensar", "según el lugar")]
    if t == "flowerpot":
        materiales += [("coaxial", "Coaxial RG-58 de malla (no de lámina)", "5 m o más"), ("tubo", "Caño de PVC de 25 mm y tapa", "1,5 m"),
                       ("soga", "Tanza", "1 m")]
    else:
        materiales.append(("coaxial", "Coaxial de 50 Ω", "hasta la radio"))
    materiales += [("conector", "Conector (PL-259, SMA o el de tu equipo)", "1"), ("soldador", "Soldador, estaño y cinta autofundente", "1")]
    if t == "hilo":
        materiales.append(("bobina", "Transformador 49:1 (comprado o bobinado en un toroide)", "1"))
    if t == "windom":
        materiales.append(("bobina", "Balun 4:1", "1"))
    medir = [("medidor", "Medidor de ROE o NanoVNA", "1"), ("metro", "Cinta métrica y marcador", "1")]

    pasos = [_paso("Juntá los materiales", ["Juntá todo antes de empezar. Las cantidades ya traen algo de margen.",
                                            "Seguridad: nunca armes ni subas una antena cerca de cables de luz. Soldá en un lugar ventilado."],
                   tipo="materiales", lista=materiales + medir)]

    if t == "flowerpot":
        choque = 9 if centro > 100 else 12
        pasos += [
            _paso("Pelá el coaxial", [f"Desde una punta sacá {_mm(v['arriba'] + 10)} de funda y malla (10 mm de más para ajustar). Dejá el aislante interior sin marcar.",
                                      "Atá unos 50 cm de tanza en la punta del vivo."], tipo="pelar", pelado=round(v["arriba"] + 10)),
            _paso("Marcá el caño y el coaxial", [f"Desde donde empieza la funda (el punto de alimentación) medí {_mm(v['abajo'])} hacia abajo y hacé una marca: ahí empieza la bobina.",
                                                 "Perforá dos agujeros de 6 mm separados unos 45 mm, a la altura de esa marca."],
                  tipo="marcar", abajo=round(v["abajo"]), arriba=round(v["arriba"])),
            _paso("Bobiná el choque", [f"Meté el coaxial por adentro del caño, sacalo por el primer agujero y dá {choque} vueltas bien juntas.",
                                       "Entrá por el segundo agujero y sacá el resto por abajo. La marca tiene que quedar justo en el primer agujero.",
                                       "Tensá la tanza desde arriba y trabala en una muesca."], tipo="choque", vueltas=choque, sobre="caño de 25 mm"),
        ]
        if "manga" in v:
            pasos.append(_paso("Colocá la manga de aluminio", [f"Cortá lámina de aluminio de {_mm(v['manga'])} de alto y envolvé el caño.",
                                                               f"El borde de abajo va a {_mm(v['pmanga'])} del final de la bobina. Antes de fijarla definitiva, medí.",
                                                               "Sujetala con termocontraíble o cinta resistente al sol."],
                               tipo="manga", manga=round(v["manga"]), desde=round(v["pmanga"]), total=round(v["abajo"] + v["arriba"])))
    else:
        pasos.append(_paso("Cortá las piezas", [f"Cortá {sum(c for _, c, _, _ in corte)} piezas con estas medidas. Marcá cada una con su nombre.",
                                                "Medí dos veces. Si dudás, dejá unos milímetros de más: se puede recortar, no alargar."],
                           tipo="cortes", piezas=[[n, c, largo] for n, c, largo, _ in corte]))
        if pos:
            pasos.append(_paso("Marcá el boom", ["Hacé una marca a 50 mm de una punta: ese es el cero.",
                                                 "Desde el cero (siempre desde el mismo, no de marca en marca) señalá cada posición.",
                                                 "Perforá derecho: todos los elementos tienen que quedar en el mismo plano, salvo que la antena vaya cruzada."],
                               tipo="regla", marcas=[[n, round(x)] for n, x in pos]))
        if t in BOOM:
            textos = ["Pasá cada elemento por el boom y centralo: tiene que sobresalir lo mismo de cada lado.",
                      "Fijalos con un tornillo, una grampa o pegamento epoxi."]
            if t in ("yagi", "yagi_j", "moxon2"):
                textos.append("El excitado va aislado del boom." if t != "yagi_j" else "Doblá el excitado en J como muestra el plano, antes de montarlo.")
            if m.get("cruzados"):
                textos.append("Los elementos de 70 cm van girados 90° respecto de los de 2 m.")
            if t == "hb9cv":
                textos.append("Uní los dos elementos con las líneas de fase cruzadas, separadas unos 5 mm.")
            pasos.append(_paso("Montá los elementos", textos, tipo="centrar", largo=round(max(largo for _, _, largo, mat in corte if mat == "varilla"))))
        elif t in ALAMBRE:
            pasos.append(_paso("Poné los aisladores", ["Pasá cada punta por un aislador, doblá unos 10 cm sobre sí misma y atala o soldala.",
                                                       "Ese doblez no cuenta en la medida: cortá con ese margen y ajustá después.",
                                                       "De los aisladores de las puntas sale la soga hacia los soportes."], tipo="aislador"))
        elif t in VERTICAL:
            textos = {"gp": ["Soldá los 4 radiales a las 4 esquinas de la brida del conector, y el vertical al vivo (el pin central).", "Doblá los radiales 45° hacia abajo."],
                      "vertical_bobina": ["Bobiná el alambre sobre un caño aislante de 1/2 pulgada, dejando entre espiras el mismo espacio que el grosor del alambre.",
                                          "La bobina une la varilla de abajo con la de arriba. Los 4 radiales van horizontales en la base."],
                      "colineal": ["Armá la base con los 4 radiales horizontales. Sobre ella va el tramo de abajo, aislado de la base.",
                                   "Separá los dos tramos con un aislador y uní sus puntas con el stub en forma de U."],
                      "discono": ["El disco (8 varillas horizontales) va arriba, al vivo. El cono (8 varillas a 30° del mástil) va a la malla.", "Entre el disco y la punta del cono quedan 15 mm."]}[t]
            pasos.append(_paso("Armá la base", textos, tipo="base", radiales=8 if t == "discono" else 4, caidos=t in ("gp", "discono")))
        elif t == "jpole":
            if m.get("vf"):
                pasos.append(_paso("Prepará la cinta", [f"Uní los dos conductores de la cinta abajo. Dejá uno entero y el otro cortado con una muesca a {_mm(v['l2'])} de la unión.",
                                                        "Es la versión bibanda de Ed Fong: seguí su artículo para el tramo de coaxial de 70 cm de la parte superior."], **plano))
            else:
                pasos.append(_paso("Soldá la forma en J", ["Soldá el puente de abajo entre las dos varas, con la separación indicada entre centros.",
                                                           "Las varas tienen que quedar paralelas en todo el largo."] + (["Arriba, la vara larga vuelve hacia abajo y deja una ranura sobre la vara corta."] if m.get("slim") else []), **plano))
        elif t == "turnstile":
            pasos.append(_paso("Armá los dos dipolos cruzados", ["Fijá los 4 brazos a un caño de PVC, a 90° entre sí.", "Un dipolo queda 2 cm más arriba que el otro, sin tocarse."], **plano))
        elif t == "dipolo_manga":
            pasos.append(_paso("Montá sobre el mástil", [f"El dipolo va a {_mm(v['pd'])} del mástil y la manga a {_mm(v['pm'])}, paralelos y centrados a la misma altura.",
                                                         "Usá soportes de plástico: ningún elemento toca el mástil."], **plano))

    pasos.append(_paso("Así tiene que quedar", ["Compará tu armado con este plano. El punto rojo es donde se conecta el coaxial.",
                                                "Revisá las medidas una vez más antes de soldar."], **plano))

    union = ("toma" if t == "jpole" else "base" if t in VERTICAL else "punta" if t == "hilo" else "coaxial" if t == "flowerpot" else "centro")
    if t != "flowerpot":
        textos = {"toma": [f"El vivo va a la vara larga y la malla a la corta, a {_mm(v.get('t', 0))} sobre el puente de abajo.", "Usá abrazaderas mientras ajustás, y recién después soldá."],
                  "base": ["El vivo va al elemento vertical y la malla a los radiales o a la base."],
                  "punta": ["El hilo y el contrapeso van al transformador 49:1; del transformador sale el coaxial."],
                  "centro": ["Vivo a una mitad y malla a la otra, con los cables lo más cortos posible."]}[union]
        if t == "windom":
            textos = [f"El balun 4:1 va a {_mm(v['l'] * v['toma'] / 100)} de la punta del tramo corto."]
        if t == "turnstile":
            textos = [f"Conectá el coaxial de la radio al primer dipolo y uní los dos dipolos con el RG-59 de {_mm(v['fase'])}."]
        if t == "yagi" and len(m["alimentados"]) > 1:
            textos.append("Esta antena lleva un coaxial para cada banda.")
        textos.append("Protegé la unión con cinta autofundente: el agua en el coaxial arruina la antena.")
        pasos.append(_paso("Conectá el coaxial", textos, tipo="union", clase=union))
    if union in ("centro", "toma", "base"):
        vueltas = 5 if centro > 100 else 10
        pasos.append(_paso("Hacé el choque", [f"Pegado a la antena, enrollá {vueltas} vueltas de coaxial" + (" de unos 5 cm de diámetro." if centro > 100 else " de unos 15 cm de diámetro."),
                                              "Sirve para que el cable no irradie y no te cambie la ROE."], tipo="choque", vueltas=vueltas, sobre="el mismo coaxial"))

    pasos.append(_paso("Subila y medí", ["Colocala en su lugar definitivo, o al menos a más de 2 m del suelo y lejos de chapas.",
                                         f"Medí la ROE entre {m['bandas'][0]['desde']:g} y {m['bandas'][0]['hasta']:g} MHz con muy poca potencia o con un NanoVNA.",
                                         "Anotá en qué frecuencia la ROE es más baja."], tipo="medir"))
    que = {"jpole": "la vara corta", "flowerpot": "el elemento de arriba", "gp": "el vertical", "dipolo": "las dos ramas por igual"}.get(t, "el elemento excitado")
    pasos.append(_paso("Ajustá", [f"Si la ROE mínima cae más abajo de tu frecuencia, acortá {que}. Si cae más arriba, alargalo.",
                                  "Cortá de a pocos milímetros (centímetros en HF) y volvé a medir.",
                                  "Con ROE de 1,5 o menos está muy bien. Cuando termines, sellá todo."], tipo="ajuste"))
    return {"centro": centro, "pasos": pasos, "piezas": [[n, c, largo] for n, c, largo, _ in corte]}
