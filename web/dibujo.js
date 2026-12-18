"use strict";
// Dibujo libre: alambres en 3D o en vistas planas, con imán a la grilla, y su simulación.
const D = { w: [], alim: { i: 0, pos: 50 }, desde: 144, hasta: 146, suelo: "no", z0: 50,
  sel: 0, ver: "dibujo", vista: "3d", iman: 0.1, alturaZ: 0, giro: -30, alto: 25, esc: 150, centro: [0, 0, 0], atras: [], res: null, error: "", calculando: false, cargado: false, reloj: 0 };
const VISTAS = { "3d": [-30, 25], planta: [0, 90], frente: [0, 0], perfil: [90, 0] };
const copia = (x) => JSON.parse(JSON.stringify(x));
const datosDibujo = () => ({ alambres: D.w, alim: D.alim, desde: D.desde, hasta: D.hasta, suelo: D.suelo, z0: D.z0 });
const largo = (w) => Math.hypot(...w.a.map((c, k) => c - w.b[k]));
const m3 = (v) => String(Math.round(v * 1000) / 1000);

function cargarDibujo(d) {
  D.w = copia(d.alambres ?? []); D.alim = copia(d.alim ?? { i: 0, pos: 50 });
  for (const k of ["desde", "hasta", "suelo", "z0"]) if (d[k] !== undefined) D[k] = d[k];
  D.sel = D.alim.i < D.w.length ? D.alim.i : 0; D.res = null; D.error = ""; D.ver = "dibujo";
}
const recordar = () => { D.atras.push(copia(datosDibujo())); if (D.atras.length > 60) D.atras.shift(); };
function cambiado() {
  D.res = null; D.error = "";
  clearTimeout(D.reloj); D.reloj = setTimeout(() => api("borrador", datosDibujo()).catch(() => {}), 600);
}
function ajustarVista() {
  const p = D.w.flatMap((w) => [w.a, w.b]);
  if (!p.length) { D.centro = [0, 0, D.alturaZ]; D.esc = 150; return; }
  const min = [0, 1, 2].map((k) => Math.min(...p.map((x) => x[k]))), max = [0, 1, 2].map((k) => Math.max(...p.map((x) => x[k])));
  D.centro = min.map((v, k) => (v + max[k]) / 2);
  const cv = $("#lapiz"), lado = cv ? Math.min(cv.clientWidth, cv.clientHeight * 1.5) : 600;
  D.esc = Math.max(1, Math.min(2000, lado * 0.72 / (Math.max(...max.map((v, k) => v - min[k])) || 1)));
}

