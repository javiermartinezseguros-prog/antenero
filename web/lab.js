"use strict";
// Laboratorio: menú del costado, cajón de componentes, dibujo del circuito y su prueba.
const LB = { datos: null, vista: "circuito", actual: "mio", circ: {}, sel: null, cable: null, atras: [], res: null, error: "", buscar: "", grupo: "Todos", pedido: 0, reloj: 0, relojGuardar: 0 };
const VACIO = () => ({ nombre: "Mi circuito", partes: [], cables: [], desde: 1, hasta: 500, marca: 145 });
const CIR = () => LB.circ[LB.actual] ??= LB.actual === "mio" ? VACIO() : copia(LB.datos.listos[LB.actual] ?? VACIO());
const tipo = (p) => LB.datos.tipos[p.tipo ?? p];
const MENU_LAB = [["Circuitos", []], ["Placas", [["placa", "Diseñar la placa"], ["3d", "Ver en 3D"], ["armado", "Armado paso a paso"], ["fabricar", "Archivos para fabricar"]]],
  ["Bobinas y toroides", [["bobina", "Bobina al aire"], ["toroide", "Toroide"]]], ["Instrumentos", [["osc", "Osciloscopio"], ["analizador", "Analizador de filtros"], ["potencia", "Medidor de potencia"]]],
  ["Mi equipo", [["caja", "Ensamblar en la caja"], ["banco", "Banco de pruebas 3D"], ["tx", "Transmitir"], ["rx", "Recibir"]]], ["Mis componentes", [["inventario", "Lo que tengo"], ["puedo", "Qué puedo armar"]]]];
const grupoDe = (v) => v === "circuito" ? 0 : MENU_LAB.findIndex((g) => g[1].some((x) => x[0] === v));
const bt = (acc, icono, texto, clase = "", extra = "") => `<button class="b ${clase}" data-acc="${acc}" ${extra}>${ic(icono)}${texto}</button>`;
const tarjeta = (html, estilo = "flex:1", id = "") => `<div class="card" style="${estilo}" ${id ? `id="${id}"` : ""}>${html}</div>`;
const dec = (v, d = 2) => coma(v, d);

function bajar(nombre, contenido, clase = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: clase })); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  avisar(`✔ Guardado en Descargas: ${nombre}`);
}

// ---------- menú y pantalla ----------
function menuCostado() {
  const abierto = grupoDe(LB.vista);
  const circuitos = [["mio", "✎ Mi circuito"], ...Object.entries(LB.datos.listos).map(([k, c]) => [k, c.nombre]), ...LB.datos.proyectos.map((p, i) => [`p${i}`, "💾 " + p.nombre])];
  return MENU_LAB.map(([titulo, hijos], g) => `<div class="grupo"><button class="tit" data-lgrupo="${g}" aria-expanded="${g === abierto}">${g === abierto ? "▾" : "▸"} ${titulo}</button>
    ${g !== abierto ? "" : (g === 0 ? circuitos.map(([k, t]) => `<button class="hijo" data-circ="${k}" aria-current="${k === LB.actual}">${esc(t)}</button>`) : hijos.map(([k, t]) => `<button class="hijo" data-lvista="${k}" aria-current="${k === LB.vista}">${t}</button>`)).join("")}</div>`).join("");
}

function botonesLab() {
  if (!LB.datos) return "";
  const guardar = bt("l-guardar", "guardar", "Guardar proyecto"), imprimirB = bt("imprimir", "imprimir", "Imprimir");
  return {
    caja: botonesCaja(),
    circuito: bt("l-probar", "simular", "Probar", "pri") + bt("l-a-placa", "cubo", "Pasar a placa", "ok") + bt("l-banco", "curva", "Banco de pruebas", "editar") + guardar,
    banco: bt("m-abrir", "curva", "Instrumentos", "pri") + bt("b-armar", BA.modo === "armar" ? "cubo" : "editar", BA.modo === "armar" ? "Ver y medir en 3D" : "Armar mi equipo", "ok") + bt("b-nuevo", "mas", "Equipo nuevo", "editar") + guardar,
    placa: bt("l-acomodar", "centrar", "Acomodar solo", "ok") + bt("l-girar", "volver", "Girar (R)", "editar") + guardar + bt("imprimir", "imprimir", "Imprimir 1:1"),
    "3d": bt("l-poner", "mas", "Poner todos", "pri") + bt("l-sacar", "quitar", "Sacar todos", "ok") + bt("l-foto", "guardar", "Guardar imagen") + imprimirB,
    armado: bt("l-hecho", "todo", "Paso hecho", "pri") + bt("l-ant", "volver", "Anterior", "ver", LB.paso > 0 ? "" : "disabled") + bt("l-sig", "simular", "Siguiente") + bt("imprimir", "imprimir", "Imprimir guía"),
    fabricar: bt("l-zip", "guardar", "Guardar todo en .zip", "pri") + bt("l-kicad", "cubo", "Guardar para KiCad", "ok") + bt("imprimir", "imprimir", "Imprimir 1:1"),
    bobina: bt("l-bobina", "simular", "Calcular", "pri") + bt("l-usar", "bobina", "Usar en el circuito", "ok") + imprimirB,
    toroide: bt("l-bobina", "simular", "Calcular", "pri") + bt("l-usar", "bobina", "Usar en el circuito", "ok") + imprimirB,
    osc: bt("l-probar", "simular", "Medir", "pri") + bt("l-foto", "guardar", "Guardar imagen") + imprimirB,
    analizador: bt("l-probar", "simular", "Medir", "pri") + imprimirB,
    potencia: bt("l-probar", "simular", "Medir", "pri") + imprimirB,
    tx: bt("l-cadena", "simular", "Calcular", "pri") + imprimirB,
    rx: bt("l-cadena", "simular", "Calcular", "pri") + imprimirB,
    inventario: bt("l-inv-nuevo", "mas", "Agregar componente", "pri") + bt("l-inv-usar", "quitar", "Descontar el circuito", "ok") + bt("l-inv-puedo", "lista", "Qué puedo armar") + imprimirB,
    puedo: bt("l-inv-compras", "guardar", "Lista para comprar", "pri") + imprimirB,
  }[LB.vista] + (["circuito", "placa", "3d"].includes(LB.vista) ? bt("m-abrir", "curva", "Medir", "ver") : "");
}

