"""Cuentas de radio: bobinas y toroides, cadena de transmisión y recepción, medición del NanoVNA y cuaderno de estación."""
import math
import re

# AL de catálogo (Amidon / Micrometals), en nH por espira al cuadrado, y diámetro exterior en mm
NUCLEOS = {"T37-2": (4.0, 9.5, "rojo, 2 a 30 MHz"), "T37-6": (3.0, 9.5, "amarillo, 10 a 50 MHz"), "T50-2": (4.9, 12.7, "rojo, 1 a 30 MHz"),
           "T50-6": (4.0, 12.7, "amarillo, 10 a 50 MHz"), "T68-2": (5.7, 17.5, "rojo, 1 a 30 MHz"), "T68-6": (4.7, 17.5, "amarillo, 10 a 50 MHz"),
           "FT37-43": (350, 9.5, "ferrita, choques y baluns de HF"), "FT50-43": (440, 12.7, "ferrita, choques y baluns de HF"), "FT50-61": (68, 12.7, "ferrita, 1 a 50 MHz")}
# pérdida en dB cada 100 m a 10, 50, 146 y 440 MHz (hojas de datos habituales)
COAXIALES = {"RG-174": (11, 21.7, 38, 68), "RG-58": (4.6, 10.8, 19, 35), "RG-8X": (3.6, 8.2, 14.5, 27), "RG-213": (2.0, 4.9, 9.2, 17), "LMR-400": (1.3, 2.9, 5.1, 8.9)}
FRECUENCIAS = (10, 50, 146, 440)


def _n(x, minimo, maximo, que):
    try:
        v = float(str(x).replace(",", "."))
    except (TypeError, ValueError):
        raise ValueError(f"{que}: tiene que ser un número.") from None
    if not minimo <= v <= maximo:
        raise ValueError(f"{que}: va de {minimo:g} a {maximo:g}.")
    return v


def bobina_aire(d):
    """Fórmula de Wheeler. Devuelve las espiras y a qué largo hay que estirarlas."""
    uh = _n(d.get("uh"), 0.01, 500, "Inductancia (µH)")
    interior = _n(d.get("diametro"), 2, 100, "Diámetro interior (mm)")
    alambre = _n(d.get("alambre"), 0.1, 4, "Alambre (mm)")
    medio = (interior + alambre) / 25.4
    for n in range(1, 401):
        minimo = n * alambre / 25.4
        if medio**2 * n**2 / (18 * medio + 40 * minimo) >= uh:
            largo = (medio**2 * n**2 / uh - 18 * medio) / 40
            largo_mm = max(largo, minimo) * 25.4
            return {"espiras": n, "largo": round(largo_mm, 1), "uh": uh, "hilo_cm": round(n * math.pi * (interior + alambre) / 10 + 4), "diametro": interior, "alambre": alambre}
    raise ValueError("Con ese diámetro y alambre harían falta más de 400 espiras: usá un toroide.")


def toroide(d):
    uh = _n(d.get("uh"), 0.01, 100000, "Inductancia (µH)")
    nucleo = d.get("nucleo")
    if nucleo not in NUCLEOS:
        raise ValueError("Elegí el núcleo.")
    alambre = _n(d.get("alambre"), 0.1, 2, "Alambre (mm)")
    al, fuera, uso = NUCLEOS[nucleo]
    n = max(1, round(math.sqrt(uh * 1000 / al)))
    caben = int(math.pi * fuera * 0.55 / (alambre * 1.1))
    return {"espiras": n, "uh": round(n * n * al / 1000, 3), "hilo_cm": round(n * fuera * 1.5 / 10 + 5), "uso": uso, "nucleo": nucleo, "alambre": alambre,
            "aviso": "" if n <= caben else f"Con ese alambre entran unas {caben} espiras: usá uno más fino o un núcleo más grande."}


def perdida(coaxial, metros, mhz):
    if coaxial not in COAXIALES:
        raise ValueError("Ese coaxial no está en la lista.")
    tabla = COAXIALES[coaxial]
    i = max(0, min(len(FRECUENCIAS) - 2, sum(mhz > f for f in FRECUENCIAS) - 1))
    f1, f2 = math.sqrt(FRECUENCIAS[i]), math.sqrt(FRECUENCIAS[i + 1])
    a = tabla[i] + (tabla[i + 1] - tabla[i]) * (math.sqrt(mhz) - f1) / (f2 - f1)
    return max(a, 0) * metros / 100


def _dbm(w):
    return 10 * math.log10(w * 1000)


