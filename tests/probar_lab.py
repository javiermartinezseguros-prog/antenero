"""Recorre el Laboratorio, el Cuaderno, las fichas y el NanoVNA en Chrome. Uso: .venv/bin/python -m tests.probar_lab [carpeta-de-capturas]"""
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
    p = nav.new_page(viewport={"width": 1366, "height": 768}, accept_downloads=True)
    p.on("pageerror", lambda e: errores.append(str(e)))
    p.on("console", lambda m: m.type == "error" and "status of 400" not in m.text and errores.append(m.text))
    foto = lambda n: (p.wait_for_timeout(400), p.screenshot(path=destino / f"{n}.png"))
    p.goto(s.url)
    p.wait_for_timeout(1500)
    print("al abrir:", errores, flush=True)
    p.wait_for_selector("#filas tr")
    p.click("[data-solapa=lab]")
    p.wait_for_selector("#esq")
    foto("01-vacio")

    # Mi circuito: agregar del cajón (clic y arrastre), cablear y probar
    cajon = lambda t: p.locator(f"button[data-nuevo={t}]")
    cajon("entrada").click()
    p.wait_for_selector("#esq [data-p]")
    b = p.locator("#esq").bounding_box()
    cajon("res").scroll_into_view_if_needed()
    c = cajon("res").bounding_box()
    p.mouse.move(c["x"] + 20, c["y"] + 20)
    p.mouse.down()
    p.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=8)
    p.mouse.up()
    p.wait_for_function("document.querySelectorAll('#esq [data-p]').length === 2")
    cajon("salida").click()
    cajon("masa").click()
    for a, z in [("J1:0", "R1:0"), ("R1:1", "J2:0"), ("J1:1", "G1:0"), ("J2:1", "G1:0")]:
        ids = p.eval_on_selector_all("#esq [data-pin]", "l => l.map(x => x.dataset.pin)")
        assert a in ids and z in ids, ids
        p.click(f"[data-pin='{a}']")
        p.click(f"[data-pin='{z}']")
    p.wait_for_selector("#lresultado svg.graf", timeout=20000)
    p.wait_for_selector("#previa svg")
    foto("02-mio")
    p.click("#esq [data-p=R1]", button="right")
    foto("03-menu")
    p.keyboard.press("Escape")
    p.click("#esq [data-p=R1]")
    p.keyboard.press("r")
    p.keyboard.press("Control+z")

    p.click("[data-circ=filtro2m]")
    p.wait_for_selector("#lresultado svg.graf", timeout=20000)
    foto("04-filtro")
    p.click("[data-acc=l-a-placa]")
    p.wait_for_selector("#plano")
    foto("05-placa")
    r = p.locator("#plano [data-pl]").nth(1).bounding_box()
    p.mouse.move(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
    p.mouse.down()
    p.mouse.move(r["x"] + r["width"] / 2 + 30, r["y"] + r["height"] / 2 + 20, steps=5)
    p.mouse.up()
    p.click("[data-acc=l-acomodar]")
    p.click("[data-lvista='3d']")
    p.wait_for_selector("#tres")
    foto("06-3d")
    p.click("[data-acc=l-sacar]")
    pieza = p.locator("button[data-pz]").first
    ident = pieza.get_attribute("data-pz")
    caja = pieza.bounding_box()
    # dónde va: se calcula en la página con la misma proyección que el dibujo
    x, y = p.evaluate("""id => { const s = document.querySelector('#tres'), k = +s.dataset.k, [px, py] = V3.placa.pos[id];
        const u0 = px - V3.placa.ancho / 2, v0 = py - V3.placa.alto / 2, a = V3.giro * Math.PI / 180;
        const q = new DOMPoint((u0 * Math.cos(a) - v0 * Math.sin(a)) * k, (u0 * Math.sin(a) + v0 * Math.cos(a)) * Math.sin(V3.alto * Math.PI / 180) * k).matrixTransform(s.getScreenCTM());
        return [q.x, q.y]; }""", ident)
    p.mouse.move(caja["x"] + 30, caja["y"] + 10)
    p.mouse.down()
    p.mouse.move(x, y, steps=8)
    foto("07-arrastrando")
    p.mouse.up()
    assert "puesto en su lugar" in p.inner_text("#msj3d"), p.inner_text("#msj3d")
    p.click("[data-acc=l-poner]")
    foto("08-puestos")
    p.click("[data-lvista=armado]")
    p.wait_for_selector(".puntos")
    foto("09-armado")
    p.click("[data-lpaso='5']")
    foto("10-armado-paso")
    p.click("[data-lvista=fabricar]")
    p.wait_for_selector("#lzona table")
    foto("11-fabricar")
    with p.expect_download() as d:
        p.click("[data-acc=l-zip]")
    assert d.value.suggested_filename.endswith(".zip")

    p.click("[data-lgrupo='2']")
    p.wait_for_selector("#hojabobina svg")
    foto("12-bobina")
    p.click("[data-lvista=toroide]")
    p.wait_for_selector("#hojabobina svg text")
    foto("13-toroide")
    p.click("[data-lgrupo='3']")
    p.wait_for_selector("#osc")
    foto("14-osc")
    p.click("[data-lvista=analizador]")
    p.wait_for_selector("#lzona svg.graf")
    foto("15-analizador")
    p.click("[data-lvista=potencia]")
    p.wait_for_selector("text=Se devuelve")
    foto("16-potencia")
    p.click("[data-lgrupo='4']")
    p.click("[data-lvista=tx]")
    p.wait_for_selector("#lzona svg.graf")
    foto("17-tx")
    p.click("[data-lvista=rx]")
    p.wait_for_selector("text=sobre el ruido")
    foto("18-rx")
    p.click("[data-lgrupo='5']")
    p.click("[data-acc=l-inv-nuevo]")
    p.fill("#i-valor", "5p6")
    p.select_option("#i-tipo", "cap")
    p.click("[data-acc=l-inv-si]")
    p.wait_for_selector("[data-inv]")
    foto("19-inventario")
    p.click("[data-acc=l-inv-puedo]")
    p.wait_for_selector("text=Falta:")
    foto("20-puedo")

    p.click("[data-solapa=cuaderno]")
    p.wait_for_selector("#qfilas tr")
    p.click("[data-acc=q-nuevo]")
    p.fill("#q-senal", "LU1ABC")
    p.fill("#q-mhz", "146,52")
    p.fill("#q-nota", "prueba de la antena")
    p.click("[data-acc=q-guardar]")
    p.wait_for_selector("#qfilas tr[data-q]")
    foto("21-cuaderno")
    p.click("#qfilas tr[data-q]", button="right")
    foto("22-menu-cuaderno")
    p.keyboard.press("Escape")

    p.click("[data-solapa=antenas]")
    p.click("[data-acc=f-abrir]")
    p.wait_for_selector("#fhoja table", timeout=60000)
    foto("23-ficha")
    p.click("[data-acc=f-armar]")
    p.wait_for_selector("[data-acc=n-medir]", timeout=60000)
    p.click("[data-acc=n-medir]")
    s1p = destino / "medida.s1p"
    s1p.write_text("# MHZ S RI R 50\n" + "".join(f"{f / 10} {(f / 10 - 143) / 20:.4f} {(f / 10 - 143) / 40:.4f}\n" for f in range(1400, 1491, 2)))
    with p.expect_file_chooser() as f:
        p.click("[data-acc=n-abrir]")
    f.value.set_files(str(s1p))
    p.wait_for_selector("#nres .grande")
    foto("24-nanovna")

    # hoja para imprimir: que cada pantalla arme la suya
    p.evaluate("window.print = () => {}")
    for solapa, pasos in [("lab", ["[data-circ=filtro2m]", "[data-acc=l-a-placa]", "[data-lvista=armado]"]), ("cuaderno", [])]:
        p.click(f"[data-solapa={solapa}]")
        if solapa == "lab":
            p.click("[data-lgrupo='0']")
            for sel in pasos:
                p.click(sel)
                p.wait_for_timeout(600)
        p.wait_for_timeout(600)
        p.evaluate("imprimir()")
        p.wait_for_timeout(600)
        p.emulate_media(media="print")
        p.screenshot(path=destino / f"25-hoja-{solapa}.png", full_page=True)
        p.emulate_media(media="screen")

    # tema oscuro
    p.evaluate("document.documentElement.classList.add('oscuro')")
    p.click("[data-solapa=lab]")
    p.click("[data-lgrupo='0']")
    p.click("[data-circ=mio]")
    p.wait_for_selector("#previa svg")
    foto("26-oscuro")
    nav.close()
s.shutdown()
print("errores en la pantalla:", errores) if errores else print("sin errores en la pantalla")
print("capturas en", destino)
sys.exit(1 if errores else 0)