// ---------- proyección ----------
function proy(p, W, H) { // X a la derecha, Y hacia el fondo, Z arriba
  const a = D.giro * Math.PI / 180, b = D.alto * Math.PI / 180, x = p[0] - D.centro[0], y = -(p[1] - D.centro[1]), z = p[2] - D.centro[2];
  const u = x * Math.cos(a) - y * Math.sin(a), w = x * Math.sin(a) + y * Math.cos(a);
  return [W / 2 + u * D.esc, H / 2 - (z * Math.cos(b) - w * Math.sin(b)) * D.esc];
}
// El punto del plano «coordenada k = valor» que cae en ese lugar de la pantalla
function enPlano(sx, sy, k, valor, W, H) {
  const libres = [0, 1, 2].filter((i) => i !== k), base = [0, 0, 0]; base[k] = valor;
  const o = proy(base, W, H), e = libres.map((i) => { const q = [...base]; q[i] += 1; const s = proy(q, W, H); return [s[0] - o[0], s[1] - o[1]]; });
  const det = e[0][0] * e[1][1] - e[1][0] * e[0][1];
  if (Math.abs(det) < 1e-3 * D.esc * D.esc) return null; // el plano se ve de canto
  const dx = sx - o[0], dy = sy - o[1], r = [...base];
  r[libres[0]] = (dx * e[1][1] - e[1][0] * dy) / det; r[libres[1]] = (e[0][0] * dy - dx * e[0][1]) / det;
  return r.map((v, i) => i === k ? v : Math.round(Math.round(v / D.iman) * D.iman * 1000) / 1000);
}
const planoDeDibujo = () => D.vista === "frente" ? [1, 0] : D.vista === "perfil" ? [0, 0] : [2, D.alturaZ];
function cercano(sx, sy, W, H, salvo = null) { // una punta ya dibujada cerca del cursor
  let mejor = null, dist = 12;
  D.w.forEach((w, i) => ["a", "b"].forEach((e) => { if (w === salvo) return; const s = proy(w[e], W, H), d = Math.hypot(s[0] - sx, s[1] - sy); if (d < dist) { dist = d; mejor = { i, e, p: w[e] }; } }));
  return mejor;
}
function sobreAlambre(sx, sy, W, H, salvo = null) { // alambre bajo el cursor y en qué fracción de su largo
  let mejor = null, dist = 9;
  D.w.forEach((w, i) => {
    if (w === salvo) return;
    const a = proy(w.a, W, H), b = proy(w.b, W, H), vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((sx - a[0]) * vx + (sy - a[1]) * vy) / (vx * vx + vy * vy || 1)));
    const d = Math.hypot(a[0] + vx * t - sx, a[1] + vy * t - sy);
    if (d < dist) { dist = d; mejor = { i, t }; }
  });
  return mejor;
}
// si una punta nueva cae en el medio de otro alambre, se divide ahí para que queden unidos
function unir(p, salvo) {
  D.w.forEach((w, i) => {
    if (w === salvo) return;
    const v = w.b.map((c, k) => c - w.a[k]), L2 = v.reduce((s, c) => s + c * c, 0), t = p.reduce((s, c, k) => s + (c - w.a[k]) * v[k], 0) / (L2 || 1);
    if (t > 0.01 && t < 0.99 && Math.hypot(...p.map((c, k) => c - w.a[k] - v[k] * t)) < 0.002) dividir(i, t, p);
  });
}
function dividir(i, t = 0.5, punto = null) {
  const w = D.w[i], medio = punto ?? w.a.map((c, k) => Math.round((c + (w.b[k] - c) * t) * 1000) / 1000);
  const segundo = { ...copia(w), a: [...medio], uh: 0 };
  w.b = [...medio]; D.w.push(segundo);
  if (D.alim.i === i) { const f = D.alim.pos / 100; D.alim = f <= t ? { i, pos: Math.round(f / t * 100) } : { i: D.w.length - 1, pos: Math.round((f - t) / (1 - t) * 100) }; }
}

// ---------- acciones ----------
const hacer = (f) => { recordar(); f(); cambiado(); pintarDibujo(); };
const haySel = () => D.w[D.sel] !== undefined;
const acciones = {
  alimentar: (pos = 50) => haySel() && hacer(() => { D.alim = { i: D.sel, pos }; }),
  bobina: () => haySel() && hacer(() => { D.w[D.sel].uh = D.w[D.sel].uh ? 0 : 5; }),
  dividir: () => haySel() && hacer(() => dividir(D.sel)),
  duplicar: () => haySel() && hacer(() => { const w = copia(D.w[D.sel]); w.a[2] += Math.max(D.iman, 0.1); w.b[2] += Math.max(D.iman, 0.1); D.w.push(w); D.sel = D.w.length - 1; }),
  quitar: () => haySel() && hacer(() => {
    D.w.splice(D.sel, 1);
    if (D.alim.i === D.sel) D.alim = { i: 0, pos: 50 }; else if (D.alim.i > D.sel) D.alim.i--;
    D.sel = Math.max(0, D.sel - 1);
  }),
  agregar: () => hacer(() => { const z = D.alturaZ + D.w.length * Math.max(D.iman, 0.1); D.w.push({ a: [0, -0.5, z], b: [0, 0.5, z], d: 2, uh: 0, pos: 50 }); D.sel = D.w.length - 1; ajustarVista(); }),
};
const botonesDibujo = () => `<button class="b pri" data-acc="d-simular" ${D.calculando || !D.w.length ? "disabled" : ""}>${ic("simular")}Simular</button><button class="b ok" data-acc="d-agregar">${ic("mas")}Agregar alambre</button><button class="b editar" data-acc="d-deshacer" ${D.atras.length ? "" : "disabled"}>${ic("volver")}Deshacer</button><button class="b" data-acc="d-guardar">${ic("guardar")}Guardar dibujo</button>`;

