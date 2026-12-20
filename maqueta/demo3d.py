"""Arma la demostración de «Mi equipo en 3D» en un solo archivo que se abre en el navegador. Uso: python3 maqueta/demo3d.py"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
import circuitos  # noqa: E402

placa = (RAIZ / "web" / "placa.js").read_text(encoding="utf-8")
tres_d = placa[placa.index("// ---------- piezas en 3D"):placa.index("// La placa armada.")]
base = """const TIPOS = %s;
const tipo = (p) => TIPOS[p.tipo];
const rot = (x, y, g) => g === 90 ? [-y, x] : g === 180 ? [-x, -y] : g === 270 ? [y, -x] : [x, y];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
""" % json.dumps(circuitos.TIPOS, ensure_ascii=False)
css = (RAIZ / "web" / "app.css").read_text(encoding="utf-8")
html = f"""<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Antenero · Demostración de Mi equipo en 3D</title>
<style>{css}
body{{margin:0;height:100vh;display:flex;flex-direction:column;overflow:hidden}}
header{{display:flex;gap:10px;align-items:center;padding:8px 14px;flex-wrap:wrap}} header h1{{font-size:1.2rem;margin:0 12px 0 0}}
main{{flex:1;display:flex;gap:10px;padding:0 14px;min-height:0}} main>.card{{overflow:auto}}
#caja{{width:100%;flex:1;min-height:0;touch-action:none;cursor:grab;user-select:none}} #manip.activo{{filter:brightness(1.5)}}
canvas{{width:100%;border-radius:6px}} footer{{padding:6px 14px;font-size:.85rem}}
</style></head><body>
<header><h1>Mi equipo en 3D · Transmisor CW 40 m</h1><button class="b pri" id="on">⏻ Encender</button><button class="b ok" id="manip">Manipular (barra espaciadora)</button><button class="b" id="vuelta">Volver al principio</button><b id="estado"></b></header>
<main><div class="card" style="width:14rem"><h2 style="margin-top:0">Módulos</h2><div id="lista"></div><p class="sub">1. Encendé el equipo.<br>2. Mantené la barra espaciadora.<br>3. Sacá el filtro y volvé a manipular.</p></div>
<div class="card" style="flex:1;display:flex;flex-direction:column"><p class="sub" style="margin:0">Arrastrá el fondo para girar · rueda para acercar · arrastrá un módulo para moverlo · tocá la llave o el botón de encendido</p><svg id="caja" viewBox="-340 -230 680 470" aria-label="El equipo en 3D"></svg>
<div><span style="color:#d32f2f">━</span> alimentación &nbsp; <span style="color:#f57c00">━</span> radiofrecuencia &nbsp; <span style="color:#1565c0">━</span> manipulación</div></div>
<div class="card" style="width:20rem"><h2 style="margin-top:0">Instrumentos</h2>Salida del final<canvas id="o1" width="280" height="70"></canvas>En la antena<canvas id="o2" width="280" height="70"></canvas><div id="datos"></div></div></main>
<footer>Demostración con valores de ejemplo: todavía no calcula el circuito. Antenero · LU2EPF · Creado con la ayuda de Claude (Anthropic).</footer>
<script>{base}{tres_d}
{(RAIZ / "maqueta" / "demo3d.js").read_text(encoding="utf-8")}</script></body></html>"""
destino = RAIZ / "maqueta" / "lab" / "demo-equipo-3D.html"
destino.parent.mkdir(exist_ok=True)
destino.write_text(html, encoding="utf-8")
print(destino)
