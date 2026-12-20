"use strict";
const $ = (s, d = document) => d.querySelector(s);
const meta = (n) => $(`meta[name=${n}]`).content;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICONOS = { archivo: "M6 3h8l4 4v14H6zM14 3v4h4", editar: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3", ver: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM12 9a3 3 0 100 6 3 3 0 000-6",
  ajustes: "M12 8a4 4 0 100 8 4 4 0 000-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2", ayuda: "M12 21a9 9 0 100-18 9 9 0 000 18M9.5 9.5a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4M12 17h.01",
  lab: "M9 3h6M10 3v6L4 19a1.5 1.5 0 001.3 2h13.4a1.5 1.5 0 001.3-2L14 9V3M7 15h10",
  cuaderno: "M5 3h13a1 1 0 011 1v16a1 1 0 01-1 1H5zM9 3v18M12 8h4M12 12h4",
  dibujo: "M5 19L19 5M5 17a2 2 0 100 4 2 2 0 000-4M19 3a2 2 0 100 4 2 2 0 000-4",
  bobina: "M2 15h3a3 4 0 016 0 3 4 0 016 0h5", mas: "M12 5v14M5 12h14", rayo: "M13 2L4 14h7l-1 8 9-12h-7z",
  armar: "M14 6a4 4 0 00-5 5L3 17l4 4 6-6a4 4 0 005-5l-3 3-4-4z",
  imprimir: "M7 9V3h10v6M7 18H4v-8h16v8h-3M7 14h10v7H7z",
  calc: "M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01",
  lista: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01", simular: "M7 5l12 7-12 7z", guardar: "M5 3h12l3 3v15H4V3zM8 3v6h7V3M8 21v-7h8v7", volver: "M9 14l-5-5 5-5M4 9h11a5 5 0 010 10h-4",
  salir: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10", cubo: "M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.5l8 4.500 8-4.500M12 12v9", cortes: "M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18", curva: "M4 4v16h16M7 15l3-6 4 4 5-8",
  copiar: "M9 9h11v11H9zM5 15H4V4h11v1", cortar: "M6 9a3 3 0 100-6 3 3 0 000 6M6 21a3 3 0 100-6 3 3 0 000 6M20 4L8 16M20 20L8 8", pegar: "M8 4h8v3H8zM6 5H4v16h16V5h-2", todo: "M4 4h16v16H4zM8 12l3 3 5-6",
  quitar: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14", centrar: "M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 100 6 3 3 0 000-6", info: "M12 21a9 9 0 100-18 9 9 0 000 18M12 11v5M12 8h.01" };
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[n]}"/></svg>`;
const sg = (nombre, opciones, actual) => `<span class="sg" role="group">${opciones.map(([v, t]) => `<button data-sg="${nombre}" data-v="${v}" aria-pressed="${String(v) === String(actual)}">${t}</button>`).join("")}</span>`;

const E = { datos: null, ajustes: null, solapa: "antenas", filtroBanda: "todas", filtroTipo: "todo", buscar: "", fila: 0, elegida: null, calc: null, adaptado: null,
  modelo: "yagi23", valores: null, altura: 0, res: null, error: "", vista: "3d", banda: 0, fantasma: true, pedido: 0, reloj: 0 };

