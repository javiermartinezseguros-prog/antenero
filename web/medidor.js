"use strict";
// Instrumentos que se abren en cualquier pantalla del Laboratorio y miden la pieza o el par de puntos que se toque.
const MD = { abierto: false, inst: "multi", modo: "pieza", id: "", roja: "", negra: "", x: null, y: 90, clave: "", red: null, sim: null, error: "", reloj: 0 };
const INSTRUMENTOS = [["multi", "Multímetro"], ["osc", "Osciloscopio"], ["frec", "Frecuencia"], ["pieza", "Componente"], ["roe", "ROE y potencia"]];
const VISTAS_MEDIBLES = ["circuito", "placa", "3d", "banco"];

function claveMedida() { const c = CIR(); return JSON.stringify([c.partes.map((p) => [p.id, p.tipo, p.valor, p.pos]), c.cables, c.marca, BA.antena]); }
function cargasDeAntena() { const s = dePartes("salida")[0]; return s && BA.antena !== "circuito" ? { [s.id]: Number(BA.antena) } : {}; }
async function simularEquipo() { // una sola simulación por circuito, la comparten el banco y los instrumentos
  const clave = claveMedida();
  if (clave === MD.clave && (MD.sim || MD.error)) return;
  MD.clave = clave; MD.sim = null; MD.error = "";
  try {
    const red = await api("lab_netlist", { circuito: CIR() });
    await new Promise((ok) => setTimeout(ok, 30));
    if (clave !== MD.clave) return;
    MD.red = red; MD.sim = simularTiempo(red, { cargas: cargasDeAntena() });
  } catch (e) { if (clave === MD.clave) MD.error = e.message; }
}
async function refrescarMedidor() {
  pintarMedidor();
  if (!MD.abierto) return;
  await simularEquipo();
  pintarMedidor();
}

