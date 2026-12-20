"use strict";
// Laboratorio: bobinas y toroides, instrumentos, mi equipo y mis componentes.
const TL = { bobina: { uh: "0.068", diametro: "6", alambre: "1" }, toroide: { uh: "1", nucleo: "T50-6", alambre: "0.5" }, res: null, circ: "filtro2m", f: 146, w: 5,
  tx: { potencia: 5, mhz: 146, metros: 10, coaxial: "RG-58", filtro: 0.1, amplificador: 0, antena: 10.7 },
  rx: { senal: -115, mhz: 146, metros: 10, coaxial: "RG-58", previo: 0, ruido_previo: 1, ruido_equipo: 7, ancho: 12.5 } };
const campo = (ns, k, texto, v, extra = 'inputmode="decimal"') => `<div class="fila">${texto}<input type="text" data-tl="${ns}.${k}" value="${esc(v)}" aria-label="${texto}" style="width:8rem" ${extra}></div>`;
const elegir = (ns, k, texto, opciones, v) => `<div class="fila">${texto}<select data-tl="${ns}.${k}" aria-label="${texto}">${opciones.map(([o, t]) => `<option value="${o}" ${String(o) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
const potencia = (w) => w >= 1 ? `${dec(w, w >= 10 ? 0 : 1)} W` : w >= 0.001 ? `${dec(w * 1000, 1)} mW` : `${dec(w * 1e6, 1)} µW`;

// ---------- bobinas y toroides ----------
function dibujoBobina(r) {
  if (LB.vista === "bobina") {
    const n = Math.min(r.espiras, 24), paso = Math.min(46, 300 / n);
    let s = "";
    for (let i = 0; i < n; i++) s += `<ellipse cx="${100 + i * paso}" cy="100" rx="${Math.min(24, paso * 0.8)}" ry="66" fill="none" stroke="#e08a3c" stroke-width="${Math.min(13, paso * 0.5)}"/>`;
    const fin = 100 + (n - 1) * paso;
    return `<svg class="graf" viewBox="0 0 520 240">${s}<line x1="100" x2="${fin}" y1="195" y2="195" stroke="var(--a)" stroke-width="3"/><text x="${(100 + fin) / 2}" y="222" text-anchor="middle">largo ${dec(r.largo, 1)} mm</text><line x1="460" x2="460" y1="34" y2="166" stroke="var(--a)" stroke-width="3"/><text x="452" y="24" text-anchor="end">Ø interior ${dec(r.diametro, 1)} mm</text></svg>`;
  }
  const n = Math.min(r.espiras, 60);
  let s = `<circle cx="190" cy="120" r="66" fill="none" stroke="${r.nucleo.startsWith("FT") ? "#555a63" : r.nucleo.endsWith("-2") ? "#c0392b" : "#e5c84a"}" stroke-width="40"/>`;
  for (let i = 0; i < n; i++) { const a = (i * 320 / n + 30) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a); s += `<line x1="${190 + 40 * c}" y1="${120 + 40 * q}" x2="${190 + 92 * c}" y2="${120 + 92 * q}" stroke="#c8702a" stroke-width="${Math.max(2, Math.min(6, 160 / n))}" stroke-linecap="round"/>`; }
  return `<svg class="graf" viewBox="0 0 520 240">${s}<text x="190" y="126" text-anchor="middle">${r.nucleo}</text><text x="330" y="90">${r.espiras} espiras</text><text x="330" y="118">alambre ${dec(r.alambre)} mm</text><text x="330" y="146">unos ${r.hilo_cm} cm</text></svg>`;
}
async function vistaBobina() {
  const clase = LB.vista, d = TL[clase];
  const entradas = campo(clase, "uh", "Quiero (µH)", d.uh) + (clase === "bobina" ? campo(clase, "diametro", "Diámetro interior (mm)", d.diametro)
    : elegir(clase, "nucleo", "Núcleo", Object.keys(LB.datos.nucleos).map((k) => [k, k]), d.nucleo)) + campo(clase, "alambre", "Alambre (mm)", d.alambre);
  let r = null, error = "";
  try { r = await api("lab_bobina", { ...d, clase, uh: String(d.uh).replace(",", ".") }); } catch (e) { error = e.message; }
  if (LB.vista !== clase || E.solapa !== "lab") return;
  TL.res = r;
  const texto = !r ? `<p class="aviso">${esc(error)}</p>` : clase === "bobina" ? `<p class="grande"><b>${r.espiras} espiras</b>, estiradas a ${dec(r.largo, 1)} mm</p><p>Alambre: unos ${r.hilo_cm} cm.</p>`
    : `<p class="grande"><b>${r.espiras} espiras</b> (≈ ${dec(r.uh)} µH)</p><p>Núcleo ${r.nucleo}: ${esc(r.uso)}.</p>${r.aviso ? `<p class="aviso">${esc(r.aviso)}</p>` : ""}`;
  $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">${clase === "bobina" ? "Bobina al aire" : "Toroide"}</h2><div style="display:flex;gap:24px;flex-wrap:wrap"><div style="width:22rem">${entradas}${texto}<p class="sub">El resultado es aproximado: estirá o apretá las espiras hasta que mida lo pedido.</p></div><div style="flex:1;min-width:20rem">${r ? dibujoBobina(r) : ""}</div></div>`, "flex:1", "hojabobina");
}

