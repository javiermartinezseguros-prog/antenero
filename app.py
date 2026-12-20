"""Antenero: simulador y calculadora de antenas. Arranca el servidor local y abre la pantalla (web/) en una ventana de Edge o Chrome sin barras."""
import os
import subprocess
import sys
import tempfile
import threading
import webbrowser

import antenas
import circuitos
import motor
import navegador
import placa
from api import Api, carpeta_datos
from servidor import Servidor


def autoprueba():
    """Comprueba que el programa armado tiene la pantalla y el motor, y que calcula."""
    try:
        g = motor.simular(antenas.MODELOS["yagi23"], antenas.valores_de_fabrica(antenas.MODELOS["yagi23"]))["bandas"][0]["ganancia"]
        assert abs(g - 6.3) < 0.2 and all((motor.RAIZ / "web" / n).is_file() for n in ("index.html", "lab.js", "placa.js", "taller.js", "cuaderno.js", "motor_banco.js", "banco.js", "medidor.js", "caja.js"))
        filtro = circuitos.LISTOS["filtro2m"]
        assert circuitos.simular(filtro, {})["alterna"]["marca"]["db"] > -0.5 and placa.zip_de(filtro)
        texto = "OK"
    except Exception as e:
        texto = f"FALLA: {type(e).__name__}: {e}"
    with open(os.path.join(tempfile.gettempdir(), "antenero_autoprueba.txt"), "w", encoding="utf-8") as f:
        f.write(texto)
    sys.exit(0 if texto == "OK" else 1)


def main():
    if "--autoprueba" in sys.argv:
        autoprueba()
    servidor = Servidor(Api(), motor.RAIZ / "web")
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    hallado = navegador.buscar()
    if hallado:
        entorno = dict(os.environ)  # el programa armado agrega sus librerías: el navegador no tiene que usarlas
        if "LD_LIBRARY_PATH_ORIG" in entorno:
            entorno["LD_LIBRARY_PATH"] = entorno["LD_LIBRARY_PATH_ORIG"]
        else:
            entorno.pop("LD_LIBRARY_PATH", None)
        subprocess.Popen(navegador.argumentos(hallado[1], servidor.url, carpeta_datos() / "ventana"), env=entorno)
    else:
        webbrowser.open(servidor.url)
    servidor.vigilar_ventana()
    servidor.cerrar_pedido.wait()
    servidor.shutdown()


if __name__ == "__main__":
    main()
