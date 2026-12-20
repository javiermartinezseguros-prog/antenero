"""El servidor local de Antenero: sirve la pantalla (carpeta web/) y recibe lo que ella pide. Solo escucha en esta PC (127.0.0.1) y solo atiende a la ventana que abrió la
app: cada pedido lleva una clave al azar que se genera en cada arranque y el nombre del servidor tiene que ser el nuestro (así ninguna otra página abierta en el navegador
puede usarlo)."""
import json
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from version import VERSION

MAX_CUERPO = 4 * 1024 * 1024  # entran una medición .s1p o un cuaderno ADIF
PARTE = 16 * 1024
ESTATICOS = {"/app.css": "text/css; charset=utf-8", "/app.js": "text/javascript; charset=utf-8", "/tresd.js": "text/javascript; charset=utf-8", "/ubicacion.js": "text/javascript; charset=utf-8", "/calc.js": "text/javascript; charset=utf-8", "/guia.js": "text/javascript; charset=utf-8", "/dibujo.js": "text/javascript; charset=utf-8", "/motor_banco.js": "text/javascript; charset=utf-8", "/banco.js": "text/javascript; charset=utf-8", "/medidor.js": "text/javascript; charset=utf-8", "/caja.js": "text/javascript; charset=utf-8", "/lab.js": "text/javascript; charset=utf-8", "/placa.js": "text/javascript; charset=utf-8", "/taller.js": "text/javascript; charset=utf-8", "/cuaderno.js": "text/javascript; charset=utf-8",
             "/icono.svg": "image/svg+xml"}
CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"


class Servidor(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, api, carpeta_web):
        super().__init__(("127.0.0.1", 0), Manejador)
        self.api, self.web = api, Path(carpeta_web)
        self.clave = secrets.token_hex(16)
        self.cerrar_pedido = threading.Event()
        self.ventanas = {}  # id de cada ventana abierta -> cuándo avisó por última vez
        self.hubo_ventana = False

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):  # la ventana canceló un pedido (p. ej. un cuadro de mapa): no es un error
            super().handle_error(request, client_address)

    @property
    def url(self):
        return f"http://127.0.0.1:{self.server_address[1]}/"

    def avisar(self, id_ventana):
        self.ventanas[id_ventana] = time.monotonic()
        self.hubo_ventana = True

    def irse(self, id_ventana):
        self.ventanas.pop(id_ventana, None)

    def vigilar_ventana(self, sin_aviso=180, gracia=5, espera_inicial=120):
        """Termina cuando no queda ninguna ventana abierta. Cada ventana avisa que está viva cada pocos segundos y avisa también cuando se cierra; una recarga se vuelve
        a anunciar dentro de la gracia. Si una deja de avisar `sin_aviso` segundos se la da por cerrada; si nunca se abrió ninguna en `espera_inicial`, también termina."""
        def correr():
            inicio, vacia_desde = time.monotonic(), None
            while not self.cerrar_pedido.wait(0.5):
                ahora = time.monotonic()
                for i, t in list(self.ventanas.items()):
                    if ahora - t > sin_aviso:
                        self.ventanas.pop(i, None)
                if self.ventanas:
                    vacia_desde = None
                elif self.hubo_ventana:
                    vacia_desde = vacia_desde or ahora
                    if ahora - vacia_desde >= gracia:
                        self.cerrar_pedido.set()
                elif ahora - inicio > espera_inicial:
                    self.cerrar_pedido.set()
        threading.Thread(target=correr, daemon=True).start()