function pantallaDibujo() {
  if (!D.cargado) { D.cargado = true; if (E.datos.borrador.alambres) cargarDibujo(E.datos.borrador); }
  $("#cuerpo").innerHTML = `<div class="card" style="flex:1;display:flex;flex-direction:column" id="zona-dib"></div><div class="card lado" style="width:27rem" id="lado-dib"></div>`;
  ajustarVista(); pintarDibujo(); ajustarVista(); dibujarLapiz();
}

function pintarDibujo() {
  const zona = $("#zona-dib"); if (E.solapa !== "dibujo" || !zona) return;
  $("#botones").innerHTML = botonesDibujo();
  const r = D.res, aviso = D.calculando ? `<p class="aviso"><span class="rueda"></span>Simulando…</p>` : D.error ? `<p class="error" role="alert">✖ ${esc(D.error)}</p>` : "";
  zona.innerHTML = `<div class="fila" style="justify-content:flex-start;flex-wrap:wrap;margin-top:0">${sg("dver", [["dibujo", "Dibujo"], ["res", "Resultado"]], D.ver)}
    ${D.ver === "dibujo" ? sg("dvista", [["3d", "3D"], ["planta", "Planta"], ["frente", "Frente"], ["perfil", "Perfil"]], D.vista) + " Imán " + sg("iman", [[0.01, "1 cm"], [0.05, "5"], [0.1, "10"], [0.5, "50"], [1, "1 m"]], D.iman) : ""}</div>
    ${aviso}<div style="flex:1;min-height:0;position:relative" id="lienzo-dib"></div>
    <div class="sub">${D.ver === "dibujo" ? "Arrastrá para dibujar · botón central o Mayús para girar · rueda para acercar · clic derecho: menú" : ""}</div>`;
  const lienzo = $("#lienzo-dib"), alto = lienzo.clientHeight;
  if (D.ver === "dibujo") {
    lienzo.innerHTML = `<canvas id="lapiz" tabindex="0" aria-label="Dibujo de la antena" style="position:absolute;height:${alto}px"></canvas>`;
    dibujarLapiz(); manejarLapiz($("#lapiz"));
  } else if (!r) lienzo.innerHTML = "<p>Apretá <b>Simular</b> para ver el resultado.</p>";
  else {
    const b = r.bandas[0];
    lienzo.innerHTML = `<div style="height:${alto}px;overflow:auto"><canvas id="c3" tabindex="0" aria-label="Lóbulo de radiación" style="height:${Math.max(220, alto - 250)}px"></canvas>
      <table><thead><tr><th>${coma(b.centro, 3)} MHz</th><th class="n">ROE (${miles(D.z0)} Ω)</th><th class="n">Impedancia</th><th class="n">Ganancia</th><th class="n">Frente/espalda</th></tr></thead><tbody><tr><td>Tu dibujo</td><td class="n">${coma(b.roe, 2)}</td><td class="n">${coma(b.r, 0)} ${b.x < 0 ? "−" : "+"} j${coma(Math.abs(b.x), 0)} Ω</td><td class="n">${coma(b.ganancia)} dBi</td><td class="n">${coma(b.fb, 0)} dB</td></tr></tbody></table>${curva(b, b)}</div>`;
    redibujarD(); girar($("#c3"), redibujarD);
  }
  pintarLado();
}
function redibujarD() {
  const cv = $("#c3"); if (!cv || E.solapa !== "dibujo" || !D.res) return;
  dibujar3d(cv, { mia: D.res.bandas[0], original: D.res.bandas[0], fantasma: false, alambres: D.res.alambres, alimentado: D.res.alimentado });
}

