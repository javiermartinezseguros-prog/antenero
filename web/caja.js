"use strict";
// Ensamblado del equipo: caja en 3D, placas propias, mandos y conectores, perforaciones con sus tornillos y plantillas 1:1.
const CJ = { eq: null, sel: null, vista: "3d", giro: -22, alto: 46, zoom: 1.2, agujero: -1, unir: null, color: "rf", reloj: 0 };
const M3 = 3.2;
const enCuadro = (dx, dy, d = M3) => [[-dx, -dy, d], [dx, -dy, d], [-dx, dy, d], [dx, dy, d]];
// agujeros: [u, z, diámetro] respecto del centro de la pieza. prof: cuánto entra en la caja. w, h: lo que ocupa en la pared.
const MANDOS = {
  interruptor: { n: "Interruptor a palanca", w: 14, h: 20, prof: 20, d: 6, ag: [] },
  pulsador: { n: "Pulsador / llave", w: 12, h: 12, prof: 18, d: 7, ag: [] },
  perilla: { n: "Potenciómetro y perilla", w: 18, h: 18, prof: 20, d: 7, ag: [[-8, 0, 3]] },
  led: { n: "LED", w: 8, h: 8, prof: 10, d: 5, ag: [] },
  so239: { n: "Conector de antena SO-239", w: 25, h: 25, prof: 16, d: 16, ag: enCuadro(9, 9) },
  bnc: { n: "Conector BNC", w: 15, h: 15, prof: 18, d: 9.5, ag: [] },
  sma: { n: "Conector SMA", w: 10, h: 10, prof: 14, d: 6.5, ag: [] },
  audio: { n: "Jack de audio 3,5", w: 10, h: 10, prof: 16, d: 6, ag: [] },
  alim: { n: "Conector de alimentación", w: 14, h: 14, prof: 16, d: 8, ag: [] },
  parlante: { n: "Parlante", w: 56, h: 40, prof: 18, d: 0, ag: [[-24, 0, M3], [24, 0, M3], ...[-12, -6, 0, 6, 12].flatMap((x) => [-12, -6, 0, 6, 12].filter((y) => x * x + y * y <= 170).map((y) => [x, y, 3]))] },
  lcd: { n: "Pantalla LCD", w: 80, h: 36, prof: 14, d: 0, vent: [72, 25], ag: enCuadro(37.5, 15.5) },
  medidor: { n: "Medidor de aguja", w: 56, h: 52, prof: 25, d: 38, ag: [[0, -23, M3], [-20, 12, M3], [20, 12, M3]] },
};
const BATERIA = { n: "Batería", w: 70, d: 36, h: 22 };
const PAREDES = [["frente", "Frente"], ["atras", "Atrás"], ["izq", "Costado izquierdo"], ["der", "Costado derecho"]];
const CABLES = { alim: ["#d32f2f", "alimentación"], rf: ["#f57c00", "radiofrecuencia"], mando: ["#1565c0", "mando o audio"], masa: ["#222", "masa"] };
const equipoVacio = () => ({ nombre: "Mi equipo", caja: { ancho: 160, fondo: 110, alto: 55 }, piezas: [], cables: [] });
const esPared = (p) => !!p.pared;
const largoPared = (pared) => pared === "frente" || pared === "atras" ? CJ.eq.caja.ancho : CJ.eq.caja.fondo;
const medidasPieza = (p) => p.tipo === "placa" ? { n: p.nombre, w: p.ancho, d: p.alto } : p.tipo === "bateria" ? BATERIA : MANDOS[p.tipo];
const limitar = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
function acomodarDentro(p) {
  const { ancho, fondo, alto } = CJ.eq.caja, m = medidasPieza(p);
  if (esPared(p)) { p.u = limitar(Math.round(p.u * 2) / 2, m.w / 2, largoPared(p.pared) - m.w / 2); p.z = limitar(Math.round(p.z * 2) / 2, m.h / 2, alto - m.h / 2); }
  else { p.x = limitar(Math.round(p.x), 0, ancho - m.w); p.y = limitar(Math.round(p.y), 0, fondo - m.d); }
}
// de (pared, a lo largo, altura, hacia afuera) a coordenadas de la caja
function enPared(pared, u, z, afuera = 0) {
  const { ancho: W, fondo: D } = CJ.eq.caja;
  return pared === "frente" ? [u, D + afuera, z] : pared === "atras" ? [W - u, -afuera, z] : pared === "izq" ? [-afuera, u, z] : [W + afuera, D - u, z];
}