async function pantallaLab() {
  if (!LB.datos) {
    try { LB.datos = await api("lab_inicio"); } catch (e) { $("#cuerpo").innerHTML = `<p class="error">✖ ${esc(e.message)}</p>`; return; }
    if (LB.datos.borrador.partes) LB.circ.mio = LB.datos.borrador;
    if (E.solapa !== "lab") return;
  }
  $("#cuerpo").innerHTML = `<div class="card" style="width:14.5rem" id="lmenu"></div><div id="lzona"></div>`;
  pintarLab();
}

function pintarLab() {
  if (E.solapa !== "lab" || !$("#lzona")) return;
  $("#botones").innerHTML = botonesLab();
  const menu = $("#lmenu"), y = menu.scrollTop;
  menu.innerHTML = menuCostado(); menu.scrollTop = y;
  ({ circuito: vistaCircuito, placa: vistaPlaca, "3d": vista3d, armado: vistaArmado, fabricar: vistaFabricar, bobina: vistaBobina, toroide: vistaBobina,
    osc: vistaOsc, analizador: vistaAnalizador, potencia: vistaPotencia, caja: vistaCaja, banco: vistaBanco, tx: vistaEquipo, rx: vistaEquipo, inventario: vistaInventario, puedo: vistaPuedo })[LB.vista]();
  if (MD.abierto) { clearTimeout(MD.reloj); MD.reloj = setTimeout(refrescarMedidor, 250); }
  pintarMedidor();
}
function irLab(vista) { LB.vista = vista; LB.cable = null; LB.error = ""; LB.paso = 0; pintarLab(); }
function elegirCircuito(k) {
  if (k[0] === "p") { const p = LB.datos.proyectos[Number(k.slice(1))]; LB.circ[k] = copia(p); }
  LB.actual = k; LB.vista = "circuito"; LB.sel = null; LB.cable = null; LB.res = null; LB.atras = []; pintarLab();
}

// ---------- cambios ----------
const recordarC = () => { LB.atras.push(copia(CIR())); if (LB.atras.length > 60) LB.atras.shift(); };
function guardarBorrador() {
  clearTimeout(LB.relojGuardar);
  if (LB.actual === "mio") LB.relojGuardar = setTimeout(() => api("lab_borrador", { circuito: CIR() }).catch((e) => avisar("✖ " + e.message)), 700);
}
function cambiarC(f) { recordarC(); f(CIR()); LB.res = null; guardarBorrador(); pintarLab(); }
function idLibre(t) { const letra = tipo(t).letra; let i = 1; while (CIR().partes.some((p) => p.id === letra + i)) i++; return letra + i; }
function agregarParte(t, x, y) {
  if (x === undefined) { const n = CIR().partes.length; x = 120 + (n % 5) * 120; y = 80 + Math.floor(n / 5) * 110; }
  x = Math.round(x / 10) * 10; y = Math.round(y / 10) * 10;
  while (CIR().partes.some((p) => Math.abs(p.x - x) < 90 && Math.abs(p.y - y) < 70)) x += 100; // que no caiga encima de otra
  cambiarC((c) => { const id = idLibre(t); c.partes.push({ id, tipo: t, x, y, giro: 0, valor: tipo(t).valor }); if (c.placa?.pos) delete c.placa.pos[id]; LB.sel = id; });
}
const parteSel = () => CIR().partes.find((p) => p.id === LB.sel);
const accionesC = {
  girar: () => parteSel() && cambiarC(() => { parteSel().giro = (parteSel().giro + 90) % 360; }),
  quitar: () => {
    if (LB.sel?.startsWith?.("w")) return cambiarC((c) => { c.cables.splice(Number(LB.sel.slice(1)), 1); LB.sel = null; });
    if (parteSel()) cambiarC((c) => { c.partes = c.partes.filter((p) => p.id !== LB.sel); c.cables = c.cables.filter((w) => w[0] !== LB.sel && w[2] !== LB.sel); delete c.placa?.pos?.[LB.sel]; LB.sel = null; });
  },
  duplicar: () => parteSel() && cambiarC((c) => { const p = parteSel(), id = idLibre(p.tipo); c.partes.push({ ...p, id, x: p.x + 40, y: p.y + 40 }); LB.sel = id; }),
  desconectar: () => parteSel() && cambiarC((c) => { c.cables = c.cables.filter((w) => w[0] !== LB.sel && w[2] !== LB.sel); }),
  deshacer: () => { const x = LB.atras.pop(); if (x) { LB.circ[LB.actual] = x; LB.res = null; guardarBorrador(); pintarLab(); } },
};

