"""Maneja «En mi ubicación» en Chrome con los mapas reales (necesita internet). Usa un lugar de prueba en las sierras de Córdoba.
Uso: .venv/bin/python -m tests.probar_ubicacion [carpeta-de-capturas]"""
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

destino = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
destino.mkdir(parents=True, exist_ok=True)
datos = tempfile.TemporaryDirectory()
os.environ["ANTENERO_DATOS"] = datos.name

import motor  # noqa: E402
from api import Api  # noqa: E402
from servidor import Servidor  # noqa: E402

s = Servidor(Api(), motor.RAIZ / "web")
threading.Thread(target=s.serve_forever, daemon=True).start()
errores = []
with sync_playwright() as pw:
    nav = pw.chromium.launch(channel="chrome")
    p = nav.new_page(viewport={"width": 1366, "height": 768})
    p.on("pageerror", lambda e: errores.append(str(e)))
    p.on("console", lambda m: m.type == "error" and errores.append(f"{m.text} {m.location.get('url', '').split('?')[0]}"))
    foto = lambda n: p.screenshot(path=destino / f"{n}.png")
    p.goto(s.url)
    p.wait_for_selector("#filas tr")
    p.click("[data-solapa=ubicacion]")
    p.wait_for_timeout(2500)
    foto("u1-sin-ubicacion")
    p.click("[data-acc=cubrir]")  # sin lugar marcado tiene que decirlo, no quedarse mudo
    p.wait_for_selector("#lienzo .error")
    foto("u1b-sin-lugar")
    b = p.locator("#mapa").bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + 4, y + 5)  # clic con la mano que tiembla
    p.mouse.up()
    assert p.input_value("[data-u=lat]"), "el clic en el mapa no marcó el lugar"
    p.fill("[data-u=lat]", "-31.42")
    p.fill("[data-u=loc]", "FF78ro")
    p.press("[data-u=loc]", "Enter")
    p.wait_for_selector("[data-acc=cubrir]:enabled")
    p.fill("[data-u=rumbo]", "90")
    p.press("[data-u=rumbo]", "Tab")
    t = time.time()
    p.click("[data-acc=cubrir]")
    p.wait_for_selector("#trabajo:has-text('Listo')", timeout=120000)
    print("cobertura en", round(time.time() - t, 1), "s")
    p.wait_for_timeout(3000)
    foto("u2-mapa")
    p.click("[data-sg=uver][data-v=relieve]")
    p.wait_for_timeout(3000)
    foto("u3-relieve")
    p.click("[data-sg=uver][data-v=perfil]")
    foto("u4-perfil")
    p.click("[data-sg=uver][data-v=mapa]")
    p.click("[data-sg=fondo][data-v=calles]")
    p.wait_for_timeout(3000)
    foto("u5-calles")
    p.click("#mapa", button="right", position={"x": 200, "y": 150})
    foto("u6-menu")
    p.keyboard.press("Escape")
    nav.close()
s.shutdown()
datos.cleanup()
print("ERRORES:", errores) if errores else print("sin errores en la pantalla")
sys.exit(1 if errores else 0)
