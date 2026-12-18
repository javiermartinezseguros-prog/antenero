"""Abre la app de verdad en Chrome (sin ventana), la maneja y falla si hay errores. Uso: .venv/bin/python -m tests.probar_pantalla [carpeta-de-capturas]"""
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
    p.on("console", lambda m: m.type == "error" and "status of 400" not in m.text and errores.append(m.text))  # el 400 lo provoca el paso 7
    foto = lambda n: p.screenshot(path=destino / f"{n}.png")
    listo = lambda: p.wait_for_selector("#trabajo:has-text('Listo')", timeout=30000)
    p.goto(s.url)
    p.wait_for_selector("#filas tr")
    foto("1-catalogo")
    p.fill("#buscar", "bibanda")
    assert 0 < p.locator("#filas tr").count() < 31
    p.fill("#buscar", "2+3")
    p.click("#ficha [data-acc=simular]")
    listo()
    foto("2-original")
    antes = p.inner_text("#resultado tbody")
    for _ in range(4):
        p.click("[data-mas='1'][data-id=l2]")
    p.wait_for_selector("#cambios .aviso")
    for _ in range(100):
        if p.inner_text("#resultado tbody") != antes:
            break
        p.wait_for_timeout(100)
    assert p.inner_text("#resultado tbody") != antes, "modificar la antena no cambió el resultado"
    listo()
    foto("3-modificada")
    c = p.locator("#c3").bounding_box()
    p.mouse.move(c["x"] + 300, c["y"] + 100)
    p.mouse.down()
    p.mouse.move(c["x"] + 450, c["y"] + 160, steps=5)
    p.mouse.up()
    foto("4-girada")
    p.click("[data-sg=vista][data-v=cortes]")
    foto("5-cortes")
    p.click("[data-sg=vista][data-v=roe]")
    p.click("[data-sg=banda][data-v='1']")
    foto("6-roe")
    p.fill("#cuerpo input[data-id=p3]", "370")  # encimada sobre el excitado: tiene que avisar
    p.wait_for_selector("#resultado .error", timeout=30000)
    foto("7-error")
    p.click("[data-acc=original]")
    listo()
    p.keyboard.press("Control+s")
    p.click("[data-acc=confirmar]")
    p.wait_for_selector("#trabajo:has-text('Guardada')")
    p.click("[data-solapa=mias]")
    assert p.locator("tr[data-mia]").count() == 1
    p.click("tr[data-mia] td", button="right")
    foto("8-mias-menu")
    p.keyboard.press("Escape")
    p.keyboard.press("Control+,")
    p.click("[data-sg=tema][data-v=oscuro]")
    foto("9-ajustes-oscuro")
    p.click("[data-acc=cerrar]")
    p.click("[data-solapa=simular]")
    p.click("[data-sg=vista][data-v='3d']")
    p.fill("#altura", "5")
    p.wait_for_selector("#trabajo:has-text('Calculando')")
    listo()
    foto("10-con-suelo-oscuro")
    p.keyboard.press("F1")
    foto("11-ayuda")
    p.click("[data-acc=cerrar]")
    p.click("[data-sg=paso][data-v='5']")
    for n, (antena, variante) in enumerate((("Loop y", "cuadra2"), ("J-pole bibanda", None), ("Yagi económica 3", "eco2_6"), ("Windom", "windom80"), ("Yagi bibanda 5+8", None)), 12):
        p.click("[data-solapa=antenas]")
        p.fill("#buscar", antena)
        if variante:
            p.select_option("[data-elegir]", variante)
        p.click("#ficha [data-acc=simular]")
        p.wait_for_selector("#c3", timeout=60000)
        p.wait_for_selector("#trabajo:has-text('Listo')", timeout=60000)
        foto(f"{n}-{variante or 'otra'}")
    p.select_option("[data-variante]", "yagi58") if p.locator("[data-variante]").count() else None
    p.click("[data-solapa=calc]")
    p.fill("[data-c=desde]", "10.1")
    p.fill("[data-c=hasta]", "10.15")
    p.click("[data-acc=calcular]")
    p.wait_for_selector("#medidas table", timeout=90000)
    foto("20-calculadora")
    p.click("[data-familia='Yagi 11 elementos']")
    p.fill("[data-c=desde]", "430")
    p.fill("[data-c=hasta]", "440")
    p.press("[data-c=hasta]", "Enter")
    p.wait_for_selector("#medidas table", timeout=90000)
    foto("21-calculadora-yagi")
    p.click("[data-acc=calc-ver]")
    p.wait_for_selector("#c3", timeout=60000)
    p.wait_for_selector("#trabajo:has-text('Listo')", timeout=60000)
    foto("22-calculada-en-3d")
    assert "calculada para" in p.inner_text("#cuerpo h2 >> nth=0")
    nav.close()

s.shutdown()
datos.cleanup()
print("capturas en", destino)
print("ERRORES:", errores) if errores else print("sin errores en la pantalla")
sys.exit(1 if errores else 0)
