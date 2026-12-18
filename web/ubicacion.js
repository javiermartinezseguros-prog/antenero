"use strict";
// «En mi ubicación»: mapa para marcar el lugar, cobertura sobre el relieve, terreno en 3D y perfil.
const U = { lat: null, lon: null, altura: 8, rumbo: 0, potencia: 10, radio: 60, altura_otro: 2, sensibilidad: -117, polarizacion: "horizontal",
  banda: 0, ver: "mapa", fondo: "satelite", exag: 15, res: null, centro: null, z: 4, calculando: false, textura: null, error: "" };
const vistaRel = { giro: 0, alto: 40, zoom: 0.95 };
const NIVEL = [null, "#e8590c", "#ffd000", "#1fa34a"]; // débil, regular, buena
const cuadros = new Map();
const KM = 6371;

const mundo = (lat, lon, z) => { const n = 256 * 2 ** z; return [(lon + 180) / 360 * n, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n]; };
const geo = (x, y, z) => { const n = 256 * 2 ** z; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, ((x / n * 360) % 360 + 360) % 360 - 180]; };
function destino(lat, lon, rumbo, km) {
  const R = Math.PI / 180, f = lat * R, a = rumbo * R, d = km / KM, f2 = Math.asin(Math.sin(f) * Math.cos(d) + Math.cos(f) * Math.sin(d) * Math.cos(a));
  return [f2 / R, lon + Math.atan2(Math.sin(a) * Math.sin(d) * Math.cos(f), Math.cos(d) - Math.sin(f) * Math.sin(f2)) / R];
}
function localizador(lat, lon) {
  const x = lon + 180, y = lat + 90, L = (n, base) => String.fromCharCode(base.charCodeAt(0) + Math.floor(n));
  return L(x / 20, "A") + L(y / 10, "A") + Math.floor((x % 20) / 2) + Math.floor(y % 10) + L((x % 2) * 12, "a") + L((y % 1) * 24, "a");
}
function cuadro(capa, z, x, y, alCargar) {
  const k = `${capa}/${z}/${x}/${y}`;
  let im = cuadros.get(k);
  if (!im) {
    im = new Image(); cuadros.set(k, im); im.esperan = new Set();
    im.onload = () => { im.esperan.forEach((f) => f()); im.esperan.clear(); };
    im.onerror = () => { cuadros.delete(k); avisar("No pude bajar el mapa: revisá internet."); };
    im.src = `/mapa/${k}?c=${meta("clave")}`;
    if (cuadros.size > 300) cuadros.delete(cuadros.keys().next().value);
  }
  if (!im.complete && alCargar) im.esperan.add(alCargar);
  return im.complete && im.naturalWidth ? im : null;
}

const botonesUbicacion = () => `<button class="b pri" data-acc="cubrir" ${U.calculando ? "disabled" : ""}>${ic("simular")}Calcular cobertura</button><button class="b" data-acc="detectar">${ic("centrar")}Detectar mi ubicación</button><button class="b" data-acc="imprimir">${ic("imprimir")}Imprimir</button>`;
const num = (id, t, min, max, extra = "") => `<div class="fila">${t}<input type="number" step="any" min="${min}" max="${max}" data-u="${id}" value="${U[id] ?? ""}" style="width:6rem" aria-label="${t}" ${extra}></div>`;