// ---------- dibujo del esquema ----------
const rot = (x, y, g) => g === 90 ? [-y, x] : g === 180 ? [-x, -y] : g === 270 ? [y, -x] : [x, y];
const pinXY = (p, k) => { const [x, y] = rot(...tipo(p).patas[k], p.giro); return [p.x + x, p.y + y]; };
const MODELOS_Q = { tran: [["2N2222", "E B C"], ["2N3904", "E B C"], ["BC547", "C B E"], ["BD139", "E C B"]], mosfet: [["BS170", "D G S"], ["2N7000", "S G D"], ["IRF510", "G D S"]] };
const trazo = 'fill="none" stroke="var(--t)" stroke-width="2.5" stroke-linejoin="round"';
const pt = (d) => `<path d="${d}" ${trazo}/>`;
function simbolo(p) {
  const cuerpo = {
    res: () => pt("M-40 0H-22M22 0H40") + `<rect x="-22" y="-9" width="44" height="18" ${trazo}/>`,
    cap: () => pt("M-40 0H-6M6 0H40M-6-16V16M6-16V16"),
    elec: () => pt("M-40 0H-6M6 0H40M-6-16V16M8-16Q2 0 8 16M-22-12H-12M-17-17V-7"),
    var: () => pt("M-40 0H-6M6 0H40M-6-16V16M6-16V16M-18 18L18-18M10-18H18V-10"),
    bob: () => pt("M-40 0H-24a8 8 0 0116 0a8 8 0 0116 0a8 8 0 0116 0H40"),
    tor: () => pt("M-40 0H-24a8 8 0 0116 0a8 8 0 0116 0a8 8 0 0116 0H40M-24-13H24M-24-18H24"),
    trafo: () => pt("M-40-20H-12a7 7 0 010 13a7 7 0 010 13a7 7 0 010 14H-40M40-20H12a7 7 0 000 13a7 7 0 000 13a7 7 0 000 14H40M-3-22V22M3-22V22"),
    pot: () => pt("M-40 0H-22M22 0H40M0-40V-13M-5-20L0-11L5-20") + `<rect x="-22" y="-9" width="44" height="18" ${trazo}/>`,
    diodo: () => pt("M-40 0H-10M10 0H40M-10-12V12L10 0ZM10-12V12"),
    led: () => pt("M-40 0H-10M10 0H40M-10-12V12L10 0ZM10-12V12") + `<path d="M4-16L16-26M12-12L24-22" stroke="var(--er)" stroke-width="2.5"/>`,
    tran: () => pt("M-40 0H-8M-8-18V18M-8-8L20-28V-40M-8 8L20 28V40M8 23L16 26L14 17") + `<circle cx="2" cy="0" r="26" ${trazo}/>`,
    cristal: () => pt("M-40 0H-12M12 0H40M-12-14V14M12-14V14") + `<rect x="-7" y="-14" width="14" height="28" ${trazo}/>`,
    entrada: () => pt("M13 0H30M0 13V40M-9 40H9M-5 45H5") + `<circle r="13" ${trazo}/><path d="M-8 0q4-9 8 0t8 0" ${trazo}/>`,
    salida: () => pt("M-13 0H-30M0 13V40M-9 40H9M-5 45H5") + `<circle r="13" ${trazo}/><circle r="4" fill="var(--t)"/>`,
    masa: () => pt("M0-20V0M-16 0H16M-10 7H10M-4 14H4"),
    llave: () => pt(p.valor === "abierta" ? "M-40 0H-16M16 0H40M-16 0L12-20" : "M-40 0H-16M16 0H40M-16 0H16") + `<circle cx="-16" r="3.5" fill="var(--t)"/><circle cx="16" r="3.5" fill="var(--t)"/>`,
    rele: () => pt("M-40-20H-20V-10M-20 10V20H-40M40-20H20V-10L12 14M40 20H20V10") + `<rect x="-30" y="-10" width="20" height="20" ${trazo}/>`,
    mosfet: () => pt("M-40 0H-12M-12-18V18M-4-18V18M-4-12H20V-40M-4 12H20V40M-4 0H20V12M6 0L14-4M6 0L14 4"),
    zener: () => pt("M-40 0H-10M10 0H40M-10-12V12L10 0ZM16-14L10-12V12L4 14"),
    pila: () => pt("M-40 0H-6M6 0H40M-6-18V18M6-9V9M-22-12H-12M-17-17V-7"),
    parlante: () => pt("M-40 0H-16M16 0H40M-16-9H-4L16-20V20L-4 9H-16Z"),
  }[p.tipo];
  if (cuerpo) return cuerpo();
  const patas = tipo(p).patas, ys = patas.map((q) => q[1]), alto = Math.max(...ys) - Math.min(...ys) + 24;
  return patas.map(([x, y]) => pt(`M${x} ${y}H${x < 0 ? -26 : 26}`)).join("") + `<rect x="-26" y="${Math.min(...ys) - 12}" width="52" height="${alto}" ${trazo}/>` + patas.map(([x, y], k) => `<text x="${x < 0 ? -20 : 20}" y="${y + 4}" text-anchor="middle" class="chico">${k + 1}</text>`).join("");
}
const valorVisible = (p) => p.tipo === "zener" ? `${p.valor} V` : p.tipo === "masa" || p.tipo === "diodo" || p.tipo === "led" ? "" : ["res", "pot", "salida", "entrada", "parlante", "rele"].includes(p.tipo) ? `${p.valor} Ω`
  : ["cap", "elec", "var"].includes(p.tipo) ? `${p.valor.replace(/F$/, "")}F` : ["bob", "tor"].includes(p.tipo) ? `${p.valor.replace(/H$/, "")}H` : p.tipo === "pila" ? `${p.valor} V` : p.valor;