function pintarLado() {
  const z = $("#lado-dib"); if (!z) return;
  const w = D.w[D.sel], n = (id, t, v, extra = "") => `<div class="fila">${t}<input type="number" step="any" data-d="${id}" value="${v}" aria-label="${t}" ${extra}></div>`;
  const xyz = (e, t) => `<div class="fila xyz">${t}<span>${[0, 1, 2].map((k) => `<input type="number" step="${D.iman}" data-d="${e}${k}" value="${m3(w[e][k])}" aria-label="${t} ${"XYZ"[k]}">`).join(" ")}</span></div>`;
  z.innerHTML = `<h2>Alambres <small>${D.w.length}</small></h2>${D.w.length ? `<div style="max-height:9rem;overflow:auto"><table><thead><tr><th>N.º</th><th class="n">Largo</th><th class="n">Ø mm</th><th></th></tr></thead><tbody>${D.w.map((x, i) => `<tr data-al="${i}" class="${i === D.sel ? "sel" : ""}"><td>${i + 1}</td><td class="n">${coma(largo(x), 3)} m</td><td class="n">${coma(x.d, 1)}</td><td>${D.alim.i === i ? "● alimentado" : ""}${x.uh ? " bobina" : ""}</td></tr>`).join("")}</tbody></table></div>` : "<p class='sub'>Todavía no dibujaste nada.</p>"}
    ${w ? `<h2>Alambre ${D.sel + 1} <small>X, Y, Z en metros</small></h2>${xyz("a", "Desde")}${xyz("b", "Hasta")}${n("largo", "Largo (m)", m3(largo(w)))}${n("d", "Diámetro (mm)", w.d)}
    <div class="fila">Alimentado ${sg("alim", [["no", "No"], ["si", "Sí"]], D.alim.i === D.sel ? "si" : "no")}</div>${D.alim.i === D.sel ? n("apos", "Punto de alimentación (%)", D.alim.pos) : ""}
    ${n("uh", "Bobina (µH, 0 = sin)", w.uh)}${w.uh ? n("pos", "Posición de la bobina (%)", w.pos) : ""}` : ""}
    <h2>Simulación</h2>${n("desde", "Desde (MHz)", D.desde)}${n("hasta", "Hasta (MHz)", D.hasta)}<div class="fila">Suelo ${sg("suelo", [["no", "Sin suelo"], ["perfecto", "Perfecto"], ["real", "Real"]], D.suelo)}</div>
    ${n("z0", "Impedancia del cable (Ω)", D.z0)}${n("alturaZ", "Altura donde dibujás (m)", D.alturaZ)}
    <h2>Mis dibujos</h2>${E.datos.dibujos.length ? E.datos.dibujos.map((x, i) => `<div class="fila"><span>${esc(x.nombre)}</span><span><button class="b ver" style="min-width:0" data-acc="d-abrir" data-i="${i}">Abrir</button> <button class="b quitar" style="min-width:0" data-acc="d-borrar" data-i="${i}">Quitar</button></span></div>`).join("") : "<p class='sub'>Ninguno guardado todavía.</p>"}`;
}

