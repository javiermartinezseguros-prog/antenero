"""Lo que la pantalla puede pedir. Cada método recibe un dict y devuelve otro."""
import json
import os
import shutil
import sys
import threading
from functools import lru_cache
from pathlib import Path

import antenas
import calculo
import dibujo
import guia
import labapi
import motor
import terreno

MAX_MIAS = 200
MAX_ARMADOS = 30
AJUSTES = {"tema": "sistema", "letra": 17, "puntos": 21, "paso": 5}


def carpeta_datos():
    if d := os.environ.get("ANTENERO_DATOS"):
        base = Path(d)
    elif sys.platform == "win32":
        base = Path(os.environ["APPDATA"]) / "Antenero"
    else:
        base = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share") / "Antenero"
    base.mkdir(parents=True, exist_ok=True)
    return base


def _leer(nombre, vacio):
    try:
        d = json.loads((carpeta_datos() / nombre).read_text(encoding="utf-8"))
        return d if isinstance(d, type(vacio)) else vacio
    except (OSError, ValueError):
        return vacio


def _guardar(nombre, datos):
    destino = carpeta_datos() / nombre
    temporal = destino.with_suffix(".tmp")
    temporal.write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding="utf-8")
    temporal.replace(destino)


@lru_cache(maxsize=16)
def _original(ident, altura, puntos, calc):
    m = calculo.adaptar(ident, dict(calc)) if calc else antenas.MODELOS[ident]
    return motor.simular(m, antenas.valores_de_fabrica(m), altura, puntos)


def _modelo(d):
    ident = d.get("modelo")
    if ident not in antenas.MODELOS:
        raise ValueError("Esa antena todavía no se puede simular.")
    if calc := _calc(d):
        return ident, calculo.adaptar(ident, calc)
    return ident, antenas.MODELOS[ident]


def _calc(d):
    """Si el pedido es sobre una antena calculada: con qué rango, ajuste y diámetro."""
    c = d.get("calc")
    return {k: c.get(k) for k in ("desde", "hasta", "ajuste", "diametro")} if isinstance(c, dict) else None