def transmitir(d):
    w = _n(d.get("potencia"), 0.01, 2000, "Potencia (W)")
    mhz = _n(d.get("mhz"), 1, 1300, "Frecuencia (MHz)")
    metros = _n(d.get("metros"), 0, 500, "Metros de coaxial")
    amp = _n(d.get("amplificador", 0), 0, 30, "Ganancia del amplificador (dB)")
    filtro = _n(d.get("filtro", 0), 0, 20, "Pérdida del filtro (dB)")
    ganancia = _n(d.get("antena", 2.15), -10, 30, "Ganancia de la antena (dBi)")
    coax = d.get("coaxial", "RG-58")
    nivel = _dbm(w)
    pasos = [{"nombre": "Equipo", "detalle": f"{w:g} W", "dbm": nivel}]
    for nombre, detalle, cambio in (("Amplificador", f"+{amp:g} dB", amp), (f"Coaxial {coax}", f"{metros:g} m", -perdida(coax, metros, mhz)), ("Filtro", f"−{filtro:g} dB", -filtro)):
        if cambio or nombre.startswith("Coaxial"):
            nivel += cambio
            pasos.append({"nombre": nombre, "detalle": detalle, "dbm": nivel, "cambio": cambio})
    llega = 10 ** (nivel / 10) / 1000
    pasos.append({"nombre": "Antena", "detalle": f"{ganancia:g} dBi", "dbm": nivel + ganancia, "cambio": ganancia})
    for p in pasos:
        p["w"] = 10 ** (p["dbm"] / 10) / 1000
    mejor = None
    if coax in ("RG-174", "RG-58", "RG-8X") and metros:
        mejor = llega * 10 ** ((perdida(coax, metros, mhz) - perdida("RG-213", metros, mhz)) / 10)
    return {"pasos": pasos, "llega": llega, "pire": pasos[-1]["w"], "perdido": max(0, round(100 * (1 - llega / (w * 10 ** (amp / 10))))), "rg213": mejor}


def recibir(d):
    señal = _n(d.get("senal"), -160, 0, "Señal en la antena (dBm)")
    mhz = _n(d.get("mhz"), 1, 1300, "Frecuencia (MHz)")
    metros = _n(d.get("metros"), 0, 500, "Metros de coaxial")
    pre = _n(d.get("previo", 0), 0, 40, "Ganancia del preamplificador (dB)")
    nf_pre = _n(d.get("ruido_previo", 1), 0.2, 15, "Ruido del preamplificador (dB)")
    nf_rx = _n(d.get("ruido_equipo", 7), 1, 30, "Ruido del receptor (dB)")
    ancho = _n(d.get("ancho", 12.5), 0.05, 200, "Ancho de banda (kHz)")
    coax = d.get("coaxial", "RG-58")
    perdido = perdida(coax, metros, mhz)
    etapas = ([(pre, nf_pre)] if pre else []) + [(-perdido, perdido), (0, nf_rx)]  # el preamplificador va en la antena
    f_total, g_total = 0.0, 1.0
    for i, (g, nf) in enumerate(etapas):
        f = 10 ** (nf / 10)
        f_total += f if i == 0 else (f - 1) / g_total
        g_total *= 10 ** (g / 10)
    nf = 10 * math.log10(f_total)
    ruido = -174 + 10 * math.log10(ancho * 1000) + nf
    margen = señal - ruido
    return {"ruido_total": round(nf, 2), "piso": round(ruido, 1), "snr": round(margen, 1), "llega": round(señal + (pre - perdido), 1), "coaxial_db": round(perdido, 2),
            "juicio": "Se copia bien." if margen >= 20 else "Se copia con ruido." if margen >= 10 else "Apenas se escucha." if margen >= 3 else "No se escucha."}


# ---------- NanoVNA ----------
def leer_s1p(texto):
    """Archivo Touchstone de un puerto: [(MHz, resistencia, reactancia, ROE)]."""
    unidad, formato, z0, datos = 1e9, "MA", 50.0, []
    for linea in str(texto).splitlines():
        linea = linea.split("!")[0].strip()
        if not linea:
            continue
        if linea.startswith("#"):
            p = linea[1:].upper().split()
            unidad = next((v for k, v in (("GHZ", 1e9), ("MHZ", 1e6), ("KHZ", 1e3), ("HZ", 1.0)) if k in p), unidad)
            formato = next((x for x in ("RI", "MA", "DB") if x in p), formato)
            if "R" in p[:-1]:
                z0 = float(p[p.index("R") + 1])
            continue
        try:
            f, a, b = (float(x) for x in linea.split()[:3])
        except ValueError:
            raise ValueError("No es un archivo .s1p que yo entienda.") from None
        if formato == "RI":
            g = complex(a, b)
        else:
            mod = a if formato == "MA" else 10 ** (a / 20)
            g = complex(mod * math.cos(math.radians(b)), mod * math.sin(math.radians(b)))
        m = min(abs(g), 0.999)
        z = z0 * (1 + g) / (1 - g) if abs(1 - g) > 1e-9 else complex(1e6, 0)
        datos.append((f * unidad / 1e6, z.real, z.imag, (1 + m) / (1 - m)))
        if len(datos) > 20000:
            raise ValueError("El archivo tiene demasiados puntos.")
    if len(datos) < 3:
        raise ValueError("No es un archivo .s1p que yo entienda.")
    return sorted(datos)