// ---------- perforaciones ----------
function agujeros() {
  const r = [], { ancho: W, fondo: D } = CJ.eq.caja;
  for (const p of CJ.eq.piezas) {
    const m = medidasPieza(p);
    if (esPared(p)) {
      if (m.vent) r.push({ cara: p.pared, u: p.u, z: p.z, w: m.vent[0], h: m.vent[1], de: p.id, que: `ventana de ${m.n}` });
      else if (m.d) r.push({ cara: p.pared, u: p.u, z: p.z, d: p.d ?? m.d, de: p.id, que: m.n });
      for (const [du, dz, d] of m.ag) r.push({ cara: p.pared, u: p.u + du, z: p.z - dz, d, de: p.id, que: `${d === M3 ? "tornillo" : p.tipo === "parlante" ? "rejilla" : "traba"} de ${m.n}` });
    } else if (p.tipo === "placa") {
      for (const [a, b] of [[4, 4], [p.ancho - 4, 4], [4, p.alto - 4], [p.ancho - 4, p.alto - 4]]) r.push({ cara: "piso", u: p.x + a, z: p.y + b, d: M3, de: p.id, que: `tornillo de la placa ${p.nombre}` });
    } else for (const du of [-5, BATERIA.w + 5]) r.push({ cara: "piso", u: p.x + du, z: p.y + BATERIA.d / 2, d: M3, de: p.id, que: "tornillo de la abrazadera de la batería" });
  }
  for (const [u, z] of [[5, 5], [W - 5, 5], [5, D - 5], [W - 5, D - 5]]) r.push({ cara: "tapa", u, z, d: M3, de: "tapa", que: "tornillo de la tapa" });
  return r;
}
function revisarCaja() {
  const { ancho: W, fondo: D, alto: H } = CJ.eq.caja, r = [], ps = CJ.eq.piezas;
  const caja3 = (p) => { // el volumen que ocupa dentro de la caja
    const m = medidasPieza(p);
    if (!esPared(p)) return [p.x, p.y, 0, p.x + m.w, p.y + m.d, p.tipo === "placa" ? 18 : BATERIA.h];
    const a = enPared(p.pared, p.u - m.w / 2, p.z - m.h / 2, 0), b = enPared(p.pared, p.u + m.w / 2, p.z + m.h / 2, -m.prof);
    return [0, 1, 2].map((i) => Math.min(a[i], b[i])).concat([0, 1, 2].map((i) => Math.max(a[i], b[i])));
  };
  const nombre = (p) => `${medidasPieza(p).n} (${p.id})`;
  ps.forEach((p, i) => {
    const c = caja3(p), m = medidasPieza(p);
    if (c[0] < -0.5 || c[1] < -0.5 || c[3] > W + 0.5 || c[4] > D + 0.5 || c[5] > H + 0.5 || (esPared(p) && (m.w > largoPared(p.pared) || m.h > H))) r.push(`${nombre(p)} no entra en la caja.`);
    for (const q of ps.slice(i + 1)) {
      const d = caja3(q);
      if ([0, 1, 2].every((k) => c[k] < d[k + 3] - 0.5 && d[k] < c[k + 3] - 0.5)) r.push(`${nombre(p)} y ${nombre(q)} se chocan.`);
    }
  });
  const hs = agujeros();
  hs.forEach((h, i) => {
    const rx = h.d ? h.d / 2 : h.w / 2, ry = h.d ? h.d / 2 : h.h / 2, lw = h.cara === "piso" || h.cara === "tapa" ? W : largoPared(h.cara), lh = h.cara === "piso" || h.cara === "tapa" ? D : H;
    if (h.u - rx < 1.5 || h.u + rx > lw - 1.5 || h.z - ry < 1.5 || h.z + ry > lh - 1.5) r.push(`El agujero de ${h.que} queda muy cerca del borde.`);
    for (const g of hs.slice(i + 1)) if (g.cara === h.cara && g.de !== h.de && Math.hypot(g.u - h.u, g.z - h.z) < (h.d ?? Math.min(h.w, h.h)) / 2 + (g.d ?? Math.min(g.w, g.h)) / 2 + 2) r.push(`Se pisan los agujeros de ${h.que} y ${g.que}.`);
  });
  return [...new Set(r)];
}

// ---------- 3D ----------
const circulo = (h, n = 16) => h.d ? Array.from({ length: n }, (_, i) => [h.u + h.d / 2 * Math.cos(i * 2 * Math.PI / n), h.z + h.d / 2 * Math.sin(i * 2 * Math.PI / n)])
  : [[h.u - h.w / 2, h.z - h.h / 2], [h.u + h.w / 2, h.z - h.h / 2], [h.u + h.w / 2, h.z + h.h / 2], [h.u - h.w / 2, h.z + h.h / 2]];