async function api(nombre, cuerpo = {}) {
  const r = await fetch("/api/" + nombre, { method: "POST", headers: { "X-Clave": meta("clave"), "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "No se pudo.");
  return d;
}
const trabajando = (t) => { $("#trabajo").innerHTML = t ? `<span class="rueda"></span>${esc(t)}` : ""; };
const avisar = (t) => { $("#trabajo").textContent = t; };

// ---------- simulación ----------
const modelo = () => E.adaptado ?? E.datos.modelos[E.modelo];
const ORIGEN = { autor: "Del autor", formula: "Calculadas" };
const ORIGEN_LARGO = { autor: "Medidas publicadas por su autor", formula: "Medidas calculadas por Antenero con la fórmula usual y ajustadas en simulación" };
const variantes = (ident) => E.datos.catalogo.find((a) => a.variantes.some((v) => v[1] === ident))?.variantes ?? [];
const selector = (lista, actual, attr) => lista.length < 2 ? "" : `<div class="fila">Variante<select ${attr} aria-label="Variante de la antena">${lista.map(([t, i]) => `<option value="${i}" ${i === actual ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
const notas = (m) => `${m.nota ? `<p class="sub" style="margin:8px 0">${esc(m.nota)}</p>` : ""}${m.sin_roe ? `<p class="aviso">Sin ROE: ${esc(m.sin_roe)}. El lóbulo y la ganancia son orientativos.</p>` : ""}`;
const fabrica = () => Object.fromEntries(modelo().params.map((p) => [p.id, p.valor]));

function elegirModelo(ident, valores, altura, calc = null, adaptado = null) {
  E.modelo = ident; E.calc = calc; E.adaptado = adaptado; E.valores = { ...fabrica(), diametro: modelo().diametro, ...valores };
  E.altura = altura ?? modelo().altura ?? 0; E.res = null; E.error = ""; E.banda = 0; E.solapa = "simular";
  pintar(); simular();
}
function programar() { clearTimeout(E.reloj); E.reloj = setTimeout(simular, 350); }
async function simular() {
  const n = ++E.pedido;
  trabajando("Calculando…");
  try {
    const r = await api("simular", { modelo: E.modelo, valores: E.valores, altura: E.altura, calc: E.calc });
    if (n !== E.pedido) return; // llegó tarde: ya se pidió otra
    E.res = r; E.error = ""; avisar("✔ Listo");
  } catch (e) {
    if (n !== E.pedido) return;
    E.error = e.message; avisar("");
  }
  if (E.solapa === "simular") pintarResultado();
}
const cambios = () => modelo().params.filter((p) => Number(E.valores[p.id]) !== p.valor).map((p) => ({ p, d: E.valores[p.id] - p.valor }));

// ---------- catálogo ----------
function filtradas() {
  const norm = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return E.datos.catalogo.filter((a) => {
    const b = a.bandas;
    const banda = E.filtroBanda === "todas" || (E.filtroBanda === "bi" && b.startsWith("2 m y 70")) || (E.filtroBanda === "2m" && b.includes("2 m")) || (E.filtroBanda === "70" && b.includes("70 cm")) || (E.filtroBanda === "hf" && b.startsWith("HF"));
    const tipo = E.filtroTipo === "todo" || a.tipo === E.filtroTipo;
    return banda && tipo && (!E.buscar || norm(`${a.nombre} ${a.autor}`).includes(norm(E.buscar))) && (!E.soloSim || a.modelo);
  });
}
function filasCatalogo() {
  const v = filtradas();
  E.fila = Math.max(0, Math.min(E.fila, v.length - 1));
  $("#filas").innerHTML = v.map((a, i) => `<tr data-i="${i}" tabindex="0" class="${i === E.fila ? "sel" : ""}"><td>${esc(a.nombre)}</td><td>${a.bandas}</td><td>${a.tipo}</td><td class="n">${a.ganancia}</td><td>${ORIGEN[a.fidelidad]}</td></tr>`).join("")
    || `<tr><td colspan="5">No encontré ninguna antena con esos filtros.</td></tr>`;
  const a = v[E.fila];
  if (a && !a.variantes.some((x) => x[1] === E.elegida)) E.elegida = a.modelo;
  $("#ficha").innerHTML = !a ? "" : `<h2>${esc(a.nombre)}</h2><table>${[["Bandas", a.bandas], ["Tipo", a.tipo], ["Ganancia publicada (dBi)", a.ganancia], ["Diseño", esc(a.autor)]].map(([k, x]) => `<tr><td>${k}</td><td class="n">${x}</td></tr>`).join("")}</table>
    ${selector(a.variantes, E.elegida, "data-elegir")}<p class="sub" style="margin:10px 0">${ORIGEN_LARGO[E.datos.modelos[E.elegida].fidelidad]}.</p>${notas(E.datos.modelos[E.elegida])}
    <button class="b pri" data-acc="simular">${ic("simular")}Simular y modificar</button>`;
  $("#cuenta").textContent = `${v.length} de ${E.datos.catalogo.length} antenas`;
}
function pantallaCatalogo() {
  $("#cuerpo").innerHTML = `<div class="card" style="flex:1"><h2>Catálogo de antenas <small id="cuenta"></small></h2>
    <div class="fila" style="justify-content:flex-start;flex-wrap:wrap">${sg("filtroBanda", [["todas", "Todas"], ["bi", "2 m y 70 cm"], ["2m", "2 m"], ["70", "70 cm"], ["hf", "HF"]], E.filtroBanda)} ${sg("filtroTipo", [["todo", "Todo tipo"], ["Direccional", "Direccionales"], ["Omni", "Omni"]], E.filtroTipo)}
    <input id="buscar" type="search" placeholder="⌕ Buscar…" aria-label="Buscar antena" value="${esc(E.buscar)}" style="width:10rem"></div>
    <table><thead><tr><th>Antena</th><th>Bandas</th><th>Tipo</th><th class="n">Ganancia dBi</th><th>Medidas</th></tr></thead><tbody id="filas"></tbody></table></div>
    <div class="card" style="width:22rem" id="ficha"></div>`;
  filasCatalogo();
}
function pantallaMias() {
  const m = E.datos.mias;
  $("#cuerpo").innerHTML = `<div class="card" style="flex:1"><h2>Mis antenas <small>${m.length}</small></h2>${m.length ? `<table><thead><tr><th>Nombre</th><th>Basada en</th><th></th></tr></thead><tbody>${m.map((x, i) => `<tr data-i="${i}" data-mia tabindex="0"><td>${esc(x.nombre)}</td><td>${esc(E.datos.modelos[x.modelo]?.nombre ?? "—")}</td><td class="n"><button class="b ver" data-acc="abrir" data-i="${i}">${ic("simular")}Abrir</button> <button class="b quitar" data-acc="quitar" data-i="${i}">${ic("quitar")}Quitar</button></td></tr>`).join("")}</tbody></table>`
    : `<p>Acá aparecen las antenas que modificás y guardás.</p><p style="margin-top:12px"><button class="b ok" data-acc="ir-antenas">${ic("lista")}Elegir una antena</button></p>`}</div>`;
}

// ---------- simular ----------
function pantallaSimular() {
  const m = modelo(), filas = [...new Set(m.params.map((p) => p.fila))], cols = [...new Set(m.params.map((p) => p.columna))];
  const campo = (p) => p ? `${p.unidad !== "mm" ? `<span class="sub">${p.unidad}</span> ` : ""}<span class="paso"><button data-mas="-1" data-id="${p.id}" aria-label="Menos ${p.fila} ${p.columna}">−</button><input type="number" step="any" data-id="${p.id}" value="${E.valores[p.id]}" aria-label="${p.fila} ${p.columna}"><button data-mas="1" data-id="${p.id}" aria-label="Más ${p.fila} ${p.columna}">+</button></span>` : "";
  $("#cuerpo").innerHTML = `<div class="card" style="width:${cols.length > 1 ? 31 : 24}rem"><h2>${esc(m.nombre)} <small>${E.calc ? "calculada para " + esc(m.bandas[0].nombre) : esc(m.autor)} · mm</small></h2>${E.calc ? "" : selector(variantes(E.modelo), E.modelo, "data-variante")}
    <table><thead><tr><th>Elemento</th>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.map((f) => `<tr><td>${f}</td>${cols.map((c) => `<td>${campo(m.params.find((p) => p.fila === f && p.columna === c))}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <div id="cambios"></div>${notas(m)}
    <div class="fila">Diámetro del conductor (mm)<input type="number" step="any" data-id="diametro" value="${E.valores.diametro}" style="width:5rem" aria-label="Diámetro en milímetros"></div>
    <div class="fila">Altura sobre el suelo (m, 0 = libre)<input type="number" step="any" id="altura" value="${E.altura}" style="width:5rem" aria-label="Altura en metros"></div>
    <div class="fila">Paso de − y + ${sg("paso", [[1, "1 mm"], [5, "5 mm"], [10, "10 mm"]], E.ajustes.paso)}</div></div>
    <div class="card" style="flex:1" id="resultado"></div>`;
  pintarResultado();
}

function curva(b, o) {
  const W = 700, H = 340, f0 = b.barrido[0][0], f1 = b.barrido.at(-1)[0];
  const X = (f) => 46 + (f - f0) * (W - 66) / (f1 - f0), Y = (v) => H - 26 - (Math.min(v, 3) - 1) * (H - 40) / 2;
  const L = (x1, y1, x2, y2, c, d = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-dasharray="${d}"/>`;
  const pl = (s, c, d) => `<polyline points="${s.barrido.map((p) => X(p[0]) + "," + Y(p[1])).join(" ")}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="${d}"/>`;
  return `<svg class="g" viewBox="0 0 ${W} ${H}" role="img" aria-label="ROE según la frecuencia">${[1, 1.5, 2, 2.5, 3].map((v) => L(46, Y(v), W - 20, Y(v), v === 2 ? "var(--av)" : "var(--l)", v === 2 ? "7 5" : "") + `<text x="38" y="${Y(v) + 4}" text-anchor="end">${coma(v)}</text>`).join("")}
    ${[f0, (f0 + f1) / 2, f1].map((f, i) => `<text x="${X(f)}" y="${H - 6}" text-anchor="${["start", "middle", "end"][i]}">${coma(f, f1 < 30 ? 2 : 1)} MHz</text>`).join("")}${E.fantasma ? pl(o, "var(--s)", "7 5") : ""}${pl(b, "var(--a)", "")}</svg>`;
}
function polar(b, o, titulo, valores) {
  const S = 340, c = S / 2, R = c - 24, max = o.ganancia;
  const pl = (s, col, d) => `<polygon points="${valores(s).map((g, i) => { const a = i * 6 * Math.PI / 180, r = Math.max(0, Math.min(1, (g - max + 30) / 30)) * R; return (c + r * Math.cos(a)) + "," + (c - r * Math.sin(a)); }).join(" ")}" fill="none" stroke="${col}" stroke-width="2.5" stroke-dasharray="${d}"/>`;
  return `<div style="flex:1;text-align:center"><svg class="g" viewBox="0 0 ${S} ${S}" role="img" aria-label="${titulo}">${[1, 0.66, 0.33].map((k) => `<circle cx="${c}" cy="${c}" r="${R * k}" fill="none" stroke="var(--l)"/>`).join("")}<path d="M24 ${c}H${S - 24}M${c} 24V${S - 24}" stroke="var(--l)"/>${E.fantasma ? pl(o, "var(--s)", "7 5") : ""}${pl(b, "var(--a)", "")}<text x="${S - 4}" y="${c - 6}" text-anchor="end">frente</text></svg><div class="sub">${titulo}</div></div>`;
}
function elevacion(s) { // corte vertical por el frente (acimut 0) y la espalda (acimut 180), de 0 a 360 grados
  const e = s.esfera, ult = e.length - 1, out = [];
  for (let ang = 0; ang < 360; ang += 6) {
    const el = ang <= 90 ? ang : ang <= 270 ? 180 - ang : ang - 360; // elevación
    const fila = (90 - el) / 6, col = ang <= 90 || ang > 270 ? 0 : 30;
    out.push(fila > ult ? -60 : e[Math.round(fila)][col]);
  }
  return out;
}

function pintarResultado() {
  const zona = $("#resultado"); if (!zona) return;
  const ch = cambios();
  $("#cambios").innerHTML = ch.length || Number(E.valores.diametro) !== modelo().diametro ? `<p class="aviso">Cambiaste: ${[...ch.map(({ p, d }) => `${p.fila.toLowerCase()} (${p.columna.toLowerCase()}) ${d > 0 ? "+" : "−"}${coma(Math.abs(d), Number.isInteger(d) ? 0 : 1)} ${p.unidad}`), ...(Number(E.valores.diametro) !== modelo().diametro ? ["diámetro"] : [])].join(", ")}</p>` : "";
  modelo().params.forEach((p) => $(`#cuerpo input[data-id="${p.id}"]`)?.classList.toggle("cambiado", Number(E.valores[p.id]) !== p.valor));
  const error = E.error ? `<p class="error" role="alert">✖ ${esc(E.error)}</p>` : "";
  if (!E.res) { zona.innerHTML = error || `<p><span class="rueda"></span>Calculando la antena…</p>`; return; }
  const b = E.res.mia.bandas[E.banda], o = E.res.original.bandas[E.banda];
  const sin = modelo().sin_roe, fila = (t, s) => `<tr><td>${t}</td><td class="n">${sin ? "—" : coma(s.roe, 2)}</td><td class="n">${sin ? "—" : `${coma(s.r, 0)} ${s.x < 0 ? "−" : "+"} j${coma(Math.abs(s.x), 0)} Ω`}</td><td class="n">${coma(s.ganancia)} dBi</td><td class="n">${coma(s.fb, 0)} dB</td></tr>`;
  zona.innerHTML = `<h2>${{ "3d": "Radiación en 3D <small>arrastrá para girar · rueda para acercar</small>", cortes: "Radiación <small>cortes</small>", roe: "ROE según la frecuencia" }[E.vista]} <small>punteada: original</small></h2>
    <div class="fila" style="justify-content:flex-start;flex-wrap:wrap">${sg("vista", [["3d", "3D"], ["cortes", "Cortes"], ["roe", "ROE"]], E.vista)} ${E.res.mia.bandas.length > 1 ? sg("banda", E.res.mia.bandas.map((x, i) => [i, x.nombre]), E.banda) : ""} Original ${sg("fantasma", [[true, "Sí"], [false, "No"]], E.fantasma)}</div>
    ${error}${E.vista === "3d" ? `<canvas id="c3" tabindex="0" aria-label="Lóbulo de radiación en 3D; girá con las flechas" style="height:calc(100vh - 430px);min-height:240px"></canvas>`
      : E.vista === "roe" ? (sin ? `<p class="aviso">No muestro la ROE de esta antena: ${esc(sin)}.</p>` : curva(b, o)) : `<div style="display:flex;gap:10px">${polar(b, o, "Desde arriba", (s) => s.esfera[s.esfera.length === 16 ? 10 : 15].slice(0, 60))}${polar(b, o, "De costado", elevacion)}</div>`}
    <table style="margin-top:8px"><thead><tr><th>${coma(b.centro, 1)} MHz</th><th class="n">ROE</th><th class="n">Impedancia</th><th class="n">Ganancia</th><th class="n">Frente/espalda</th></tr></thead><tbody>${fila("Original", o)}${fila("<b>Tuya</b>", b)}</tbody></table>`;
  redibujar();
  const cv = $("#c3"); if (cv) girar(cv, redibujar);
}
function redibujar() {
  const cv = $("#c3");
  if (cv && E.res) dibujar3d(cv, { mia: E.res.mia.bandas[E.banda], original: E.res.original.bandas[E.banda], fantasma: E.fantasma, alambres: E.res.mia.alambres, alimentado: E.res.mia.alimentado });
}

// ---------- marco ----------
const SOLAPAS = [["antenas", "Antenas", "lista"], ["simular", "Simular", "cubo"], ["ubicacion", "En mi ubicación", "centrar"], ["calc", "Calculadora", "calc"], ["dibujo", "Dibujo libre", "dibujo"], ["armar", "Armar", "armar"], ["mias", "Mis antenas", "guardar"], ["cuaderno", "Cuaderno", "cuaderno"], ["lab", "Laboratorio", "lab"]];
function pintar() {
  if (E.solapa !== "lab") $("#medidor")?.remove();
  $("#solapas").innerHTML = SOLAPAS.map(([k, t, i]) => `<button role="tab" data-solapa="${k}" aria-selected="${E.solapa === k}">${ic(i)}${t}</button>`).join("");
  $("#botones").innerHTML = E.solapa === "simular" ? `<button class="b pri" data-acc="guardar">${ic("guardar")}Guardar como mi antena</button><button class="b editar" data-acc="original">${ic("volver")}Volver al original</button><button class="b ok" data-acc="armar-esta">${ic("armar")}Armar esta antena</button><button class="b" data-acc="imprimir">${ic("imprimir")}Imprimir</button>` : "";
  if (E.solapa === "antenas" && !E.ficha) $("#botones").innerHTML = bt("f-abrir", "info", "Fichas de antenas", "ver");
  if (E.solapa === "ubicacion") $("#botones").innerHTML = botonesUbicacion();
  if (E.solapa === "calc") $("#botones").innerHTML = botonesCalc();
  if (E.solapa === "armar") $("#botones").innerHTML = botonesArmar();
  if (E.solapa === "dibujo") $("#botones").innerHTML = botonesDibujo();
  if (E.solapa === "cuaderno") $("#botones").innerHTML = botonesCuaderno();
  if (E.solapa === "lab") $("#botones").innerHTML = botonesLab();
  $("#pie").textContent = E.solapa === "ubicacion" ? "Cobertura estimada: comprobala haciendo pruebas en el aire." : E.solapa === "simular" ? "Calculado con NEC2 (nec2c). Medí siempre antes de dar la antena por terminada." : "Medidas según cada autor: comprobalas midiendo.";
  if (E.solapa === "lab" || E.solapa === "cuaderno") $("#pie").textContent = E.solapa === "lab" ? "Simulación con componentes ideales: comprobalo midiendo." : "Tus contactos quedan solo en esta computadora.";
  if (E.solapa === "antenas" && E.ficha) { $("#pie").textContent = "Valores calculados con NEC2: comprobalos midiendo."; return pantallaFicha(); }
  ({ antenas: pantallaCatalogo, simular: pantallaSimular, mias: pantallaMias, ubicacion: pantallaUbicacion, calc: pantallaCalc, armar: pantallaArmar, dibujo: pantallaDibujo, cuaderno: pantallaCuaderno, lab: pantallaLab })[E.solapa]();
}
function irA(s) { E.ficha = false; E.solapa = s; if (s === "simular" && !E.valores) elegirModelo(E.modelo); else pintar(); }

// ---------- ventanas ----------
function dialogo(html) { const d = $("#dlg"); d.innerHTML = html; if (!d.open) d.showModal(); }
const cerrar = `<button class="b ro" data-acc="cerrar">${ic("salir")}Cerrar</button>`;
function pedirNombre() {
  if (E.solapa !== "simular") return;
  dialogo(`<h2>Guardar como mi antena</h2><div class="fila">Nombre<input id="nombre" maxlength="60" value="${esc(modelo().nombre)} (mía)" style="width:24rem"></div><p id="err" class="error" hidden></p><div class="acc">${cerrar}<button class="b ok" data-acc="confirmar">${ic("guardar")}Guardar</button></div>`);
  $("#nombre").select();
}
function ajustes() {
  const a = E.ajustes;
  dialogo(`<h2>Ajustes</h2>
    <div class="fila"><span>Tema<div class="sub">Claro u oscuro. Fábrica: sistema.</div></span>${sg("tema", [["sistema", "Sistema"], ["claro", "Claro"], ["oscuro", "Oscuro"]], a.tema)}</div>
    <div class="fila"><span>Tamaño de la letra<div class="sub">De 14 a 26. Fábrica: 17. También Ctrl + y Ctrl −.</div></span><input type="number" id="a-letra" min="14" max="26" value="${a.letra}" style="width:5rem"></div>
    <div class="fila"><span>Puntos del barrido<div class="sub">Frecuencias que calcula en cada banda, de 11 a 101. Fábrica: 21.</div></span><input type="number" id="a-puntos" min="11" max="101" value="${a.puntos}" style="width:5rem"></div>
    <p id="err" class="error" hidden></p><div class="acc">${cerrar}<button class="b ok" data-acc="guardar-ajustes">${ic("guardar")}Guardar</button></div>`);
}
const ayuda = () => dialogo(`<h2>Cómo se usa</h2><ol>
  <li>En <b>Antenas</b>, filtrá por banda o tipo, o escribí en el buscador. Elegí una y apretá <b>Simular y modificar</b> (o doble clic, o Enter).</li>
  <li>Muchas antenas tienen <b>variantes</b> (banda o cantidad de elementos). <b>Medidas</b>: «Del autor» son las publicadas; «Calculadas» salen de fórmula. Donde el modelo no puede representar el adaptador, no se muestra la ROE.</li>
  <li>Cambiá un largo o una posición con <b>−</b> y <b>+</b>, o escribí el número. El <b>paso</b> es cuánto suma cada botón.</li>
  <li>Podés cambiar también el diámetro y la altura sobre el suelo (0 es espacio libre).</li>
  <li><b>3D</b>: arrastrá para girar y usá la rueda para acercar; con el teclado, flechas y + −. El color indica la ganancia. El alambre rojo es el alimentado.</li>
  <li><b>Cortes</b> muestra la radiación desde arriba y de costado; <b>ROE</b>, la curva por frecuencia. La línea punteada es el diseño original.</li>
  <li><b>Calculadora</b>: elegí el tipo de antena, escribí desde y hasta qué frecuencia (MHz; si es una sola, la misma dos veces) y el diámetro del conductor, y apretá <b>Calcular medidas</b>. <b>Ver en 3D y modificar</b> la lleva a simular.</li>
  <li><b>Dibujo libre</b>: arrastrá para dibujar un alambre; arrastrá un punto para moverlo; clic para elegirlo. Girá con el botón central o Mayús+arrastrar. Clic derecho: alimentación, bobina, dividir, duplicar, quitar. <b>F</b> alimenta, <b>D</b> divide, <b>Supr</b> quita, <b>Ctrl+Z</b> deshace. <b>Editar → Pasar esta antena al dibujo</b> copia la del catálogo para experimentar.</li>
  <li><b>Laboratorio</b>: a la izquierda elegís el tema. En <b>Mi circuito</b> arrastrás componentes del cajón, unís dos puntos azules con dos clics, <b>R</b> gira, <b>Supr</b> quita, <b>Ctrl+Z</b> deshace. En <b>Ver en 3D</b> arrastrás cada pieza de la bandeja a su lugar. La prueba usa componentes ideales: transistores e integrados no se simulan.</li>
  <li><b>Ensamblar en la caja</b> (Mi equipo): agregá placas, mandos, conectores y batería, arrastralos, unilos con cables y seguí <b>Perforar paso a paso</b>. <b>Imprimir 1:1</b> saca las plantillas de cada cara.</li>
  <li><b>Banco de pruebas 3D</b>: elegí <b>Oscilador 7 MHz</b> (o armá el tuyo) y apretá <b>Banco de pruebas</b>. Tocá un punto de la placa para medir ahí, cambiá un valor y mirá qué pasa.</li>
  <li><b>Cuaderno</b>: tus contactos, con ADIF para llevarlos a otros programas.</li>
  <li><b>Fichas</b> (en Antenas) y <b>Medir y ajustar</b> (en Armar, con el archivo .s1p del NanoVNA).</li>
  <li><b>Armar esta antena</b> (en Simular) la deja en <b>Armar</b> con su paso a paso dibujado con tus medidas. Marcá cada paso al terminarlo y anotá lo que quieras.</li>
  <li><b>Imprimir</b> (Ctrl+P) arma la hoja: desde Simular, el 3D y los datos; desde Armar, además las piezas y todos los pasos; desde En mi ubicación, la cobertura. En el cuadro de imprimir podés elegir <b>Guardar como PDF</b>.</li>
  <li><b>En mi ubicación</b> usa la antena elegida (con tus cambios). Marcá tu lugar con un clic en el mapa, con el localizador, las coordenadas o <b>Detectar</b> (el navegador pide permiso y puede errar por varios km). Poné altura, hacia dónde apunta y potencia, y apretá <b>Calcular cobertura</b>. Mirá el mapa, el <b>Relieve 3D</b> y el <b>Perfil</b>.</li>
  <li>El mapa y las alturas se bajan de internet: esos servidores ven qué zona pedís. <b>Editar → Olvidar mi ubicación</b> borra lo guardado. La cobertura no cuenta edificios ni árboles.</li>
  <li><b>Volver al original</b> deshace los cambios. <b>Guardar como mi antena</b> (Ctrl+S) la deja en <b>Mis antenas</b>.</li>
  <li><b>Ajustes</b> (Ctrl+,): tema, letra y puntos del barrido. <b>Clic derecho</b> muestra las acciones de cada lugar.</li>
  <li>Si dice que el motor no pudo calcular, revisá que no haya elementos encimados o volvé al original.</li></ol>
  <p class="aviso">La simulación es una guía: no incluye el mástil ni el coaxial. Medí con ROE o NanoVNA.</p><div class="acc">${cerrar}</div>`);
const acerca = () => dialogo(`<div style="display:flex;gap:20px;align-items:center"><img src="/icono.svg" width="96" height="96" alt=""><div><h2>Antenero</h2>Versión ${meta("version")}<br><span class="sub">Simulador y calculadora de antenas para radioaficionados</span></div></div>
  <p style="margin-top:16px">Desarrolla: <b>Pablo Martínez · LU2EPF</b></p><p>Esta app fue creada con la ayuda de Claude (Anthropic)</p><p class="sub" style="margin-top:10px">Cada antena nombra a su autor. Motor: nec2c, de Neoklis Kyriazis (dominio público).<br>Mapas: Sentinel-2 cloudless 2020 por EOX (s2maps.eu), datos Copernicus Sentinel modificados, CC BY-NC-SA 4.0 · © colaboradores de OpenStreetMap · Alturas: Terrain Tiles (Mapzen, SRTM y otras).</p><div class="acc">${cerrar}</div>`);

function aplicarAjustes() {
  const a = E.ajustes, oscuro = a.tema === "oscuro" || (a.tema === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("oscuro", oscuro);
  document.documentElement.style.fontSize = a.letra + "px";
}
async function guardarAjustes(cambio) {
  try { E.ajustes = await api("guardar_ajustes", cambio); aplicarAjustes(); return true; }
  catch (e) { const z = $("#err"); if (z) { z.textContent = e.message; z.hidden = false; } else avisar(e.message); return false; }
}

const ACC = {
  simular: () => { const a = filtradas()[E.fila]; if (a) elegirModelo(a.variantes.some((x) => x[1] === E.elegida) ? E.elegida : a.modelo); },
  original: () => { if (E.solapa === "simular") elegirModelo(E.modelo, null, null, E.calc, E.adaptado); },
  guardar: pedirNombre,
  confirmar: async () => {
    try { E.datos.mias = (await api("guardar_mia", { modelo: E.modelo, nombre: $("#nombre").value, valores: E.valores, altura: E.altura, calc: E.calc })).mias; $("#dlg").close(); avisar("✔ Guardada en Mis antenas"); }
    catch (e) { $("#err").textContent = e.message; $("#err").hidden = false; }
  },
  "guardar-ajustes": async () => { if (await guardarAjustes({ letra: Number($("#a-letra").value), puntos: Number($("#a-puntos").value) })) { $("#dlg").close(); if (E.solapa === "simular") simular(); } },
  cerrar: () => $("#dlg").close(),
  "ir-antenas": () => irA("antenas"),
  abrir: async (i) => {
    const x = E.datos.mias[i]; if (!E.datos.modelos[x.modelo]) return;
    try { elegirModelo(x.modelo, x.valores, x.altura, x.calc ?? null, x.calc ? (await api("adaptado", x)).modelo : null); } catch (e) { avisar("✖ " + e.message); }
  },
  quitar: (i) => { const x = E.datos.mias[i]; dialogo(`<h2>Quitar «${esc(x.nombre)}»</h2><p>No se puede deshacer.</p><div class="acc"><button class="b ver" data-acc="cerrar">${ic("volver")}Dejarla</button><button class="b ro" data-acc="quitar-si" data-i="${i}">${ic("quitar")}Quitar</button></div>`); },
  "quitar-si": async (i) => { E.datos.mias = (await api("quitar_mia", { nombre: E.datos.mias[i].nombre })).mias; $("#dlg").close(); pintar(); },
};

// ---------- menús ----------
const salir = async () => { await api("cerrar"); window.close(); };
const enSim = () => E.solapa === "simular";
const verVista = (v) => () => { E.vista = v; if (!enSim()) irA("simular"); else pintarResultado(); };
const MENUS = [
  ["Archivo", "archivo", "a", () => [["dibujo", "Nuevo dibujo", "", () => ACC["d-nuevo"]()], ["guardar", "Guardar como mi antena", "Ctrl+S", pedirNombre, !enSim()], ["imprimir", "Imprimir…", "Ctrl+P", () => ACC.imprimir(), !["simular", "armar", "ubicacion", "dibujo", "lab", "cuaderno"].includes(E.solapa) && !E.ficha], ["salir", "Salir", "", salir]]],
  ["Editar", "editar", "e", () => [["volver", "Volver al original", "", ACC.original, !enSim()], ["dibujo", "Pasar esta antena al dibujo", "", () => ACC["d-traer"](), !E.valores], ["volver", "Deshacer en el dibujo", "Ctrl+Z", () => ACC["d-deshacer"](), E.solapa !== "dibujo" || !D.atras.length], ["quitar", "Olvidar mi ubicación", "", ACC.olvidar, !U.lat, true]]],
  ["Ver", "ver", "v", () => [["lista", "Antenas", "", () => irA("antenas")], ["centrar", "En mi ubicación", "", () => irA("ubicacion")], ["calc", "Calculadora por frecuencia", "", () => irA("calc")], ["armar", "Armar mi antena", "", () => irA("armar")], ["dibujo", "Dibujo libre", "", () => irA("dibujo")], ["bobina", "Laboratorio", "", () => irA("lab")], ["editar", "Cuaderno de estación", "", () => irA("cuaderno")], ["info", "Fichas de antenas", "", () => ACC["f-abrir"]()], ["cubo", "Radiación en 3D", "", verVista("3d")], ["cortes", "Cortes de radiación", "", verVista("cortes")], ["curva", "Curva de ROE", "", verVista("roe")]]],
  ["Configuración", "ajustes", "c", () => [["ajustes", "Ajustes…", "Ctrl+,", ajustes]]],
  ["Ayuda", "ayuda", "y", () => [["ayuda", "Cómo se usa", "F1", ayuda], ["info", "Acerca de Antenero", "", acerca]]],
];
function abrirCtx(items, x, y) {
  const c = $("#ctx");
  c.innerHTML = items.map((it, i) => it === "-" ? "<hr>" : `<button role="menuitem" data-k="${i}" class="${it[5] ? "x" : ""}" ${it[4] ? "disabled" : ""}>${ic(it[0])}${it[1]}<span>${it[2]}</span></button>`).join("");
  c.hidden = false;
  c.style.left = Math.min(x, innerWidth - c.offsetWidth - 8) + "px";
  c.style.top = Math.max(8, Math.min(y, innerHeight - c.offsetHeight - 8)) + "px";
  c.onclick = (e) => { const b = e.target.closest("button"); if (b) { cerrarCtx(); items[b.dataset.k][3](); } };
  c.querySelector("button:enabled")?.focus();
}
function cerrarCtx() { $("#ctx").hidden = true; document.querySelectorAll("#menu button").forEach((b) => b.setAttribute("aria-expanded", "false")); }
function abrirMenu(i) { cerrarCtx(); const b = $(`#menu button[data-menu="${i}"]`), r = b.getBoundingClientRect(); b.setAttribute("aria-expanded", "true"); abrirCtx(MENUS[i][3](), r.left, r.bottom + 2); }

function contextual(e) {
  e.preventDefault();
  const t = e.target, campo = t.closest("input"), fila = t.closest("tr[data-i]");
  let items;
  if (campo) items = [["cortar", "Cortar", "Ctrl+X", () => { campo.focus(); campo.select(); document.execCommand("cut"); campo.dispatchEvent(new Event("input", { bubbles: true })); }], ["copiar", "Copiar", "Ctrl+C", () => { campo.focus(); campo.select(); document.execCommand("copy"); }],
    ["pegar", "Pegar", "Ctrl+V", async () => { campo.focus(); try { campo.value = await navigator.clipboard.readText(); campo.dispatchEvent(new Event("input", { bubbles: true })); } catch { avisar("Usá Ctrl+V para pegar."); } }], ["todo", "Elegir todo", "Ctrl+A", () => { campo.focus(); campo.select(); }]];
  else if (fila && "mia" in fila.dataset) items = [["simular", "Abrir", "Enter", () => ACC.abrir(fila.dataset.i)], "-", ["quitar", "Quitar", "", () => ACC.quitar(fila.dataset.i), false, true]];
  else if (fila) { E.fila = Number(fila.dataset.i); filasCatalogo(); const a = filtradas()[E.fila]; items = [["simular", "Simular y modificar", "Enter", ACC.simular], ["copiar", "Copiar el nombre", "", () => navigator.clipboard.writeText(a.nombre)]]; }
  else if (t.id === "c3") items = [["centrar", "Vista inicial", "", () => { Object.assign(vista, { giro: -35, alto: 22, zoom: 1 }); redibujar(); }], ["ver", "Vista desde arriba", "", () => { Object.assign(vista, { giro: 0, alto: 89 }); redibujar(); }], ["ver", "Vista de costado", "", () => { Object.assign(vista, { giro: 0, alto: 0 }); redibujar(); }]].map((x, i) => i === 1 ? ["cortes", ...x.slice(1)] : x);
  else if (t.id === "lapiz") items = menuDibujo(e);
  else if (E.solapa === "lab" && menuLab(e)) items = menuLab(e);
  else if (E.solapa === "cuaderno" && t.closest("#cuerpo")) items = menuCuaderno(e);
  else if (t.id === "mapa" || t.id === "rel3") items = menuUbicacion(e);
  else items = [...MENUS[1][3](), ["guardar", "Guardar como mi antena", "Ctrl+S", pedirNombre, !enSim()], ["ajustes", "Ajustes…", "Ctrl+,", ajustes], ["ayuda", "Cómo se usa", "F1", ayuda]];
  const r = t.getBoundingClientRect(), teclado = !e.clientX && !e.clientY;
  abrirCtx(items, teclado ? r.left : e.clientX, teclado ? r.bottom : e.clientY);
}

// ---------- eventos ----------
function cambiarValor(id, v) { E.valores[id] = v; pintarResultado(); programar(); }
function eventos() {
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#ctx") && !e.target.closest("#menu")) cerrarCtx();
    const b = e.target.closest("button"), fila = e.target.closest("tr[data-i]");
    if (b?.dataset.menu) return b.getAttribute("aria-expanded") === "true" ? cerrarCtx() : abrirMenu(Number(b.dataset.menu));
    if (b?.dataset.solapa) return irA(b.dataset.solapa);
    if (b?.dataset.acc) return ACC[b.dataset.acc](b.dataset.i);
    if (b?.dataset.mas) { const input = $(`#cuerpo input[data-id="${b.dataset.id}"]`); input.value = Math.round((Number(input.value) + b.dataset.mas * E.ajustes.paso) * 10) / 10; return cambiarValor(b.dataset.id, Number(input.value)); }
    if (b?.dataset.sg) {
      const k = b.dataset.sg, v = b.dataset.v;
      if (E.solapa === "ubicacion" && k !== "tema") return; // los maneja ubicacion.js
      if (k === "tema") return guardarAjustes({ tema: v }).then(ajustes);
      if (k === "paso") return guardarAjustes({ paso: Number(v) }).then(() => b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)));
      if (k === "banda") E.banda = Number(v); else if (k === "fantasma") E.fantasma = v === "true"; else E[k] = v;
      return k.startsWith("filtro") ? pantallaCatalogo() : pintarResultado();
    }
    if (fila && !("mia" in fila.dataset)) { E.fila = Number(fila.dataset.i); filasCatalogo(); }
  });
  document.addEventListener("dblclick", (e) => { const f = e.target.closest("tr[data-i]"); if (f) "mia" in f.dataset ? ACC.abrir(f.dataset.i) : ACC.simular(); });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.elegir !== undefined) { E.elegida = t.value; return filasCatalogo(); }
    if (t.dataset.variante !== undefined) return elegirModelo(t.value);
    if (t.id === "buscar") { E.buscar = t.value; E.fila = 0; return filasCatalogo(); }
    if (t.id === "altura" && t.value !== "") { E.altura = Number(t.value); return programar(); }
    if (t.dataset.id && t.value !== "") cambiarValor(t.dataset.id, Number(t.value));
  });
  document.addEventListener("contextmenu", contextual);
  document.addEventListener("keydown", (e) => {
    const c = $("#ctx");
    if (!c.hidden) {
      const bs = [...c.querySelectorAll("button:enabled")], i = bs.indexOf(document.activeElement);
      if (e.key === "Escape") { cerrarCtx(); e.preventDefault(); }
      const n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: bs.length - 1 }[e.key];
      if (n !== undefined) { e.preventDefault(); bs[(n + bs.length) % bs.length]?.focus(); }
      return;
    }
    if (e.key === "F1") { e.preventDefault(); return ayuda(); }
    if (teclaDibujo(e) || teclaLab(e)) return;
    if (e.key === "F10" && !e.shiftKey) { e.preventDefault(); return abrirMenu(0); }
    if (e.altKey) { const i = MENUS.findIndex((m) => m[2] === e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); abrirMenu(i); } return; }
    if (e.ctrlKey) {
      if (e.key === "s") { e.preventDefault(); pedirNombre(); }
      else if (e.key === "p") { e.preventDefault(); ACC.imprimir(); }
      else if (e.key === ",") { e.preventDefault(); ajustes(); }
      else if (["+", "=", "-"].includes(e.key)) { e.preventDefault(); guardarAjustes({ letra: Math.max(14, Math.min(26, E.ajustes.letra + (e.key === "-" ? -1 : 1))) }); }
      return;
    }
    const fila = e.target.closest?.("tr[data-i]");
    if (fila && e.key === "Enter") return "mia" in fila.dataset ? ACC.abrir(fila.dataset.i) : ACC.simular();
    if (fila && !("mia" in fila.dataset) && ["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); E.fila = Number(fila.dataset.i) + (e.key === "ArrowDown" ? 1 : -1); filasCatalogo(); $(`#filas tr[data-i="${E.fila}"]`)?.focus(); }
  });
  eventosUbicacion();
  eventosCalc();
  eventosArmar();
  eventosDibujo();
  eventosLab();
  eventosPlaca();
  eventosTaller();
  eventosCuaderno();
  eventosBanco();
  eventosMedidor();
  eventosCaja();
  addEventListener("resize", () => { redibujar(); pintarUbicacion(); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { aplicarAjustes(); redibujar(); });
}

async function arrancar() {
  const id = Math.random().toString(36).slice(2);
  const latido = () => api("latido", { id }).catch(() => avisar("Antenero se cerró: volvé a abrirlo."));
  latido(); setInterval(latido, 5000);
  addEventListener("pagehide", () => navigator.sendBeacon(`/api/se_va?c=${meta("clave")}&id=${id}`));
  E.datos = await api("inicio");
  E.ajustes = E.datos.ajustes;
  aplicarAjustes();
  Object.assign(U, E.datos.ubicacion);
  $("#menu").innerHTML = MENUS.map(([t, i, letra], n) => `<button data-menu="${n}" aria-expanded="false" aria-haspopup="true">${ic(i)}<span>${t.replace(new RegExp(letra, "i"), "<u>$&</u>")}</span></button>`).join("");
  eventos();
  // para revisar una pantalla suelta en las pruebas: #simular o #simular-cortes
  const [solapa, v] = location.hash.slice(1).split("-");
  if (v) E.vista = v;
  if (solapa === "simular") elegirModelo("yagi23", { l2: 959 }); else pintar();
}
arrancar();