class Api:
    def __init__(self):
        self.candado = threading.Lock()
        self.mapas = terreno.Mapas(carpeta_datos() / "mapas")

    def inicio(self, d):
        return {"catalogo": antenas.CATALOGO, "modelos": antenas.MODELOS, "familias": [f[0] for f in calculo.FAMILIAS], "mias": _leer("mias.json", []), "armados": _leer("armados.json", []), "dibujos": _leer("dibujos.json", []), "borrador": _leer("borrador.json", {}), "ajustes": self._ajustes(), "ubicacion": _leer("ubicacion.json", {})}

    def _ajustes(self):
        return {**AJUSTES, **{k: v for k, v in _leer("ajustes.json", {}).items() if k in AJUSTES}}

    def guardar_ajustes(self, d):
        a = self._ajustes()
        if d.get("tema", a["tema"]) not in ("sistema", "claro", "oscuro"):
            raise ValueError("Tema desconocido.")
        a["tema"] = d.get("tema", a["tema"])
        for clave, minimo, maximo, texto in (("letra", 14, 26, "La letra va de 14 a 26."), ("puntos", 11, 101, "Los puntos del barrido van de 11 a 101."),
                                             ("paso", 1, 10, "El paso va de 1 a 10 mm.")):
            v = d.get(clave, a[clave])
            if not isinstance(v, int) or not minimo <= v <= maximo:
                raise ValueError(texto)
            a[clave] = v
        _guardar("ajustes.json", a)
        return a

    def simular(self, d):
        ident, m = _modelo(d)
        puntos = self._ajustes()["puntos"]
        altura = d.get("altura", m.get("altura", 0))
        mia = motor.simular(m, d.get("valores") or antenas.valores_de_fabrica(m), altura, puntos)
        return {"original": _original(ident, mia["altura"], puntos, tuple(sorted((_calc(d) or {}).items()))), "mia": mia}

    def guardar_mia(self, d):
        ident, m = _modelo(d)
        nombre = str(d.get("nombre", "")).strip()[:60]
        if not nombre:
            raise ValueError("Ponele un nombre a tu antena.")
        valores, altura = motor._validar(m, d.get("valores") or {}, d.get("altura", 0))
        mias = [x for x in _leer("mias.json", []) if x.get("nombre") != nombre]
        if len(mias) >= MAX_MIAS:
            raise ValueError(f"Ya tenés {MAX_MIAS} antenas guardadas: quitá alguna.")
        mias.append({"nombre": nombre, "modelo": ident, "valores": valores, "altura": altura} | ({"calc": c} if (c := _calc(d)) else {}))
        _guardar("mias.json", mias)
        return {"mias": mias}

    def quitar_mia(self, d):
        mias = [x for x in _leer("mias.json", []) if x.get("nombre") != d.get("nombre")]
        _guardar("mias.json", mias)
        return {"mias": mias}

    def calcular(self, d):
        return calculo.calcular(d.get("familia"), d.get("desde"), d.get("hasta"), d.get("diametro"))

    def adaptado(self, d):
        return {"modelo": _modelo(d)[1]}

    def guia(self, d):
        _, m = _modelo(d)
        return guia.guia(m, d.get("valores") or antenas.valores_de_fabrica(m))

    def guardar_armado(self, d):
        """Crea o actualiza (por nombre) una antena en preparación: medidas, pasos hechos y notas."""
        ident, m = _modelo(d)
        nombre = str(d.get("nombre", "")).strip()[:60]
        if not nombre:
            raise ValueError("Ponele un nombre a la antena que estás armando.")
        valores, _ = motor._validar(m, d.get("valores") or {}, 0)
        hechos = sorted({int(i) for i in d.get("hechos", []) if isinstance(i, int) and 0 <= i < 30})
        nuevo = {"nombre": nombre, "modelo": ident, "valores": valores | ({"diametro": x} if (x := (d.get("valores") or {}).get("diametro")) else {}),
                 "hechos": hechos, "notas": str(d.get("notas", ""))[:2000]} | ({"calc": c} if (c := _calc(d)) else {})
        lista = _leer("armados.json", [])
        i = next((k for k, x in enumerate(lista) if x.get("nombre") == nombre), None)
        if i is None:
            if len(lista) >= MAX_ARMADOS:
                raise ValueError(f"Ya tenés {MAX_ARMADOS} antenas en preparación: quitá alguna.")
            lista.append(nuevo)
        else:
            lista[i] = nuevo
        _guardar("armados.json", lista)
        return {"armados": lista}

    def quitar_armado(self, d):
        lista = [x for x in _leer("armados.json", []) if x.get("nombre") != d.get("nombre")]
        _guardar("armados.json", lista)
        return {"armados": lista}

    def simular_dibujo(self, d):
        return dibujo.simular(d, self._ajustes()["puntos"])

    def borrador(self, d):
        """El dibujo en curso, para no perderlo al cerrar."""
        _guardar("borrador.json", dibujo.limpiar(d))
        return {}

    def guardar_dibujo(self, d):
        nombre = str(d.get("nombre", "")).strip()[:60]
        if not nombre:
            raise ValueError("Ponele un nombre a tu dibujo.")
        lista = [x for x in _leer("dibujos.json", []) if x.get("nombre") != nombre]
        if len(lista) >= dibujo.MAX_DIBUJOS:
            raise ValueError(f"Ya tenés {dibujo.MAX_DIBUJOS} dibujos guardados: quitá alguno.")
        lista.append(dibujo.limpiar(d) | {"nombre": nombre})
        _guardar("dibujos.json", lista)
        return {"dibujos": lista}

    def quitar_dibujo(self, d):
        lista = [x for x in _leer("dibujos.json", []) if x.get("nombre") != d.get("nombre")]
        _guardar("dibujos.json", lista)
        return {"dibujos": lista}

    def forma(self, d):
        """Los alambres de una antena del catálogo, para experimentar con ella en el dibujo."""
        _, m = _modelo(d)
        v, _ = motor._validar(m, d.get("valores") or antenas.valores_de_fabrica(m), 0)
        f = motor.armar(m, v)
        altura = _numero_altura(d.get("altura", m.get("altura", 0)))
        al = motor._colocar(f["alambres"], altura)
        i, fraccion = f["alimentacion"](0)
        cargas = {j: (frac * 100, h * 1e6) for j, frac, h in f["cargas"]}
        return {"alambres": [{"a": list(a), "b": list(b), "d": x, "uh": cargas.get(j, (50, 0))[1], "pos": cargas.get(j, (50, 0))[0]} for j, (a, b, x) in enumerate(al)],
                "alim": {"i": i, "pos": fraccion * 100}, "desde": m["bandas"][0]["desde"], "hasta": m["bandas"][0]["hasta"],
                "suelo": "real" if altura else "no", "z0": m.get("z0", 50), "lineas": len(f["lineas"])}

    def localizador(self, d):
        lat, lon = terreno.de_localizador(d.get("texto", ""))
        return {"lat": round(lat, 5), "lon": round(lon, 5)}

    def cobertura(self, d):
        """Señal estimada de la antena elegida (con sus cambios) en el lugar indicado, sobre el relieve real."""
        ident, m = _modelo(d)
        banda = d.get("banda", 0)
        if not isinstance(banda, int) or not 0 <= banda < len(m["bandas"]):
            raise ValueError("Banda desconocida.")
        mhz = m["bandas"][banda]["centro"]
        if mhz < 30:
            raise ValueError("La cobertura es solo para VHF y UHF: en HF la señal viaja rebotando en la ionosfera y este cálculo no sirve.")
        valores = d.get("valores") or antenas.valores_de_fabrica(m)
        esfera = motor.simular(m, valores, 0, 11)["bandas"][banda]["esfera"]
        vertical = bool(m.get("montaje")) and d.get("polarizacion") == "vertical"
        if vertical:  # la antena girada 90° sobre su eje: lo que irradiaba en el plano vertical queda en el horizontal
            ganancias = [esfera[15 - round(_elevacion(a) / 6)][0 if a <= 90 or a > 270 else 30] for a in range(0, 366, 6)]
        else:
            ganancias = esfera[15]
        try:
            lat, lon, radio = float(d["lat"]), float(d["lon"]), float(d.get("radio", 60))
        except (KeyError, TypeError, ValueError):
            raise ValueError("Primero marcá tu ubicación.") from None
        if not (-80 <= lat <= 80 and -180 <= lon <= 180 and 10 <= radio <= 150):
            raise ValueError("La ubicación o el radio están fuera de rango.")
        alturas = terreno.Alturas(self.mapas, 10 if radio <= 60 else 9)
        alturas.precargar(lat, lon, radio)
        r = terreno.cobertura(lat, lon, d.get("altura", 8), d.get("rumbo", 0), d.get("potencia", 10), radio, mhz, ganancias, alturas,
                              d.get("altura_otro", 2), d.get("sensibilidad", terreno.SENSIBILIDAD))
        r["grilla"] = terreno.grilla(lat, lon, radio, alturas)
        r.update(esfera=esfera, vertical=vertical, mhz=mhz)
        _guardar("ubicacion.json", {k: d.get(k) for k in ("lat", "lon", "altura", "rumbo", "potencia", "radio", "altura_otro", "sensibilidad", "polarizacion")})
        self.mapas.podar()
        return r

    def olvidar_ubicacion(self, d):
        """Borra la ubicación guardada y los mapas bajados (que dejan ver la zona)."""
        (carpeta_datos() / "ubicacion.json").unlink(missing_ok=True)
        shutil.rmtree(self.mapas.carpeta, ignore_errors=True)
        return {}


def _numero_altura(x):
    try:
        return min(max(float(x), 0), 100)
    except (TypeError, ValueError):
        return 0


def _elevacion(angulo):
    return angulo if angulo <= 90 else 180 - angulo if angulo <= 270 else angulo - 360


# Los pedidos del Laboratorio y el Cuaderno viven en labapi.py; se declaran en Api porque el servidor solo atiende los de la clase.
def _del_laboratorio(nombre):
    return lambda self, datos: getattr(labapi.Lab(_leer, _guardar), nombre)(datos)


for _n in [n for n in vars(labapi.Lab) if n.startswith(("lab_", "cuaderno"))]:
    setattr(Api, _n, _del_laboratorio(_n))