function pantallaUbicacion() {
  if (!E.valores) { E.valores = { ...fabrica(), diametro: modelo().diametro }; E.altura = modelo().altura ?? 0; }
  const m = modelo();
  U.banda = Math.min(U.banda, m.bandas.length - 1);
  if (!U.centro) { U.centro = U.lat === null ? [-36, -64] : [U.lat, U.lon]; U.z = U.lat === null ? 4 : 9; }
  $("#cuerpo").innerHTML = `<div class="card lado" style="width:21rem"><h2>Mi ubicación</h2>
    <div class="fila">Localizador<input data-u="loc" maxlength="6" value="${U.lat === null || U.lon === null ? "" : localizador(U.lat, U.lon)}" placeholder="GF05sk" style="width:7rem" aria-label="Localizador"></div>
    ${num("lat", "Latitud", -80, 80)}${num("lon", "Longitud", -180, 180)}
    <h2>Mi instalación</h2><div class="fila"><span>${esc(m.nombre)}<div class="sub">${cambios().length ? "con tus cambios" : "diseño original"}</div></span><button class="b" style="min-width:0" data-acc="ir-antenas">${ic("lista")}Otra</button></div>
    ${m.bandas.length > 1 ? `<div class="fila">Banda ${sg("ubanda", m.bandas.map((b, i) => [i, b.nombre]), U.banda)}</div>` : ""}
    ${!m.montaje ? "" : `<div class="fila">Montaje ${sg("polarizacion", [["horizontal", "Horizontal"], ["vertical", "Vertical"]], U.polarizacion)}</div>`}
    ${num("altura", "Altura antena (m)", 1, 200)}${num("rumbo", "Apunta a (0=norte)", 0, 360)}${num("potencia", "Potencia (W)", 0.1, 1500)}${num("radio", "Radio a calcular (km)", 10, 150)}
    <h2>La otra estación</h2>${num("altura_otro", "Altura (m, 2 = handy)", 1, 200)}${num("sensibilidad", "Señal mínima (dBm)", -130, -90)}</div>
    <div class="card" style="flex:1;display:flex;flex-direction:column" id="zona-mapa"></div><div class="card" style="width:14rem" id="alcance"></div>`;
  pintarUbicacion();
}

function pintarUbicacion() {
  const zona = $("#zona-mapa"); if (E.solapa !== "ubicacion" || !zona) return;
  const r = U.res;
  zona.innerHTML = `<div class="fila" style="justify-content:flex-start;flex-wrap:wrap;margin-top:0">${sg("uver", [["mapa", "Mapa"], ["relieve", "Relieve 3D"], ["perfil", "Perfil"]], U.ver)}
    ${U.ver === "perfil" ? "" : sg("fondo", [["satelite", "Satélite"], ["calles", "Calles"]], U.fondo)}
    ${U.ver === "mapa" ? sg("zoom", [[-1, "−"], [1, "+"]], 0) : U.ver === "relieve" ? "Relieve ×" + sg("exag", [[5, "5"], [15, "15"], [40, "40"]], U.exag) : ""}</div>
    <div style="flex:1;min-height:0;position:relative" id="lienzo"></div>
    <div class="sub">${U.ver === "perfil" ? "" : r ? [[3, "Buena"], [2, "Regular"], [1, "Débil"]].map(([n, t]) => `<span class="punto" style="background:${NIVEL[n]}"></span>${t}`).join("") : U.lat === null ? "Hacé clic en el mapa donde está tu antena." : "Apretá «Calcular cobertura»."}</div>`;
  const lienzo = $("#lienzo"), alto = lienzo.clientHeight;
  if (U.ver === "mapa") {
    lienzo.innerHTML = `<canvas id="mapa" tabindex="0" aria-label="Mapa: flechas para moverse, más y menos para acercar, Enter para marcar el centro" style="position:absolute;height:${alto}px"></canvas>`;
    dibujarMapa(); manejarMapa($("#mapa"));
  } else if (!r) {
    lienzo.innerHTML = `<p>${U.lat === null ? "Primero marcá tu ubicación en el mapa." : "Primero apretá «Calcular cobertura»."}</p>`;
  } else if (U.ver === "relieve") {
    lienzo.innerHTML = `<canvas id="rel3" tabindex="0" aria-label="Terreno en 3D; girá con las flechas" style="position:absolute;height:${alto}px"></canvas>`;
    dibujarRelieve(); girar($("#rel3"), dibujarRelieve, vistaRel);
  } else lienzo.innerHTML = perfil(r);
  const falta = U.lat === null ? "Todavía no marcaste tu lugar: acercá el mapa con la rueda y hacé clic donde está tu antena (o escribí tu localizador)." : "";
  const aviso = U.calculando ? `<p class="aviso flota" role="status"><span class="rueda"></span>Bajando el relieve y calculando… puede tardar unos segundos.</p>`
    : U.error ? `<p class="error flota" role="alert">✖ ${esc(U.error === "falta" ? falta : U.error)}</p>` : "";
  lienzo.insertAdjacentHTML("beforeend", aviso);
  $("#alcance").innerHTML = `<h2>Alcance</h2>${r ? `<table>${["Norte", "Noreste", "Este", "Sudeste", "Sur", "Sudoeste", "Oeste", "Noroeste"].map((n, i) => `<tr><td>${n}</td><td class="n">${r.alcance[i * 15] >= r.radio ? "≥ " : ""}${coma(r.alcance[i * 15], 0)} km</td></tr>`).join("")}</table><p class="sub" style="margin-top:8px">Hasta dónde llega la señal más lejana en cada rumbo. Puede haber huecos antes: miralos en el mapa.</p>` : "<p class='sub'>Todavía sin calcular.</p>"}<p class="aviso">Estimación: no cuenta edificios ni árboles.</p>`;
}

