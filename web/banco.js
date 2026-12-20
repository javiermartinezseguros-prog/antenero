"use strict";
// Banco de pruebas en 3D: la placa en el medio y los instrumentos alrededor, medidos con motor_banco.js.
const BA = { modo: "3d", red: null, sim: null, placa: null, punto: "", antena: "circuito", error: "", pedido: 0, giro: -20, alto: 50, de: null };
const ANTENAS = [["circuito", "La del circuito"], ["50", "Carga fantasma 50 Ω"], ["73", "Dipolo (73 Ω)"], ["36", "Vertical con radiales (36 Ω)"], ["150", "Antena mal ajustada (150 Ω)"], ["500", "Muy mal ajustada (500 Ω)"], ["100000", "Sin antena"]];
const dePartes = (t) => CIR().partes.filter((p) => p.tipo === t);
const eng = (v, u) => !isFinite(v) ? "—" : Math.abs(v) >= 1 ? `${dec(v, Math.abs(v) >= 100 ? 0 : 2)} ${u}` : Math.abs(v) >= 1e-3 ? `${dec(v * 1e3, 1)} m${u}` : Math.abs(v) >= 1e-6 ? `${dec(v * 1e6, 1)} µ${u}` : Math.abs(v) >= 1e-9 ? `${dec(v * 1e9, 0)} n${u}` : `0 ${u}`;

async function medirBanco() {
  const n = ++BA.pedido;
  BA.sim = null; BA.error = ""; pintarBanco(); refrescarMedidor();
  await simularEquipo();
  if (n !== BA.pedido) return;
  try { BA.placa = conPartes() ? await trazado() : null; } catch (e) { BA.placa = null; }
  BA.red = MD.red; BA.sim = MD.sim; BA.error = MD.error;
  const pads = BA.red?.pads ?? {};
  if (!(BA.punto in pads)) {
    const s = dePartes("salida")[0], q = dePartes("tran")[0] ?? dePartes("mosfet")[0];
    BA.punto = s ? `${s.id}:0` : q ? `${q.id}:1` : Object.keys(pads).find((k) => pads[k]) ?? "";
  }
  pintarBanco(); pintarMedidor();
}

// Lleva el equipo a la frecuencia pedida: con generador cambia la señal; en un oscilador corrige la bobina.
async function ponerFrecuencia(mhz) {
  if (!(mhz >= 0.01 && mhz <= 500)) return avisar("✖ La frecuencia va de 0,01 a 500 MHz.");
  recordarC(); CIR().marca = mhz; CIR().hasta = Math.max(CIR().hasta, mhz * 1.5); LB.res = null;
  const bobina = !dePartes("entrada").length && (dePartes("tor")[0] ?? dePartes("bob")[0]);
  if (bobina) {
    avisar("Ajustando la bobina…");
    for (let vuelta = 0; vuelta < 5; vuelta++) {
      await simularEquipo();
      if (!MD.sim) break;
      const s = dePartes("salida")[0] ?? dePartes("tran")[0], f = lectura(MD.sim, MD.red.pads[`${s.id}:0`]).frec / 1e6;
      if (!f) { avisar("✖ Con ese valor no oscila."); break; }
      if (Math.abs(f - mhz) / mhz < 0.003) break;
      const uh = Number(bobina.valor.replace(/H$/, "").replace(/u|µ/, ".").replace(/\.$/, "").replace(",", ".")) * (/n/.test(bobina.valor) ? 0.001 : 1);
      const L = (/n/.test(bobina.valor) ? parseFloat(bobina.valor) / 1000 : uh) * (f / mhz) ** 2;
      bobina.valor = L < 1 ? `${Math.round(L * 1000)}n` : `${Math.round(L * 100) / 100}u`;
    }
    avisar(`✔ ${bobina.id} quedó en ${bobina.valor}H`);
  }
  guardarBorrador(); BA.de = null; pintarLab();
}