function dibujarLapiz(nuevo = null) {
  const cv = $("#lapiz"); if (!cv || E.solapa !== "dibujo") return;
  const W = cv.clientWidth, H = cv.clientHeight, e = window.devicePixelRatio || 1;
  cv.width = W * e; cv.height = H * e;
  const x = cv.getContext("2d"); x.scale(e, e);
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n);
  const linea = (p, q, color, ancho, raya = []) => { const a = proy(p, W, H), b = proy(q, W, H); x.strokeStyle = color; x.lineWidth = ancho; x.setLineDash(raya); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); x.setLineDash([]); };
  // grilla en el plano donde se dibuja: la separación se elige para que no quede apretada
  const [k, valor] = planoDeDibujo(), [i, j] = [0, 1, 2].filter((n) => n !== k);
  let paso = D.iman; while (paso * D.esc < 24) paso *= paso.toString().startsWith("0.05") || paso.toString().startsWith("5") ? 2 : 5;
  const n = Math.ceil(Math.max(W, H) / D.esc / paso / 2) + 2, ci_ = Math.round(D.centro[i] / paso), cj = Math.round(D.centro[j] / paso);
  for (let m = -n; m <= n; m++) for (const [fijo, libre, c, o] of [[i, j, ci_, cj], [j, i, cj, ci_]]) {
    const p = [0, 0, 0], q = [0, 0, 0]; p[k] = q[k] = valor; p[fijo] = q[fijo] = (c + m) * paso; p[libre] = (o - n) * paso; q[libre] = (o + n) * paso;
    linea(p, q, c + m === 0 ? v("--s") : v("--l"), 1);
  }
  D.w.forEach((w, idx) => {
    linea(w.a, w.b, idx === D.sel ? v("--a") : v("--t"), idx === D.sel ? 6 : 3);
    for (const p of [w.a, w.b]) { x.fillStyle = v("--t"); x.beginPath(); x.arc(...proy(p, W, H), 5, 0, 7); x.fill(); if (D.suelo !== "no" && p[2] > 0) linea(p, [p[0], p[1], 0], v("--s"), 1, [4, 4]); }
    const m = proy(w.a.map((c, q) => (c + w.b[q]) / 2), W, H); x.fillStyle = v("--s"); x.font = "14px sans-serif"; x.fillText(String(idx + 1), m[0] + 7, m[1] - 7);
  });
  const a = D.w[D.alim.i];
  if (a) { const p = proy(a.a.map((c, q) => c + (a.b[q] - c) * D.alim.pos / 100), W, H); x.fillStyle = v("--er"); x.beginPath(); x.arc(...p, 8, 0, 7); x.fill(); x.fillStyle = v("--t"); x.font = "15px sans-serif"; x.fillText("Alimentación", p[0] + 11, p[1] - 9); }
  if (nuevo) { linea(nuevo.a, nuevo.b, v("--a"), 3, [7, 5]); const s = proy(nuevo.b, W, H); x.fillStyle = v("--t"); x.font = "bold 15px sans-serif"; x.fillText(`${coma(largo(nuevo), 3)} m`, s[0] + 10, s[1] + 18); }
  // ejes
  const o = [46, H - 40];
  [["X", [1, 0, 0], "#c0392b"], ["Y", [0, 1, 0], "#1e8449"], ["Z", [0, 0, 1], "#2471a3"]].forEach(([t, d, color]) => {
    const p0 = proy(D.centro, W, H), p1 = proy(D.centro.map((c, q) => c + d[q] * 34 / D.esc), W, H), q = [o[0] + p1[0] - p0[0], o[1] + p1[1] - p0[1]];
    x.strokeStyle = color; x.lineWidth = 3; x.beginPath(); x.moveTo(...o); x.lineTo(...q); x.stroke(); x.fillStyle = v("--t"); x.font = "14px sans-serif"; x.fillText(t, q[0] + 3, q[1]);
  });
}

function manejarLapiz(cv) {
  let g = null;
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, b.width, b.height]; };
  cv.onpointerdown = (e) => {
    const [sx, sy, W, H] = pos(e);
    cv.setPointerCapture(e.pointerId);
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) { e.preventDefault(); g = { tipo: "girar", de: [sx, sy] }; return; }
    if (e.button !== 0) return;
    const punta = cercano(sx, sy, W, H);
    if (punta) { // mover la punta (y las que estén unidas a ella)
      const unidas = D.w.flatMap((w) => ["a", "b"].filter((k) => Math.hypot(...w[k].map((c, i) => c - punta.p[i])) < 1e-6).map((k) => [w, k]));
      g = { tipo: "mover", punta, unidas, de: [sx, sy] }; D.sel = punta.i;
    } else g = { tipo: "nuevo", de: [sx, sy], sobre: sobreAlambre(sx, sy, W, H) };
  };
  cv.onpointermove = (e) => {
    if (!g) return;
    const [sx, sy, W, H] = pos(e), lejos = Math.hypot(sx - g.de[0], sy - g.de[1]) > 8;
    if (g.tipo === "girar") { D.giro += (sx - g.de[0]) * 0.5; D.alto = Math.max(-89, Math.min(90, D.alto + (sy - g.de[1]) * 0.5)); g.de = [sx, sy]; D.vista = "3d"; return dibujarLapiz(); }
    if (!lejos && !g.activo) return;
    const [k, valor] = planoDeDibujo();
    if (g.tipo === "mover") {
      const p = enPlano(sx, sy, k, g.punta.p[k], W, H); if (!p) return;
      if (!g.activo) { recordar(); g.activo = true; }
      const otra = cercano(sx, sy, W, H, D.w[g.punta.i]);
      const destino = otra && !g.unidas.some(([w]) => w === D.w[otra.i]) ? otra.p : p;
      g.unidas.forEach(([w, q]) => { w[q] = [...destino]; });
      return dibujarLapiz();
    }
    const desde = cercano(...g.de, W, H)?.p ?? (g.sobre ? D.w[g.sobre.i].a.map((c, i) => Math.round((c + (D.w[g.sobre.i].b[i] - c) * g.sobre.t) * 1000) / 1000) : enPlano(...g.de, k, valor, W, H));
    const hasta = cercano(sx, sy, W, H)?.p ?? enPlano(sx, sy, k, valor, W, H);
    if (!desde || !hasta) return;
    g.activo = true; g.alambre = { a: [...desde], b: [...hasta], d: 2, uh: 0, pos: 50 };
    dibujarLapiz(g.alambre);
  };
  cv.onpointerup = (e) => {
    const [sx, sy, W, H] = pos(e), fin = g; g = null;
    if (!fin || fin.tipo === "girar") return pintarDibujo();
    if (fin.tipo === "nuevo") {
      if (fin.alambre && largo(fin.alambre) >= 0.005) { recordar(); D.w.push(fin.alambre); D.sel = D.w.length - 1; unir(fin.alambre.a, fin.alambre); unir(fin.alambre.b, fin.alambre); cambiado(); }
      else { const s = sobreAlambre(sx, sy, W, H); if (s) D.sel = s.i; }
    } else if (fin.activo) { const w = D.w[fin.punta.i]; unir(w[fin.punta.e], w); cambiado(); }
    pintarDibujo();
  };
  cv.onpointercancel = () => { g = null; dibujarLapiz(); };
  cv.onwheel = (e) => { e.preventDefault(); D.esc = Math.max(1, Math.min(4000, D.esc * (e.deltaY < 0 ? 1.15 : 0.87))); dibujarLapiz(); };
}