function dibujarCaja({ ancho = 760, alto = 500, soloHueca = false, resaltado = null } = {}) {
  const { ancho: W, fondo: D, alto: H } = CJ.eq.caja, P = proyectar(CJ.giro, CJ.alto);
  const radio = Math.hypot(W, D) / 2 + 20, k = Math.min(ancho / (2 * radio), alto / (2 * radio * Math.max(Math.sin(CJ.alto * Math.PI / 180), 0.5) + H + 20)) * CJ.zoom;
  const mover = ([x, y, z]) => [x - W / 2, y - D / 2, z - H / 4], hondo = (q) => P(mover(q))[2];
  const xy = (q) => { const p = P(mover(q)); return `${(p[0] * k).toFixed(1)},${(p[1] * k).toFixed(1)}`; };
  const pol = (l, col, extra = 'stroke="#0007"') => `<polygon points="${l.map(xy).join(" ")}" fill="${col}" ${extra}/>`;
  const solidos = (lista) => formas(lista, mover, P, k).sort((a, b) => a[0] - b[0]).map((a) => a[1]).join("");
  const hs = agujeros();
  const huecos = (cara) => hs.filter((h) => h.cara === cara).map((h) => {
    const pts = circulo(h).map(([u, z]) => cara === "piso" ? [u, z, 0.2] : enPared(cara, u, z, 0));
    return pol(pts, "#14161a", 'stroke="#000"') + (resaltado === h ? `<polygon points="${pts.map(xy).join(" ")}" fill="none" stroke="#ffd23f" stroke-width="5"/>` : "");
  }).join("");
  // una pared está lejos si queda detrás del centro de la caja
  const paredes = PAREDES.map(([id]) => { const l = largoPared(id); return { id, z: hondo(enPared(id, l / 2, H / 4)), pts: [enPared(id, 0, 0), enPared(id, l, 0), enPared(id, l, H), enPared(id, 0, H)] }; }).sort((a, b) => a.z - b.z);
  const centro = hondo([W / 2, D / 2, H / 4]), lejos = paredes.filter((p) => p.z <= centro), cerca = paredes.filter((p) => p.z > centro);
  const tono = { frente: "#c3c9d2", atras: "#9aa1ab", izq: "#adb4be", der: "#adb4be" };
  const pared = (p, transparente) => `<g data-pared="${p.id}">${pol(p.pts, tono[p.id] + (transparente ? "59" : ""))}${huecos(p.id)}</g>`;

  const control = (p) => {
    const m = MANDOS[p.tipo], sel = CJ.sel === p.id, q = (u, z, a) => enPared(p.pared, p.u + u, p.z + z, a), s = [];
    const tubo = (a, b, g, col, u = 0, z = 0) => s.push({ k: "tubo", a: q(u, z, a), b: q(u, z, b), g, col });
    const linea = (pts, col, g) => s.push({ k: "linea", pts, col, g });
    if (soloHueca) return "";
    if (p.tipo === "interruptor") { tubo(-m.prof, -1, 11, "#2a2f38"); tubo(0, 3, 8, "#c7ccd4"); linea([q(0, 0, 3), q(0, p.abierto ? -6 : 6, 14)], "#eef1f5", 2.6); tubo(14, 14.4, 3.4, "#eef1f5", 0, p.abierto ? -6 : 6); }
    else if (p.tipo === "pulsador") { tubo(-m.prof, -1, 9, "#2a2f38"); tubo(0, 2, 10, "#c7ccd4"); tubo(2, 6, 7, "#c0392b"); }
    else if (p.tipo === "perilla") { tubo(-m.prof, -1, 14, "#8b9199"); tubo(1, 12, 15, "#1b1d22"); linea([q(0, 2, 13), q(0, 7, 13)], "#fff", 1.2); }
    else if (p.tipo === "led") { tubo(-m.prof, -1, 4, "#777"); tubo(0, 3, 6, "#ff4d3d"); }
    else if (p.tipo === "parlante") { tubo(-m.prof, -2, 30, "#3a3f47"); }
    else if (p.tipo === "lcd") { const marco3 = (a, col, dw, dh) => s.push({ k: "linea", pts: [q(-dw, -dh, a), q(dw, -dh, a), q(dw, dh, a), q(-dw, dh, a), q(-dw, -dh, a)], col, g: 2 }); marco3(1, "#111", 36, 12.5); marco3(1.2, "#3ddc84", 32, 9); tubo(-10, -9, 8, "#1f6fb2"); }
    else if (p.tipo === "medidor") { tubo(-m.prof, -1, 34, "#2a2f38"); tubo(0, 3, 40, "#eee8d5"); linea([q(0, -10, 4), q(9, 8, 4)], "#c0392b", 1); }
    else { const col = p.tipo === "so239" || p.tipo === "sma" ? "#d9b24a" : "#b9bec6"; tubo(-m.prof, -1, Math.max(5, m.w * 0.45), "#c9a23e"); tubo(0, 9, m.d * 0.85, col); tubo(9, 9.4, m.d * 0.3, "#fff"); }
    for (const [du, dz, d] of m.ag) if (d === M3) tubo(0, 1.6, 4.6, "#e6e9ee", du, -dz); // cabezas de los tornillos
    if (sel) linea([q(-m.w / 2, -m.h / 2, 1), q(m.w / 2, -m.h / 2, 1), q(m.w / 2, m.h / 2, 1), q(-m.w / 2, m.h / 2, 1), q(-m.w / 2, -m.h / 2, 1)], "#ffd23f", 1.4);
    return `<g data-pieza="${p.id}" style="cursor:move">${solidos(s)}</g>`;
  };
  const placaEn = (p) => {
    const sel = CJ.sel === p.id, esq = (z) => [[p.x, p.y, z], [p.x + p.ancho, p.y, z], [p.x + p.ancho, p.y + p.alto, z], [p.x, p.y + p.alto, z]];
    const s = [];
    for (const [a, b] of [[4, 4], [p.ancho - 4, 4], [4, p.alto - 4], [p.ancho - 4, p.alto - 4]]) s.push({ k: "tubo", a: [p.x + a, p.y + b, 0], b: [p.x + a, p.y + b, 5], g: 4, col: "#c9a23e" });
    let g = solidos(s) + pol(esq(5), "#137245", sel ? 'stroke="#ffd23f" stroke-width="4"' : 'stroke="#0008"');
    const partes = [];
    for (const c of p.partes) {
      if (!LB.datos.tipos[c.tipo]) continue;
      partes.push(...formas(pieza({ ...c, id: "" }).filter((q) => q.k !== "texto"), (q) => { const [u, v] = rot(q[0], q[1], c.giro); return mover([p.x + 4 + c.x + u, p.y + 4 + c.y + v, q[2] + 5]); }, P, k));
    }
    g += partes.sort((a, b) => a[0] - b[0]).map((a) => a[1]).join("");
    g += [[4, 4], [p.ancho - 4, 4], [4, p.alto - 4], [p.ancho - 4, p.alto - 4]].map(([a, b]) => solidos([{ k: "tubo", a: [p.x + a, p.y + b, 5.4], b: [p.x + a, p.y + b, 6.6], g: 4.6, col: "#e6e9ee" }])).join("");
    return `<g data-pieza="${p.id}" style="cursor:move">${g}</g>`;
  };
  const bateria = (p) => `<g data-pieza="${p.id}" style="cursor:move">${solidos([{ k: "caja", x: p.x, y: p.y, z: 0.5, w: BATERIA.w, d: BATERIA.d, h: BATERIA.h, col: CJ.sel === p.id ? "#6b5a12" : "#33363d" }, { k: "texto", x: p.x + BATERIA.w / 2, y: p.y + BATERIA.d / 2, z: BATERIA.h + 3, txt: "Batería" }])}</g>`;

  let s = pol([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], "#aeb4bd") + huecos("piso") + lejos.map((p) => pared(p)).join("");
  if (!soloHueca) {
    const porFondo = (a, b) => hondo(a.c) - hondo(b.c);
    const todo = CJ.eq.piezas.map((p) => esPared(p) ? { p, c: enPared(p.pared, p.u, p.z, lejos.some((x) => x.id === p.pared) ? -2 : 6) } : { p, c: [p.x + medidasPieza(p).w / 2, p.y + medidasPieza(p).d / 2, 6] });
    const tras = todo.filter((x) => !esPared(x.p) || lejos.some((l) => l.id === x.p.pared)).sort(porFondo), delante = todo.filter((x) => !tras.includes(x)).sort(porFondo);
    const pintar1 = ({ p }) => p.tipo === "placa" ? placaEn(p) : p.tipo === "bateria" ? bateria(p) : control(p);
    s += tras.map(pintar1).join("");
    for (const c of CJ.eq.cables) {
      const [a, b] = [c.de, c.a].map((id) => CJ.eq.piezas.find((p) => p.id === id));
      if (!a || !b) continue;
      const punto = (p) => esPared(p) ? enPared(p.pared, p.u, p.z, -medidasPieza(p).prof) : [p.x + medidasPieza(p).w / 2, p.y + medidasPieza(p).d / 2, p.tipo === "bateria" ? BATERIA.h : 8];
      const A0 = punto(a), B0 = punto(b), medio = [(A0[0] + B0[0]) / 2, (A0[1] + B0[1]) / 2, Math.max(A0[2], B0[2]) + 18];
      s += `<path d="M${xy(A0)}Q${xy(medio)} ${xy(B0)}" fill="none" stroke="${CABLES[c.tipo][0]}" stroke-width="3.5" stroke-linecap="round" pointer-events="none"/>`;
    }
    s += cerca.map((p) => pared(p, true)).join("") + delante.map(pintar1).join("");
  } else s += cerca.map((p) => pared(p, true)).join("");
  // nombre de cada cara
  s += PAREDES.map(([id, n]) => { const q = P(mover(enPared(id, largoPared(id) / 2, -6, 4))); return `<text x="${(q[0] * k).toFixed(1)}" y="${(q[1] * k + 6).toFixed(1)}" text-anchor="middle" pointer-events="none" style="font-size:13px;fill:var(--s)">${n}</text>`; }).join("");
  if (resaltado && !["tapa"].includes(resaltado.cara)) { // la mecha, apuntando al agujero
    const dentro = resaltado.cara === "piso" ? [resaltado.u, resaltado.z, 2] : enPared(resaltado.cara, resaltado.u, resaltado.z, 2);
    const fuera = resaltado.cara === "piso" ? [resaltado.u, resaltado.z, 45] : enPared(resaltado.cara, resaltado.u, resaltado.z, 40);
    const g = (resaltado.d ?? 4) * k * 0.9;
    s += `<g class="mecha" pointer-events="none"><path d="M${xy(dentro)}L${xy(fuera)}" stroke="#444a53" stroke-width="${Math.max(3, g)}" stroke-linecap="round"/><path d="M${xy(dentro)}L${xy(fuera)}" stroke="#d7dbe2" stroke-width="${Math.max(2, g * 0.45)}" stroke-dasharray="6 5"/></g>`;
  }
  return `<svg id="caja3" data-k="${k}" viewBox="${-ancho / 2} ${-alto / 2} ${ancho} ${alto}" style="width:100%;height:100%;touch-action:none;cursor:grab" role="img" aria-label="La caja en 3D">${s}</svg>`;
}