// ---------- medidas ----------
function medidas() {
  const s = BA.sim, red = BA.red, nodo = red.pads[BA.punto] ?? 0, l = lectura(s, nodo);
  const pila = red.elementos.find((e) => e.t === "fuente"), salida = red.elementos.find((e) => e.t === "salida");
  const r = { l, nodo, avisos: [] };
  if (pila) r.fuente = { v: pila.v, a: s.promedio[pila.id] ?? 0 };
  if (salida) {
    const carga = BA.antena === "circuito" ? salida.v : Number(BA.antena), gamma = Math.abs(carga - 50) / (carga + 50);
    const entregada = s.promedio[salida.id] ?? 0, directa = entregada / Math.max(1 - gamma * gamma, 1e-6);
    r.roe = { carga, roe: Math.min((1 + gamma) / (1 - gamma), 999), directa, vuelve: directa - entregada, antena: entregada };
    r.salida = lectura(s, red.pads[`${salida.id}:0`]);
  }
  const sinEntrada = !red.elementos.some((e) => e.t === "generador");
  const q = red.elementos.filter((e) => e.t === "tran" || e.t === "mosfet");
  if (sinEntrada && q.length) {
    const ref = r.salida ?? l, fin = s.alto[salida ? red.pads[`${salida.id}:0`] : nodo].slice(-60);
    if (ref.vpp < 0.01) r.avisos.push("No oscila. Probá con más capacidad en los capacitores de realimentación o menos resistencia en el emisor.");
    else if ((Math.max(...fin) - Math.min(...fin)) / Math.max(Math.abs(Math.max(...fin)), 1e-9) > 0.15) r.avisos.push("La oscilación no es estable: sube y baja. Hay demasiada realimentación.");
    else r.oscila = ref.frec;
  }
  for (const e of q) { const w = s.promedio[e.id] ?? 0; if (w > e.pmax) r.avisos.push(`⚠ ${e.id} disipa ${eng(w, "W")} y el ${e.modelo} aguanta ${eng(e.pmax, "W")}: se quema.`); }
  for (const e of red.elementos) if (e.t === "res" && !e.interno && (s.promedio[e.id] ?? 0) > 0.25) r.avisos.push(`⚠ ${e.id} disipa ${eng(s.promedio[e.id], "W")}: usá una resistencia de más potencia.`);
  if (red.sin_simular.length) r.avisos.push(`No se simulan (integrados, relés y propios): ${red.sin_simular.join(", ")}.`);
  return r;
}

// «Q1 · base» en lugar de «Q1 · pata 1»
function nombrePata(clave) {
  const [id, k] = clave.split(":"), p = CIR().partes.find((x) => x.id === id);
  const nombres = { tran: ["base", "colector", "emisor"], mosfet: ["compuerta", "drenador", "fuente"], pila: ["positivo", "negativo"], diodo: ["ánodo", "cátodo"], led: ["ánodo", "cátodo"], zener: ["ánodo", "cátodo"], entrada: ["señal", "masa"], salida: ["señal", "masa"] }[p?.tipo];
  return `${id} · ${nombres?.[k] ?? "pata " + (Number(k) + 1)}`;
}

