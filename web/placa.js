"use strict";
// La placa: componentes en 3D, diseño visto desde arriba, armado paso a paso y archivos para fabricar.
const V3 = { giro: -25, alto: 40, zoom: 1, placa: null, mano: null };

// ---------- piezas en 3D (medidas en mm, centro del componente en 0, 0) ----------
const COLORES = ["#111", "#7b4a1e", "#d32f2f", "#f57c00", "#f2d21b", "#2e7d32", "#1565c0", "#7d3cc8", "#8a8f98", "#f5f5f5"];
function franjas(valor) {
  const m = String(valor).trim().replace(",", ".").match(/^([\d.]+)([kKM]?)(\d*)/);
  if (!m) return [];
  let v = Number(m[3] ? `${m[1]}.${m[3]}` : m[1]) * (m[2] === "M" ? 1e6 : m[2] ? 1e3 : 1);
  if (!(v > 0)) return [COLORES[0]];
  let e = Math.floor(Math.log10(v)) - 1, c = Math.round(v / 10 ** e);
  if (c >= 100) { c = Math.round(c / 10); e++; }
  return [COLORES[Math.floor(c / 10)], COLORES[c % 10], e >= 0 ? COLORES[e] : e === -1 ? "#c9a23e" : "#cfd3da", "#c9a23e"];
}
const codigoCap = (valor) => { // 22p → 220, 100n → 104
  const m = String(valor).replace(",", ".").match(/^([\d.]+)([pnuµ])(\d*)/);
  if (!m) return "";
  const pf = Number(m[3] ? `${m[1]}.${m[3]}` : m[1]) * { p: 1, n: 1e3, u: 1e6, "µ": 1e6 }[m[2]];
  if (pf < 10) return String(pf).replace(".", "R");
  const e = Math.floor(Math.log10(pf)) - 1;
  return `${Math.round(pf / 10 ** e)}${e}`;
};
function pieza(p) {
  const s = [], t = p.tipo;
  const caja = (x, y, z, w, d, h, col) => s.push({ k: "caja", x, y, z, w, d, h, col });
  const linea = (pts, col, g = 0.7) => s.push({ k: "linea", pts, col, g });
  const disco = (cx, cy, z, r, h, col, n = 14) => s.push({ k: "prisma", col, base: Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i * 2 * Math.PI / n), cy + r * Math.sin(i * 2 * Math.PI / n)]), z, h });
  const texto = (x, y, z, txt) => s.push({ k: "texto", x, y, z, txt });
  const patas = tipo(p).patillas;
  const bajadas = (z, desde) => patas.forEach(([x, y], i) => linea([[x, y, 0], [x, y, z], ...(desde ? [desde[i] ?? desde[0]] : [])], "#b9bec6"));
  const acostado = (largo, r, col, z = r + 0.4) => {
    s.push({ k: "tubo", a: [-largo / 2, 0, z], b: [largo / 2, 0, z], g: r * 2, col });
    patas.forEach(([x, y]) => linea([[x, y, 0], [x, y, z], [Math.sign(x) * largo / 2, 0, z]], "#b9bec6"));
    return z;
  };
  if (t === "res") { const z = acostado(6, 1.3, "#d9b98a"); franjas(p.valor).forEach((col, i) => linea([[-2 + i * 1.3, -1.45, z - 0.2], [-2 + i * 1.3, 0, z + 1.4], [-2 + i * 1.3, 1.45, z - 0.2]], col, 0.75)); }
  else if (t === "diodo") { const z = acostado(5, 1.2, "#2b2b2b"); linea([[1.5, -1.3, z], [1.5, 0, z + 1.3], [1.5, 1.3, z]], "#ddd", 0.8); }
  else if (t === "cap") { bajadas(2.5, [[-1, 0, 4], [1, 0, 4]]); s.push({ k: "tubo", a: [0, -0.01, 4.2], b: [0, 0.01, 4.2], g: 5.2, col: "#e0a526" }); texto(0, 0, 4.2, codigoCap(p.valor)); }
  else if (t === "elec") { bajadas(1); disco(0, 0, 1, 3.2, 8, "#2b4b8c"); disco(0, 0, 9, 3.2, 0.3, "#cfd3da"); linea([[3.3, 0, 1], [3.3, 0, 9]], "#dfe6f5", 1.2); texto(0, 0, 10.5, "−"); }
  else if (t === "var") { caja(-4, -3.5, 0.5, 8, 7, 3, "#e8e4da"); disco(0, 0, 3.5, 2.4, 1, "#c9a23e"); linea([[-1.7, -1.7, 4.6], [1.7, 1.7, 4.6]], "#333"); }
  else if (t === "bob") { const v = 4, h = []; for (let i = 0; i <= v * 16; i++) { const a = i / 16 * 2 * Math.PI; h.push([-4 + 8 * i / (v * 16), 3 * Math.sin(a), 3.6 - 3 * Math.cos(a)]); } linea([[patas[0][0], 0, 0], ...h, [patas[1][0], 0, 0]], "#e08a3c", 0.9); }
  else if (t === "tor" || t === "trafo") {
    const r = t === "tor" ? 4.2 : 4.6, aro = Array.from({ length: 33 }, (_, i) => [r * Math.cos(i / 32 * 2 * Math.PI), r * Math.sin(i / 32 * 2 * Math.PI), 1.5]);
    linea(aro, t === "tor" ? "#e5c84a" : "#555a63", 2.8);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); linea([[c * (r - 1.6), q * (r - 1.6), 1.5], [c * r, q * r, 3.2], [c * (r + 1.6), q * (r + 1.6), 1.5]], "#c8702a", 0.55); }
    patas.forEach(([x, y]) => linea([[x, y, 0], [x * 0.7, y * 0.7, 1.5]], "#c8702a"));
  } else if (t === "led") { const luz = p.encendido; bajadas(3); disco(0, 0, 3, 2.5, 3.6, luz ? "#ff5a4a" : "#a8392f"); disco(0, 0, 6.6, 1.7, 1, luz ? "#ff8a7a" : "#b5483d"); if (luz) s.push({ k: "luz", x: 0, y: 0, z: 6 }); texto(-3.8, 0, 3, "−"); }
  else if (t === "mosfet") { bajadas(3); caja(-3, -1.5, 3, 6, 3, 5, "#222"); texto(0, 0, 9.5, p.valor); }
  else if (t === "zener") { const z = acostado(4, 1.1, "#c0504a"); linea([[1.2, -1.2, z], [1.2, 0, z + 1.2], [1.2, 1.2, z]], "#222", 0.8); }
  else if (t === "tran") { bajadas(3); s.push({ k: "prisma", col: "#222", z: 3, h: 4.5, base: [[-2.6, -1], [2.6, -1], ...Array.from({ length: 9 }, (_, i) => [2.6 * Math.cos(i * Math.PI / 8), 2.2 * Math.sin(i * Math.PI / 8) - 0.2])] }); texto(0, 0, 8.5, p.valor); }
  else if (t === "ci8" || t === "ci14") { const n = patas.length, w = 2.54 * n / 2 + 0.6; patas.forEach(([x, y]) => linea([[x, y, 0], [x, y, 2.2], [x, y * 0.75, 2.2]], "#b9bec6")); caja(-w / 2, -3, 1.2, w, 6, 2.8, "#222"); disco(-w / 2 + 1.3, 1.6, 4, 0.5, 0.1, "#ddd", 8); texto(0, 0, 5.2, p.valor); }
  else if (t === "cristal") { bajadas(1); caja(-5.5, -2, 1, 11, 4, 4.5, "#cfd3da"); texto(0, 0, 7, p.valor); }
  else if (t === "pot") { bajadas(1); disco(0, 0, 1, 5, 5, "#8b9199"); disco(0, 0, 6, 1.6, 6, "#ddd", 10); }
  else if (t === "entrada" || t === "salida") { const d = p.haciaDerecha ? 1 : -1; caja(-3, -4, 0, 6, 8, 6, "#c9a23e"); s.push({ k: "tubo", a: [d * 3, 0, 3.2], b: [d * 8, 0, 3.2], g: 5, col: "#d9b24a" }); s.push({ k: "tubo", a: [d * 7.9, 0, 3.2], b: [d * 8.1, 0, 3.2], g: 1.8, col: "#fff" }); }
  else if (t === "llave") { bajadas(1); caja(-4, -2.5, 0.5, 8, 5, 3.5, "#666c75"); linea([[0, 0, 4], [p.valor === "abierta" ? -3 : 3, 0, 9]], "#dde1e8", 1.6); }
  else if (t === "rele") { bajadas(0.6); caja(-8, -5.5, 0.6, 16, 11, 11, "#1f6fb2"); }
  else if (t === "pila") { patas.forEach(([x, y], i) => linea([[x, y, 0], [x, y, 2], [i ? 3 : -3, -4, 3]], i ? "#222" : "#c0392b", 1)); caja(-5, -10, 0, 10, 6, 14, "#2b2b2b"); caja(-5, -10, 14, 10, 6, 3, "#c8702a"); texto(0, -7, 19, `${p.valor} V`); }
  else if (t === "parlante") { bajadas(1); disco(0, 0, 1, 4.5, 3, "#777"); disco(0, 0, 4, 3, 0.4, "#333"); }
  else if (patas.length) { const [w, d] = tipo(p).cuerpo; bajadas(1); caja(-w / 2, -d / 2, 1, w, d, 4, "#3a5f7d"); texto(0, 0, 6.5, tipo(p).nombre.slice(0, 12)); }
  return s;
}
const oscurecer = (col, f) => { const n = col.length === 4 ? [...col.slice(1)].map((c) => c + c).join("") : col.slice(1, 7); return "#" + [0, 2, 4].map((i) => Math.round(parseInt(n.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join(""); };

// Proyección y orden de atrás para adelante. Devuelve elementos SVG con su profundidad.
function proyectar(giro, alto) {
  const a = giro * Math.PI / 180, e = alto * Math.PI / 180;
  return ([x, y, z]) => { const u = x * Math.cos(a) - y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a); return [u, v * Math.sin(e) - z * Math.cos(e), v * Math.cos(e) + z * Math.sin(e)]; };
}
function formas(solidos, mover, P, k) {
  const res = [], pts = (l) => l.map((q) => P(mover(q))), prom = (l) => l.reduce((s, q) => s + q[2], 0) / l.length;
  const xy = (q) => `${(q[0] * k).toFixed(1)},${(q[1] * k).toFixed(1)}`;
  const cara = (l, col) => { const q = pts(l); res.push([prom(q), `<polygon points="${q.map(xy).join(" ")}" fill="${col}" stroke="${oscurecer(col, 0.55)}" stroke-width=".6"/>`]); };
  const prisma = (base, z, h, col) => {
    base.forEach((a, i) => { const b = base[(i + 1) % base.length]; cara([[...a, z], [...b, z], [...b, z + h], [...a, z + h]], oscurecer(col, i % 2 ? 0.68 : 0.8)); });
    const q = pts(base.map((a) => [...a, z + h]));
    res.push([prom(q) + 0.3, `<polygon points="${q.map(xy).join(" ")}" fill="${col}" stroke="${oscurecer(col, 0.55)}" stroke-width=".6"/>`]);
  };
  for (const s of solidos) {
    if (s.k === "caja") prisma([[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.d], [s.x, s.y + s.d]], s.z, s.h, s.col);
    else if (s.k === "prisma") prisma(s.base, s.z, s.h, s.col);
    else if (s.k === "linea") for (let i = 1; i < s.pts.length; i++) { const q = pts([s.pts[i - 1], s.pts[i]]); res.push([prom(q) + 0.2, `<path d="M${xy(q[0])}L${xy(q[1])}" stroke="${s.col}" stroke-width="${(s.g * k).toFixed(1)}" stroke-linecap="round" fill="none"/>`]); }
    else if (s.k === "tubo") { const q = pts([s.a, s.b]); res.push([prom(q) + 0.5, `<path d="M${xy(q[0])}L${xy(q[1])}" stroke="${oscurecer(s.col, 0.6)}" stroke-width="${(s.g * k).toFixed(1)}" stroke-linecap="round"/><path d="M${xy(q[0])}L${xy(q[1])}" stroke="${s.col}" stroke-width="${(s.g * k * 0.86).toFixed(1)}" stroke-linecap="round"/>`]); }
    else if (s.k === "texto") { const [q] = pts([[s.x, s.y, s.z]]); res.push([q[2] + 6, `<text x="${(q[0] * k).toFixed(1)}" y="${(q[1] * k + 4).toFixed(1)}" text-anchor="middle" style="font-size:12px;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:3px">${esc(s.txt)}</text>`]); }
    else if (s.k === "luz") { const [q] = pts([[s.x, s.y, s.z]]); res.push([q[2] + 7, `<circle cx="${(q[0] * k).toFixed(1)}" cy="${(q[1] * k).toFixed(1)}" r="${(6 * k).toFixed(1)}" fill="#ff5a4a44"/>`]); }
  }
  return res;
}
const colocar = (x, y, giro) => ([a, b, z]) => { const [u, v] = rot(a, b, giro); return [u + x, v + y, z]; };

// La placa armada. puestos: qué componentes se muestran (todos si no se dice). hueco: el que se está por poner.
function escena(t, c, { alto = 430, puestos = null, encendidos = new Set(), giro = V3.giro, elev = V3.alto, zoom = 1, nombres = true, hueco = null, id = "", ancho = 720, rotulo = "" } = {}) {
  const P = proyectar(giro, elev), cx = t.ancho / 2, cy = t.alto / 2;
  const centro = ([x, y, z]) => [x - cx, y - cy, z];
  const radio = Math.hypot(t.ancho, t.alto) / 2 + 6, k = Math.min(ancho / (2 * radio), alto / (2 * radio * Math.max(Math.sin(elev * Math.PI / 180), 0.45) + 14)) * zoom;
  const xy = (q) => { const p = P(centro(q)); return `${(p[0] * k).toFixed(1)},${(p[1] * k).toFixed(1)}`; };
  const pol = (l, col, borde = "#0007") => `<polygon points="${l.map(xy).join(" ")}" fill="${col}" stroke="${borde}"/>`;
  const W = t.ancho, H = t.alto, lados = [[[0, H], [W, H]], [[W, H], [W, 0]], [[W, 0], [0, 0]], [[0, 0], [0, H]]];
  let s = lados.map(([a, b]) => ({ a, b, z: P(centro([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]))[2] })).sort((p, q) => p.z - q.z)
    .map(({ a, b }) => pol([[...a, 0], [...b, 0], [...b, -1.6], [...a, -1.6]], "#b9a45e")).join("");
  s += pol([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]], "#137245");
  // las pistas van abajo: se dibujan como vistas a través de la placa
  s += t.pistas.map((p) => `<polyline points="${p.puntos.map((q) => xy([...q, 0])).join(" ")}" fill="none" stroke="#d98a3a99" stroke-width="${(1.2 * k).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"/>`).join("");
  s += t.puentes.map(([a, b]) => `<polyline points="${xy([...a, 0.3])} ${xy([...b, 0.3])}" stroke="#fff" stroke-width="2" stroke-dasharray="6 4"/>`).join("");
  s += t.pads.map((p) => { const q = P(centro([p.x, p.y, 0])); return `<ellipse cx="${(q[0] * k).toFixed(1)}" cy="${(q[1] * k).toFixed(1)}" rx="${(0.9 * k).toFixed(1)}" ry="${(0.9 * k * Math.sin(elev * Math.PI / 180)).toFixed(1)}" fill="#e8c15a"/>`; }).join("");
  const todo = [], etiquetas = [];
  for (const p of c.partes) {
    if (!t.pos[p.id]) continue;
    const [x, y, g] = t.pos[p.id];
    if (puestos && !puestos.has(p.id)) continue;
    const derecha = x > t.ancho / 2;
    const conector = p.tipo === "entrada" || p.tipo === "salida";
    todo.push(...formas(pieza({ ...p, encendido: encendidos.has(p.id), haciaDerecha: derecha }), (q) => centro(colocar(x, y, conector ? 0 : g)(q)), P, k));
    if (nombres) etiquetas.push([p.id, P(centro([x, y + (conector ? 6 : 4.5), 0]))]);
  }
  s += todo.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("");
  if (hueco && t.pos[hueco]) { const [x, y] = t.pos[hueco], q = P(centro([x, y, 0])); s += `<ellipse cx="${q[0] * k}" cy="${q[1] * k}" rx="${6 * k}" ry="${6 * k * Math.sin(elev * Math.PI / 180)}" fill="#fff4" stroke="#fff" stroke-width="3" stroke-dasharray="7 5"/>`; }
  for (const p of c.partes) { // para poder tocar el componente y medirlo
    if (!t.pos[p.id] || (puestos && !puestos.has(p.id))) continue;
    const q = P(centro([t.pos[p.id][0], t.pos[p.id][1], 3]));
    s += `<circle cx="${(q[0] * k).toFixed(1)}" cy="${(q[1] * k).toFixed(1)}" r="${(3.4 * k).toFixed(1)}" fill="transparent" data-comp="${p.id}" style="cursor:pointer"><title>${p.id}</title></circle>`;
  }
  s += etiquetas.map(([n, q]) => `<g pointer-events="none" transform="translate(${(q[0] * k).toFixed(1)} ${(q[1] * k + 10).toFixed(1)})"><rect x="-17" y="-11" width="34" height="21" rx="5" fill="var(--p)" stroke="var(--a)" stroke-width="1.5"/><text text-anchor="middle" y="5" style="font-size:13px;fill:var(--t)">${n}</text></g>`).join("");
  return `<svg class="esc3d" ${id ? `id="${id}"` : ""} data-k="${k}" viewBox="${-ancho / 2} ${-alto / 2 - 8} ${ancho} ${alto}" style="width:100%;height:auto;max-height:${alto}px" role="img" aria-label="${rotulo || "La placa en 3D"}">${s}</svg>`;
}
const miniatura = (p) => {
  const P = proyectar(-25, 30), k = 3.4;
  const f = formas(pieza({ ...p, haciaDerecha: true }).filter((s) => s.k !== "texto"), (q) => q, P, k).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("");
  return `<svg class="mini" viewBox="-34 -34 68 46" aria-hidden="true">${f}</svg>`;
};

// ---------- placa ----------
async function trazado(extra = {}) {
  const c = CIR();
  const t = await api("lab_placa", { circuito: c, ...extra });
  c.placa = { ...c.placa, ancho: t.ancho, alto: t.alto, pos: t.pos };
  V3.placa = t;
  return t;
}
const conPartes = () => CIR().partes.some((p) => tipo(p).patillas.length);
const sinPartes = () => { $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Todavía no hay nada para armar</h2><p>Elegí un circuito en el menú o dibujá el tuyo en <b>Mi circuito</b>.</p>`); };
async function conPlaca(vista, pintar) {
  if (!conPartes()) return sinPartes();
  try { const t = await trazado(); if (E.solapa === "lab" && LB.vista === vista) pintar(t); }
  catch (e) { $("#lzona").innerHTML = tarjeta(`<p class="error" role="alert">✖ ${esc(e.message)}</p>`); }
}
function plano2d(t, c, { editable = false, soloCobre = false, mm = false } = {}) {
  const W = t.ancho, H = t.alto, negro = soloCobre ? "#000" : "#c8792a";
  let s = `<rect width="${W}" height="${H}" fill="${soloCobre ? "#fff" : "#0f5b38"}" ${soloCobre ? 'stroke="#000" stroke-width=".25"' : 'rx="1"'}/>`;
  s += t.pistas.map((p) => `<polyline points="${p.puntos.join(" ")}" fill="none" stroke="${negro}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>`).join("");
  s += t.pads.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="1" fill="${soloCobre ? "#000" : "#e8c15a"}"/><circle cx="${p.x}" cy="${p.y}" r=".4" fill="${soloCobre ? "#fff" : "#222"}"/>`).join("");
  if (!soloCobre) {
    s += t.puentes.map(([a, b]) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width=".5" stroke-dasharray="1.2 .8"/>`).join("");
    for (const p of c.partes) {
      if (!t.pos[p.id]) continue;
      const [x, y, g] = t.pos[p.id];
      let [w, h] = tipo(p).cuerpo; if (g % 180 === 90) [w, h] = [h, w];
      s += `<g data-pl="${p.id}" style="cursor:${editable ? "move" : "default"}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="1" fill="#ffffff14" stroke="${editable && LB.sel === p.id ? "#ffd23f" : "#fff"}" stroke-width="${editable && LB.sel === p.id ? 0.6 : 0.25}"/><text x="${x}" y="${y - h / 2 - 0.6}" text-anchor="middle" style="font-size:2.4px;fill:#fff">${p.id}</text></g>`;
    }
    s += `<text x="${W / 2}" y="${H - 1.2}" text-anchor="middle" style="font-size:2.4px;fill:#fff">${esc(c.nombre)}</text>`;
  }
  return `<svg ${editable ? 'id="plano"' : ""} viewBox="${soloCobre ? `0 0 ${W} ${H}` : `-2 -5 ${W + 4} ${H + 7}`}" style="${mm ? `width:${W}mm;height:${H}mm` : "width:100%;height:auto;max-height:calc(100vh - 290px);touch-action:none"}">${soloCobre ? "" : `<text x="${W / 2}" y="-1.5" text-anchor="middle" style="font-size:2.6px;fill:var(--s)">${W} × ${H} mm</text>`}${s}</svg>`;
}
function vistaPlaca() {
  conPlaca("placa", (t) => {
    const c = CIR();
    const n = (k, txt, v) => `<div class="fila">${txt}<input type="number" data-placa="${k}" value="${v}" aria-label="${txt}"></div>`;
    $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Placa · ${esc(c.nombre)}</h2><p class="sub">Arrastrá un componente para moverlo · R lo gira · las pistas van del lado de abajo</p>${plano2d(t, c, { editable: true })}`)
      + tarjeta(`<h2 style="margin-top:0">Placa</h2>${n("ancho", "Ancho (mm)", t.ancho)}${n("alto", "Alto (mm)", t.alto)}<div class="fila">Caras de cobre<b>1</b></div><div class="fila">Pista<b>1,2 mm</b></div>
      <h2>Revisión</h2>${t.revision.length ? t.revision.map((r) => `<p class="aviso">${esc(r)}</p>`).join("") : "<p>✔ Todo conectado</p><p>✔ Sin componentes encimados</p>"}`, "width:19rem");
    manejarPlano($("#plano"));
  });
}
function manejarPlano(el) {
  let g = null;
  const donde = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM().inverse()); return [p.x, p.y]; };
  el.onpointerdown = (e) => {
    const q = e.target.closest("[data-pl]"); if (e.button !== 0 || !q) return;
    const id = q.dataset.pl, pos = CIR().placa.pos[id], [x, y] = donde(e);
    LB.sel = id; g = { id, dx: pos[0] - x, dy: pos[1] - y, de: [e.clientX, e.clientY] };
    el.setPointerCapture(e.pointerId);
    el.querySelectorAll("[data-pl] rect").forEach((r) => r.setAttribute("stroke", r.parentNode.dataset.pl === id ? "#ffd23f" : "#fff"));
  };
  el.onpointermove = (e) => {
    if (!g || (!g.movido && Math.hypot(e.clientX - g.de[0], e.clientY - g.de[1]) < 5)) return;
    if (!g.movido) { recordarC(); g.movido = true; }
    const [x, y] = donde(e), pos = CIR().placa.pos[g.id], q = el.querySelector(`[data-pl=${g.id}]`);
    g.nuevo = [Math.round((x + g.dx) / 1.27) * 1.27, Math.round((y + g.dy) / 1.27) * 1.27];
    q.setAttribute("transform", `translate(${g.nuevo[0] - pos[0]} ${g.nuevo[1] - pos[1]})`);
  };
  el.onpointerup = () => {
    const f = g; g = null;
    if (!f?.movido) return;
    const pos = CIR().placa.pos[f.id]; [pos[0], pos[1]] = f.nuevo;
    guardarBorrador(); vistaPlaca();
  };
}
function menuPlaca(e) {
  const q = e.target.closest("[data-pl]");
  if (q) LB.sel = q.dataset.pl;
  return [["volver", "Girar", "R", () => ACC["l-girar"](), !CIR().placa?.pos?.[LB.sel]], ["centrar", "Acomodar solo", "", () => ACC["l-acomodar"]()], ["cubo", "Ver en 3D", "", () => irLab("3d")]];
}

// ---------- 3D con la bandeja de componentes ----------
const montables = () => CIR().partes.filter((p) => tipo(p).patillas.length);
const puestos = () => { const c = CIR(); c.placa ??= {}; c.placa.puestos ??= montables().map((p) => p.id); return new Set(c.placa.puestos); };
function detalle(p) {
  if (!p) return "<p class='sub'>Arrastrá un componente de la bandeja a la placa. Arrastrá el fondo para girar, rueda para acercar.</p>";
  const t = tipo(p);
  const marca = p.tipo === "res" ? `Franjas de color = ${valorVisible(p)}` : p.tipo === "cap" && codigoCap(p.valor) ? `Dice <b>${codigoCap(p.valor)}</b> = ${valorVisible(p)}` : valorVisible(p);
  return `<div class="marco"><b>${p.id} · ${esc(t.nombre)}</b><br>${marca}<br>${t.polar ? "⚠ <b>Tiene polaridad</b><br>" : ""}${esc(t.info)}</div>`;
}
function vista3d() {
  conPlaca("3d", () => {
    $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Placa en 3D · ${esc(CIR().nombre)}</h2><p class="sub" id="msj3d">Arrastrá el fondo para girar · rueda para acercar</p><div id="vista3"></div>`) + tarjeta("", "width:21rem", "bandeja");
    pintar3d();
  });
}
function pintar3d(hueco = null) {
  const z = $("#vista3"); if (!z) return;
  const c = CIR(), ya = puestos();
  z.innerHTML = escena(V3.placa, c, { alto: Math.max(300, innerHeight - 290), puestos: ya, zoom: V3.zoom, hueco, id: "tres", encendidos: encendidos() });
  $("#bandeja").innerHTML = `<h2 style="margin-top:0">Componentes</h2>${montables().map((p) => `<button class="pz" data-pz="${p.id}" aria-current="${p.id === V3.mano}">${miniatura(p)}<span>${p.id} · ${esc(valorVisible(p) || tipo(p).nombre)}</span><small>${ya.has(p.id) ? "✔ puesto" : "falta"}</small></button>`).join("")}${detalle(c.partes.find((p) => p.id === V3.mano))}`;
  let g = null;
  const svgEl = $("#tres");
  svgEl.style.touchAction = "none"; svgEl.style.cursor = "grab";
  svgEl.onpointerdown = (e) => { g = [e.clientX, e.clientY]; svgEl.setPointerCapture(e.pointerId); };
  svgEl.onpointermove = (e) => {
    if (!g) return;
    V3.giro += (e.clientX - g[0]) * 0.5; V3.alto = Math.max(12, Math.min(90, V3.alto + (e.clientY - g[1]) * 0.4)); g = [e.clientX, e.clientY];
    // se redibuja solo el contenido para no perder el puntero capturado
    const t = document.createElement("div"); t.innerHTML = escena(V3.placa, c, { alto: Math.max(300, innerHeight - 290), puestos: ya, zoom: V3.zoom, encendidos: encendidos() });
    svgEl.setAttribute("viewBox", t.firstChild.getAttribute("viewBox")); svgEl.innerHTML = t.firstChild.innerHTML; svgEl.dataset.k = t.firstChild.dataset.k;
  };
  svgEl.onpointerup = svgEl.onpointercancel = () => { g = null; };
  svgEl.onwheel = (e) => { e.preventDefault(); V3.zoom = Math.max(0.5, Math.min(3, V3.zoom * (e.deltaY < 0 ? 1.12 : 0.89))); pintar3d(); };
}
// El punto de la placa que queda debajo del puntero
function puntoEnPlaca(e) {
  const s = $("#tres"), b = s.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return null;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()), k = Number(s.dataset.k);
  const a = V3.giro * Math.PI / 180, u = p.x / k, v = p.y / k / Math.sin(V3.alto * Math.PI / 180);
  return [u * Math.cos(a) + v * Math.sin(a) + V3.placa.ancho / 2, -u * Math.sin(a) + v * Math.cos(a) + V3.placa.alto / 2];
}
function ponerEn(id, punto) {
  const msj = $("#msj3d");
  if (!punto) return pintar3d();
  const [x, y] = V3.placa.pos[id];
  if (Math.hypot(punto[0] - x, punto[1] - y) < 7) {
    const c = CIR(); c.placa.puestos = [...new Set([...puestos(), id])]; guardarBorrador(); V3.mano = id; pintar3d();
    $("#msj3d").textContent = `✔ ${id} puesto en su lugar.`;
  } else { pintar3d(id); msj.textContent = `Ahí no va ${id}: soltalo sobre el círculo de rayas.`; }
}
function arrastrarPieza(e, id) {
  const p = CIR().partes.find((x) => x.id === id), de = [e.clientX, e.clientY];
  let f = null;
  V3.mano = id;
  const mover = (m) => {
    if (!f && Math.hypot(m.clientX - de[0], m.clientY - de[1]) < 8) return;
    if (!f) { const c = CIR(); c.placa.puestos = [...puestos()].filter((x) => x !== id); pintar3d(id); f = document.body.appendChild(Object.assign(document.createElement("div"), { className: "fantasma", innerHTML: miniatura(p) })); }
    f.style.left = m.clientX - 34 + "px"; f.style.top = m.clientY - 30 + "px";
  };
  const soltar = (m) => {
    removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar);
    if (!f) return pintar3d(puestos().has(id) ? null : id);
    f.remove(); ponerEn(id, puntoEnPlaca(m));
  };
  addEventListener("pointermove", mover); addEventListener("pointerup", soltar);
}