function menuDibujo(e) {
  const b = e.target.getBoundingClientRect(), s = sobreAlambre(e.clientX - b.left, e.clientY - b.top, b.width, b.height);
  if (s) D.sel = s.i;
  dibujarLapiz(); pintarLado();
  const no = !haySel();
  return [["rayo", "Poner alimentación acá", "F", () => acciones.alimentar(s ? Math.round(s.t * 100) : 50), no], ["bobina", "Poner o sacar bobina", "L", acciones.bobina, no],
    ["cortar", "Dividir alambre", "D", acciones.dividir, no], ["copiar", "Duplicar", "Ctrl+D", acciones.duplicar, no], ["centrar", "Ajustar vista", "", () => { ajustarVista(); dibujarLapiz(); }], "-",
    ["quitar", "Quitar alambre", "Supr", acciones.quitar, no, true]];
}
function teclaDibujo(e) {
  if (E.solapa !== "dibujo" || $("#dlg").open || e.target.closest?.("input, select, textarea")) return false;
  const k = e.key.toLowerCase();
  const f = e.ctrlKey ? { z: () => ACC["d-deshacer"](), d: acciones.duplicar, s: () => ACC["d-guardar"]() }[k] : e.altKey ? null : { f: () => acciones.alimentar(), l: acciones.bobina, d: acciones.dividir, delete: acciones.quitar }[k];
  if (!f) return false;
  e.preventDefault(); f(); return true;
}

function hojaDibujo() {
  const b = D.res.bandas[0];
  return `<section><img src="${foto3d({ mia: D.res, original: D.res }, 0)}" alt="Lóbulo en 3D">${tabla(["Frecuencia", "ROE", "Ganancia", "Frente/espalda"], [[`${coma(b.centro, 3)} MHz`, coma(b.roe, 2), `${coma(b.ganancia)} dBi`, `${coma(b.fb, 0)} dB`]])}<div style="max-width:150mm">${curva(b, b)}</div></section>
    <section><h2>Alambres (metros)</h2>${tabla(["N.º", "Desde X, Y, Z", "Hasta X, Y, Z", "Largo", "Ø mm"], D.w.map((w, i) => [i + 1 + (D.alim.i === i ? " (alimentado)" : ""), w.a.map(m3).join("; "), w.b.map(m3).join("; "), coma(largo(w), 3), coma(w.d, 1)]))}</section>`;
}

async function simularDibujo() {
  if (D.calculando) return;
  D.calculando = true; D.error = ""; D.res = null; pintarDibujo(); trabajando("Simulando…");
  try { D.res = await api("simular_dibujo", datosDibujo()); D.ver = "res"; avisar("✔ Listo"); }
  catch (e) { D.error = e.message; D.ver = "dibujo"; avisar(""); }
  D.calculando = false; pintarDibujo();
}

