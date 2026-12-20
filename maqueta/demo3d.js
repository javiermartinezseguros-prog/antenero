// Demostración de «Mi equipo en 3D»: los números son de ejemplo, no salen de un motor de cálculo.
const W = 140, H = 96, $ = (s) => document.querySelector(s);
const MODS = [
  { id: "bat", n: "Batería 12 V", x: 6, y: 8, w: 40, d: 30, info: "12 V · 2,2 Ah. Alimenta todo el equipo." },
  { id: "osc", n: "Oscilador 7,030", x: 52, y: 8, w: 38, d: 30, info: "Cristal de 7,030 MHz y 2N2222. Genera la señal.", p: [["cristal", "7,030", 12, 10], ["tran", "2N2222", 28, 13], ["cap", "100p", 12, 23], ["res", "10k", 27, 24]] },
  { id: "exc", n: "Excitador", x: 96, y: 8, w: 34, d: 30, info: "2N2219. Sube la señal de 12 mW a 150 mW.", p: [["tran", "2N2219", 12, 12], ["tor", "1u", 23, 18], ["res", "470", 12, 24]] },
  { id: "fin", n: "Final 1 W", x: 96, y: 46, w: 34, d: 30, info: "BD139. Entrega la potencia. Se calienta.", p: [["tran", "BD139", 17, 10], ["trafo", "4:1", 12, 21], ["cap", "100n", 28, 22]] },
  { id: "fil", n: "Filtro 40 m", x: 48, y: 46, w: 42, d: 30, info: "Pasabajos: deja pasar 7 MHz y frena los armónicos.", p: [["tor", "1u3", 11, 12], ["tor", "1u3", 31, 12], ["cap", "470p", 6, 23], ["cap", "820p", 21, 23], ["cap", "470p", 36, 23]] },
];
const DE_FABRICA = Object.fromEntries(MODS.map((m) => [m.id, [m.x, m.y]]));
const V = { giro: -18, alto: 48, zoom: 1, on: false, tecla: false, sel: null, fuera: new Set(), t: 0 };
const m = (id) => MODS.find((x) => x.id === id), hay = (id) => !V.fuera.has(id);
const boca = (id, fx, fy, z = 5) => [m(id).x + m(id).w * fx, m(id).y + m(id).d * fy, z];

// qué pasa en el equipo según lo que esté puesto y lo que se haga
function estado() {
  const r = { tx: false, p: {}, antena: 0, mA: 0, h2: null, avisos: [] };
  if (!hay("bat")) r.avisos.push("Sin batería no prende nada.");
  if (!V.on || !hay("bat")) return r;
  r.mA = (hay("osc") ? 18 : 0) + (hay("exc") ? 4 : 0) + (hay("fin") ? 3 : 0);
  if (!hay("osc")) r.avisos.push("Falta el oscilador: no hay señal que transmitir.");
  else if (!hay("exc")) r.avisos.push("Falta el excitador: al final le llega muy poca señal.");
  if (!V.tecla || !hay("osc")) return r;
  r.tx = true; r.p.osc = 0.012;
  if (hay("exc")) r.p.exc = 0.15;
  const entra = r.p.exc ?? r.p.osc;
  r.p.fin = hay("fin") ? (hay("exc") ? 1.1 : 0.09) : entra;
  r.antena = hay("fil") ? r.p.fin * 0.91 : r.p.fin;
  if (hay("fil")) r.p.fil = r.antena;
  r.h2 = hay("fil") ? -46 : -18;
  r.mA += (hay("exc") ? 35 : 0) + (hay("fin") ? (hay("exc") ? 150 : 40) : 0);
  if (!hay("fil")) r.avisos.push("Sin filtro el 2.º armónico queda a solo 18 dB: interferirías a otros. No lo fabriques así.");
  if (!hay("fin")) r.avisos.push("Sin el final transmite con muy poca potencia.");
  else if (hay("exc")) r.avisos.push("El transistor final disipa 1,4 W: ponele disipador.");
  return r;
}
const vatios = (w) => w >= 1 ? `${w.toFixed(1).replace(".", ",")} W` : `${Math.round(w * 1000)} mW`;