const codoCable = ([ax, ay], [bx, by], haciaX) => haciaX ? `M${ax} ${ay}H${bx}V${by}` : `M${ax} ${ay}V${by}H${bx}`;
// ¿el cable arranca en horizontal? Así se aleja de la pata en vez de cruzar su propio componente.
const saleDeCostado = (p, k, [ax, ay], [bx, by]) => {
  const [x, y] = rot(...tipo(p).patas[k], p.giro);
  return Math.abs(x) >= Math.abs(y) ? (bx - ax) * x >= 0 : (by - ay) * y <= 0;
};
function marco(c) {
  const xs = c.partes.map((p) => p.x), ys = c.partes.map((p) => p.y);
  if (!xs.length) return [0, 0, 560, 280];
  const ancho = Math.max(460, Math.max(...xs) - Math.min(...xs) + 160), alto = Math.max(240, Math.max(...ys) - Math.min(...ys) + 130);
  return [(Math.min(...xs) + Math.max(...xs) - ancho) / 2, (Math.min(...ys) + Math.max(...ys) - alto) / 2, ancho, alto];
}
function esquema(c, editable = true) {
  const por = Object.fromEntries(c.partes.map((p) => [p.id, p])), usos = {};
  const cables = c.cables.map((w, i) => {
    if (!por[w[0]] || !por[w[2]]) return "";
    const a = pinXY(por[w[0]], w[1]), b = pinXY(por[w[2]], w[3]), h = saleDeCostado(por[w[0]], w[1], a, b);
    for (const k of [a.join(), b.join()]) usos[k] = (usos[k] ?? 0) + 1;
    return `<path d="${codoCable(a, b, h)}" fill="none" stroke="${LB.sel === "w" + i && editable ? "var(--a)" : "var(--t)"}" stroke-width="2.5"/>` + (editable ? `<path d="${codoCable(a, b, h)}" fill="none" stroke="transparent" stroke-width="12" data-w="${i}"/>` : "");
  }).join("");
  const partes = c.partes.map((p) => {
    const vertical = p.giro % 180 === 90, sel = editable && p.id === LB.sel;
    const rotulo = p.tipo === "masa" ? "" : `<text x="${p.x + (vertical ? 22 : 0)}" y="${p.y + (vertical ? 5 : -24)}" text-anchor="${vertical ? "start" : "middle"}">${esc(p.id)} ${esc(valorVisible(p))}</text>`;
    return `<g data-p="${p.id}" style="cursor:${editable ? "move" : "default"}">${sel ? `<rect x="${p.x - 34}" y="${p.y - 34}" width="68" height="68" rx="8" fill="none" stroke="var(--a)" stroke-width="2" stroke-dasharray="5 4"/>` : ""}<rect x="${p.x - 28}" y="${p.y - 24}" width="56" height="48" fill="transparent"/><g transform="translate(${p.x} ${p.y}) rotate(${p.giro})">${simbolo(p)}</g>${rotulo}</g>`;
  }).join("");
  const pins = !editable ? "" : c.partes.map((p) => tipo(p).patas.map((_, k) => { const [x, y] = pinXY(p, k), de = LB.cable?.[0] === p.id && LB.cable[1] === k;
    return `<circle cx="${x}" cy="${y}" r="${de ? 8 : 5}" fill="${de ? "var(--er)" : "var(--p)"}" stroke="var(--a)" stroke-width="2" data-pin="${p.id}:${k}" style="cursor:crosshair"/>`; }).join("")).join("");
  const nudos = Object.entries(usos).filter(([, n]) => n > 1).map(([k]) => `<circle cx="${k.split(",")[0]}" cy="${k.split(",")[1]}" r="4.5" fill="var(--t)"/>`).join("");
  return cables + partes + nudos + pins;
}