// ---------- armado paso a paso ----------
function pasosArmado(t, c) {
  const de = (...tipos) => montables().filter((p) => tipos.includes(p.tipo));
  const lista = (ps) => ps.map((p) => `${p.id} (${valorVisible(p) || tipo(p).nombre})`).join(", ");
  const pasos = [], puestosYa = new Set();
  const cuenta = {};
  for (const p of montables()) { const k = `${tipo(p).nombre} ${valorVisible(p)}`.trim(); cuenta[k] = (cuenta[k] ?? 0) + 1; }
  pasos.push({ titulo: "Juntá los materiales", textos: [`Placa de una cara de ${t.ancho} × ${t.alto} mm.`, ...Object.entries(cuenta).map(([k, n]) => `${n} × ${k}`), "Soldador de 30 W, estaño, alicate y multímetro."], dibujo: () => `<div class="piezas">${montables().map((p) => `<figure>${miniatura(p)}<figcaption>${p.id}</figcaption></figure>`).join("")}</div>` });
  pasos.push({ titulo: "Pasá el dibujo al cobre", textos: ["Imprimí la guía (botón Imprimir guía) al 100 % con impresora láser, en papel satinado, y recortá el dibujo «tamaño real» de la primera hoja. No lo espejes.", "Apoyá la tinta contra el cobre y planchá con calor fuerte 3 o 4 minutos.", "Mojá, sacá el papel y repasá lo que haya quedado cortado con marcador permanente."], dibujo: () => plano2d(t, c, { soloCobre: true }) });
  pasos.push({ titulo: "Atacá y limpiá la placa", textos: ["Sumergila en percloruro férrico hasta que desaparezca el cobre sobrante (10 a 30 minutos).", "Usá guantes y anteojos, en un lugar ventilado. No tires el líquido al desagüe.", "Lavá, sacá la tinta con alcohol y brillá las pistas."], dibujo: () => plano2d(t, c) });
  pasos.push({ titulo: "Perforá", textos: ["Mecha de 0,8 mm para resistencias, capacitores y diodos; 1 mm para el resto; 1,3 mm para conectores.", `Son ${t.pads.length} agujeros.`], dibujo: () => plano2d(t, c) });
  if (de("bob").length) pasos.push({ titulo: `Bobiná ${de("bob").map((p) => p.id).join(" y ")}`, textos: [...de("bob").map((p) => `${p.id}: ${valorVisible(p)}. Calculalo en Bobinas y toroides → Bobina al aire.`), "Enrollá sobre el vástago liso de una mecha y raspá el esmalte de las puntas."], dibujo: () => `<div class="piezas">${de("bob").map((p) => `<figure>${miniatura(p)}<figcaption>${p.id} ${valorVisible(p)}</figcaption></figure>`).join("")}</div>` });
  if (t.puentes.length) pasos.push({ titulo: "Soldá los puentes", textos: [`Soldá ${t.puentes.length} puentes de alambre donde el dibujo muestra la línea de rayas.`], dibujo: () => plano2d(t, c) });
  for (const [titulo, tipos] of [["Soldá las resistencias y diodos", ["res", "diodo", "zener"]], ["Soldá los capacitores", ["cap", "elec", "var"]], ["Soldá transistores, integrados y cristales", ["tran", "mosfet", "ci8", "ci14", "cristal"]],
    ["Soldá las bobinas y transformadores", ["bob", "tor", "trafo"]], ["Soldá el resto y los conectores", Object.keys(LB.datos.tipos).filter((k) => !["res", "diodo", "zener", "mosfet", "cap", "elec", "var", "tran", "ci8", "ci14", "cristal", "bob", "tor", "trafo"].includes(k))]]) {
    const ps = de(...tipos);
    if (!ps.length) continue;
    ps.forEach((p) => puestosYa.add(p.id));
    const hasta = new Set(puestosYa);
    pasos.push({ titulo, textos: [`Colocá: ${lista(ps)}.`, ...ps.some((p) => tipo(p).polar) ? [`⚠ Ojo con la polaridad de ${ps.filter((p) => tipo(p).polar).map((p) => p.id).join(", ")}.`] : [], "Doblá las patas, soldá del lado del cobre y cortá lo que sobra."], dibujo: () => escena(t, c, { alto: 330, puestos: hasta, giro: -25, elev: 45 }) });
  }
  pasos.push({ titulo: "Revisá que no haya cortos", textos: ["Con el multímetro en continuidad, comprobá que las pistas vecinas no se toquen.", "Mirá cada soldadura: tiene que quedar brillante y con forma de cono."], dibujo: () => plano2d(t, c) });
  pasos.push({ titulo: "Probalo", textos: c.partes.some((p) => p.tipo === "entrada") ? ["Conectá una carga de 50 Ω a la salida y medí la ROE con poca potencia o con el NanoVNA.", "Compará con la prueba del circuito. En VHF puede hacer falta apretar o estirar las bobinas."] : ["Revisá la polaridad de la pila antes de conectarla.", "Medí la corriente y compará con la prueba del circuito."], dibujo: () => escena(t, c, { alto: 330, giro: -25, elev: 45, encendidos: encendidos() }) });
  return pasos;
}
function vistaArmado() {
  conPlaca("armado", (t) => {
    const c = CIR(), pasos = pasosArmado(t, c), hechos = new Set(c.placa.hechos ?? []);
    LB.paso = Math.max(0, Math.min(LB.paso ?? 0, pasos.length - 1));
    const p = pasos[LB.paso];
    $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Armado · ${esc(c.nombre)}</h2><div class="puntos">${pasos.map((x, i) => `<button data-lpaso="${i}" aria-current="${i === LB.paso}" title="${esc(x.titulo)}">${hechos.has(i) ? "✔" : i + 1}</button>`).join("")}</div>
      <h2>Paso ${LB.paso + 1} de ${pasos.length}: ${esc(p.titulo)}</h2><div class="dibujolab">${p.dibujo()}</div><ul class="textos">${p.textos.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`);
    $("#botones").innerHTML = botonesLab();
  });
}

// ---------- archivos para fabricar ----------
function vistaFabricar() {
  conPlaca("fabricar", async (t) => {
    try { LB.fab = await api("lab_fabricar", { circuito: CIR() }); } catch (e) { $("#lzona").innerHTML = tarjeta(`<p class="error">✖ ${esc(e.message)}</p>`); return; }
    $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Archivos para fabricar · ${esc(CIR().nombre)}</h2><table><thead><tr><th>Para qué</th><th>Archivo</th></tr></thead><tbody>${LB.fab.archivos.map((a) => `<tr><td>${a.que}</td><td>${esc(a.nombre)}</td></tr>`).join("")}</tbody></table>
      <h2>Para el pedido</h2><p>${t.ancho} × ${t.alto} mm · 1 cara (cobre abajo) · FR4 de 1,6 mm · cobre 35 µm</p>${t.puentes.length ? `<p class="aviso">Lleva ${t.puentes.length} puentes de alambre que la fábrica no pone: soldalos vos.</p>` : ""}
      <p class="sub">Antes de encargar, abrí los archivos en el visor de la fábrica o en KiCad y revisalos. Antenero no envía nada: subís el .zip vos.</p>`);
  });
}

