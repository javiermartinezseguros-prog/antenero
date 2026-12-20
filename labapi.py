"""Pedidos de la pantalla para el Laboratorio y el Cuaderno. Todo lo que se guarda tiene tope."""
import base64
from collections import Counter

import circuitos
import equipo
import placa
import radio

MAX_PROYECTOS, MAX_PROPIOS, MAX_INVENTARIO, MAX_CONTACTOS = 100, 50, 500, 20000


class Lab:
    def __init__(self, leer, guardar):
        self.leer, self.guardar = leer, guardar

    # ---------- circuitos ----------
    def _propios(self):
        return self.leer("propios.json", [])

    def _circuito(self, d):
        return circuitos.limpiar(d.get("circuito") or {}, self._propios())

    def lab_inicio(self, d):
        return {"tipos": circuitos.TIPOS | {p["clave"]: p for p in self._propios()}, "listos": circuitos.LISTOS, "proyectos": self.leer("proyectos.json", []),
                "borrador": self.leer("lab_borrador.json", {}), "inventario": self.leer("inventario.json", []), "nucleos": radio.NUCLEOS, "coaxiales": list(radio.COAXIALES)}

    def lab_borrador(self, d):
        self.guardar("lab_borrador.json", self._circuito(d))
        return {}

    def lab_simular(self, d):
        return circuitos.simular(self._circuito(d), self._propios(), 201)

    def lab_netlist(self, d):
        return circuitos.netlist(self._circuito(d), self._propios())

    def lab_placa(self, d):
        c = self._circuito(d)
        if d.get("acomodar"):
            c.pop("placa", None)
        return placa.trazar(c, self._propios())

    def lab_fabricar(self, d):
        c = self._circuito(d)
        if not c["partes"]:
            raise ValueError("El circuito está vacío.")
        _, lista = placa.archivos(c, self._propios())
        nombre = lista[-1][0].removesuffix(".kicad_pcb")
        return {"archivos": [{"nombre": n, "que": q, "texto": t if n.endswith(".kicad_pcb") else ""} for n, q, t in lista],
                "zip": base64.b64encode(placa.zip_de(c, self._propios())).decode("ascii"), "nombre": nombre + ".zip"}

    def lab_guardar(self, d):
        c = self._circuito(d)
        nombre = str(d.get("nombre", "")).strip()[:60]
        if not nombre:
            raise ValueError("Ponele un nombre al proyecto.")
        lista = [p for p in self.leer("proyectos.json", []) if p.get("nombre") != nombre]
        if len(lista) >= MAX_PROYECTOS:
            raise ValueError(f"Ya tenés {MAX_PROYECTOS} proyectos: quitá alguno.")
        lista.append(c | {"nombre": nombre})
        self.guardar("proyectos.json", lista)
        return {"proyectos": lista}

    def lab_quitar(self, d):
        lista = [p for p in self.leer("proyectos.json", []) if p.get("nombre") != d.get("nombre")]
        self.guardar("proyectos.json", lista)
        return {"proyectos": lista}

    def lab_equipo(self, d):
        return {"equipo": self.leer("equipo.json", {}) or None}

    def lab_equipo_guardar(self, d):
        self.guardar("equipo.json", equipo.limpiar(d.get("equipo")))
        return {}

    def lab_componente(self, d):
        """Crea un componente propio (se dibuja y se monta, no se simula)."""
        nombre = str(d.get("nombre", "")).strip()[:40]
        try:
            patas = int(d.get("patas", 0))
        except (TypeError, ValueError):
            patas = 0
        if not nombre or not 2 <= patas <= 16:
            raise ValueError("Poné un nombre y de 2 a 16 patas.")
        lista = self._propios()
        if len(lista) >= MAX_PROPIOS:
            raise ValueError(f"Ya hay {MAX_PROPIOS} componentes propios.")
        par = patas + patas % 2
        esquema, mm = circuitos._dip(par)
        lista.append(circuitos._c(nombre, "X", "Propios", esquema[:patas], mm[:patas], "", "", (max(6, par * 1.27 + 2), 6), simula=False, info="Componente creado por vos.")
                     | {"clave": f"propio{len(lista) + 1}"})
        self.guardar("propios.json", lista)
        return self.lab_inicio({})

    # ---------- componentes en el cajón ----------
    def lab_inventario(self, d):
        lista = []
        for x in (d.get("lista") or [])[:MAX_INVENTARIO]:
            try:
                tipo, valor, cuanto = str(x["tipo"])[:16], str(x.get("valor", ""))[:16], int(x["cantidad"])
            except (KeyError, TypeError, ValueError):
                raise ValueError("Hay un renglón mal cargado.") from None
            if tipo not in circuitos.TIPOS or not 0 <= cuanto <= 100000:
                raise ValueError("Hay un renglón mal cargado.")
            lista.append({"tipo": tipo, "valor": valor, "cantidad": cuanto})
        self.guardar("inventario.json", lista)
        return {"inventario": lista}

    def lab_puedo(self, d):
        """Qué circuitos (listos y guardados) se pueden armar con lo que hay."""
        def clave(tipo, valor):
            try:
                return tipo, round(circuitos.numero(valor), 15)
            except ValueError:
                return tipo, valor.strip().lower()
        hay = Counter()
        for x in self.leer("inventario.json", []):
            hay[clave(x["tipo"], x["valor"])] += x["cantidad"]
        res = []
        for c in [*circuitos.LISTOS.values(), *self.leer("proyectos.json", [])]:
            pide = Counter(clave(p["tipo"], p["valor"]) for p in c["partes"] if p["tipo"] not in ("masa", "llave"))
            texto = {clave(p["tipo"], p["valor"]): p["valor"] for p in c["partes"]}
            falta = [{"tipo": k[0], "valor": texto[k], "cantidad": n - hay[k]} for k, n in pide.items() if n > hay[k]]
            res.append({"nombre": c["nombre"], "falta": falta})
        return {"circuitos": sorted(res, key=lambda r: len(r["falta"]))}

    # ---------- cuentas ----------
    def lab_bobina(self, d):
        return radio.bobina_aire(d) if d.get("clase") != "toroide" else radio.toroide(d)

    def lab_transmitir(self, d):
        return radio.transmitir(d)

    def lab_recibir(self, d):
        return radio.recibir(d)

    def lab_medicion(self, d):
        return radio.analizar(d)

    # ---------- cuaderno ----------
    def cuaderno(self, d):
        return {"contactos": self.leer("cuaderno.json", [])}

    def _poner(self, lista):
        lista.sort(key=lambda c: (c["fecha"], c["hora"]))
        if len(lista) > MAX_CONTACTOS:
            raise ValueError(f"El cuaderno llega hasta {MAX_CONTACTOS} contactos: exportalo y empezá otro.")
        self.guardar("cuaderno.json", lista)
        return {"contactos": lista}

    def cuaderno_guardar(self, d):
        c = radio.contacto(d.get("contacto") or {})
        lista = self.leer("cuaderno.json", [])
        i = d.get("indice")
        if isinstance(i, int) and 0 <= i < len(lista):
            lista[i] = c
        else:
            lista.append(c)
        return self._poner(lista)

    def cuaderno_quitar(self, d):
        lista = self.leer("cuaderno.json", [])
        i = d.get("indice")
        if isinstance(i, int) and 0 <= i < len(lista):
            del lista[i]
        return self._poner(lista)

    def cuaderno_adif(self, d):
        return {"texto": radio.a_adif(self.leer("cuaderno.json", []))}

    def cuaderno_importar(self, d):
        nuevos, malos = radio.de_adif(d.get("archivo", ""))
        if not nuevos:
            raise ValueError("No encontré contactos en ese archivo ADIF.")
        lista = self.leer("cuaderno.json", [])
        ya = {(c["senal"], c["fecha"], c["hora"], c["banda"]) for c in lista}
        sumados = [c for c in nuevos if (c["senal"], c["fecha"], c["hora"], c["banda"]) not in ya]
        return self._poner(lista + sumados) | {"sumados": len(sumados), "repetidos": len(nuevos) - len(sumados), "malos": malos}