// ---------- cajón ----------
function icono(t) { return `<svg viewBox="-48 -44 96 92" aria-hidden="true">${simbolo({ tipo: t, valor: "", giro: 0 })}</svg>`; }
function cajon() {
  const grupos = ["Todos", ...new Set(Object.values(LB.datos.tipos).map((t) => t.grupo))];
  const norm = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const lista = Object.entries(LB.datos.tipos).filter(([, t]) => (LB.grupo === "Todos" || t.grupo === LB.grupo) && (!LB.buscar || norm(t.nombre).includes(norm(LB.buscar))));
  return `<input type="search" data-lbuscar placeholder="Buscar componente…" value="${esc(LB.buscar)}" aria-label="Buscar componente" style="width:100%">
    <div style="margin:5px 0">${grupos.map((g) => `<button class="chip" data-lcaj="${g}" aria-pressed="${g === LB.grupo}">${g}</button>`).join("")}</div>
    <div class="cajon">${lista.map(([k, t]) => `<button data-nuevo="${k}" title="Arrastralo al dibujo, o hacé clic">${icono(k)}<span>${esc(t.nombre)}</span></button>`).join("") || "<p class='sub'>No hay ninguno con ese nombre.</p>"}</div>
    ${bt("l-crear", "mas", "Crear componente", "ok", "style='margin-top:6px;width:100%'")}`;
}

// ---------- resultado ----------
function grafico(pts, clave, { min, max, marca, etiqueta, ancho = 620, alto = 230 }) {
  const f0 = pts[0].f, f1 = pts.at(-1).f, X = (f) => 46 + (f - f0) / (f1 - f0) * (ancho - 72), Y = (v) => 26 + (max - Math.max(min, Math.min(max, v))) / (max - min) * (alto - 54);
  let s = "";
  for (let i = 0; i <= 5; i++) { const v = min + (max - min) * i / 5; s += `<line x1="46" x2="${ancho - 14}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--l)"/><text x="40" y="${Y(v) + 5}" text-anchor="end" class="s">${dec(v, v % 1 ? 1 : 0)}</text>`; }
  for (let i = 0; i <= 5; i++) { const f = f0 + (f1 - f0) * i / 5; s += `<text x="${X(f)}" y="${alto - 8}" text-anchor="middle" class="s">${dec(f, f1 - f0 < 20 ? 1 : 0)}</text>`; }
  if (marca >= f0 && marca <= f1) s += `<line x1="${X(marca)}" x2="${X(marca)}" y1="26" y2="${alto - 28}" stroke="var(--er)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  s += `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${X(p.f).toFixed(1)} ${Y(p[clave]).toFixed(1)}`).join("")}" fill="none" stroke="var(--a)" stroke-width="3"/>`;
  return `<svg class="graf" viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="${etiqueta}">${s}<text x="4" y="14" class="s">${etiqueta}</text><text x="${ancho - 4}" y="14" text-anchor="end" class="s">MHz abajo</text></svg>`;
}
const ohmios = (p) => `${dec(p.r, 0)} ${p.x < 0 ? "−" : "+"} j${dec(Math.abs(p.x), 0)} Ω`;
function resultado() {
  if (LB.error) return `<p class="aviso">${esc(LB.error)}</p>`;
  if (!CIR().partes.length) return `<p class="sub">Arrastrá componentes desde el cajón, o elegí un circuito listo en el menú.</p>`;
  const r = LB.res;
  if (!r) return `<p class="sub"><span class="rueda"></span>Probando…</p>`;
  if (r.banco) return r.avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join("") + `<p>Este circuito lleva transistores o zener: se prueba en el <b>Banco de pruebas</b>.</p>${bt("l-banco", "curva", "Abrir el banco de pruebas", "editar")}`;
  let h = r.avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join("");
  if (r.continua) h += `<table><thead><tr><th>Componente</th><th class="n">Tensión</th><th class="n">Corriente</th><th></th></tr></thead><tbody>${r.continua.map((m) => `<tr><td>${m.id}</td><td class="n">${dec(Math.abs(m.v))} V</td><td class="n">${dec(Math.abs(m.ma), 1)} mA</td><td>${m.tipo === "led" ? m.ma > 30 ? "⚠ se quema" : m.ma >= 1 ? "💡 prende" : "apagado" : ""}</td></tr>`).join("")}</tbody></table>`;
  if (r.alterna) {
    const a = r.alterna, m = a.marca;
    h += `<div class="fila" style="justify-content:flex-start;flex-wrap:wrap;gap:14px"><b>En ${dec(m.f, m.f < 30 ? 2 : 0)} MHz:</b>${a.salida ? `<span>${m.db > -0.05 ? "pasa entera" : `baja ${dec(-m.db, 2)} dB`}</span>` : ""}<span>ROE ${dec(m.roe)}</span><span>${ohmios(m)}</span>${a.armonicos.map((x, i) => x.db === undefined ? "" : `<span>${i + 2}.º armónico ${dec(x.db, 0)} dB</span>`).join("")}${r.puente !== undefined ? `<span>Lectura del puente: ${dec(r.puente, 3)} V</span>` : ""}</div>`;
    h += a.salida ? grafico(a.puntos, "db", { min: -60, max: 0, marca: m.f, etiqueta: "dB" }) : grafico(a.puntos, "roe", { min: 1, max: 5, marca: m.f, etiqueta: "ROE" });
  }
  return h;
}
async function probarC(seguir = true) {
  const n = ++LB.pedido, c = CIR();
  if (!c.partes.length) return;
  try { const r = await api("lab_simular", { circuito: c }); if (n !== LB.pedido) return; LB.res = r; LB.error = ""; }
  catch (e) { if (n !== LB.pedido) return; LB.error = e.message; LB.res = null; }
  const z = $("#lresultado"); if (z) z.innerHTML = resultado();
  if (seguir && LB.res?.continua) previa3d(); // para que el LED se vea prendido
}