// ---------- instrumentos ----------
const circuitosElegibles = () => [...Object.entries(LB.datos.listos).map(([k, c]) => [k, c.nombre]), ["mio", "Mi circuito"], ...LB.datos.proyectos.map((p, i) => [`p${i}`, p.nombre])];
function circuitoDe(k) { return LB.circ[k] ?? (k === "mio" ? VACIO() : k[0] === "p" ? LB.datos.proyectos[Number(k.slice(1))] : LB.datos.listos[k]); }
async function medir(vista, marca) {
  const c = circuitoDe(TL.circ);
  if (!c?.partes.some((p) => p.tipo === "entrada") || !c.partes.some((p) => p.tipo === "salida")) throw new Error("Para medirlo, el circuito tiene que tener Entrada y Salida.");
  const r = await api("lab_simular", { circuito: { ...c, marca, hasta: Math.max(c.hasta, marca) } });
  if (LB.vista !== vista || E.solapa !== "lab") throw new Error("");
  return r.alterna;
}
const panelCircuito = (extra) => `<h2 style="margin-top:0">Conectado a</h2>${elegir("inst", "circ", "Circuito", circuitosElegibles(), TL.circ)}${extra}`;
async function instrumento(titulo, lado, armar, marca) {
  const vista = LB.vista;
  let cuerpo;
  try { cuerpo = armar(await medir(vista, marca)); } catch (e) { if (!e.message) return; cuerpo = `<p class="aviso">${esc(e.message)}</p>`; }
  $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">${titulo}</h2>${cuerpo}`) + tarjeta(lado, "width:20rem");
}
function vistaOsc() {
  instrumento("Osciloscopio", panelCircuito(campo("inst", "f", "Frecuencia (MHz)", TL.f) + "<p class='sub'>El generador da 1 Vpp sobre 50 Ω, onda senoidal.</p>"), (a) => {
    const m = a.marca, amp = m.vpp * 1, W = 640, H = 400;
    const onda = (y0, alt, fase, col) => `<path d="${Array.from({ length: 601 }, (_, x) => `${x ? "L" : "M"}${20 + x} ${(y0 - alt * Math.sin(x / 600 * 8 * Math.PI + fase)).toFixed(1)}`).join("")}" fill="none" stroke="${col}" stroke-width="3"/>`;
    let g = `<rect x="20" y="10" width="600" height="380" fill="#0b1220"/>`;
    for (let i = 1; i < 10; i++) g += `<line x1="${20 + i * 60}" x2="${20 + i * 60}" y1="10" y2="390" stroke="#2c3a55"/>`;
    for (let i = 1; i < 8; i++) g += `<line x1="20" x2="620" y1="${10 + i * 47.5}" y2="${10 + i * 47.5}" stroke="#2c3a55"/>`;
    g += onda(110, 80, 0, "#f5d90a") + onda(290, Math.min(95, 80 * amp), m.fase, "#35e0ff")
      + `<text x="30" y="34" style="fill:#f5d90a">Entrada: 1 Vpp</text><text x="30" y="254" style="fill:#35e0ff">Salida: ${dec(amp, 3)} Vpp</text><text x="610" y="382" text-anchor="end" style="fill:#fff">${dec(4000 / m.f, 1)} ns en pantalla</text>`;
    return `<svg id="osc" class="graf" viewBox="0 0 ${W} ${H}" style="max-height:calc(100vh - 290px)">${g}</svg>`;
  }, Number(String(TL.f).replace(",", ".")) || 146);
}
function vistaAnalizador() {
  const c = circuitoDe(TL.circ);
  instrumento("Analizador de filtros", panelCircuito(campo("inst", "f", "Frecuencia marcada (MHz)", TL.f)), (a) =>
    `<p>En ${dec(a.marca.f, 2)} MHz: <b>${dec(a.marca.db)} dB</b> · ROE <b>${dec(a.marca.roe)}</b> · ${ohmios(a.marca)}</p>${grafico(a.puntos, "db", { min: -60, max: 0, marca: a.marca.f, etiqueta: "dB (lo que pasa)", alto: 220 })}${grafico(a.puntos, "roe", { min: 1, max: 5, marca: a.marca.f, etiqueta: "ROE (entrada)", alto: 170 })}`,
  Number(String(TL.f).replace(",", ".")) || c?.marca || 146);
}
function vistaPotencia() {
  instrumento("Medidor de potencia", panelCircuito(campo("inst", "f", "Frecuencia (MHz)", TL.f) + campo("inst", "w", "Potencia que entra (W)", TL.w)), (a) => {
    const w = Math.max(0, Number(String(TL.w).replace(",", ".")) || 0), m = a.marca, gamma = (m.roe - 1) / (m.roe + 1), vuelve = w * gamma * gamma, sale = w * 10 ** (m.db / 10);
    const barra = (t, v, col) => `<div class="fila"><span style="width:9rem">${t}</span><span style="flex:1;background:var(--c);border-radius:6px"><span style="display:block;height:1.6rem;border-radius:6px;width:${w ? Math.max(1, Math.min(100, v / w * 100)) : 0}%;background:${col}"></span></span><b style="width:7rem;text-align:right">${potencia(v)}</b></div>`;
    return barra("Entra", w, "var(--a)") + barra("Sale", sale, "#1e8449") + barra("Se devuelve", vuelve, "#c0392b") + barra("Queda adentro", Math.max(0, w - sale - vuelve), "#b9770e") + `<p class="sub">ROE ${dec(m.roe)} · pérdida ${dec(-m.db)} dB. Con componentes ideales: los reales pierden algo más.</p>`;
  }, Number(String(TL.f).replace(",", ".")) || 146);
}