class Manejador(BaseHTTPRequestHandler):
    server_version = "Antenero"
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def responder(self, codigo, cuerpo, tipo="application/json; charset=utf-8"):
        if isinstance(cuerpo, (dict, list)):
            cuerpo = json.dumps(cuerpo, ensure_ascii=False).encode("utf-8")
        elif isinstance(cuerpo, str):
            cuerpo = cuerpo.encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(cuerpo)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        self.end_headers()
        # en partes: en algunas PC (visto con antivirus que revisa las conexiones locales) una respuesta larga mandada de una sola vez se queda trabada
        for i in range(0, len(cuerpo), PARTE):
            self.wfile.write(cuerpo[i:i + PARTE])

    def host_valido(self):
        return self.headers.get("Host", "") == f"127.0.0.1:{self.server.server_address[1]}"

    def clave_valida(self, clave):
        return secrets.compare_digest(str(clave).encode(), self.server.clave.encode())

    def do_GET(self):
        if not self.host_valido():
            return self.responder(403, {"error": "No permitido"})
        url = urlparse(self.path)
        if url.path == "/":
            html = (self.server.web / "index.html").read_text(encoding="utf-8").replace("__CLAVE__", self.server.clave).replace("__VERSION__", VERSION)
            return self.responder(200, html, "text/html; charset=utf-8")
        if url.path in ESTATICOS:
            archivo = self.server.web / url.path.lstrip("/")
            if archivo.is_file():
                return self.responder(200, archivo.read_bytes(), ESTATICOS[url.path])
        partes = url.path.split("/")
        if len(partes) == 6 and partes[1] == "mapa" and partes[2] in ("satelite", "calles") and self.clave_valida(parse_qs(url.query).get("c", [""])[0]):
            try:
                datos = self.server.api.mapas.pieza(partes[2], int(partes[3]), int(partes[4]), int(partes[5]))
                return self.responder(200, datos, "image/jpeg" if partes[2] == "satelite" else "image/png")
            except (ValueError, OSError):
                pass
        self.responder(404, {"error": "No encontrado"})

    def do_POST(self):
        url = urlparse(self.path)
        consulta = parse_qs(url.query)
        # «se_va» lo manda la ventana al cerrarse con sendBeacon, que no puede llevar encabezados: ahí la clave viaja en la dirección
        clave = self.headers.get("X-Clave") or (consulta.get("c", [""])[0] if url.path == "/api/se_va" else "")
        try:
            largo = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            largo = -1
        if not self.host_valido() or not self.clave_valida(clave):
            if 0 < largo <= 65536:
                self.rfile.read(largo)  # sin leerlo, Windows corta la conexión antes de que llegue la respuesta
            self.close_connection = True
            return self.responder(403, {"error": "No permitido"})
        if not 0 <= largo <= MAX_CUERPO:
            self.close_connection = True
            return self.responder(413, {"error": "El pedido es demasiado grande."})
        crudo = self.rfile.read(largo)  # siempre se lee el cuerpo entero: si no, lo que sobra se mezcla con el pedido siguiente de la misma conexión
        if url.path in ("/api/latido", "/api/se_va"):
            try:
                id_ventana = str(json.loads(crudo or b"{}").get("id", "") or consulta.get("id", [""])[0])[:64]
            except (ValueError, AttributeError):
                id_ventana = consulta.get("id", [""])[0][:64]
            (self.server.avisar if url.path == "/api/latido" else self.server.irse)(id_ventana)
            return self.responder(200, {})
        if url.path == "/api/cerrar":
            self.server.cerrar_pedido.set()
            return self.responder(200, {})
        try:
            datos = json.loads(crudo or b"{}")
            if not isinstance(datos, dict):
                raise ValueError
        except ValueError:
            return self.responder(400, {"error": "Pedido ilegible."})
        nombre = url.path.removeprefix("/api/")
        api = self.server.api
        metodo = getattr(api, nombre, None) if nombre.isidentifier() and not nombre.startswith("_") else None
        if not callable(metodo) or not hasattr(type(api), nombre):
            return self.responder(404, {"error": "No existe esa acción."})
        try:
            with api.candado:
                resultado = metodo(datos)
            self.responder(200, resultado)
        except ValueError as e:
            self.responder(400, {"error": str(e)})
        except OSError as e:
            self.responder(500, {"error": f"No pude guardar o abrir un archivo ({type(e).__name__})."})
        except Exception as e:  # lo inesperado se dice sin datos internos
            self.responder(500, {"error": f"Algo salió mal ({type(e).__name__}). Probá de nuevo."})