// ---------- escena ----------
function caja3d(x, y, w, h, titulo, cuerpo, color = "#8b929c") {
  const f = 16;
  return `<polygon points="${x},${y} ${x + f},${y - f} ${x + w + f},${y - f} ${x + w},${y}" fill="${color}" stroke="#0007"/>
    <polygon points="${x + w},${y} ${x + w + f},${y - f} ${x + w + f},${y + h - f} ${x + w},${y + h}" fill="${oscurecer(color, 0.62)}" stroke="#0007"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${color}" stroke="#0009"/>
    <text x="${x + w / 2}" y="${y + 17}" text-anchor="middle" style="font-size:14px;fill:#111;font-weight:700">${titulo}</text>
    <rect x="${x + 8}" y="${y + 24}" width="${w - 16}" height="${h - 44}" rx="4" fill="#0b1220"/>${cuerpo}
    <circle cx="${x + 22}" cy="${y + h - 10}" r="6" fill="#c0392b" stroke="#000"/><circle cx="${x + 42}" cy="${y + h - 10}" r="6" fill="#222" stroke="#000"/>`;
}
const lcd = (x, y, txt, color = "#6dff8b", tam = 24) => `<text x="${x}" y="${y}" style="font-size:${tam}px;fill:${color};font-family:monospace">${txt}</text>`;
function pantallaOsc(x, y, w, h, m) {
  const s = BA.sim, o = s.ondas[m.nodo], frec = m.l.frec || BA.red.marca, n = Math.min(o.length, Math.max(40, Math.round(4 / (frec * s.paso))));
  const tramo = o.slice(o.length - n), max = Math.max(...tramo), min = Math.min(...tramo), medio = (max + min) / 2, k = max - min > 1e-6 ? (h * 0.42) / ((max - min) / 2) : 0;
  let d = "";
  tramo.forEach((v, i) => { d += `${i ? "L" : "M"}${(x + i / (n - 1) * w).toFixed(1)} ${(y + h / 2 - (v - medio) * k * 0.9).toFixed(1)}`; });
  let g = "";
  for (let i = 1; i < 8; i++) g += `<line x1="${x + i * w / 8}" x2="${x + i * w / 8}" y1="${y}" y2="${y + h}" stroke="#2c3a55"/>`;
  return g + `<line x1="${x}" x2="${x + w}" y1="${y + h / 2}" y2="${y + h / 2}" stroke="#2c3a55"/><path d="${d}" fill="none" stroke="#35e0ff" stroke-width="2.5"/>`
    + `<text x="${x + 4}" y="${y + 13}" style="font-size:12px;fill:#fff">${eng(m.l.vpp, "Vpp")}</text><text x="${x + w - 4}" y="${y + h - 4}" text-anchor="end" style="font-size:12px;fill:#fff">${eng(n * s.paso, "s")}</text>`;
}
function pantallaArranque(x, y, w, h, nodo) {
  const s = BA.sim, a = s.alto[nodo], b = s.bajo[nodo], max = Math.max(...a), min = Math.min(...b), k = max - min > 1e-9 ? h / (max - min) : 0;
  const xy = (i, v) => `${(x + i / (a.length - 1) * w).toFixed(1)},${(y + h - (v - min) * k).toFixed(1)}`;
  return `<polygon points="${a.map((v, i) => xy(i, v)).join(" ")} ${b.map((v, i) => xy(i, v)).reverse().join(" ")}" fill="#f5d90a99" stroke="#f5d90a"/><text x="${x + w - 4}" y="${y + 13}" text-anchor="end" style="font-size:12px;fill:#fff">desde que se enciende: ${eng(s.duracion, "s")}</text>`;
}
function escenaBanco() {
  const t = BA.placa, c = CIR(), m = BA.sim && medidas();
  const AN = 520, AL = 480, X = 215, Y = 30;
  const placaSvg = escena(t, c, { alto: AL, ancho: AN, giro: BA.giro, elev: BA.alto, nombres: true, id: "bplaca" }).replace("<svg ", `<svg x="${X}" y="${Y}" width="${AN}" height="${AL}" `).replace(/style="width:100%;height:auto;max-height:\d+px"/, 'overflow="visible"');
  const k = Number(placaSvg.match(/data-k="([\d.]+)"/)[1]), P = proyectar(BA.giro, BA.alto);
  const enPantalla = (pad) => { const q = P([pad.x - t.ancho / 2, pad.y - t.alto / 2, 0]); return [X + AN / 2 + q[0] * k, Y + AL / 2 + 8 + q[1] * k]; };
  const padDe = (clave) => { const [id, k2] = clave.split(":"); return t.pads.find((p) => p.id === id && String(p.pata) === k2); };
  const sonda = padDe(BA.punto);
  const cable = (x0, y0, pad, color) => { if (!pad) return ""; const [x1, y1] = enPantalla(pad); return `<path d="M${x0} ${y0}C${x0} ${y0 + 90} ${x1} ${y1 - 120} ${x1} ${y1}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="6" fill="${color}" stroke="#fff" stroke-width="2"/>`; };
  const puntos = t.pads.map((p) => { const [x, y] = enPantalla(p); return `<circle cx="${x}" cy="${y}" r="${Math.max(3, Math.min(9, 1.15 * k))}" fill="transparent" data-punto="${p.id}:${p.pata}" style="cursor:crosshair"><title>Medir en ${nombrePata(`${p.id}:${p.pata}`)}</title></circle>`; }).join("");
  const nada = (x, y) => lcd(x, y, BA.error ? "- - -" : "midiendo…", "#6dff8b", 18);
  let s = caja3d(14, 40, 190, 122, "Fuente", m?.fuente ? lcd(30, 92, `${dec(m.fuente.v, 1)} V`) + lcd(30, 120, eng(m.fuente.a, "A"), "#ffb347") : m ? lcd(30, 96, "sin pila", "#6dff8b", 18) : nada(30, 96), "#aeb4bd");
  s += caja3d(14, 196, 190, 122, "Voltímetro", m ? lcd(30, 248, `${dec(Math.abs(m.l.cc) < 0.005 ? 0 : m.l.cc, 2)} V cc`) + lcd(30, 276, `${eng(m.l.ca, "V")} ca`, "#ffb347", 21) : nada(30, 252), "#d9b24a");
  s += caja3d(14, 352, 190, 122, "Frecuencímetro", m ? lcd(30, 420, m.l.frec ? `${dec(m.l.frec / 1e6, 4)} MHz` : "0 Hz", "#6dff8b", 21) : nada(30, 408), "#7fa8c9");
  s += caja3d(735, 40, 290, 170, "Osciloscopio", m ? pantallaOsc(747, 68, 266, 118, m) : nada(760, 130), "#aeb4bd");
  s += caja3d(735, 244, 290, 126, "Arranque", m ? pantallaArranque(747, 272, 266, 76, m.nodo) : nada(760, 310), "#aeb4bd");
  s += caja3d(735, 404, 290, 126, "Medidor de ROE y potencia", m?.roe ? lcd(752, 450, `ROE ${m.roe.roe >= 999 ? "∞" : dec(m.roe.roe, 2)}`, m.roe.roe <= 2 ? "#6dff8b" : "#ff6b6b", 24) + lcd(752, 468, `sale ${eng(m.roe.directa, "W")}`, "#ffb347", 15) + lcd(752, 485, `vuelve ${eng(m.roe.vuelve, "W")}`, "#ffb347", 15) : m ? lcd(752, 462, "sin salida", "#6dff8b", 18) : nada(760, 462), "#c98a7f");
  s += placaSvg + puntos;
  const salida = dePartes("salida")[0], pila = dePartes("pila")[0];
  if (pila) s += cable(204, 150, padDe(`${pila.id}:0`), "#d32f2f");
  s += cable(204, 306, sonda, "#f5a623") + cable(204, 462, sonda, "#2e7dd7") + cable(757, 200, sonda, "#35b0d0");
  if (salida) s += cable(757, 520, padDe(`${salida.id}:0`), "#8e44ad");
  return `<svg id="banco3d" viewBox="0 0 1050 545" style="width:100%;height:100%;touch-action:none" role="img" aria-label="Banco de pruebas en 3D">${s}</svg>`;
}