def analizar(d):
    datos = leer_s1p(d.get("archivo", ""))
    quiero = _n(d.get("mhz"), 0.1, 3000, "Frecuencia que querés (MHz)")
    largo = _n(d.get("largo"), 10, 200000, "Largo actual (mm)")
    fmin, _, _, roe_min = min(datos, key=lambda p: p[3])
    if not datos[0][0] <= quiero <= datos[-1][0]:
        raise ValueError(f"La medición va de {datos[0][0]:g} a {datos[-1][0]:g} MHz y no incluye tu frecuencia.")
    medido = min(datos, key=lambda p: abs(p[0] - quiero))
    nuevo = largo * fmin / quiero
    aviso = ""
    if fmin in (datos[0][0], datos[-1][0]):
        aviso = "La ROE mínima está en el borde de la medición: medí un rango más ancho antes de cortar."
    elif roe_min > 3:
        aviso = "La ROE mínima es alta: antes de cortar revisá soldaduras, conector y alimentación."
    paso = max(1, len(datos) // 400)
    return {"puntos": [[round(p[0], 4), round(min(p[3], 10), 3)] for p in datos[::paso]], "fmin": round(fmin, 3), "roe_min": round(roe_min, 2), "roe": round(medido[3], 2),
            "r": round(medido[1], 1), "x": round(medido[2], 1), "largo": largo, "nuevo": round(nuevo), "quiero": quiero, "aviso": aviso}


# ---------- cuaderno ----------
CAMPOS = ("fecha", "hora", "senal", "banda", "mhz", "modo", "rst_env", "rst_rec", "nota")


def contacto(d):
    c = {k: str(d.get(k, "")).strip()[:200 if k == "nota" else 20] for k in CAMPOS}
    c["senal"], c["modo"] = c["senal"].upper(), c["modo"].upper()
    c["banda"] = re.sub(r"(\d)\s*(c?m)$", r"\1 \2", c["banda"].lower())  # «2M» y «2 m» son lo mismo
    if not re.fullmatch(r"[A-Z0-9/]{3,15}", c["senal"]):
        raise ValueError("Escribí la señal distintiva (letras, números y «/»).")
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", c["fecha"]):
        raise ValueError("Falta la fecha.")
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", c["hora"]):
        raise ValueError("La hora va como 21:05 (UTC).")
    if c["mhz"]:
        c["mhz"] = f"{_n(c['mhz'], 0.1, 3000, 'MHz'):.3f}"
    return c


def a_adif(lista):
    campo = lambda n, v: f"<{n}:{len(v.encode('utf-8'))}>{v}" if v else ""
    filas = ["Antenero\n<ADIF_VER:5>3.1.4<PROGRAMID:8>Antenero<EOH>"]
    for c in lista:
        filas.append("".join([campo("CALL", c["senal"]), campo("QSO_DATE", c["fecha"].replace("-", "")), campo("TIME_ON", c["hora"].replace(":", "")),
                              campo("BAND", c["banda"].replace(" ", "").upper()), campo("FREQ", c["mhz"]), campo("MODE", c["modo"]),
                              campo("RST_SENT", c["rst_env"]), campo("RST_RCVD", c["rst_rec"]), campo("COMMENT", c["nota"])]) + "<EOR>")
    return "\n".join(filas) + "\n"


def de_adif(texto):
    """Lee un ADIF. Devuelve (contactos, cuántos registros se descartaron)."""
    texto = str(texto)
    texto = re.split(r"(?i)<eoh>", texto, maxsplit=1)[-1]
    res, malos = [], 0
    for registro in re.split(r"(?i)<eor>", texto):
        v, i = {}, 0
        for m in re.finditer(r"<([A-Za-z_]+):(\d+)(?::\w)?>", registro):
            v[m[1].upper()] = registro[m.end(): m.end() + int(m[2])].strip()
        if not v:
            continue
        f, h = v.get("QSO_DATE", ""), v.get("TIME_ON", "")
        try:
            res.append(contacto({"senal": v.get("CALL", ""), "fecha": f"{f[:4]}-{f[4:6]}-{f[6:8]}", "hora": f"{h[:2]}:{h[2:4]}", "banda": v.get("BAND", "").lower(),
                                 "mhz": v.get("FREQ", ""), "modo": v.get("MODE", ""), "rst_env": v.get("RST_SENT", ""), "rst_rec": v.get("RST_RCVD", ""), "nota": v.get("COMMENT", "")}))
        except ValueError:
            malos += 1
    return res, malos