// ---------- vista circuito ----------
function propiedades() {
  const p = parteSel(), c = CIR();
  const n = (k, t, v) => `<div class="fila">${t}<input type="text" data-lc="${k}" value="${esc(v)}" aria-label="${t}" style="width:7rem"></div>`;
  let h = "";
  if (p) {
    h = `<h2>${esc(p.id)} <small>${esc(tipo(p).nombre)}</small></h2>`;
    if (p.tipo === "llave") h += `<div class="fila">Llave ${sg("llave", [["cerrada", "Cerrada"], ["abierta", "Abierta"]], p.valor || "cerrada")}</div>`;
    else if (MODELOS_Q[p.tipo]) h += `<div class="fila">Modelo<select data-lc="valor" aria-label="Modelo">${MODELOS_Q[p.tipo].map(([m2, orden]) => `<option value="${m2}" ${m2 === p.valor ? "selected" : ""}>${m2} (patas ${orden})</option>`).join("")}</select></div>`;
    else if (!["masa", "diodo", "led"].includes(p.tipo)) h += n("valor", `Valor ${tipo(p).unidad}`, p.valor);
    if (p.tipo === "pot") h += n("pos", "Cursor (%)", p.pos ?? 50);
    h += `<p class="sub">${esc(tipo(p).info)}</p>`;
  } else h = `<p class="sub">Hacé clic en un componente para cambiar su valor. Para unir: clic en un punto azul y después en otro.</p>`;
  if (c.partes.some((x) => x.tipo === "entrada")) h += `<h2>Prueba</h2>${n("marca", "Mi frecuencia (MHz)", dec(c.marca, 3).replace(/,?0+$/, ""))}${n("desde", "Desde (MHz)", c.desde)}${n("hasta", "Hasta (MHz)", c.hasta)}`;
  return h;
}
function vistaCircuito() {
  const c = CIR(), mio = LB.actual === "mio", [x, y, w, h] = marco(c);
  const zona = $("#lzona"), y0 = zona.querySelector(".cajonbox")?.scrollTop ?? 0;
  zona.innerHTML = `${mio ? tarjeta(cajon(), "width:15.5rem", "lcajon").replace('class="card"', 'class="card cajonbox"') : ""}<div class="card" style="flex:1;display:flex;flex-direction:column" id="lcentro">
    <div class="fila" style="margin-top:0"><h2 style="margin:0">${esc(c.nombre)}</h2>${mio ? `<span>${bt("l-limpiar", "quitar", "Empezar de nuevo", "quitar")}</span>` : ""}</div>
    <svg id="esq" viewBox="${x} ${y} ${w} ${h}" style="width:100%;height:${mio ? 270 : 240}px;flex:none;touch-action:none" tabindex="0" aria-label="Dibujo del circuito">${esquema(c)}</svg>
    <div id="lresultado">${resultado()}</div>${mio ? "<h2>Así se ve armado</h2><div id='previa'></div>" : ""}</div>${tarjeta(propiedades(), "width:14.5rem", "lprop")}`;
  if (mio) $("#lcajon").scrollTop = y0;
  manejarEsquema($("#esq"));
  if (!LB.res && !LB.error) { clearTimeout(LB.reloj); LB.reloj = setTimeout(probarC, 250); }
  if (mio) previa3d();
}
async function previa3d() {
  const z = $("#previa"), c = CIR(); if (!z) return;
  if (!c.partes.length) { z.innerHTML = "<p class='sub'>Acá vas a ver las piezas a medida que las agregues.</p>"; return; }
  try { const t = await api("lab_placa", { circuito: c }); if ($("#previa") === z) z.innerHTML = escena(t, c, { alto: 260, encendidos: encendidos() }); }
  catch (e) { z.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
}
const encendidos = () => new Set((LB.res?.continua ?? []).filter((m) => m.tipo === "led" && m.ma >= 1).map((m) => m.id));

function manejarEsquema(svgEl) {
  let g = null;
  const donde = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgEl.getScreenCTM().inverse()); return [p.x, p.y]; };
  svgEl.onpointerdown = (e) => {
    if (e.button !== 0) return;
    const pin = e.target.dataset.pin, w = e.target.dataset.w, parte = e.target.closest("[data-p]");
    if (pin) {
      const [id, k] = pin.split(":"), nuevo = [id, Number(k)];
      if (!LB.cable) { LB.cable = nuevo; return pintarLab(); }
      const de = LB.cable; LB.cable = null;
      if (de[0] === nuevo[0] && de[1] === nuevo[1]) return pintarLab();
      if (CIR().cables.some((c) => [c.join(), [c[2], c[3], c[0], c[1]].join()].includes([...de, ...nuevo].join()))) return pintarLab();
      return cambiarC((c) => c.cables.push([...de, ...nuevo]));
    }
    if (w !== undefined) { LB.sel = "w" + w; LB.cable = null; return pintarLab(); }
    if (!parte) { LB.sel = null; LB.cable = null; return pintarLab(); }
    const p = CIR().partes.find((x) => x.id === parte.dataset.p), [x, y] = donde(e);
    LB.sel = p.id; g = { p, dx: p.x - x, dy: p.y - y, de: [e.clientX, e.clientY] };
    svgEl.setPointerCapture(e.pointerId);
  };
  svgEl.onpointermove = (e) => {
    if (!g || (!g.movido && Math.hypot(e.clientX - g.de[0], e.clientY - g.de[1]) < 6)) return;
    if (!g.movido) { recordarC(); g.movido = true; }
    const [x, y] = donde(e);
    g.p.x = Math.round((x + g.dx) / 10) * 10; g.p.y = Math.round((y + g.dy) / 10) * 10;
    svgEl.innerHTML = esquema(CIR());
  };
  svgEl.onpointerup = () => { if (!g) return; if (g.movido) { LB.res = null; guardarBorrador(); } g = null; pintarLab(); };
}
function arrastrarNuevo(e, t) { // del cajón al dibujo: un fantasma sigue al puntero
  const de = [e.clientX, e.clientY];
  let fantasma = null;
  const mover = (m) => {
    if (!fantasma && Math.hypot(m.clientX - de[0], m.clientY - de[1]) < 8) return;
    fantasma ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "fantasma", innerHTML: icono(t) }));
    fantasma.style.left = m.clientX - 34 + "px"; fantasma.style.top = m.clientY - 30 + "px";
  };
  const soltar = (m) => {
    removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar);
    if (!fantasma) return agregarParte(t);
    fantasma.remove();
    const s = $("#esq"), b = s?.getBoundingClientRect();
    if (s && m.clientX > b.left && m.clientX < b.right && m.clientY > b.top && m.clientY < b.bottom) {
      const p = new DOMPoint(m.clientX, m.clientY).matrixTransform(s.getScreenCTM().inverse());
      agregarParte(t, p.x, p.y);
    }
  };
  addEventListener("pointermove", mover); addEventListener("pointerup", soltar);
}