// ---------- armar sin salir del banco ----------
function vistaArmarBanco() {
  const c = CIR(), [x, y, w, h] = marco(c), y0 = $("#lcajon")?.scrollTop ?? 0;
  $("#lzona").innerHTML = `<div class="card cajonbox" style="width:15.5rem" id="lcajon">${cajon()}</div><div class="card" style="flex:1;display:flex;flex-direction:column">
    <h2 style="margin:0">Armar · ${esc(c.nombre)}</h2><p class="sub" style="margin:0">Arrastrá del cajón · unís con dos clics en los puntos azules · R gira · Supr quita</p>
    <svg id="esq" viewBox="${x} ${y} ${w} ${h}" style="width:100%;flex:1;min-height:0;touch-action:none" tabindex="0" aria-label="Dibujo del equipo">${esquema(c)}</svg></div>${tarjeta(frecuenciaBanco() + propiedades(), "width:15rem", "lprop")}`;
  $("#lcajon").scrollTop = y0;
  manejarEsquema($("#esq"));
  BA.de = null;
}
const frecuenciaBanco = () => `<div class="marco" style="margin:0 0 8px"><div class="fila">${dePartes("entrada").length ? "Frecuencia (MHz)" : "Oscilar en (MHz)"}<input type="text" id="b-frec" inputmode="decimal" value="${dec(CIR().marca, 3).replace(/,?0+$/, "")}" style="width:5.5rem" aria-label="Frecuencia en MHz"></div>
  <div class="fila">${bt("b-menos", "quitar", "− 10 kHz", "", 'style="min-width:0"')}${bt("b-mas", "mas", "+ 10 kHz", "", 'style="min-width:0"')}</div></div>`;

