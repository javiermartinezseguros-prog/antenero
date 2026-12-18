"""Maneja «Dibujo libre» con el mouse en Chrome. Uso: .venv/bin/python -m tests.probar_dibujo [carpeta-de-capturas]"""
import os
import sys
import tempfile
import threading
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
    p.on("console", lambda m: m.type == "error" and "status of 400" not in m.text and errores.append(m.text))
    foto = lambda n: p.screenshot(path=destino / f"{n}.png")
    p.goto(s.url)
    p.wait_for_selector("#filas tr")
    p.click("[data-solapa=dibujo]")
    p.click("[data-sg=dvista][data-v=planta]")
    b = p.locator("#lapiz").bounding_box()
    cx, cy = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2

    def arrastrar(x0, y0, x1, y1):
        p.mouse.move(x0, y0)
        p.mouse.down()
        p.mouse.move(x1, y1, steps=6)
        p.mouse.up()

    cuantos = lambda: p.locator("tr[data-al]").count()
    arrastrar(cx, cy - 75, cx, cy + 75)  # un dipolo de 1 m (150 px = 1 m)
    assert cuantos() == 1, cuantos()
    assert p.input_value("[data-d=largo]") == "1", p.input_value("[data-d=largo]")
    arrastrar(cx, cy, cx + 90, cy)  # desde el medio del primero: se divide y quedan unidos
    assert cuantos() == 3, cuantos()
    foto("d1-dibujo")
    p.click("[data-acc=d-deshacer]")
    assert cuantos() == 1
    p.click("[data-acc=d-simular]")
    p.wait_for_selector("#c3", timeout=60000)
    foto("d2-resultado")
    p.click("[data-sg=dver][data-v=dibujo]")
    p.fill("[data-d=largo]", "0.96")
    p.press("[data-d=largo]", "Tab")
    p.click("[data-sg=dvista][data-v='3d']")
    b = p.locator("#lapiz").bounding_box()
    p.mouse.click(b["x"] + b["width"] / 2 + 3, b["y"] + b["height"] / 2, button="right")
    foto("d3-menu")
    p.keyboard.press("Escape")
    p.click("[data-acc=d-guardar]")
    p.click("[data-acc=d-guardar-si]")
    p.wait_for_selector("#trabajo:has-text('guardado')")
    p.click("[data-solapa=antenas]")
    p.click("#ficha [data-acc=simular]")
    p.wait_for_selector("#c3", timeout=60000)
    p.click("#menu button[data-menu='1']")
    p.click("#ctx button:has-text('Pasar esta antena al dibujo')")
    p.wait_for_selector("#lapiz")
    assert cuantos() == 5, cuantos()
    foto("d4-yagi-traida")
    nav.close()
s.shutdown()
datos.cleanup()
print("ERRORES:", errores) if errores else print("sin errores en la pantalla")
sys.exit(1 if errores else 0)