function eventosPlaca() {
  Object.assign(ACC, {
    "l-acomodar": async () => { recordarC(); await trazado({ acomodar: true }); guardarBorrador(); pintarLab(); },
    "l-girar": () => { const p = CIR().placa?.pos?.[LB.sel]; if (!p) return avisar("Primero elegí un componente de la placa."); recordarC(); p[2] = (p[2] + 90) % 360; guardarBorrador(); vistaPlaca(); },
    "l-poner": () => { CIR().placa.puestos = montables().map((p) => p.id); guardarBorrador(); pintar3d(); },
    "l-sacar": () => { CIR().placa.puestos = []; V3.mano = null; guardarBorrador(); pintar3d(); },
    "l-foto": () => {
      const s = $("#tres") ?? $("#osc"); if (!s) return;
      const copiaS = s.cloneNode(true), css = getComputedStyle(document.documentElement);
      copiaS.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copiaS.removeAttribute("style");
      const [, , w, h] = copiaS.getAttribute("viewBox").split(" ").map(Number); copiaS.setAttribute("width", w * 2); copiaS.setAttribute("height", h * 2);
      bajar(`${LB.vista === "osc" ? "osciloscopio" : "placa"}.svg`, copiaS.outerHTML.replace(/var\((--[a-z]+)\)/g, (_, v) => css.getPropertyValue(v).trim()), "image/svg+xml");
    },
    "l-hecho": () => { const c = CIR(), h = new Set(c.placa.hechos ?? []); h.has(LB.paso) ? h.delete(LB.paso) : h.add(LB.paso); c.placa.hechos = [...h]; guardarBorrador(); vistaArmado(); },
    "l-ant": () => { LB.paso--; vistaArmado(); }, "l-sig": () => { LB.paso++; vistaArmado(); },
    "l-zip": () => LB.fab && bajar(LB.fab.nombre, Uint8Array.from(atob(LB.fab.zip), (c) => c.charCodeAt(0)), "application/zip"),
    "l-kicad": () => { const a = LB.fab?.archivos.find((x) => x.texto); if (a) bajar(a.nombre, a.texto); },
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-lpaso]"); if (b) { LB.paso = Number(b.dataset.lpaso); vistaArmado(); }
    const z = e.target.closest("button[data-pz]"); if (z && e.detail === 0) { CIR().placa.puestos = [...new Set([...puestos(), z.dataset.pz])]; V3.mano = z.dataset.pz; pintar3d(); }
  });
  document.addEventListener("pointerdown", (e) => { const b = e.target.closest?.("button[data-pz]"); if (b && e.button === 0) { e.preventDefault(); arrastrarPieza(e, b.dataset.pz); } });
  document.addEventListener("change", (e) => {
    const k = e.target.dataset.placa; if (!k) return;
    recordarC(); CIR().placa[k] = Number(e.target.value); guardarBorrador(); vistaPlaca();
  });
}