// ---------- mapa ----------
function dibujarMapa() {
  const cv = $("#mapa"); if (!cv) return;
  const W = cv.clientWidth, H = cv.clientHeight, e = window.devicePixelRatio || 1;
  cv.width = W * e; cv.height = H * e;
  const x = cv.getContext("2d"); x.scale(e, e);
  const [cx, cy] = mundo(...U.centro, U.z), x0 = cx - W / 2, y0 = cy - H / 2, n = 2 ** U.z;
  for (let tx = Math.floor(x0 / 256); tx * 256 < x0 + W; tx++) for (let ty = Math.floor(y0 / 256); ty * 256 < y0 + H; ty++) {
    if (ty < 0 || ty >= n) continue;
    const im = cuadro(U.fondo, U.z, ((tx % n) + n) % n, ty, dibujarMapa);
    if (im) x.drawImage(im, tx * 256 - x0, ty * 256 - y0);
  }
  const P = (lat, lon) => { const [px, py] = mundo(lat, lon, U.z); return [px - x0, py - y0]; };
  const r = U.res;
  if (r) {
    const capa = document.createElement("canvas"); capa.width = W; capa.height = H;
    const c = capa.getContext("2d"), paso = r.radio / r.niveles[0].length, ang = 360 / r.niveles.length;
    r.niveles.forEach((fila, k) => {
      for (let i = 0, j; i < fila.length; i = j) {
        for (j = i + 1; j < fila.length && fila[j] === fila[i]; j++);
        if (fila[i] === "0") continue;
        const a = k * ang - ang / 2 - 0.1, b = a + ang + 0.2;
        c.fillStyle = NIVEL[fila[i]]; c.beginPath();
        [[a, i], [b, i], [b, j], [a, j]].forEach(([az, d], q) => c[q ? "lineTo" : "moveTo"](...P(...destino(r.lat, r.lon, az, d * paso))));
        c.fill();
      }
    });
    x.globalAlpha = 0.5; x.drawImage(capa, 0, 0); x.globalAlpha = 1;
    x.strokeStyle = "#fff"; x.lineWidth = 1.5; x.setLineDash([6, 5]); x.beginPath();
    for (let a = 0; a <= 360; a += 5) x[a ? "lineTo" : "moveTo"](...P(...destino(r.lat, r.lon, a, r.radio)));
    x.stroke(); x.setLineDash([]);
  }
  if (U.lat !== null) {
    const [px, py] = P(U.lat, U.lon), a = U.rumbo * Math.PI / 180;
    x.lineCap = "round";
    for (const [color, w] of [["#fff", 7], ["#d00000", 4]]) { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 55 * Math.sin(a), py - 55 * Math.cos(a)); x.stroke(); }
    x.fillStyle = "#d00000"; x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.stroke();
  }
  const credito = U.fondo === "satelite" ? "Sentinel-2 cloudless (s2maps.eu) por EOX · Copernicus 2020" : "© colaboradores de OpenStreetMap";
  x.font = "13px sans-serif"; x.fillStyle = "#000a"; x.fillRect(W - x.measureText(credito).width - 12, H - 20, 999, 20); x.fillStyle = "#fff"; x.fillText(credito, W - x.measureText(credito).width - 6, H - 6);
}
function acercar(paso) { U.z = Math.max(3, Math.min(14, U.z + paso)); dibujarMapa(); }
function mover(dx, dy) { const [cx, cy] = mundo(...U.centro, U.z); U.centro = geo(cx + dx, cy + dy, U.z); dibujarMapa(); }
function puntoDelMapa(cv, ev) { const b = cv.getBoundingClientRect(), [cx, cy] = mundo(...U.centro, U.z); return geo(cx + ev.clientX - b.left - b.width / 2, cy + ev.clientY - b.top - b.height / 2, U.z); }
function marcar(lat, lon, centrar) {
  if (!(Math.abs(lat) <= 80 && Math.abs(lon) <= 180)) return avisar("Coordenadas fuera de rango.");
  U.lat = Math.round(lat * 1e5) / 1e5; U.lon = Math.round(lon * 1e5) / 1e5; U.res = null; U.error = "";
  if (centrar) { U.centro = [U.lat, U.lon]; U.z = Math.max(U.z, 10); }
  pantallaUbicacion(); $("#botones").innerHTML = botonesUbicacion();
}
function manejarMapa(cv) {
  let de = null, inicio = null, arrastra = false;
  cv.onpointerdown = (e) => { if (e.button === 0) { de = inicio = [e.clientX, e.clientY]; arrastra = false; cv.setPointerCapture(e.pointerId); } };
  cv.onpointermove = (e) => { if (!de) return; arrastra ||= Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) > 10; if (!arrastra) return; const dx = de[0] - e.clientX, dy = de[1] - e.clientY; de = [e.clientX, e.clientY]; mover(dx, dy); };
  cv.onpointerup = (e) => { if (de && !arrastra) marcar(...puntoDelMapa(cv, e)); de = null; };
  cv.onpointercancel = () => { de = null; };
  let rueda = 0;
  cv.onwheel = (e) => { e.preventDefault(); if (Date.now() - rueda > 150) { rueda = Date.now(); acercar(e.deltaY < 0 ? 1 : -1); } };
  cv.onkeydown = (e) => {
    const k = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] }[e.key];
    if (k) mover(...k); else if (e.key === "+" || e.key === "-") acercar(e.key === "+" ? 1 : -1); else if (e.key === "Enter") marcar(...U.centro); else return;
    e.preventDefault();
  };
}