// ---------- plantillas 1:1 ----------
function plantilla(cara, mm = false) {
  const { ancho: W, fondo: D, alto: H } = CJ.eq.caja, plana = cara === "piso" || cara === "tapa", w = plana ? W : largoPared(cara), h = plana ? D : H;
  const Y = (z) => plana ? z : h - z; // en las paredes la altura va de abajo hacia arriba
  const hs = agujeros().filter((x) => x.cara === cara);
  let s = `<rect width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width=".4"/><line x1="${w / 2}" x2="${w / 2}" y1="0" y2="${h}" stroke="#999" stroke-width=".15" stroke-dasharray="3 2"/>`;
  hs.forEach((a, i) => {
    const x = a.u, y = Y(a.z), r = a.d ? a.d / 2 : 0;
    s += (a.d ? `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-width=".3"/>` : `<rect x="${x - a.w / 2}" y="${y - a.h / 2}" width="${a.w}" height="${a.h}" fill="none" stroke="#000" stroke-width=".3"/>`)
      + `<path d="M${x - 2} ${y}H${x + 2}M${x} ${y - 2}V${y + 2}" stroke="#c00" stroke-width=".2"/><text x="${x + Math.max(r, 2) * 0.8}" y="${y - Math.max(r, 2) * 0.8}" style="font-size:2.8px;fill:#000">${i + 1}</text>`;
  });
  return `<svg class="planta" viewBox="-1 -1 ${w + 2} ${h + 2}" style="${mm ? `width:${w + 2}mm;height:${h + 2}mm` : "width:100%;max-height:230px"}">${s}</svg>`;
}
const CARAS = [...PAREDES, ["piso", "Piso"], ["tapa", "Tapa"]];
const tablaAgujeros = (cara) => tabla(["N.º", "Para qué", "Mecha o corte", "Desde la izquierda", cara === "piso" || cara === "tapa" ? "Desde atrás" : "Desde abajo"],
  agujeros().filter((a) => a.cara === cara).map((a, i) => [i + 1, esc(a.que), a.d ? `${dec(a.d, 1)} mm` : `${a.w} × ${a.h} mm`, `${dec(a.u, 1)} mm`, `${dec(a.z, 1)} mm`]));