// ---------- menú derecho, teclas, hoja ----------
function menuLab(e) {
  if (LB.vista === "placa") return menuPlaca(e);
  if (LB.vista === "caja") return e.target.closest("#cescena") ? menuCaja(e) : null;
  if (LB.vista !== "circuito") return null;
  const parte = e.target.closest("[data-p]"), w = e.target.dataset?.w;
  if (!e.target.closest("#esq")) return null;
  if (parte) LB.sel = parte.dataset.p; else if (w !== undefined) LB.sel = "w" + w;
  pintarLab();
  return [["volver", "Girar", "R", accionesC.girar, !parteSel()], ["copiar", "Duplicar", "Ctrl+D", accionesC.duplicar, !parteSel()], ["cortar", "Soltar sus cables", "", accionesC.desconectar, !parteSel()],
    ["volver", "Deshacer", "Ctrl+Z", accionesC.deshacer, !LB.atras.length], "-", ["quitar", LB.sel?.startsWith?.("w") ? "Quitar cable" : "Quitar componente", "Supr", accionesC.quitar, !LB.sel, true]];
}
function teclaLab(e) {
  if (E.solapa !== "lab" || $("#dlg").open || e.target.closest?.("input, select, textarea")) return false;
  const k = e.key.toLowerCase();
  if (e.altKey) return false;
  if (e.ctrlKey && k === "s") { e.preventDefault(); ACC["l-guardar"](); return true; }
  const f = LB.vista === "placa" ? { r: () => ACC["l-girar"]() }[k] : LB.vista !== "circuito" ? null
    : e.ctrlKey ? { z: accionesC.deshacer, d: accionesC.duplicar }[k] : { r: accionesC.girar, delete: accionesC.quitar, escape: () => { LB.cable = null; LB.sel = null; pintarLab(); } }[k];
  if (!f) return false;
  e.preventDefault(); f(); return true;
}