// ---------- terreno en 3D ----------
function colores(r) { // un color del mapa para cada casillero de la grilla (se calcula una vez por resultado y fondo)
  if (U.textura && U.textura.r === r && U.textura.fondo === U.fondo) return U.textura.c;
  const G = r.grilla.length, dlat = r.radio / KM * 180 / Math.PI, dlon = dlat / Math.cos(r.lat * Math.PI / 180);
  const z = Math.max(5, Math.min(12, Math.round(Math.log2(40075 * Math.cos(r.lat * Math.PI / 180) * 1.7 / r.radio))));
  const [x0, y0] = mundo(r.lat + dlat, r.lon - dlon, z), [x1, y1] = mundo(r.lat - dlat, r.lon + dlon, z);
  const cv = document.createElement("canvas"), lado = G - 1; cv.width = cv.height = lado * 3;
  const x = cv.getContext("2d", { willReadFrequently: true }), e = cv.width / (x1 - x0);
  let faltan = 0;
  for (let tx = Math.floor(x0 / 256); tx * 256 < x1; tx++) for (let ty = Math.floor(y0 / 256); ty * 256 < y1; ty++) {
    const im = cuadro(U.fondo, z, tx, ty, dibujarRelieve);
    if (im) x.drawImage(im, (tx * 256 - x0) * e, (ty * 256 - y0) * cv.height / (y1 - y0), 256 * e, 256 * cv.height / (y1 - y0)); else faltan++;
  }
  const px = x.getImageData(0, 0, cv.width, cv.height).data, c = [];
  for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) { const k = ((j * 3 + 1) * cv.width + i * 3 + 1) * 4; c.push(px[k + 3] ? [px[k], px[k + 1], px[k + 2]] : [128, 128, 128]); }
  if (!faltan) U.textura = { r, fondo: U.fondo, c };
  return c;
}
function dibujarRelieve() {
  const cv = $("#rel3"), r = U.res; if (!cv || !r) return;
  const W = cv.clientWidth, H = cv.clientHeight, e = window.devicePixelRatio || 1;
  cv.width = W * e; cv.height = H * e;
  const x = cv.getContext("2d"); x.scale(e, e);
  const a = vistaRel.giro * Math.PI / 180, b = vistaRel.alto * Math.PI / 180, S = Math.min(W / 2.4, H / 1.6) * vistaRel.zoom;
  const G = r.grilla.length, lado = G - 1, minimo = Math.min(...r.grilla.map((f) => Math.min(...f)));
  const alto = (h) => (h - minimo) / 1000 / r.radio * U.exag;
  // X = este, Y = sur, Z = arriba; todo en unidades de «radio»
  const proy = (X, Y, Z) => { const u = X * Math.cos(a) - Y * Math.sin(a), w = X * Math.sin(a) + Y * Math.cos(a); return [W / 2 + u * S, H * 0.55 - (Z * Math.cos(b) - w * Math.sin(b)) * S, w * Math.cos(b) + Z * Math.sin(b)]; };
  const P = r.grilla.map((f, j) => f.map((h, i) => proy(2 * i / lado - 1, 2 * j / lado - 1, alto(h))));
  const tex = colores(r), caras = [], rayos = r.niveles.length, tramos = r.niveles[0].length;
  for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) {
    const X = (2 * i + 1) / lado - 1, Y = (2 * j + 1) / lado - 1, d = Math.hypot(X, Y);
    const k = Math.round((Math.atan2(X, -Y) * 180 / Math.PI + 360) % 360 / (360 / rayos)) % rayos;
    const nivel = d < 1 ? Number(r.niveles[k][Math.min(tramos - 1, Math.floor(d * tramos))]) : 0;
    let c = tex[j * lado + i];
    if (nivel) { const n = parseInt(NIVEL[nivel].slice(1), 16); c = c.map((v, q) => v * 0.55 + ((n >> (16 - 8 * q)) & 255) * 0.45); }
    const g = r.grilla, sombra = Math.max(0.55, Math.min(1.35, 1 + (g[j][i] - g[j][i + 1] + g[j][i] - g[j + 1][i]) * U.exag / (r.radio * 2000 / lado) * 0.6));
    const q = [P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]];
    caras.push({ q, z: q[0][2] + q[2][2], color: `rgb(${c.map((v) => Math.min(255, v * sombra) | 0)})` });
  }
  caras.sort((p, q) => p.z - q.z);
  const cara = (q, color) => { x.beginPath(); q.forEach((p, n) => n ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fillStyle = color; x.fill(); x.strokeStyle = color; x.lineWidth = 0.8; x.stroke(); };
  caras.forEach((c) => cara(c.q, c.color));
  // el lóbulo de la antena, parado sobre tu lugar (ampliado para que se vea)
  const centro = alto(r.grilla[lado / 2][lado / 2]), max = Math.max(...r.esfera.map((f) => Math.max(...f))), rumbo = r.rumbo * Math.PI / 180, lobulo = [];
  const punto = (i, j) => {
    const t = i * 6 * Math.PI / 180, p = j * 6 * Math.PI / 180, g = Math.max(0, (r.esfera[i][j] - max + 30) / 30), m = 0.2 * g;
    let X = m * Math.sin(t) * Math.cos(p), Y = m * Math.sin(t) * Math.sin(p), Z = m * Math.cos(t);
    if (r.vertical) [Y, Z] = [-Z, Y];
    return [...proy(X * Math.sin(rumbo) - Y * Math.cos(rumbo), -(X * Math.cos(rumbo) + Y * Math.sin(rumbo)), centro + 0.2 + Z), g];
  };
  for (let i = 0; i < 30; i += 2) for (let j = 0; j < 60; j += 2) { const q = [punto(i, j), punto(i + 2, j), punto(i + 2, j + 2), punto(i, j + 2)]; lobulo.push({ q, z: q[0][2] + q[2][2], g: q[0][3] }); }
  const linea = (p, q, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); };
  linea(proy(0, 0, centro), proy(0, 0, centro + 0.2), "#d00000", 3);
  lobulo.sort((p, q) => p.z - q.z).forEach((c) => cara(c.q, color(Math.min(1, c.g), 0.6)));
  const css = getComputedStyle(document.documentElement);
  x.fillStyle = css.getPropertyValue("--t"); x.font = "bold 17px sans-serif"; x.textAlign = "center";
  [["N", 0, -1.12], ["S", 0, 1.12], ["E", 1.12, 0], ["O", -1.12, 0]].forEach(([t, X, Y]) => { const p = proy(X, Y, centro); x.fillText(t, p[0], p[1] + 5); });
}

