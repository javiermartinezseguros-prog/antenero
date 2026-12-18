"""Maneja «Armar» e «Imprimir» en Chrome. Uso: .venv/bin/python -m tests.probar_armado [carpeta-de-capturas]"""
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

import antenas  # noqa: E402
import motor  # noqa: E402
from api import Api  # noqa: E402
from servidor import Servidor  # noqa: E402

api = Api()
# una antena de cada forma, para recorrer todos los dibujos
for tipo, ident in {m["tipo"]: i for i, m in antenas.MODELOS.items()}.items():
    api.guardar_armado({"nombre": tipo, "modelo": ident, "valores": antenas.valores_de_fabrica(antenas.MODELOS[ident])})
s = Servidor(api, motor.RAIZ / "web")
threading.Thread(target=s.serve_forever, daemon=True).start()
errores = []
with sync_playwright() as pw:
    nav = pw.chromium.launch(channel="chrome")
    p = nav.new_page(viewport={"width": 1366, "height": 768})
    p.on("pageerror", lambda e: errores.append(str(e)))
    p.on("console", lambda m: m.type == "error" and errores.append(m.text))
    p.add_init_script("window.print = () => { window.impreso = true; };")
    p.goto(s.url)
    p.wait_for_selector("#filas tr")
    p.click("[data-solapa=armar]")
    p.wait_for_selector("#guia-zona svg")
    cuantas = p.locator("[data-armado] option").count()
    for i in range(cuantas):
        p.select_option("[data-armado]", str(i))
        p.wait_for_selector("[data-paso='0'][aria-current=step]")
        tipo = p.locator("[data-armado] option").nth(i).inner_text().split(" (")[0]
        for n in range(p.locator("button[data-paso]").count()):
            p.click(f"button[data-paso='{n}']")
            html = p.inner_html("#guia-zona")
            if "NaN" in html or "undefined" in html:
                errores.append(f"dibujo roto: {tipo} paso {n + 1}")
            if tipo in ("yagi", "flowerpot", "jpole"):
                p.screenshot(path=destino / f"a-{tipo}-{n + 1}.png")
    p.select_option("[data-armado]", "0")
    p.wait_for_selector("[data-paso='0'][aria-current=step]")
    p.check("[data-hecho]")
    p.wait_for_selector("[data-paso='0']:has-text('✔')")
    p.click("[data-acc=imprimir]")
    for _ in range(100):
        if p.evaluate("window.impreso === true"):
            break
        p.wait_for_timeout(200)
    assert p.locator("#hoja img").count() >= 1, "la hoja no tiene el 3D"
    p.pdf(path=destino / "hoja.pdf", prefer_css_page_size=True)
    nav.close()
s.shutdown()
datos.cleanup()
print("ERRORES:", errores) if errores else print("sin errores en la pantalla")
sys.exit(1 if errores else 0)