// ---------- mi equipo ----------
function cadena(pasos) {
  const paso = 176, ancho = pasos.length * paso;
  return `<svg class="graf" viewBox="0 0 ${ancho} 170">${pasos.map((p, i) => { const x = i * paso + 4; return `<rect x="${x}" y="6" width="142" height="86" rx="10" fill="var(--p)" stroke="var(--a)" stroke-width="3"/><text x="${x + 71}" y="40" text-anchor="middle" style="font-size:15px">${esc(p.nombre)}</text><text x="${x + 71}" y="68" text-anchor="middle" class="s">${esc(p.detalle)}</text><text x="${x + 71}" y="124" text-anchor="middle">${dec(p.dbm, 1)} dBm</text><text x="${x + 71}" y="150" text-anchor="middle" class="s">${p.w !== undefined ? potencia(p.w) : ""}</text>${i < pasos.length - 1 ? `<path d="M${x + 142} 49h30" stroke="var(--t)" stroke-width="3"/><path d="M${x + paso} 49l-12-7v14z" fill="var(--t)"/>` : ""}`; }).join("")}</svg>`;
}
async function vistaEquipo() {
  const vista = LB.vista, d = TL[vista];
  const coax = elegir(vista, "coaxial", "Coaxial", LB.datos.coaxiales.map((k) => [k, k]), d.coaxial) + campo(vista, "metros", "Metros de coaxial", d.metros) + campo(vista, "mhz", "Frecuencia (MHz)", d.mhz);
  const entradas = vista === "tx" ? campo(vista, "potencia", "Potencia del equipo (W)", d.potencia) + coax + campo(vista, "amplificador", "Amplificador (dB)", d.amplificador) + campo(vista, "filtro", "Pérdida del filtro (dB)", d.filtro) + campo(vista, "antena", "Ganancia antena (dBi)", d.antena)
    : campo(vista, "senal", "Señal en la antena (dBm)", d.senal) + coax + campo(vista, "previo", "Preamplificador (dB)", d.previo) + campo(vista, "ruido_previo", "Ruido del preamp. (dB)", d.ruido_previo) + campo(vista, "ruido_equipo", "Ruido del receptor (dB)", d.ruido_equipo) + campo(vista, "ancho", "Ancho de banda (kHz)", d.ancho);
  let cuerpo;
  try {
    const limpio = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "string" ? v.replace(",", ".") : v]));
    const r = await api(vista === "tx" ? "lab_transmitir" : "lab_recibir", limpio);
    cuerpo = vista === "tx" ? `${cadena(r.pasos)}<h2>Resultado</h2><p>Llegan <b>${potencia(r.llega)}</b> a la antena y se pierde el ${r.perdido} % en el camino. Potencia radiada (PIRE): <b>${potencia(r.pire)}</b>.</p>${r.rg213 ? `<p>💡 Con RG-213 en lugar de ${esc(d.coaxial)} llegarían ${potencia(r.rg213)}.</p>` : ""}`
      : `${cadena([{ nombre: "Antena", detalle: "señal", dbm: Number(limpio.senal) }, ...Number(limpio.previo) ? [{ nombre: "Preamplificador", detalle: `+${limpio.previo} dB`, dbm: Number(limpio.senal) + Number(limpio.previo) }] : [], { nombre: `Coaxial ${d.coaxial}`, detalle: `−${dec(r.coaxial_db)} dB`, dbm: r.llega }, { nombre: "Receptor", detalle: `ruido ${limpio.ruido_equipo} dB`, dbm: r.llega }])}
        <h2>Resultado</h2><p class="grande"><b>${esc(r.juicio)}</b></p><p>La señal queda <b>${dec(r.snr, 1)} dB</b> sobre el ruido del conjunto (figura de ruido total ${dec(r.ruido_total, 1)} dB).</p><p class="sub">No cuenta el ruido que capta la antena (en HF suele ser lo que manda).</p>`;
  } catch (e) { cuerpo = `<p class="aviso">${esc(e.message)}</p>`; }
  if (LB.vista !== vista || E.solapa !== "lab") return;
  $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Mi equipo · ${vista === "tx" ? "Transmitir" : "Recibir"}</h2>${cuerpo}`) + tarjeta(entradas, "width:22rem");
}

// ---------- mis componentes ----------
async function guardarInventario(lista) {
  try { LB.datos.inventario = (await api("lab_inventario", { lista })).inventario; return true; } catch (e) { avisar("✖ " + e.message); return false; }
}
const nombreItem = (x) => `${LB.datos.tipos[x.tipo]?.nombre ?? x.tipo} ${x.valor}`.trim();
function vistaInventario() {
  const l = LB.datos.inventario;
  $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Lo que tengo</h2>${l.length ? `<table><thead><tr><th>Componente</th><th class="n">Cantidad</th><th></th></tr></thead><tbody>${l.map((x, i) => `<tr><td>${esc(nombreItem(x))}</td><td class="n"><input type="number" min="0" data-inv="${i}" value="${x.cantidad}" aria-label="Cantidad de ${esc(nombreItem(x))}"></td><td><button class="b quitar" data-acc="l-inv-quitar" data-i="${i}" style="min-width:0">${ic("quitar")}Quitar</button></td></tr>`).join("")}</tbody></table>`
    : "<p>Todavía no anotaste nada. Apretá <b>Agregar componente</b> y el Laboratorio te va a decir qué circuitos podés armar.</p>"}`);
}
async function vistaPuedo() {
  let r;
  try { r = (await api("lab_puedo")).circuitos; } catch (e) { r = []; avisar("✖ " + e.message); }
  if (LB.vista !== "puedo" || E.solapa !== "lab") return;
  TL.puedo = r;
  $("#lzona").innerHTML = tarjeta(`<h2 style="margin-top:0">Qué puedo armar</h2>${r.map((c) => `<p style="margin-bottom:8px">${c.falta.length ? "✖" : "✔"} <b>${esc(c.nombre)}</b><br>${c.falta.length ? "Falta: " + c.falta.map((f) => `${f.cantidad} × ${esc(nombreItem(f))}`).join(", ") : "Tenés todo."}</p>`).join("")}`);
}