const planillas = (mm) => CARAS.filter(([c]) => agujeros().some((a) => a.cara === c)).map(([c, n]) => `<section><h2>${n}</h2>${plantilla(c, mm)}${tablaAgujeros(c)}</section>`).join("");

// ---------- pantalla ----------
function guardarEquipo() { clearTimeout(CJ.reloj); CJ.reloj = setTimeout(() => api("lab_equipo_guardar", { equipo: CJ.eq }).catch((e) => avisar("✖ " + e.message)), 600); }
const piezaSel = () => CJ.eq.piezas.find((p) => p.id === CJ.sel);
function cambiarEquipo(f) { f(CJ.eq); CJ.eq.piezas.forEach(acomodarDentro); CJ.agujero = -1; guardarEquipo(); pintarCaja(); }
const idNuevo = (letra) => { let i = 1; while (CJ.eq.piezas.some((p) => p.id === letra + i)) i++; return letra + i; };
// El primer lugar del piso donde una pieza nueva no choca con nada (se prueba desde adelante a la derecha si es la batería).
function lugarLibre(p) {
  const { ancho, fondo } = CJ.eq.caja, m = medidasPieza(p), lugares = [];
  for (let y = 6; y <= fondo - m.d - 2; y += 4) for (let x = p.tipo === "bateria" ? 10 : 6; x <= ancho - m.w - (p.tipo === "bateria" ? 10 : 2); x += 2) lugares.push([x, y]);
  if (p.tipo === "bateria") lugares.reverse();
  const antes = revisarCaja().filter((t) => t.includes("chocan")).length;
  CJ.eq.piezas.push(p);
  const bueno = lugares.find(([x, y]) => { p.x = x; p.y = y; return revisarCaja().filter((t) => t.includes("chocan")).length === antes; });
  CJ.eq.piezas.pop();
  [p.x, p.y] = bueno ?? [6, 6];
  return p;
}
async function agregarAlEquipo(tipo, origen) {
  if (CJ.eq.piezas.length >= 40) return avisar("✖ La caja admite hasta 40 piezas.");
  if (tipo === "placa") {
    const c = circuitoDe(origen);
    if (!c?.partes.some((p) => LB.datos.tipos[p.tipo].patillas.length)) return avisar("✖ Ese circuito todavía está vacío.");
    let t;
    try { t = await api("lab_placa", { circuito: c }); } catch (e) { return avisar("✖ " + e.message); }
    const partes = c.partes.filter((p) => t.pos[p.id]).map((p) => ({ tipo: p.tipo, valor: p.valor, x: t.pos[p.id][0], y: t.pos[p.id][1], giro: t.pos[p.id][2] }));
    return cambiarEquipo((eq) => { const id = idNuevo("PL"); eq.piezas.push(lugarLibre({ id, tipo, nombre: c.nombre, ancho: t.ancho + 8, alto: t.alto + 8, partes })); CJ.sel = id; });
  }
  cambiarEquipo((eq) => {
    if (tipo === "bateria") { const id = idNuevo("BAT"); eq.piezas.push(lugarLibre({ id, tipo })); CJ.sel = id; return; }
    const m = MANDOS[tipo], id = idNuevo("M"), pared = ["so239", "bnc", "sma", "alim"].includes(tipo) ? "atras" : "frente", l = largoPared(pared);
    let u = m.w / 2 + 8; // el primer lugar libre de esa pared
    while (u + m.w / 2 < l && eq.piezas.some((p) => p.pared === pared && Math.abs(p.u - u) < (MANDOS[p.tipo].w + m.w) / 2 + 3)) u += 4;
    eq.piezas.push({ id, tipo, pared, u, z: eq.caja.alto / 2 }); CJ.sel = id;
  });
}
function panelCaja() {
  const { caja } = CJ.eq, p = piezaSel(), problemas = revisarCaja(), hs = agujeros();
  const n = (k, t, v, attr = "data-caja") => `<div class="fila">${t}<input type="number" ${attr}="${k}" value="${v}" aria-label="${t}" step="any"></div>`;
  let h = problemas.length ? problemas.slice(0, 6).map((x) => `<p class="aviso">⚠ ${esc(x)}</p>`).join("") : `<div class="marco" style="margin:0 0 8px"><b>✔ Todo entra y nada se choca</b></div>`;
  if (p) {
    const m = medidasPieza(p);
    h += `<h2>${esc(m.n)} <small>${p.id}</small></h2>`;
    if (esPared(p)) h += `<div class="fila">Cara<select data-pp="pared" aria-label="Cara de la caja">${PAREDES.map(([k, t]) => `<option value="${k}" ${k === p.pared ? "selected" : ""}>${t}</option>`).join("")}</select></div>${n("u", "Desde la izquierda", p.u, "data-pp")}${n("z", "Altura", p.z, "data-pp")}${m.d ? n("d", "Agujero Ø (mm)", p.d ?? m.d, "data-pp") : ""}${p.tipo === "interruptor" ? bt("c-palanca", "volver", "Mover la palanca", "editar") : ""}`;
    else h += n("x", "Desde la izquierda", p.x, "data-pp") + n("y", "Desde atrás", p.y, "data-pp");
    h += `<div class="fila">${bt("c-unir", "mas", CJ.unir === p.id ? "Tocá la otra pieza…" : "Unir con cable", "ok")}${bt("c-quitar", "quitar", "Quitar", "quitar")}</div>
      <div class="fila">Cable<select data-color aria-label="Tipo de cable">${Object.entries(CABLES).map(([k, [, t]]) => `<option value="${k}" ${k === CJ.color ? "selected" : ""}>${t}</option>`).join("")}</select></div>`;
  }
  h += `<h2>Caja (medidas de adentro)</h2>${n("ancho", "Ancho (mm)", caja.ancho)}${n("fondo", "Fondo (mm)", caja.fondo)}${n("alto", "Alto (mm)", caja.alto)}
    <p class="sub">Las medidas de cada pieza son las habituales: medí las tuyas antes de perforar.</p>
    <p class="sub">${hs.length} perforaciones, ${hs.filter((a) => a.d === M3).length} para tornillos M3.</p>`;
  return h;
}
// lo que se puede agregar, en dos listas para dejarle el lugar a la caja
function agregarCaja() {
  const placas = circuitosElegibles().filter(([k]) => k === "mio" || k[0] === "p" || ["oscilador", "filtrohf", "filtro2m", "pasabanda", "puente"].includes(k));
  const lista = (attr, titulo, ops) => `<select ${attr} aria-label="${titulo}" style="max-width:15rem"><option value="">＋ ${titulo}…</option>${ops.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join("")}</select>`;
  return lista("data-addplaca", "Agregar una placa", placas) + lista("data-addmando", "Agregar mando o conector", [...Object.entries(MANDOS).map(([k, m]) => [k, m.n]), ["bateria", "Batería"]]);
}
function vistaCaja() {
  if (!CJ.eq) {
    api("lab_equipo").then((r) => { CJ.eq = r.equipo ?? equipoVacio(); if (LB.vista === "caja") pintarLab(); }).catch((e) => avisar("✖ " + e.message));
    $("#lzona").innerHTML = tarjeta("<span class='rueda'></span> Abriendo tu caja…");
    return;
  }
  $("#lzona").innerHTML = `<div class="card" style="flex:1;display:flex;flex-direction:column;min-width:0" id="ccentro"></div><div class="card" style="width:17rem" id="cpanel"></div>`;
  pintarCaja();
}
function pintarCaja() {
  if (E.solapa !== "lab" || LB.vista !== "caja" || !$("#ccentro")) return;
  $("#botones").innerHTML = botonesLab();
  const sc = $("#cpanel").scrollTop;
  $("#cpanel").innerHTML = panelCaja(); $("#cpanel").scrollTop = sc;
  const z = $("#ccentro");
  if (CJ.vista === "plantillas") { z.innerHTML = `<div style="overflow:auto"><p class="sub">Imprimí con el botón «Imprimir 1:1» al 100 %, pegá cada plantilla en su cara y marcá con punzón.</p>${planillas(false)}</div>`; return; }
  const hs = agujeros();
  CJ.agujero = Math.min(CJ.agujero, hs.length - 1);
  const h = hs[CJ.agujero], perforando = CJ.vista === "perforar";
  const texto = perforando && h ? `<div class="marco"><b>Agujero ${CJ.agujero + 1} de ${hs.length} · ${CARAS.find(([c]) => c === h.cara)[1]}</b> — ${esc(h.que)}<br>
    ${h.d ? `Mecha de <b>${dec(h.d, 1)} mm</b>${h.d > 8 ? " (empezá con 3 mm y agrandá con mecha escalonada)" : ""}` : `Ventana de <b>${h.w} × ${h.h} mm</b>: agujereá las esquinas y cortá con sierra caladora o lima`} · a <b>${dec(h.u, 1)} mm</b> de la izquierda y <b>${dec(h.z, 1)} mm</b> ${h.cara === "piso" || h.cara === "tapa" ? "desde atrás" : "desde abajo"}.${h.cara === "tapa" ? " La tapa no se muestra: mirala en Plantillas." : ""}</div>` : "";
  z.innerHTML = `<div class="fila" style="margin-top:0;justify-content:flex-start;gap:6px;flex-wrap:wrap">${[["3d", "Armar en 3D"], ["perforar", "Perforar paso a paso"], ["plantillas", "Plantillas 1:1"]].map(([v, t]) => `<button class="chip" data-cvista="${v}" aria-pressed="${v === CJ.vista}">${t}</button>`).join("")}${CJ.vista === "3d" ? agregarCaja() : ""}</div>
    <p class="sub" style="margin:4px 0">${perforando ? "Seguí el orden. Sujetá la caja y usá anteojos." : "Arrastrá las piezas para acomodarlas · arrastrá el fondo para girar · rueda para acercar"}</p>${texto}<div id="cescena" style="flex:1;min-height:0"></div>`;
  repintarEscena();
}
function repintarEscena() {
  const d = $("#cescena"); if (!d) return;
  const hs = agujeros(), perforando = CJ.vista === "perforar";
  const viejo = $("#caja3"), t = document.createElement("div");
  t.innerHTML = dibujarCaja({ ancho: Math.max(320, d.clientWidth), alto: Math.max(260, d.clientHeight), soloHueca: perforando, resaltado: perforando ? hs[CJ.agujero] : null });
  if (viejo && viejo.parentElement === d) { viejo.innerHTML = t.firstChild.innerHTML; viejo.setAttribute("viewBox", t.firstChild.getAttribute("viewBox")); viejo.dataset.k = t.firstChild.dataset.k; return; } // mismo <svg>: no se pierde el arrastre
  d.innerHTML = ""; d.appendChild(t.firstChild);
  manejarCaja($("#caja3"));
}
function manejarCaja(s) {
  let g = null;
  s.onpointerdown = (e) => {
    if (e.button !== 0) return;
    const id = e.target.closest("[data-pieza]")?.dataset.pieza;
    if (id && CJ.unir && CJ.unir !== id) {
      const de = CJ.unir; CJ.unir = null;
      return cambiarEquipo((eq) => { if (eq.cables.length < 80) eq.cables.push({ de, a: id, tipo: CJ.color }); CJ.sel = id; });
    }
    g = { id, x: e.clientX, y: e.clientY, p: null, movido: false };
    if (id) { g.p = copia(CJ.eq.piezas.find((p) => p.id === id)); CJ.sel = id; }
    s.setPointerCapture(e.pointerId);
  };
  s.onpointermove = (e) => {
    if (!g) return;
    const escala = s.getScreenCTM().a, k = Number(s.dataset.k), dx = (e.clientX - g.x) / escala / k, dy = (e.clientY - g.y) / escala / k;
    if (!g.movido && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    g.movido = true;
    if (!g.id) { CJ.giro += (e.clientX - g.x) * 0.45; CJ.alto = limitar(CJ.alto + (e.clientY - g.y) * 0.35, 15, 90); g.x = e.clientX; g.y = e.clientY; return repintarEscena(); }
    const p = CJ.eq.piezas.find((q) => q.id === g.id), P = proyectar(CJ.giro, CJ.alto);
    // cuánto se mueve en pantalla cada eje de la superficie, y se despeja
    const ejes = esPared(p) ? [enPared(p.pared, 1, 0).map((v, i) => v - enPared(p.pared, 0, 0)[i]), [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]];
    const [a, b] = ejes.map(P), det = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(det) < 0.08) return;
    const u = (dx * b[1] - dy * b[0]) / det, v = (a[0] * dy - a[1] * dx) / det;
    if (esPared(p)) { p.u = g.p.u + u; p.z = g.p.z + v; } else { p.x = g.p.x + u; p.y = g.p.y + v; }
    acomodarDentro(p); repintarEscena();
  };
  s.onpointerup = s.onpointercancel = () => {
    const f = g; g = null;
    if (!f) return;
    if (!f.id && !f.movido) { CJ.sel = null; CJ.unir = null; }
    if (f.id && f.movido) guardarEquipo();
    pintarCaja();
  };
  s.onwheel = (e) => { e.preventDefault(); CJ.zoom = limitar(CJ.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.5, 2.5); repintarEscena(); };
}
const botonesCaja = () => CJ.vista === "perforar" ? bt("c-sig", "simular", "Siguiente agujero", "pri") + bt("c-ant", "volver", "Anterior", "ver") + bt("c-armar", "cubo", "Volver a armar", "ok") + bt("imprimir", "imprimir", "Imprimir 1:1")
  : bt("c-perforar", "simular", "Perforar paso a paso", "pri") + bt("imprimir", "imprimir", "Imprimir 1:1", "ok") + bt("c-nuevo", "mas", "Caja nueva", "editar");