// ---------- lo que se está midiendo ----------
const estadistica = (o) => {
  let s = 0, min = Infinity, max = -Infinity;
  for (const x of o) { s += x; if (x < min) min = x; if (x > max) max = x; }
  const cc = s / o.length;
  let q = 0;
  for (const x of o) q += (x - cc) ** 2;
  return { cc, ca: Math.sqrt(q / o.length), vpp: max - min };
};
function medido() {
  const red = MD.red, sim = MD.sim, pads = red.pads;
  let a, b, corriente = null, parte = null;
  if (MD.modo === "pieza") {
    parte = CIR().partes.find((p) => p.id === MD.id) ?? CIR().partes.find((p) => p.tipo !== "masa");
    if (!parte) return null;
    MD.id = parte.id;
    const q = parte.tipo === "tran" || parte.tipo === "mosfet"; // en un transistor: de colector a emisor
    a = pads[`${parte.id}:${q ? 1 : 0}`]; b = parte.tipo === "salida" || parte.tipo === "entrada" ? pads[`${parte.id}:1`] : pads[`${parte.id}:${q ? 2 : 1}`];
    corriente = sim.corrientes[parte.id] ?? null;
    if (parte.tipo === "cristal" && corriente) corriente = corriente.map((x, i) => x + (sim.corrientes[parte.id + "l"]?.[i] ?? 0));
  } else {
    if (!(MD.roja in pads)) MD.roja = Object.keys(pads).find((k) => pads[k]) ?? Object.keys(pads)[0];
    if (!(MD.negra in pads)) MD.negra = Object.keys(pads).find((k) => !pads[k]) ?? Object.keys(pads)[0];
    a = pads[MD.roja]; b = pads[MD.negra];
  }
  if (a === undefined) return null;
  const onda = sim.ondas[a].map((x, i) => x - sim.ondas[b ?? 0][i]);
  const v = estadistica(onda), l = lectura({ ondas: [onda], paso: sim.paso }, 0);
  const i = corriente && estadistica(corriente);
  const p = corriente ? onda.reduce((s, x, k) => s + x * corriente[k], 0) / onda.length : null;
  return { parte, onda, v, frec: l.frec, i, p };
}
function ondaSvg(o, paso, frec) {
  const n = Math.min(o.length, Math.max(40, Math.round(4 / ((frec || MD.red.marca) * paso)))), t = o.slice(o.length - n), e = estadistica(t);
  let max = -Infinity, min = Infinity;
  for (const x of t) { if (x > max) max = x; if (x < min) min = x; }
  const medio = (max + min) / 2, k = e.vpp > 1e-6 ? 90 / e.vpp : 0;
  let d = "", g = "";
  t.forEach((x, i) => { d += `${i ? "L" : "M"}${(i / (n - 1) * 320).toFixed(1)} ${(60 - (x - medio) * k).toFixed(1)}`; });
  for (let i = 1; i < 8; i++) g += `<line x1="${i * 40}" x2="${i * 40}" y1="0" y2="120" stroke="#2c3a55"/>`;
  return `<svg viewBox="0 0 320 120" style="width:100%;background:#0b1220;border-radius:6px">${g}<line x1="0" x2="320" y1="60" y2="60" stroke="#2c3a55"/><path d="${d}" fill="none" stroke="#35e0ff" stroke-width="2.5"/></svg><p class="sub" style="margin:2px 0">${eng(e.vpp, "V")} de pico a pico · ${eng(n * paso, "s")} en pantalla</p>`;
}
function fichaPieza(m) {
  const p = m.parte;
  if (!p) return "<p class='sub'>Para ver un componente, elegí «Un componente» y tocalo.</p>";
  const t = tipo(p), f = m.frec || MD.red.marca, fila = (a, b) => `<div class="fila"><span>${a}</span><b>${b}</b></div>`;
  let h = fila("Componente", esc(t.nombre)) + fila("Valor", esc(valorVisible(p) || p.valor));
  const e = MD.red.elementos.find((x) => x.id === p.id);
  if (e && ["cap", "bob"].includes(e.t) && p.tipo !== "cristal") h += fila(`Reactancia a ${dec(f / 1e6, 3)} MHz`, eng(e.t === "cap" ? 1 / (2 * Math.PI * f * e.v) : 2 * Math.PI * f * e.v, "Ω"));
  if (e?.modelo) h += fila("Orden de las patas", e.patas.split("").join(" ")) + fila("Aguanta hasta", eng(e.pmax, "W")) + fila("Está disipando", eng(MD.sim.promedio[p.id] ?? 0, "W"));
  return h + `<p class="sub">${esc(t.info)}</p>`;
}
function cuerpoMedidor() {
  if (MD.error) return `<p class="aviso">${esc(MD.error)}</p>`;
  if (!MD.sim) return "<p><span class='rueda'></span> Midiendo…</p>";
  const m = medido();
  if (!m) return "<p class='sub'>Tocá un componente del dibujo o de la placa.</p>";
  const grande = (a, b) => `<div class="fila"><span>${a}</span><b class="lcd">${b}</b></div>`;
  if (MD.inst === "osc") return ondaSvg(m.onda, MD.sim.paso, m.frec);
  if (MD.inst === "frec") return `<p class="lcd enorme">${m.frec ? `${dec(m.frec / 1e6, 4)} MHz` : "sin señal"}</p>${m.frec ? grande("Período", eng(1 / m.frec, "s")) + grande("Longitud de onda", `${dec(299.792458 / (m.frec / 1e6), 2)} m`) : ""}`;
  if (MD.inst === "pieza") return fichaPieza(m);
  if (MD.inst === "roe") {
    const s = MD.red.elementos.find((e) => e.t === "salida");
    if (!s) return "<p class='aviso'>Para medir ROE hace falta una Salida (la antena).</p>";
    const carga = BA.antena === "circuito" ? s.v : Number(BA.antena), g = Math.abs(carga - 50) / (carga + 50), en = MD.sim.promedio[s.id] ?? 0, d = en / Math.max(1 - g * g, 1e-6);
    return `<div class="fila">Antena<select data-md="antena" aria-label="Antena">${ANTENAS.map(([v, x]) => `<option value="${v}" ${v === BA.antena ? "selected" : ""}>${x}</option>`).join("")}</select></div>`
      + grande("ROE", g > 0.999 ? "∞" : dec((1 + g) / (1 - g), 2)) + grande("Sale del equipo", eng(d, "W")) + grande("Vuelve", eng(d - en, "W")) + grande("Llega a la antena", eng(en, "W"));
  }
  return grande("Tensión continua", `${dec(Math.abs(m.v.cc) < 0.005 ? 0 : m.v.cc, 2)} V`) + grande("Tensión alterna (eficaz)", eng(m.v.ca, "V"))
    + (m.i ? grande("Corriente continua", eng(Math.abs(m.i.cc), "A")) + grande("Corriente alterna (eficaz)", eng(m.i.ca, "A")) + grande("Potencia", eng(Math.abs(m.p), "W")) : "<p class='sub'>Para medir corriente, tocá un componente.</p>");
}