function eventosDibujo() {
  Object.assign(ACC, {
    "d-simular": simularDibujo, "d-agregar": () => { D.ver = "dibujo"; acciones.agregar(); },
    "d-deshacer": () => { const x = D.atras.pop(); if (x) { const sel = D.sel; cargarDibujo(x); D.sel = Math.min(sel, Math.max(0, D.w.length - 1)); cambiado(); pintarDibujo(); } },
    "d-nuevo": () => { recordar(); D.w = []; D.alim = { i: 0, pos: 50 }; D.sel = 0; D.ver = "dibujo"; D.cargado = true; cambiado(); irA("dibujo"); },
    "d-traer": async () => {
      try {
        const f = await api("forma", { modelo: E.modelo, valores: E.valores, calc: E.calc, altura: E.altura });
        if (D.cargado) recordar(); D.cargado = true; cargarDibujo(f); cambiado(); irA("dibujo");
        if (f.lineas) avisar("Ojo: las líneas de fase de esta antena no pasan al dibujo.");
      } catch (e) { avisar("✖ " + e.message); }
    },
    "d-guardar": () => dialogo(`<h2>Guardar dibujo</h2><div class="fila">Nombre<input id="d-nombre" maxlength="60" style="width:24rem" value="Mi dibujo ${E.datos.dibujos.length + 1}"></div><p id="err" class="error" hidden></p><div class="acc">${cerrar}<button class="b ok" data-acc="d-guardar-si">${ic("guardar")}Guardar</button></div>`),
    "d-guardar-si": async () => {
      try { E.datos.dibujos = (await api("guardar_dibujo", { ...datosDibujo(), nombre: $("#d-nombre").value })).dibujos; $("#dlg").close(); avisar("✔ Dibujo guardado"); pintarLado(); }
      catch (x) { $("#err").textContent = x.message; $("#err").hidden = false; }
    },
    "d-abrir": (i) => { recordar(); cargarDibujo(E.datos.dibujos[i]); cambiado(); ajustarVista(); pintarDibujo(); },
    "d-borrar": (i) => dialogo(`<h2>Quitar «${esc(E.datos.dibujos[i].nombre)}»</h2><p>No se puede deshacer.</p><div class="acc"><button class="b ver" data-acc="cerrar">${ic("volver")}Dejarlo</button><button class="b ro" data-acc="d-borrar-si" data-i="${i}">${ic("quitar")}Quitar</button></div>`),
    "d-borrar-si": async (i) => { E.datos.dibujos = (await api("quitar_dibujo", { nombre: E.datos.dibujos[i].nombre })).dibujos; $("#dlg").close(); pintarLado(); },
  });
  document.addEventListener("click", (e) => {
    const fila = e.target.closest("tr[data-al]"); if (fila) { D.sel = Number(fila.dataset.al); pintarLado(); return dibujarLapiz(); }
    const b = e.target.closest("button[data-sg]"); if (!b || E.solapa !== "dibujo") return;
    const k = b.dataset.sg, v = b.dataset.v;
    if (k === "dver") D.ver = v;
    else if (k === "dvista") { D.vista = v; [D.giro, D.alto] = VISTAS[v]; }
    else if (k === "iman") D.iman = Number(v);
    else if (k === "suelo") { recordar(); D.suelo = v; cambiado(); }
    else if (k === "alim") { if (v === "si") return acciones.alimentar(); return; }
    else return;
    pintarDibujo();
  });
  document.addEventListener("change", (e) => {
    const id = e.target.dataset.d; if (!id) return;
    const v = Number(e.target.value), w = D.w[D.sel];
    if (e.target.value === "" || !Number.isFinite(v)) return pintarDibujo();
    if (id === "alturaZ") { D.alturaZ = v; return dibujarLapiz(); }
    hacer(() => {
      if (/^[ab][012]$/.test(id)) w[id[0]][Number(id[1])] = v;
      else if (id === "largo") { const L = largo(w); if (L > 0 && v > 0) w.b = w.a.map((c, k) => Math.round((c + (w.b[k] - c) * v / L) * 1000) / 1000); }
      else if (id === "d" || id === "uh" || id === "pos") w[id] = v;
      else if (id === "apos") D.alim.pos = v;
      else D[id] = v;
    });
  });
  addEventListener("resize", () => { if (E.solapa === "dibujo") pintarDibujo(); });
}