// ---------- pantalla ----------
function panelBanco() {
  const c = CIR(), pads = BA.red?.pads ?? {}, m = BA.sim && medidas();
  const campoB = (p) => MODELOS_Q[p.tipo] ? `<select data-bv="${p.id}" aria-label="Modelo de ${p.id}">${MODELOS_Q[p.tipo].map(([x]) => `<option ${x === p.valor ? "selected" : ""}>${x}</option>`).join("")}</select>`
    : `<input type="text" data-bv="${p.id}" value="${esc(p.valor)}" aria-label="Valor de ${p.id}" style="width:6rem">`;
  const editables = c.partes.filter((p) => !["masa", "diodo", "led"].includes(p.tipo));
  return `${frecuenciaBanco()}${BA.error ? `<p class="error" role="alert">✖ ${esc(BA.error)}</p>` : !m ? "<p><span class='rueda'></span> Calculando…</p>" : ""}
    ${m?.oscila ? `<div class="marco"><b>✔ Oscila en ${dec(m.oscila / 1e6, 4)} MHz</b></div>` : ""}${m ? m.avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join("") : ""}
    <div class="fila">Medir en<select id="b-punto" aria-label="Punto de medición">${Object.keys(pads).map((k) => { return `<option value="${k}" ${k === BA.punto ? "selected" : ""}>${nombrePata(k)}</option>`; }).join("")}</select></div>
    <div class="fila">Antena<select id="b-antena" aria-label="Antena conectada" style="max-width:11rem">${ANTENAS.map(([v, x]) => `<option value="${v}" ${v === BA.antena ? "selected" : ""}>${x}</option>`).join("")}</select></div>
    <h2>Cambiá y mirá</h2>${editables.map((p) => `<div class="fila">${p.id}${campoB(p)}</div>`).join("")}`;
}
function pintarBanco() {
  if (E.solapa !== "lab" || LB.vista !== "banco" || !$("#bescena")) return;
  const y = $("#bpanel").scrollTop;
  $("#bpanel").innerHTML = panelBanco(); $("#bpanel").scrollTop = y;
  if (BA.placa && BA.red) $("#bescena").innerHTML = escenaBanco();
  else $("#bescena").innerHTML = BA.error ? "" : "<p><span class='rueda'></span> Armando el banco…</p>";
  manejarBanco();
}
function vistaBanco() {
  if (BA.modo === "armar" || !conPartes()) return vistaArmarBanco();
  $("#lzona").innerHTML = `<div class="card" style="flex:1;display:flex;flex-direction:column"><h2 style="margin:0">Banco de pruebas · ${esc(CIR().nombre)}</h2><p class="sub" style="margin:0">Tocá un punto de la placa para medir ahí · arrastrá la placa para girarla</p><div id="bescena" style="flex:1;min-height:0"></div></div><div class="card" style="width:18rem" id="bpanel"></div>`;
  const clave = claveMedida();
  if (BA.de !== clave) { BA.de = clave; BA.placa = BA.red = null; medirBanco(); } else pintarBanco();
}
function manejarBanco() {
  const s = $("#banco3d"); if (!s) return;
  let g = null;
  s.onpointerdown = (e) => {
    if (e.target.dataset.punto) { BA.punto = e.target.dataset.punto; return pintarBanco(); }
    if (e.target.closest("#bplaca")) { g = [e.clientX, e.clientY]; s.setPointerCapture(e.pointerId); }
  };
  s.onpointermove = (e) => {
    if (!g) return;
    BA.giro += (e.clientX - g[0]) * 0.5; BA.alto = Math.max(20, Math.min(90, BA.alto + (e.clientY - g[1]) * 0.4)); g = [e.clientX, e.clientY];
    const t = document.createElement("div"); t.innerHTML = escenaBanco(); s.innerHTML = t.firstChild.innerHTML; // mismo <svg>: no se pierde el puntero
  };
  s.onpointerup = s.onpointercancel = () => { g = null; };
}
function eventosBanco() {
  Object.assign(ACC, {
    "b-medir": () => { MD.clave = ""; BA.de = null; pintarLab(); },
    "b-armar": () => { BA.modo = BA.modo === "armar" ? "3d" : "armar"; BA.de = null; pintarLab(); },
    "b-nuevo": () => dialogo(`<h2>Equipo nuevo</h2><p>Se vacía «Mi circuito». Si querés conservar lo que tenés, guardalo antes como proyecto.</p><div class="acc">${cerrar}<button class="b ro" data-acc="b-nuevo-si">${ic("quitar")}Empezar de nuevo</button></div>`),
    "b-nuevo-si": () => { $("#dlg").close(); LB.circ.mio = { ...VACIO(), nombre: "Mi equipo", marca: 7 }; LB.actual = "mio"; LB.sel = null; BA.modo = "armar"; BA.de = null; MD.clave = ""; guardarBorrador(); pintarLab(); },
    "b-menos": () => ponerFrecuencia(Math.round((CIR().marca - 0.01) * 1000) / 1000), "b-mas": () => ponerFrecuencia(Math.round((CIR().marca + 0.01) * 1000) / 1000),
    "b-circuito": () => { // los circuitos listos se copian a «Mi circuito», que tiene el cajón de componentes
      if (LB.actual !== "mio") { const copiaC = copia(CIR()); delete copiaC.listo; LB.circ.mio = { ...copiaC, nombre: `${copiaC.nombre} (mío)` }; LB.actual = "mio"; guardarBorrador(); }
      LB.res = null; irLab("circuito");
    },
    "b-foto": () => {
      const s = $("#banco3d"); if (!s) return;
      const c = s.cloneNode(true), css = getComputedStyle(document.documentElement);
      c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", 2100); c.setAttribute("height", 1090); c.removeAttribute("style");
      bajar("banco-de-pruebas.svg", c.outerHTML.replace(/var\((--[a-z]+)\)/g, (_, v) => css.getPropertyValue(v).trim()), "image/svg+xml");
    },
  });
  document.addEventListener("change", (e) => {
    if (E.solapa !== "lab" || LB.vista !== "banco") return;
    if (e.target.id === "b-punto") { BA.punto = e.target.value; return pintarBanco(); }
    if (e.target.id === "b-frec") return ponerFrecuencia(Number(e.target.value.replace(",", ".")));
    if (e.target.id === "b-antena") { BA.antena = e.target.value; return medirBanco(); }
    const id = e.target.dataset.bv; if (!id) return;
    recordarC(); CIR().partes.find((p) => p.id === id).valor = e.target.value.trim().slice(0, 16); LB.res = null; guardarBorrador();
    BA.de = claveMedida(); medirBanco();
  });
}
