"""El equipo ensamblado en la caja: se comprueba lo que se va a guardar."""
import math

MAX_PIEZAS, MAX_CABLES, MAX_PARTES_PLACA = 40, 80, 60
MANDOS = {"interruptor", "pulsador", "perilla", "led", "so239", "bnc", "sma", "audio", "alim", "parlante", "lcd", "medidor"}
PAREDES = {"frente", "atras", "izq", "der"}


def _n(v, minimo=-50, maximo=600):
    v = float(v)
    if not math.isfinite(v):
        raise ValueError
    return round(max(minimo, min(maximo, v)), 2)


def limpiar(e):
    try:
        caja = {k: _n(e["caja"][k], 25, 500) for k in ("ancho", "fondo", "alto")}
        piezas, cables, ids = e["piezas"], e["cables"], set()
        if len(piezas) > MAX_PIEZAS or len(cables) > MAX_CABLES:
            raise ValueError
        limpias = []
        for p in piezas:
            i, tipo = str(p["id"])[:8], p["tipo"]
            if i in ids or not i.isalnum():
                raise ValueError
            ids.add(i)
            q = {"id": i, "tipo": tipo}
            if tipo in MANDOS:
                if p["pared"] not in PAREDES:
                    raise ValueError
                q |= {"pared": p["pared"], "u": _n(p["u"]), "z": _n(p["z"])}
                if "d" in p:
                    q["d"] = _n(p["d"], 2, 60)
                if p.get("abierto"):
                    q["abierto"] = True
            elif tipo in ("placa", "bateria"):
                q |= {"x": _n(p["x"]), "y": _n(p["y"])}
                if tipo == "placa":
                    if len(p["partes"]) > MAX_PARTES_PLACA:
                        raise ValueError
                    q |= {"nombre": str(p["nombre"])[:60], "ancho": _n(p["ancho"], 10, 500), "alto": _n(p["alto"], 10, 500),
                          "partes": [{"tipo": str(c["tipo"])[:12], "valor": str(c["valor"])[:16], "x": _n(c["x"]), "y": _n(c["y"]), "giro": int(c["giro"]) % 360} for c in p["partes"]]}
            else:
                raise ValueError
            limpias.append(q)
        unidos = [{"de": c["de"], "a": c["a"], "tipo": c["tipo"]} for c in cables if c["de"] in ids and c["a"] in ids and c["tipo"] in ("alim", "rf", "mando", "masa")]
        return {"nombre": str(e.get("nombre", "Mi equipo"))[:60], "caja": caja, "piezas": limpias, "cables": unidos}
    except (KeyError, TypeError, ValueError, AttributeError):
        raise ValueError("El equipo tiene un dato mal cargado.") from None