function eventosTaller() {
  Object.assign(ACC, {
    "l-bobina": () => vistaBobina(),
    "l-usar": () => {
      if (!TL.res) return;
      const t = LB.vista === "bobina" ? "bob" : "tor", valor = TL.res.uh < 1 ? `${Math.round(TL.res.uh * 1000)}n` : `${String(Math.round(TL.res.uh * 100) / 100).replace(".", ",")}u`;
      LB.vista = "circuito";
      const p = parteSel(); if (p && (p.tipo === "bob" || p.tipo === "tor")) cambiarC(() => { p.valor = valor; });
      else { LB.actual = "mio"; agregarParte(t); cambiarC(() => { parteSel().valor = valor; }); }
      avisar(`✔ ${LB.sel}: ${valor}H en el circuito`);
    },
    "l-cadena": () => vistaEquipo(),
    "l-inv-nuevo": () => dialogo(`<h2>Agregar componente</h2><div class="fila">Componente<select id="i-tipo">${Object.entries(LB.datos.tipos).filter(([k]) => k !== "masa" && !k.startsWith("propio")).map(([k, t]) => `<option value="${k}">${esc(t.nombre)}</option>`).join("")}</select></div>
      <div class="fila">Valor (ej.: 470, 22p, 68n)<input id="i-valor" maxlength="16"></div><div class="fila">Cantidad<input type="number" id="i-cant" min="1" value="1"></div><div class="acc">${cerrar}<button class="b ok" data-acc="l-inv-si">${ic("mas")}Agregar</button></div>`),
    "l-inv-si": async () => {
      const nuevo = { tipo: $("#i-tipo").value, valor: $("#i-valor").value.trim() || LB.datos.tipos[$("#i-tipo").value].valor, cantidad: Number($("#i-cant").value) || 1 };
      if (await guardarInventario([...LB.datos.inventario, nuevo])) { $("#dlg").close(); vistaInventario(); }
    },
    "l-inv-quitar": async (i) => { if (await guardarInventario(LB.datos.inventario.filter((_, k) => k !== Number(i)))) vistaInventario(); },
    "l-inv-usar": () => dialogo(`<h2>Descontar «${esc(CIR().nombre)}»</h2><p>Resto de tus cantidades los componentes que lleva este circuito.</p><div class="acc">${cerrar}<button class="b ok" data-acc="l-inv-usar-si">${ic("todo")}Descontar</button></div>`),
    "l-inv-usar-si": async () => {
      const lista = copia(LB.datos.inventario);
      let n = 0;
      for (const p of CIR().partes) { const x = lista.find((q) => q.tipo === p.tipo && q.valor.toLowerCase() === p.valor.toLowerCase() && q.cantidad > 0); if (x) { x.cantidad--; n++; } }
      if (await guardarInventario(lista)) { $("#dlg").close(); vistaInventario(); avisar(`Desconté ${n} componentes`); }
    },
    "l-inv-puedo": () => irLab("puedo"),
    "l-inv-compras": () => bajar("para-comprar.txt", (TL.puedo ?? []).filter((c) => c.falta.length).map((c) => `${c.nombre}:\n${c.falta.map((f) => `  ${f.cantidad} × ${nombreItem(f)}`).join("\n")}`).join("\n\n") || "No falta nada."),
  });
  document.addEventListener("change", async (e) => {
    const d = e.target.dataset;
    if (d.inv !== undefined) { const lista = copia(LB.datos.inventario); lista[d.inv].cantidad = Math.max(0, Math.round(Number(e.target.value)) || 0); await guardarInventario(lista); return; }
    if (!d.tl) return;
    const [ns, k] = d.tl.split(".");
    if (ns === "inst") TL[k] = e.target.value; else TL[ns][k] = e.target.value;
    pintarLab();
  });
}
