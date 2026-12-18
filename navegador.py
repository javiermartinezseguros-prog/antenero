"""Busca en la PC un navegador que sepa abrir la pantalla como ventana de aplicación (sin barras): Edge (viene con Windows 10 y 11), si no Chrome y si no Brave.
Si no hay ninguno, la app usa el navegador que tenga la PC por defecto (en una pestaña). Nada se instala. (Copia de cepa-finanzas\\navegador.py.)"""
import os
import shutil
from pathlib import Path

import sys

WINDOWS = sys.platform == "win32"
if WINDOWS:
    import winreg

CANDIDATOS = (("Edge", "msedge.exe", ("Microsoft", "Edge", "Application")), ("Chrome", "chrome.exe", ("Google", "Chrome", "Application")),
              ("Brave", "brave.exe", ("BraveSoftware", "Brave-Browser", "Application")))
CANDIDATOS_LINUX = (("Chrome", ("google-chrome", "google-chrome-stable")), ("Chromium", ("chromium", "chromium-browser")),
                    ("Edge", ("microsoft-edge", "microsoft-edge-stable")), ("Brave", ("brave-browser", "brave")))


def ruta_registrada(exe):
    """La ruta que Windows tiene anotada para ese programa («App Paths»), si existe el archivo."""
    for raiz in (winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER):
        try:
            with winreg.OpenKey(raiz, rf"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{exe}") as k:
                ruta = Path(os.path.expandvars(winreg.QueryValueEx(k, None)[0].strip('"')))
                if ruta.is_file():
                    return ruta
        except OSError:
            continue
    return None


def buscar():
    """(nombre, ruta) del primer navegador compatible que haya, o None."""
    if not WINDOWS:
        for nombre, ordenes in CANDIDATOS_LINUX:
            for orden in ordenes:
                if ruta := shutil.which(orden):
                    return nombre, Path(ruta)
        return None
    for nombre, exe, partes in CANDIDATOS:
        ruta = ruta_registrada(exe)
        if not ruta:
            for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"), os.environ.get("LOCALAPPDATA")):
                if base and (Path(base, *partes) / exe).is_file():
                    ruta = Path(base, *partes) / exe
                    break
        if ruta:
            return nombre, ruta
    return None


def argumentos(ruta, url, perfil):
    """La línea de comando para abrir `url` como ventana de aplicación, con un perfil propio (no toca los favoritos ni las pestañas de la persona).
    Sin extensiones: Edge las trae solo al perfil nuevo, y pueden repintar la pantalla (Dark Reader dejaba el gráfico en blanco) o leer lo que muestra."""
    return [str(ruta), *([] if WINDOWS else ["--class=Antenero"]), f"--app={url}", f"--user-data-dir={perfil}", "--start-maximized", "--window-size=1366,780", "--no-first-run", "--no-default-browser-check",
            "--disable-extensions", "--disable-features=Translate,msUndersideButton", "--lang=es-AR"]