function eventosLab() {
  Object.assign(ACC, {
    "l-probar": () => { LB.res = null; if (LB.vista === "circuito") { pintarLab(); probarC(); } else pintarLab(); },
    "l-banco": () => CIR().partes.length ? irLab("banco") : avisar("El circuito está vacío."),
    "l-a-placa": () => CIR().partes.length ? irLab("placa") : avisar("El circuito está vacío."),
    "l-limpiar": () => cambiarC((c) => { c.partes = []; c.cables = []; delete c.placa; LB.sel = null; }),
    "l-guardar": () => dialogo(`<h2>Guardar proyecto</h2><div class="fila">Nombre<input id="l-nombre" maxlength="60" style="width:24rem" value="${esc(LB.actual === "mio" ? "Proyecto " + (LB.datos.proyectos.length + 1) : CIR().nombre)}"></div><p id="err" class="error" hidden></p><div class="acc">${cerrar}<button class="b ok" data-acc="l-guardar-si">${ic("guardar")}Guardar</button></div>`),
    "l-guardar-si": async () => {
      try {
        const nombre = $("#l-nombre").value.trim();
        LB.datos.proyectos = (await api("lab_guardar", { circuito: CIR(), nombre })).proyectos;
        CIR().nombre = LB.actual === "mio" ? CIR().nombre : nombre;
        $("#dlg").close(); avisar("✔ Proyecto guardado"); pintarLab();
      } catch (x) { $("#err").textContent = x.message; $("#err").hidden = false; }
    },
    "l-proy-quitar": () => dialogo(`<h2>Quitar «${esc(CIR().nombre)}»</h2><p>No se puede deshacer.</p><div class="acc">${cerrar}<button class="b ro" data-acc="l-proy-quitar-si">${ic("quitar")}Quitar</button></div>`),
    "l-proy-quitar-si": async () => { LB.datos.proyectos = (await api("lab_quitar", { nombre: CIR().nombre })).proyectos; $("#dlg").close(); delete LB.circ[LB.actual]; elegirCircuito("mio"); },
    "l-crear": () => dialogo(`<h2>Crear componente</h2><p class="sub">Se dibuja y se monta en la placa, pero no se simula.</p><div class="fila">Nombre<input id="c-nombre" maxlength="40" style="width:20rem"></div><div class="fila">Cantidad de patas<input type="number" id="c-patas" min="2" max="16" value="4"></div><p id="err" class="error" hidden></p><div class="acc">${cerrar}<button class="b ok" data-acc="l-crear-si">${ic("mas")}Crear</button></div>`),
    "l-crear-si": async () => {
      try { LB.datos = { ...await api("lab_componente", { nombre: $("#c-nombre").value, patas: $("#c-patas").value }), borrador: {} }; $("#dlg").close(); pintarLab(); }
      catch (x) { $("#err").textContent = x.message; $("#err").hidden = false; }
    },
  });
  document.addEventListener("click", (e) => {
    if (E.solapa !== "lab") return;
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.lgrupo !== undefined) { const g = MENU_LAB[b.dataset.lgrupo]; return Number(b.dataset.lgrupo) === 0 ? irLab("circuito") : irLab(g[1][0][0]); }
    if (b.dataset.circ) return elegirCircuito(b.dataset.circ);
    if (b.dataset.lvista) return irLab(b.dataset.lvista);
    if (b.dataset.lcaj) { LB.grupo = b.dataset.lcaj; return pintarLab(); }
    if (b.dataset.sg === "llave") return cambiarC(() => { parteSel().valor = b.dataset.v; });
    // con el teclado (Enter) no hay arrastre: se agrega directo
    if (b.dataset.nuevo && e.detail === 0) agregarParte(b.dataset.nuevo);
  });
  document.addEventListener("pointerdown", (e) => { const b = e.target.closest?.("button[data-nuevo]"); if (b && e.button === 0) { e.preventDefault(); arrastrarNuevo(e, b.dataset.nuevo); } });
  document.addEventListener("input", (e) => {
    if (e.target.dataset.lbuscar === undefined) return;
    LB.buscar = e.target.value; const pos = e.target.selectionStart;
    $("#lcajon").innerHTML = cajon(); const i = $("#lcajon input"); i.focus(); i.setSelectionRange(pos, pos);
  });
  document.addEventListener("change", (e) => {
    const k = e.target.dataset.lc; if (!k) return;
    const v = e.target.value.trim();
    cambiarC((c) => {
      if (k === "valor") parteSel().valor = v.slice(0, 16);
      else if (k === "pos") parteSel().pos = Math.max(0, Math.min(100, Number(v.replace(",", ".")) || 0));
      else { const n = Number(v.replace(",", ".")); if (n > 0) c[k] = n; }
    });
  });
  addEventListener("resize", () => { if (E.solapa === "lab") pintarLab(); });
}