const P = () => proyectar(V.giro, V.alto);
const mover = ([x, y, z]) => [x - W / 2, y - H / 2, z];
const K = () => 4.1 * V.zoom;
function dibujar() {
  const s0 = estado(), pr = P(), k = K();
  const xy = (q) => { const p = pr(mover(q)); return `${(p[0] * k).toFixed(1)},${(p[1] * k).toFixed(1)}`; };
  const pol = (l, f, st = "#0006", extra = "") => `<polygon points="${l.map(xy).join(" ")}" fill="${f}" stroke="${st}" ${extra}/>`;
  const solidos = (lista, f = mover) => formas(lista, f, pr, k).sort((a, b) => a[0] - b[0]).map((a) => a[1]).join("");
  const hondo = (q) => pr(mover(q))[2];
  const paredes = [[[0, 0], [W, 0]], [[0, 0], [0, H]], [[W, 0], [W, H]], [[0, H], [W, H]]].map(([a, b]) => ({ a, b, z: hondo([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]) })).sort((x, y) => x.z - y.z);
  const pared = ({ a, b }, f) => pol([[...a, 0], [...b, 0], [...b, 22], [...a, 22]], f);
  let s = pol([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]], "#aeb4bd") + paredes.slice(0, 2).map((p) => pared(p, "#8f96a0")).join("");
  const rotulos = [];
  for (const mo of MODS.filter((x) => hay(x.id)).sort((a, b) => hondo([a.x + a.w / 2, a.y + a.d / 2, 0]) - hondo([b.x + b.w / 2, b.y + b.d / 2, 0]))) {
    const esq = [[mo.x, mo.y, 4], [mo.x + mo.w, mo.y, 4], [mo.x + mo.w, mo.y + mo.d, 4], [mo.x, mo.y + mo.d, 4]];
    let g = "";
    if (mo.id === "bat") g = solidos([{ k: "caja", x: mo.x, y: mo.y, z: 1, w: mo.w, d: mo.d, h: 16, col: V.sel === mo.id ? "#6b5a12" : "#33363d" }]);
    else {
      g = pol(esq, "#137245", V.sel === mo.id ? "#ffd23f" : "#0008", V.sel === mo.id ? 'stroke-width="5"' : "");
      const partes = [];
      for (const [t, v, a, c] of mo.p) partes.push(...formas(pieza({ tipo: t, valor: v, id: "" }).filter((q) => q.k !== "texto"), (q) => mover([q[0] + mo.x + a, q[1] + mo.y + c, q[2] + 4]), pr, k));
      g += partes.sort((a, b) => a[0] - b[0]).map((a) => a[1]).join("");
      if (s0.tx && mo.id === "fin") g += pol(esq, "#ff6a0030", "none");
    }
    s += `<g data-mod="${mo.id}" style="cursor:move">${g}</g>`;
    rotulos.push([mo.id, s0.p[mo.id] ? `${mo.n} ▸ ${vatios(s0.p[mo.id])}` : mo.n, [mo.x + mo.w / 2, mo.y + mo.d + 3, 4]]);
  }
  // cables: solo entre lo que está puesto; si falta una etapa, la señal pasa de largo
  const antena = [4, 62, 12];
  const cable = (a, b, col, vivo, alto = 22) => {
    const medio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, alto], d = `M${xy(a)}Q${xy(medio)} ${xy(b)}`;
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round" pointer-events="none"/>` + (vivo ? `<path d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 14" stroke-dashoffset="${-V.t * 60}" pointer-events="none"/>` : "");
  };
  const prendido = V.on && hay("bat");
  if (hay("bat")) for (const id of ["osc", "exc", "fin"]) if (hay(id)) s += cable(boca("bat", 0.95, 0.5, 17), boca(id, 0.1, 0.6), "#d32f2f", prendido && s0.mA > 0, id === "osc" ? 22 : 34);
  const cadena = ["osc", "exc", "fin", "fil"].filter(hay);
  if (cadena[0] === "osc") {
    for (let i = 1; i < cadena.length; i++) s += cable(boca(cadena[i - 1], 0.9, 0.7), boca(cadena[i], cadena[i] === "fil" ? 0.95 : 0.2, 0.3), "#f57c00", s0.tx);
    s += cable(boca(cadena.at(-1), 0.05, 0.6), antena, "#f57c00", s0.tx);
  }
  if (hay("osc")) s += cable(boca("osc", 0.3, 0.95), [46, H - 2, 12], "#1565c0", V.tecla && prendido, 28);
  s += solidos(pieza({ tipo: "salida", valor: "", haciaDerecha: false }), (q) => mover([q[0] + 4, q[1] + 62, q[2] + 9]));
  s += paredes.slice(2).map((p) => pared(p, "#5c647066")).join("");
  const disco = (cx, r, z, h, col) => ({ k: "prisma", col, base: Array.from({ length: 16 }, (_, i) => [cx + r * Math.cos(i * Math.PI / 8), H + 1 + r / 2 * Math.sin(i * Math.PI / 8)]), z, h });
  const mando = (accion, sol) => `<g data-mando="${accion}" style="cursor:pointer">${solidos([sol])}</g>`;
  s += mando("llave", disco(46, 7, 6, V.tecla ? 5 : 9, V.tecla ? "#1565c0" : "#1b1d22")) + mando("on", disco(90, 8, 4, 12, V.on ? "#1e8449" : "#8a2020"))
    + solidos([disco(124, 3.5, 9, 5, s0.tx ? "#4cff6a" : prendido ? "#3f9d55" : "#24402b")]);
  if (s0.tx) { const q = pr(mover([124, H + 1, 13])); s += `<circle cx="${q[0] * k}" cy="${q[1] * k}" r="${9 * k}" fill="#4cff6a33" pointer-events="none"/>`; }
  const et = (txt, q) => { const p = pr(mover(q)), ancho = txt.length * 7.4 + 16; return `<g transform="translate(${p[0] * k} ${p[1] * k})" pointer-events="none"><rect x="${-ancho / 2}" y="-11" width="${ancho}" height="22" rx="6" fill="var(--p)" stroke="var(--a)" stroke-width="1.5"/><text text-anchor="middle" y="5" style="font-size:13px;fill:var(--t)">${txt}</text></g>`; };
  s += rotulos.map(([, t, q]) => et(t, q)).join("") + et(s0.tx ? `Antena ▸ ${vatios(s0.antena)}` : "Antena", [2, 74, 18]) + et("Llave", [46, H + 8, 0]) + et(V.on ? "Encendido" : "Apagado", [90, H + 8, 0]);
  if (s0.tx) { const q = pr(mover(antena)); for (let i = 0; i < 3; i++) { const f = (V.t * 0.7 + i / 3) % 1; s += `<circle cx="${q[0] * k - 30}" cy="${q[1] * k}" r="${10 + f * 55}" fill="none" stroke="var(--a)" stroke-width="2.5" opacity="${1 - f}" pointer-events="none"/>`; } }
  $("#caja").innerHTML = s;
  instrumentos(s0);
}

function onda(cv, amp, color, forma = 0) {
  const g = cv.getContext("2d");
  g.fillStyle = "#0b1220"; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = "#2c3a55"; g.lineWidth = 1; g.beginPath();
  for (let x = 0; x <= cv.width; x += 34) { g.moveTo(x, 0); g.lineTo(x, cv.height); }
  g.moveTo(0, cv.height / 2); g.lineTo(cv.width, cv.height / 2); g.stroke();
  g.strokeStyle = color; g.lineWidth = 2.5; g.beginPath();
  for (let x = 0; x <= cv.width; x++) { const a = x / 9 - V.t * 9, y = cv.height / 2 - amp * (Math.sin(a) + forma * Math.sin(2 * a + 1)); x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
}
let ultimo = "";
function instrumentos(s) {
  onda($("#o1"), s.tx ? Math.min(30, 27 * Math.sqrt(s.p.fin)) : 0, "#35e0ff", 0.35);
  onda($("#o2"), s.tx ? Math.min(30, 30 * Math.sqrt(s.antena)) : 0, "#f5d90a", hay("fil") ? 0 : 0.35);
  const sel = V.sel && m(V.sel);
  const f = (a, b) => `<div class="fila"><span>${a}</span><b>${b}</b></div>`;
  const html = f("Potencia en la antena", s.tx ? vatios(s.antena) : "—") + f("Frecuencia", s.tx ? "7,030 MHz" : "—") + f("2.º armónico", s.tx ? `${s.h2} dBc ${s.h2 < -40 ? "✔" : "✖"}` : "—")
    + f("Consumo", `${s.mA} mA`) + f("Batería dura", s.mA ? `unas ${Math.round(2200 / s.mA)} h` : "—") + s.avisos.map((a) => `<p class="aviso">${a}</p>`).join("")
    + (sel ? `<div class="marco"><b>${sel.n}</b><br>${sel.info}<br><button class="b quitar" data-quitar="${sel.id}" style="margin-top:6px">Sacarlo de la caja</button></div>` : "");
  if (html !== ultimo) { $("#datos").innerHTML = ultimo = html; }
  $("#estado").textContent = !V.on ? "Apagado" : s.tx ? "● Transmitiendo" : "● Encendido, en espera";
  const lista = MODS.map((x) => `<button class="pz" data-poner="${x.id}"><span>${x.n}</span><small>${hay(x.id) ? "✔ puesto" : "＋ poner"}</small></button>`).join("");
  if ($("#lista").dataset.h !== lista) { $("#lista").innerHTML = lista; $("#lista").dataset.h = lista; }
}

// ---------- sonido del tono al manipular ----------
let audio, tono;
function sonar(si) {
  if (si && estado().tx) {
    audio ??= new AudioContext();
    if (tono) return;
    const o = audio.createOscillator(), g = audio.createGain(); g.gain.value = 0.08; o.frequency.value = 650; o.connect(g).connect(audio.destination); o.start(); tono = o;
  } else if (tono) { tono.stop(); tono = null; }
}
function tecla(si) { if (V.tecla === si) return; V.tecla = si; $("#manip").classList.toggle("activo", si); sonar(si); }
const encender = () => { V.on = !V.on; if (!V.on) tecla(false); $("#on").textContent = V.on ? "■ Apagar" : "⏻ Encender"; };

// el punto de la caja (a la altura de las placas) que está debajo del puntero
function enCaja(e) {
  const svg = $("#caja"), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), k = K();
  const a = V.giro * Math.PI / 180, el = V.alto * Math.PI / 180, u = q.x / k, v = (q.y / k + 4 * Math.cos(el)) / Math.sin(el);
  return [u * Math.cos(a) + v * Math.sin(a) + W / 2, -u * Math.sin(a) + v * Math.cos(a) + H / 2];
}
let arr = null;
$("#caja").addEventListener("pointerdown", (e) => {
  const mando = e.target.closest("[data-mando]")?.dataset.mando, mod = e.target.closest("[data-mod]")?.dataset.mod;
  if (mando === "on") return encender();
  if (mando === "llave") { tecla(true); addEventListener("pointerup", () => tecla(false), { once: true }); return; }
  if (mod) { V.sel = mod; const [x, y] = enCaja(e); arr = { mod, dx: m(mod).x - x, dy: m(mod).y - y }; }
  else { V.sel = null; arr = { x: e.clientX, y: e.clientY }; }
});
addEventListener("pointermove", (e) => {
  if (!arr) return;
  if (arr.mod) { const [x, y] = enCaja(e), mo = m(arr.mod); mo.x = Math.max(1, Math.min(W - mo.w - 1, x + arr.dx)); mo.y = Math.max(1, Math.min(H - mo.d - 1, y + arr.dy)); }
  else { V.giro += (e.clientX - arr.x) * 0.45; V.alto = Math.max(18, Math.min(88, V.alto + (e.clientY - arr.y) * 0.3)); arr = { x: e.clientX, y: e.clientY }; }
});
addEventListener("pointerup", () => { arr = null; });
$("#caja").addEventListener("wheel", (e) => { e.preventDefault(); V.zoom = Math.max(0.6, Math.min(2.2, V.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); }, { passive: false });
document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "on") encender();
  if (b.id === "vuelta") { MODS.forEach((x) => { [x.x, x.y] = DE_FABRICA[x.id]; }); V.fuera.clear(); V.giro = -18; V.alto = 48; V.zoom = 1; V.sel = null; }
  if (b.dataset.poner) { const id = b.dataset.poner; V.fuera.has(id) ? V.fuera.delete(id) : V.sel = id; }
  if (b.dataset.quitar) { V.fuera.add(b.dataset.quitar); V.sel = null; }
  sonar(V.tecla);
});
$("#manip").addEventListener("pointerdown", () => { tecla(true); addEventListener("pointerup", () => tecla(false), { once: true }); });
addEventListener("keydown", (e) => { if (e.code === "Space") { e.preventDefault(); tecla(true); } if (e.key.toLowerCase() === "e" && !e.repeat) encender(); });
addEventListener("keyup", (e) => { if (e.code === "Space") { e.preventDefault(); tecla(false); } });
addEventListener("blur", () => tecla(false));
(function cuadro(t) { V.t = t / 1000 || 0; dibujar(); requestAnimationFrame(cuadro); })();