// ---------- ventana flotante ----------
function pintarMedidor() {
  let d = $("#medidor");
  const ver = MD.abierto && E.solapa === "lab" && VISTAS_MEDIBLES.includes(LB.vista);
  if (!ver) { d?.remove(); return; }
  if (!d) { d = document.body.appendChild(Object.assign(document.createElement("div"), { id: "medidor", className: "card" })); }
  MD.x ??= innerWidth - 400;
  d.style.left = Math.max(0, Math.min(innerWidth - 120, MD.x)) + "px"; d.style.top = Math.max(0, Math.min(innerHeight - 60, MD.y)) + "px";
  const puntos = MD.red ? Object.keys(MD.red.pads) : [];
  const elegir = (k, t, color) => `<div class="fila"><span style="color:${color}">● ${t}</span><select data-md="${k}" aria-label="${t}">${puntos.map((p) => `<option value="${p}" ${p === MD[k] ? "selected" : ""}>${nombrePata(p)}</option>`).join("")}</select></div>`;
  d.innerHTML = `<div class="barra"><b>Instrumentos</b><button class="chip" data-mdcerrar aria-label="Cerrar instrumentos">✕ Cerrar</button></div>
    <div>${INSTRUMENTOS.map(([k, t]) => `<button class="chip" data-mdinst="${k}" aria-pressed="${k === MD.inst}">${t}</button>`).join("")}</div>
    <div style="margin:4px 0">Medir: <button class="chip" data-mdmodo="pieza" aria-pressed="${MD.modo === "pieza"}">Un componente</button><button class="chip" data-mdmodo="puntas" aria-pressed="${MD.modo === "puntas"}">Entre dos puntos</button></div>
    ${MD.modo === "puntas" ? elegir("roja", "Punta roja", "#c0392b") + elegir("negra", "Punta negra", "var(--t)") : `<div class="fila">Componente<select data-md="id" aria-label="Componente a medir">${CIR().partes.filter((p) => p.tipo !== "masa").map((p) => `<option value="${p.id}" ${p.id === MD.id ? "selected" : ""}>${p.id} · ${esc(valorVisible(p) || tipo(p).nombre)}</option>`).join("")}</select></div>`}
    ${cuerpoMedidor()}`;
  if (MD.modo === "pieza" && !CIR().partes.some((p) => p.id === MD.id)) MD.id = "";
}
function eventosMedidor() {
  ACC["m-abrir"] = () => { MD.abierto = !MD.abierto; refrescarMedidor(); };
  document.addEventListener("pointerdown", (e) => {
    const barra = e.target.closest?.("#medidor .barra");
    if (barra && !e.target.closest("button")) { // arrastrar la ventana a donde se quiera
      const dx = e.clientX - MD.x, dy = e.clientY - MD.y;
      const mover = (m) => { MD.x = m.clientX - dx; MD.y = m.clientY - dy; const d = $("#medidor"); d.style.left = MD.x + "px"; d.style.top = MD.y + "px"; };
      addEventListener("pointermove", mover); addEventListener("pointerup", () => removeEventListener("pointermove", mover), { once: true });
      return;
    }
    if (!MD.abierto) return;
    const g = e.target.closest?.("[data-comp], [data-pl], #esq [data-p], [data-punto]");
    if (!g || e.target.dataset.pin) return;
    if (g.dataset.punto) { MD.modo = "puntas"; MD.roja = g.dataset.punto; } else { MD.modo = "pieza"; MD.id = g.dataset.comp ?? g.dataset.pl ?? g.dataset.p; }
    setTimeout(pintarMedidor);
  }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mdcerrar !== undefined) { MD.abierto = false; return pintarMedidor(); }
    if (b.dataset.mdinst) { MD.inst = b.dataset.mdinst; if (MD.inst === "pieza") MD.modo = "pieza"; return pintarMedidor(); }
    if (b.dataset.mdmodo) { MD.modo = b.dataset.mdmodo; return pintarMedidor(); }
  });
  document.addEventListener("change", (e) => {
    const k = e.target.dataset.md; if (!k) return;
    if (k === "antena") { BA.antena = e.target.value; if (LB.vista === "banco") { BA.de = null; pintarLab(); } return refrescarMedidor(); }
    MD[k] = e.target.value; pintarMedidor();
  });
}
