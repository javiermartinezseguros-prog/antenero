"use strict";
// Lóbulo en 3D sobre un canvas: arrastrar (o flechas) para girar, rueda (o + −) para acercar.
const vista = { giro: -35, alto: 22, zoom: 1 };
const color = (r, a = 1) => `hsla(${240 - 240 * r},85%,52%,${a})`;
const coma = (v, d = 1) => v.toFixed(d).replace(".", ",");

function dibujar3d(cv, datos) {
  const esc = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * esc; cv.height = H * esc;
  const x = cv.getContext("2d"); x.scale(esc, esc);
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n);
  const a = vista.giro * Math.PI / 180, b = vista.alto * Math.PI / 180, S = Math.min(W, H) * 0.42 * vista.zoom;
  const suelo = datos.mia.esfera.length === 16, cy = H / 2 + (suelo ? S * 0.35 : 0);
  const proy = (X, Y, Z) => { const u = X * Math.cos(a) - Y * Math.sin(a), w = X * Math.sin(a) + Y * Math.cos(a); return [W / 2 + u * S, cy - (Z * Math.cos(b) - w * Math.sin(b)) * S, w * Math.cos(b) + Z * Math.sin(b)]; };
  const max = datos.original.ganancia;
  const puntos = (d) => d.map((fila, i) => fila.map((g, j) => { const t = i * 6 * Math.PI / 180, p = j * 6 * Math.PI / 180, r = Math.max(0, (g - max + 30) / 30); return [...proy(r * Math.sin(t) * Math.cos(p), r * Math.sin(t) * Math.sin(p), r * Math.cos(t)), Math.min(r, 1)]; }));
  const linea = (p, q, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); };
  const z0 = suelo ? 0 : -0.8;
  for (let k = -5; k <= 5; k++) { linea(proy(k / 4, -1.25, z0), proy(k / 4, 1.25, z0), v("--l"), 1); linea(proy(-1.25, k / 4, z0), proy(1.25, k / 4, z0), v("--l"), 1); }
  const P = puntos(datos.mia.esfera), caras = [];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 60; j++) { const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]; caras.push({ q, z: q[0][2] + q[2][2], r: (q[0][3] + q[2][3]) / 2 }); }
  caras.sort((p, q) => p.z - q.z).forEach((c) => { x.beginPath(); c.q.forEach((p, n) => n ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fillStyle = color(c.r, 0.82); x.fill(); x.strokeStyle = "#0004"; x.lineWidth = 0.6; x.stroke(); });
  if (datos.fantasma) {
    const O = puntos(datos.original.esfera), f = suelo ? 10 : 15;
    x.setLineDash([5, 4]);
    for (let j = 0; j < 60; j++) linea(O[f][j], O[f][j + 1], v("--t"), 2);
    for (const j of [0, 30]) for (let i = 0; i < O.length - 1; i++) linea(O[i][j], O[i + 1][j], v("--t"), 2);
    x.setLineDash([]);
  }
  // la antena, en el centro y ampliada para que se vea; el frente es +X
  const todos = datos.alambres.flat(), medio = [0, 1, 2].map((k) => (Math.max(...todos.map((p) => p[k])) + Math.min(...todos.map((p) => p[k]))) / 2);
  const largo = Math.max(...todos.map((p) => Math.hypot(...p.map((c, k) => c - medio[k])))) || 1;
  datos.alambres.forEach((w, i) => { const [p, q] = w.map((pt) => proy(...pt.map((c, k) => (c - medio[k]) * 0.42 / largo))); linea(p, q, i === datos.alimentado ? v("--er") : v("--t"), 3); });
  linea(proy(1.05, 0, 0), proy(1.35, 0, 0), v("--t"), 2);
  x.fillStyle = v("--t"); x.font = "15px sans-serif"; const fr = proy(1.45, 0, 0); x.fillText("frente", fr[0] - 18, fr[1]);
  for (let n = 0; n < 150; n++) { x.fillStyle = color(n / 150); x.fillRect(10, 170 - n, 16, 1.5); }
  x.fillStyle = v("--t"); x.fillText(coma(max) + " dBi", 32, 28); x.fillText(coma(max - 15), 32, 100); x.fillText(coma(max - 30), 32, 172);
}

function girar(cv, redibujar, vista_ = vista) {
  let de = null;
  const mover = (dg, da, z = 1) => { vista_.giro += dg; vista_.alto = Math.max(-89, Math.min(89, vista_.alto + da)); vista_.zoom = Math.max(0.5, Math.min(4, vista_.zoom * z)); redibujar(); };
  cv.onpointerdown = (e) => { if (e.button !== 0) return; de = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointerup = cv.onpointercancel = () => { de = null; };
  cv.onpointermove = (e) => { if (!de) return; mover((e.clientX - de[0]) * 0.5, (e.clientY - de[1]) * 0.5); de = [e.clientX, e.clientY]; };
  cv.onwheel = (e) => { e.preventDefault(); mover(0, 0, e.deltaY < 0 ? 1.1 : 0.9); };
  cv.onkeydown = (e) => { const k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8], "+": [0, 0, 1.1], "-": [0, 0, 0.9] }[e.key]; if (k) { e.preventDefault(); mover(...k); } };
}