// ---------- perfil ----------
function perfil(r) {
  const n = r.perfil.length - 1, d = (i) => i * r.radio / n, h = r.perfil.map((v, i) => v + d(i) * (r.radio - d(i)) / (2 * 8500) * 1000);
  const antena = r.base + r.altura, min = Math.min(...h) - 20, max = Math.max(...h, antena) + 40;
  const W = 640, H = 340, X = (i) => 56 + i / n * (W - 76), Y = (v) => H - 28 - (v - min) / (max - min) * (H - 48);
  return `<svg class="g" viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil del terreno hacia donde apunta la antena">
    <path d="M${X(0)} ${H - 28} ${h.map((v, i) => `L${X(i)} ${Y(v)}`).join(" ")} L${X(n)} ${H - 28}Z" fill="var(--c)" stroke="var(--s)" stroke-width="2"/>
    <line x1="${X(0)}" y1="${Y(r.base)}" x2="${X(0)}" y2="${Y(antena)}" stroke="var(--er)" stroke-width="4"/><text x="${X(0) + 6}" y="${Y(antena) - 4}">tu antena: ${Math.round(antena)} m s.n.m.</text>
    <text x="50" y="${Y(max - 40)}" text-anchor="end">${Math.round(max - 40)} m</text><text x="50" y="${Y(min + 20)}" text-anchor="end">${Math.round(min + 20)} m</text>
    ${[0, 0.25, 0.5, 0.75, 1].map((k) => `<text x="${X(n * k)}" y="${H - 8}" text-anchor="${k === 0 ? "start" : k === 1 ? "end" : "middle"}">${coma(r.radio * k, 0)} km</text>`).join("")}</svg>
    <p class="sub">Terreno hacia donde apunta la antena (${coma(r.rumbo, 0)}°), con la curvatura de la Tierra.</p>`;
}