function hojaCaja() {
  const c = CJ.eq.caja, lista = tabla(["Pieza", "Cantidad"], Object.entries(CJ.eq.piezas.reduce((o, p) => { const n = medidasPieza(p).n; o[n] = (o[n] ?? 0) + 1; return o; }, {})).map(([n, k]) => [esc(n), k]));
  return `<h1>${esc(CJ.eq.nombre)} · caja ${c.ancho} × ${c.fondo} × ${c.alto} mm (medidas de adentro)</h1><p>Antenero ${meta("version")} · Imprimí al 100 %, sin «ajustar a la página», y comprobá una medida con la regla antes de perforar. Las medidas de cada pieza son las habituales: medí las tuyas.</p>
    ${planillas(true)}<section><h2>Piezas</h2>${lista}<p>Tornillos M3 para ${agujeros().filter((a) => a.d === M3).length} agujeros. Las placas se cuentan 4 mm más grandes por lado, para sus tornillos.</p></section>
    ${CJ.eq.cables.length ? `<section><h2>Cableado</h2>${tabla(["De", "A", "Cable"], CJ.eq.cables.map((k) => [...[k.de, k.a].map((id) => esc(medidasPieza(CJ.eq.piezas.find((p) => p.id === id)).n + " (" + id + ")")), CABLES[k.tipo][1]]))}</section>` : ""}`;
}
function eventosCaja() {
  const quitar = () => piezaSel() && cambiarEquipo((eq) => { eq.piezas = eq.piezas.filter((p) => p.id !== CJ.sel); eq.cables = eq.cables.filter((c) => c.de !== CJ.sel && c.a !== CJ.sel); CJ.sel = null; });
  Object.assign(ACC, {
    "c-quitar": quitar,
    "c-unir": () => { CJ.unir = CJ.unir ? null : CJ.sel; pintarCaja(); },
    "c-palanca": () => cambiarEquipo(() => { piezaSel().abierto = !piezaSel().abierto; }),
    "c-perforar": () => { CJ.vista = "perforar"; CJ.agujero = 0; pintarCaja(); }, "c-armar": () => { CJ.vista = "3d"; pintarCaja(); },
    "c-sig": () => { CJ.agujero = Math.min(CJ.agujero + 1, agujeros().length - 1); pintarCaja(); }, "c-ant": () => { CJ.agujero = Math.max(0, CJ.agujero - 1); pintarCaja(); },
    "c-nuevo": () => dialogo(`<h2>Caja nueva</h2><p>Se saca todo de la caja actual. No se puede deshacer.</p><div class="acc">${cerrar}<button class="b ro" data-acc="c-nuevo-si">${ic("quitar")}Vaciar la caja</button></div>`),
    "c-nuevo-si": () => { $("#dlg").close(); CJ.sel = CJ.unir = null; CJ.vista = "3d"; CJ.eq = equipoVacio(); guardarEquipo(); pintarCaja(); },
  });
  document.addEventListener("click", (e) => {
    if (E.solapa !== "lab" || LB.vista !== "caja") return;
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.cvista) { CJ.vista = b.dataset.cvista; if (CJ.vista === "perforar") CJ.agujero = Math.max(0, CJ.agujero); pintarCaja(); }
  });
  document.addEventListener("change", (e) => {
    if (E.solapa !== "lab" || LB.vista !== "caja") return;
    const t = e.target, v = Number(String(t.value).replace(",", "."));
    if (t.dataset.addplaca !== undefined) { const k = t.value; t.value = ""; return k && agregarAlEquipo("placa", k); }
    if (t.dataset.addmando !== undefined) { const k = t.value; t.value = ""; return k && agregarAlEquipo(k); }
    if (t.dataset.color !== undefined) { CJ.color = t.value; return; }
    if (t.dataset.caja) return cambiarEquipo((eq) => { if (v > 0) eq.caja[t.dataset.caja] = Math.round(limitar(v, t.dataset.caja === "alto" ? 25 : 60, 500)); });
    if (t.dataset.pp) cambiarEquipo(() => { const p = piezaSel(); if (t.dataset.pp === "pared") p.pared = t.value; else if (isFinite(v)) p[t.dataset.pp] = t.dataset.pp === "d" ? limitar(v, 2, 60) : v; });
  });
  document.addEventListener("keydown", (e) => {
    if (E.solapa !== "lab" || LB.vista !== "caja" || e.target.closest?.("input, select, textarea") || $("#dlg").open) return;
    if (e.key === "Delete") { e.preventDefault(); quitar(); }
  });
}
function menuCaja(e) {
  const id = e.target.closest("[data-pieza]")?.dataset.pieza;
  if (id) { CJ.sel = id; pintarCaja(); }
  const p = piezaSel();
  return [["mas", "Unir con cable", "", () => ACC["c-unir"](), !p], ["simular", "Perforar paso a paso", "", () => ACC["c-perforar"]()], "-", ["quitar", "Quitar de la caja", "Supr", () => ACC["c-quitar"](), !p, true]];
}