// ---------- acciones ----------
async function cubrir() {
  if (U.calculando) return;
  if (U.lat === null) { U.error = "falta"; U.ver = "mapa"; return pintarUbicacion(); }
  U.calculando = true; U.error = ""; $("#botones").innerHTML = botonesUbicacion(); pintarUbicacion();
  trabajando("Bajando el relieve y calculando…");
  const d = Object.fromEntries(["lat", "lon", "altura", "rumbo", "potencia", "radio", "altura_otro", "sensibilidad", "polarizacion", "banda"].map((k) => [k, U[k]]));
  try {
    const r = await api("cobertura", { ...d, modelo: E.modelo, valores: E.valores, calc: E.calc });
    U.res = r; U.centro = [U.lat, U.lon];
    U.z = Math.max(3, Math.min(14, Math.floor(Math.log2(40075 * Math.cos(U.lat * Math.PI / 180) * (($("#lienzo")?.clientHeight || 450) / 256) / (2 * r.radio)))));
    avisar("✔ Listo");
  } catch (e) { U.res = null; U.error = e.message; avisar(""); }
  U.calculando = false;
  if (E.solapa === "ubicacion") { $("#botones").innerHTML = botonesUbicacion(); pintarUbicacion(); }
}
function detectar() {
  if (!navigator.geolocation) return avisar("Este navegador no puede detectar la ubicación: marcala en el mapa.");
  trabajando("Buscando tu ubicación…");
  navigator.geolocation.getCurrentPosition((p) => { avisar(`✔ Ubicación con unos ${Math.round(p.coords.accuracy)} m de error: corregila en el mapa si hace falta`); marcar(p.coords.latitude, p.coords.longitude, true); },
    () => avisar("No se pudo detectar: marcala en el mapa o escribí el localizador."), { timeout: 15000, enableHighAccuracy: true });
}
async function olvidar() {
  await api("olvidar_ubicacion");
  Object.assign(U, { lat: null, lon: null, res: null, centro: null, textura: null }); cuadros.clear();
  avisar("✔ Ubicación y mapas borrados"); if (E.solapa === "ubicacion") pintar();
}
function menuUbicacion(e) {
  if (e.target.id === "rel3") return [["centrar", "Vista inicial", "", () => { Object.assign(vistaRel, { giro: 0, alto: 40, zoom: 0.95 }); dibujarRelieve(); }], ["cortes", "Vista desde arriba", "", () => { Object.assign(vistaRel, { giro: 0, alto: 89 }); dibujarRelieve(); }]];
  const lugar = puntoDelMapa(e.target, e);
  return [["centrar", "Poner mi antena acá", "Enter", () => marcar(...lugar)], ["copiar", "Copiar coordenadas", "", () => navigator.clipboard.writeText(lugar.map((v) => v.toFixed(5)).join(", "))],
    ["ver", "Acercar", "+", () => acercar(1)], ["lista", "Alejar", "−", () => acercar(-1)], "-", ["simular", "Calcular cobertura", "", cubrir, U.calculando]];
}
function eventosUbicacion() {
  Object.assign(ACC, { cubrir, detectar, olvidar });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-sg]"); if (!b) return;
    const k = b.dataset.sg, v = b.dataset.v;
    if (k === "zoom") return acercar(Number(v));
    if (k === "uver") U.ver = v; else if (k === "fondo") U.fondo = v; else if (k === "exag") U.exag = Number(v);
    else if (k === "ubanda") { U.banda = Number(v); U.res = null; } else if (k === "polarizacion") { U.polarizacion = v; U.res = null; } else return;
    if (k === "ubanda" || k === "polarizacion") b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    pintarUbicacion();
  });
  document.addEventListener("change", async (e) => {
    const t = e.target, k = t.dataset.u; if (!k) return;
    if (k === "loc") { try { const p = await api("localizador", { texto: t.value }); marcar(p.lat, p.lon, true); } catch (x) { avisar("✖ " + x.message); } return; }
    if (t.value === "") return;
    if (k === "lat" || k === "lon") { const lat = k === "lat" ? Number(t.value) : U.lat, lon = k === "lon" ? Number(t.value) : U.lon; if (lat === null || lon === null) return avisar("Marcá primero el lugar en el mapa o usá el localizador."); return marcar(lat, lon, true); }
    U[k] = Number(t.value); U.res = null; U.error = ""; pintarUbicacion();
  });
}
