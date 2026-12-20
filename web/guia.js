"use strict";
// Armar: el paso a paso con dibujos hechos con las medidas de la antena, y la hoja para imprimir.
const A = { sel: 0, paso: 0, guia: null, error: "" };
const armados = () => E.datos.armados;

// ---------- dibujos ----------
const svg = (alto, cuerpo, ancho = 900) => `<svg viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="Dibujo del paso">${cuerpo}</svg>`;
const ln = (x1, y1, x2, y2, c = "var(--t)", w = 2, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
const tx = (x, y, t, ancla = "middle", clase = "") => `<text x="${x}" y="${y}" text-anchor="${ancla}" class="${clase}">${esc(t)}</text>`;
const rc = (x, y, w, h, f = "var(--c)", s = "var(--t)") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${f}" stroke="${s}" stroke-width="2"/>`;
const ci = (x, y, r, f = "none", s = "var(--t)", w = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const cota = (x1, x2, y, t) => ln(x1, y, x2, y, "var(--a)", 2) + ln(x1, y - 7, x1, y + 7, "var(--a)") + ln(x2, y - 7, x2, y + 7, "var(--a)") + tx((x1 + x2) / 2, y - 8, t);
const mmt = (v) => `${miles(Math.round(v))} mm`;
const COBRE = "#c8702a", PLATA = "#9aa0a8";

const ICONO = { // cada material, en una caja de 120 × 70
  varilla: ln(10, 25, 110, 25, PLATA, 9) + ln(10, 45, 110, 45, PLATA, 9), alambre: ci(60, 35, 28, "none", COBRE, 5) + ci(60, 35, 19, "none", COBRE, 5),
  cinta: ln(10, 25, 110, 25, COBRE, 4) + ln(10, 45, 110, 45, COBRE, 4) + rc(10, 25, 100, 20, "#c8702a33", "none"), tubo: rc(10, 24, 100, 22),
  boom: rc(8, 28, 104, 16, "#b98a55"), aislador: rc(30, 22, 60, 26, "#f2f2f2", "#333") + ci(40, 35, 4, "#333") + ci(80, 35, 4, "#333"),
  soga: `<path d="M10 45C35 5 55 70 75 30S105 40 110 20" fill="none" stroke="var(--t)" stroke-width="3"/>`,
  coaxial: ci(60, 35, 28, "none", "#333", 9) + ci(60, 35, 16, "none", "#333", 7), conector: rc(30, 24, 45, 22, PLATA) + rc(75, 30, 25, 10, "#d9b24a"),
  soldador: ln(20, 55, 70, 30, "#333", 12) + ln(70, 30, 105, 14, PLATA, 5), bobina: [0, 1, 2, 3, 4].map((i) => ci(35 + i * 12, 35, 18, "none", COBRE, 3)).join(""),
  medidor: rc(25, 8, 70, 55) + ci(60, 30, 14) + ln(60, 30, 69, 22, "var(--er)", 3) + `<text x="60" y="58" text-anchor="middle" class="s">ROE</text>`,
  metro: rc(30, 15, 45, 40, "#e8c440", "#333") + ln(75, 48, 112, 48, "#333", 6),
};

const DIBUJOS = {
  materiales: (d) => `<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">${d.lista.map(([icono, nombre, cant]) => `<div style="border:1px solid var(--l);width:9.5rem;text-align:center;padding:4px"><svg viewBox="0 0 120 70" style="height:3.4rem;width:100%;min-height:0" aria-hidden="true">${ICONO[icono]}</svg><div style="font-size:.88rem;line-height:1.2">${esc(nombre)}</div><b>${esc(cant)}</b></div>`).join("")}</div>`,

  cortes: (d) => {
    const max = Math.max(...d.piezas.map((p) => p[2])), paso = 46;
    return svg(d.piezas.length * paso + 10, d.piezas.map(([n, c, largo], i) => {
      const y = i * paso + 32, x2 = 330 + Math.max(8, 440 * largo / max);
      return tx(320, y + 5, `${n}${c > 1 ? ` × ${c}` : ""}`, "end") + rc(330, y - 6, x2 - 330, 12, PLATA) + ln(330, y - 14, 330, y + 14, "var(--a)") + ln(x2, y - 14, x2, y + 14, "var(--a)") + tx(x2 + 12, y + 5, mmt(largo), "start");
    }).join(""), 900);
  },

  regla: (d) => {
    const max = Math.max(...d.marcas.map((m) => m[1])) || 1, X = (v) => 70 + 760 * v / max, niveles = [];
    let marcas = "";
    d.marcas.forEach(([n, v], i) => {
      const x = X(v), arriba = i % 2 === 0, fila = niveles.filter((o) => o.arriba === arriba && x - o.x < 150).length % 3, y = arriba ? 90 - fila * 32 : 190 + fila * 40;
      niveles.push({ x, arriba });
      marcas += ln(x, arriba ? y + 26 : 150, x, arriba ? 120 : y - 18, "var(--a)", 1.5) + ci(x, 135, 6, "var(--er)", "none")
        + tx(x, y, n, "middle", "s") + tx(x, y + 18, mmt(v));
    });
    return svg(310, rc(30, 120, 840, 30, "#b98a55") + marcas);
  },

  centrar: (d) => svg(300, rc(400, 30, 60, 240, "#b98a55") + ln(100, 150, 760, 150, PLATA, 12) + ci(430, 150, 7, "var(--er)", "none")
    + cota(100, 430, 105, mmt(d.largo / 2)) + cota(430, 760, 105, mmt(d.largo / 2)) + tx(430, 290, "boom") + tx(430, 215, "iguales a cada lado", "middle", "s")),

  plano: (d) => {
    // se mira la antena desde donde más se ve: los dos ejes con mayor extensión
    const pts = d.alambres.flat(), ext = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])));
    const [i, j] = [2, 0, 1].sort((a, b) => ext[b] - ext[a]).slice(0, 2).sort((a, b) => (b === 2 ? -1 : a === 2 ? 1 : a - b));
    const min = (k) => Math.min(...pts.map((p) => p[k])), W = 900, H = 420;
    const e = Math.min((W - 180) / (ext[i] || 1), (H - 90) / (ext[j] || 1));
    const ex = Math.max(1, (ext[i] * e) / 8 / (ext[j] * e || 1)); // si es muy chata (J-pole acostada), se exagera el alto
    const X = (p) => (W - ext[i] * e) / 2 + (p[i] - min(i)) * e, Y = (p) => (H + ext[j] * e * ex) / 2 - (p[j] - min(j)) * e * ex;
    const largos = new Set(), vistos = [];
    const cuerpo = d.alambres.map(([a, b], n) => {
      const L = Math.round(Math.hypot(...a.map((c, k) => c - b[k])) * 1000), mx = (X(a) + X(b)) / 2, my = (Y(a) + Y(b)) / 2;
      let t = ln(X(a), Y(a), X(b), Y(b), "var(--t)", 4, 'stroke-linecap="round"');
      if (!largos.has(L) && Math.hypot(X(a) - X(b), Y(a) - Y(b)) > 55 && !vistos.some(([x, y]) => Math.abs(x - mx) < 90 && Math.abs(y - my) < 24)) {
        largos.add(L); vistos.push([mx, my]); t += tx(mx + 8, my - 8, mmt(L), "start");
      }
      return t;
    }).join("");
    const [a, b] = d.alambres[d.alimentado];
    return svg(H, cuerpo + ci((X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2, 9, "var(--er)", "#fff") + tx(20, H - 8, "Punto rojo: coaxial. Cada largo distinto se rotula una vez.", "start", "s"), W);
  },

  union: (d) => {
    const coax = ln(450, 280, 450, 215, "#333", 26) + tx(470, 270, "coaxial de 50 Ω", "start", "s") + ci(435, 207, 5, "var(--er)", "none") + ci(465, 207, 5, "var(--a)", "none");
    const vivo = (x, y) => `<path d="M440 212Q430 160 ${x} ${y}" fill="none" stroke="var(--er)" stroke-width="5"/>`, malla = (x, y) => `<path d="M460 212Q475 170 ${x} ${y}" fill="none" stroke="var(--a)" stroke-width="5"/>`;
    const leyenda = tx(20, 30, "rojo: vivo (centro)", "start") + tx(20, 56, "azul: malla", "start");
    const que = {
      centro: () => ln(80, 110, 415, 110, PLATA, 14) + ln(485, 110, 820, 110, PLATA, 14) + rc(400, 90, 100, 40, "#ffffff55") + vivo(415, 110) + malla(485, 110) + tx(450, 75, "separadas unos 10 mm"),
      toma: () => ln(400, 20, 400, 250, PLATA, 14) + ln(520, 90, 520, 250, PLATA, 14) + ln(393, 250, 527, 250, PLATA, 14) + vivo(400, 160) + malla(520, 160) + tx(380, 40, "vara larga", "end") + tx(540, 110, "vara corta", "start") + cota(540, 700, 250, "puente") + ln(530, 160, 640, 160, "var(--a)", 1.5, 'stroke-dasharray="5 4"') + tx(645, 165, "altura de la toma", "start"),
      base: () => ln(450, 20, 450, 130, PLATA, 14) + rc(340, 140, 220, 24, PLATA) + ln(340, 152, 200, 230, PLATA, 9) + ln(560, 152, 700, 230, PLATA, 9) + vivo(450, 130) + malla(520, 160) + tx(470, 40, "vertical (aislado de la base)", "start") + tx(700, 255, "radiales"),
      punta: () => rc(380, 90, 140, 90) + tx(450, 140, "49:1") + ln(520, 120, 860, 60, COBRE, 6) + ln(380, 150, 180, 230, COBRE, 6) + tx(700, 60, "hilo") + tx(200, 260, "contrapeso"),
    }[d.clase];
    return svg(300, que() + coax + leyenda);
  },

  choque: (d) => svg(260, rc(120, 100, 660, 60) + Array.from({ length: d.vueltas }, (_, i) => `<ellipse cx="${450 - d.vueltas * 13 + i * 26}" cy="130" rx="13" ry="42" fill="none" stroke="#333" stroke-width="10"/>`).join("")
    + ln(40, 130, 450 - d.vueltas * 13 - 13, 130, "#333", 10) + ln(450 + d.vueltas * 13 - 13, 130, 860, 130, "#333", 10) + tx(450, 55, `${d.vueltas} vueltas juntas`) + tx(450, 215, `sobre ${d.sobre}`, "middle", "s") + tx(860, 115, "a la antena", "end", "s") + tx(40, 115, "a la radio", "start", "s")),

  medir: () => svg(320, ln(20, 295, 880, 295, "var(--s)", 3) + ln(250, 295, 250, 70, PLATA, 10) + ln(150, 70, 350, 70, "var(--t)", 5) + ci(250, 70, 8, "var(--er)", "none")
    + `<path d="M250 78Q300 260 560 230" fill="none" stroke="#333" stroke-width="6"/>` + rc(560, 180, 190, 100) + ci(610, 225, 30) + ln(610, 225, 630, 205, "var(--er)", 4) + tx(690, 225, "ROE") + tx(690, 250, "1,3")
    + cota(60, 250, 180, "más de 2 m") + tx(350, 55, "antena") + tx(655, 305, "medidor o NanoVNA", "middle", "s")),

  ajuste: () => {
    const curva = (x0, min, titulo, accion) => rc(x0, 40, 390, 200, "none", "var(--l)") + `<path d="M${x0 + min - 110} 70Q${x0 + min} 340 ${x0 + min + 110} 70" fill="none" stroke="var(--a)" stroke-width="4"/>`
      + ln(x0 + 195, 40, x0 + 195, 240, "var(--er)", 2, 'stroke-dasharray="7 5"') + tx(x0 + 195, 260, "tu frecuencia") + tx(x0 + 195, 28, titulo) + tx(x0 + 195, 292, accion);
    return svg(310, curva(30, 135, "La ROE baja cae más abajo", "→ acortá") + curva(480, 255, "La ROE baja cae más arriba", "→ alargá"));
  },

  pelar: (d) => svg(230, ln(60, 110, 450, 110, "#333", 36) + ln(450, 110, 820, 110, "#e8d9a0", 14) + ln(820, 110, 850, 110, COBRE, 5) + ln(820, 110, 880, 75, "var(--t)", 1.5, 'stroke-dasharray="5 3"')
    + cota(450, 820, 70, mmt(d.pelado)) + tx(250, 165, "funda y malla: no se tocan") + tx(640, 165, "vivo con su aislante") + tx(870, 55, "tanza", "end", "s")),

  marcar: (d) => svg(260, rc(40, 90, 800, 40) + ln(840, 110, 880, 110, "var(--s)", 2) + ci(300, 110, 7, "var(--t)") + ci(360, 110, 7, "var(--t)") + ci(590, 110, 9, "var(--er)", "none")
    + cota(300, 590, 70, mmt(d.abajo)) + cota(590, 840, 70, mmt(d.arriba)) + tx(590, 160, "alimentación") + tx(330, 160, "agujeros: empieza la bobina") + tx(840, 195, "punta de arriba", "end", "s")),

  manga: (d) => {
    const X = (v) => 140 + 700 * v / d.total;
    return svg(260, rc(30, 110, 850, 36) + Array.from({ length: 7 }, (_, i) => `<ellipse cx="${48 + i * 14}" cy="128" rx="7" ry="30" fill="none" stroke="#333" stroke-width="6"/>`).join("")
      + rc(X(d.desde), 90, X(d.desde + d.manga) - X(d.desde), 76, "#b8bcc4cc") + cota(140, X(d.desde), 205, mmt(d.desde)) + cota(X(d.desde), X(d.desde + d.manga), 60, mmt(d.manga)) + tx(140, 240, "fin de la bobina") + tx(840, 240, "punta", "end"));
  },

  aislador: () => svg(240, `<path d="M40 110H560Q640 110 600 135Q560 160 470 112" fill="none" stroke="${COBRE}" stroke-width="7"/>` + rc(565, 90, 110, 60, "#f2f2f2", "#333") + ci(588, 120, 8, "#333") + ci(652, 120, 8, "#333")
    + ln(652, 120, 870, 120, "var(--t)", 3) + ci(478, 112, 12, "none", PLATA, 6) + cota(478, 590, 65, "10 cm de doblez") + tx(250, 90, "alambre de la antena") + tx(620, 180, "aislador") + tx(800, 100, "soga") + tx(478, 180, "atar o soldar")),

  base: (d) => {
    let s = ln(450, 30, 450, 170, PLATA, 14) + rc(390, 170, 120, 26, PLATA) + ln(450, 196, 450, 290, "var(--s)", 14) + tx(470, 285, "mástil", "start", "s") + tx(470, 50, "elemento de arriba", "start");
    for (const [dx, dy] of [[-260, 0], [260, 0], [-150, -35], [150, 35]].slice(0, 4)) s += ln(450 + dx / 5, 183, 450 + dx, 183 + (d.caidos ? 90 : 0) + dy, PLATA, 8);
    return svg(300, s + tx(120, 180, `${d.radiales} radiales`) + (d.caidos ? tx(690, 215, "a 45°", "start") : ""));
  },
};
const dibujo = (p) => `<div class="dibujo">${DIBUJOS[p.dibujo.tipo](p.dibujo)}</div>`;

// ---------- pantalla ----------
const nPasos = () => A.guia?.pasos.length ?? 0;
const botonesArmar = () => !armados().length ? "" : `<button class="b" data-acc="paso-menos" ${A.paso > 0 ? "" : "disabled"}>${ic("volver")}Paso anterior</button><button class="b pri" data-acc="paso-mas" ${A.paso < nPasos() - 1 ? "" : "disabled"}>${ic("simular")}Paso siguiente</button><button class="b ver" data-acc="armado-sim">${ic("cubo")}Ver en 3D</button><button class="b" data-acc="imprimir">${ic("imprimir")}Imprimir</button>`;

async function pantallaArmar() {
  if (!armados().length) {
    $("#cuerpo").innerHTML = `<div class="card" style="flex:1"><h2>Armar mi antena</h2><p>Acá aparece el paso a paso, con dibujos y tus medidas, de la antena que estés armando.</p><p style="margin:8px 0 14px">Elegí una antena, simulala y apretá <b>Armar esta antena</b>.</p><button class="b ok" data-acc="ir-antenas">${ic("lista")}Elegir una antena</button></div>`;
    return;
  }
  A.sel = Math.min(A.sel, armados().length - 1);
  const a = armados()[A.sel];
  try { A.guia = await api("guia", a); A.error = ""; } catch (e) { A.guia = null; A.error = e.message; }
  if (E.solapa !== "armar" || armados()[A.sel] !== a) return;
  A.paso = Math.max(0, Math.min(A.paso, nPasos() - 1));
  E.medir = false;
  pintarArmar();
}

function pintarArmar() {
  const a = armados()[A.sel];
  $("#botones").innerHTML = botonesArmar();
  $("#cuerpo").innerHTML = `<div class="card pasos" style="width:19rem"><select data-armado aria-label="Antena en preparación" style="width:100%">${armados().map((x, i) => `<option value="${i}" ${i === A.sel ? "selected" : ""}>${esc(x.nombre)} (${x.hechos.length} hechos)</option>`).join("")}</select>
    <div style="margin-top:8px">${A.guia ? A.guia.pasos.map((p, i) => `<button data-paso="${i}" aria-current="${i === A.paso ? "step" : "false"}"><span>${a.hechos.includes(i) ? "✔" : i + 1 + "."}</span>${esc(p.titulo)}</button>`).join("") : ""}</div>
    <p style="margin:8px 0 4px">Mis notas</p><textarea data-notas maxlength="2000" aria-label="Notas del armado">${esc(a.notas)}</textarea>
    <button class="b ver" data-acc="n-medir" style="margin-top:8px;width:100%">${ic("curva")}Medir y ajustar</button>
    <button class="b quitar" data-acc="armado-quitar" style="margin-top:8px;width:100%">${ic("quitar")}Quitar de Armar</button></div><div class="card" style="flex:1" id="guia-zona"></div>`;
  if (!A.guia) { $("#guia-zona").innerHTML = `<p class="error" role="alert">✖ ${esc(A.error)}</p>`; return; }
  const p = A.guia.pasos[A.paso];
  $("#guia-zona").innerHTML = `<div class="fila" style="margin-top:0"><h2 style="margin:0">Paso ${A.paso + 1} de ${nPasos()}: ${esc(p.titulo)}</h2><label><input type="checkbox" data-hecho ${a.hechos.includes(A.paso) ? "checked" : ""}> Paso hecho</label></div>${dibujo(p)}<ul class="textos">${p.textos.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
}

async function guardarArmado(a) {
  try { E.datos.armados = (await api("guardar_armado", a)).armados; return true; } catch (e) { avisar("✖ " + e.message); return false; }
}

async function armarEsta() {
  if (E.solapa !== "simular") return;
  const base = `${modelo().nombre}${E.calc ? " " + modelo().bandas[0].nombre : ""}`;
  let nombre = base;
  for (let i = 2; armados().some((x) => x.nombre === nombre); i++) nombre = `${base} (${i})`;
  if (await guardarArmado({ nombre, modelo: E.modelo, valores: E.valores, calc: E.calc, hechos: [], notas: "" })) {
    A.sel = armados().findIndex((x) => x.nombre === nombre); A.paso = 0; irA("armar");
  }
}

// ---------- imprimir ----------
function foto3d(res, banda, adaptado) {
  const oscuro = document.documentElement.classList.contains("oscuro");
  document.documentElement.classList.remove("oscuro");
  const caja = document.body.appendChild(document.createElement("div"));
  caja.style.cssText = "position:fixed;left:-2000px;top:0;width:700px;height:430px";
  const cv = caja.appendChild(document.createElement("canvas")); cv.style.cssText = "width:700px;height:430px";
  dibujar3d(cv, { mia: res.mia.bandas[banda], original: res.original.bandas[banda], fantasma: false, alambres: res.mia.alambres, alimentado: res.mia.alimentado });
  const url = cv.toDataURL("image/png");
  caja.remove(); document.documentElement.classList.toggle("oscuro", oscuro);
  return url;
}
const tabla = (cab, filas) => `<table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

function hojaSimulacion(nombre, m, res, valores) {
  return `<section><h2>Simulación</h2>${res.mia.bandas.map((b, i) => `<section><h2>${esc(b.nombre)}</h2><img src="${foto3d(res, i)}" alt="Lóbulo en 3D">${tabla(["Frecuencia", "ROE", "Impedancia", "Ganancia", "Frente/espalda"],
    [[`${coma(b.centro, 2)} MHz`, m.sin_roe ? "—" : coma(b.roe, 2), m.sin_roe ? "—" : `${coma(b.r, 0)} ${b.x < 0 ? "−" : "+"} j${coma(Math.abs(b.x), 0)} Ω`, `${coma(b.ganancia)} dBi`, `${coma(b.fb, 0)} dB`]])}${m.sin_roe ? `<p>Sin ROE: ${esc(m.sin_roe)}.</p>` : `<div style="max-width:150mm">${curva(b, b)}</div>`}</section>`).join("")}</section>
    <section><h2>Medidas</h2>${tabla(["Medida", "Valor"], [...m.params.map((p) => [`${esc(p.fila)}${p.columna === "Medida" ? "" : " · " + p.columna.toLowerCase()}`, `${miles(valores[p.id])} ${p.unidad}`]), ["Diámetro del conductor", `${miles(valores.diametro ?? m.diametro)} mm`]])}${res.mia.altura ? `<p>Calculado a ${miles(res.mia.altura)} m de altura.</p>` : "<p>Calculado en espacio libre.</p>"}</section>`;
}
const encabezado = (nombre, m) => `<h1>${esc(nombre)}</h1><p>Antenero ${meta("version")} · ${new Date().toLocaleDateString("es-AR")} · diseño: ${esc(m.autor)}</p>${m.nota ? `<p>${esc(m.nota)}</p>` : ""}`;
const firma = () => `<p style="margin-top:6mm">${E.solapa === "cuaderno" ? "" : E.solapa === "lab" ? "Simulación con componentes ideales: comprobalo midiendo." : "Valores calculados con NEC2: comprobalos midiendo."} Desarrolla: Pablo Martínez · LU2EPF. Creado con la ayuda de Claude (Anthropic).</p>`;

async function imprimir() {
  let html;
  trabajando("Preparando la hoja…");
  try {
    if (E.solapa === "simular") {
      if (!E.res) return avisar("Esperá a que termine el cálculo.");
      html = encabezado(modelo().nombre + (E.calc ? ` para ${modelo().bandas[0].nombre}` : ""), modelo()) + hojaSimulacion("", modelo(), E.res, E.valores);
    } else if (E.solapa === "armar" && A.guia) {
      const a = armados()[A.sel], m = a.calc ? (await api("adaptado", a)).modelo : E.datos.modelos[a.modelo];
      const res = await api("simular", { modelo: a.modelo, valores: a.valores, calc: a.calc, altura: m.altura ?? 0 });
      html = encabezado(a.nombre, m) + hojaSimulacion(a.nombre, m, res, a.valores)
        + `<section><h2>Piezas a cortar</h2>${tabla(["Pieza", "Cantidad", "Largo", "Cortada"], A.guia.piezas.map(([n, c, l]) => [esc(n), c, mmt(l), "☐"]))}</section>
        <h2>Paso a paso</h2>${A.guia.pasos.map((p, i) => `<section><h2>${a.hechos.includes(i) ? "☑" : "☐"} Paso ${i + 1}: ${esc(p.titulo)}</h2>${dibujo(p)}<ul class="textos">${p.textos.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>`).join("")}
        <section><h2>Mis notas</h2><p style="white-space:pre-wrap;min-height:30mm;border:1px solid #999;padding:2mm">${esc(a.notas)}</p></section>`;
    } else if (E.solapa === "ubicacion" && U.res) {
      U.ver = "mapa"; pintarUbicacion();
      await new Promise((ok) => setTimeout(ok, 600));
      const mapa = $("#mapa").toDataURL("image/png");
      html = encabezado(`Cobertura: ${modelo().nombre}`, modelo()) + `<p>${coma(U.res.mhz, 2)} MHz · ${miles(U.potencia)} W · antena a ${miles(U.altura)} m apuntando a ${miles(U.rumbo)}°</p><img src="${mapa}" alt="Mapa de cobertura"><p>Verde: señal buena · amarillo: regular · naranja: débil. No cuenta edificios ni árboles.</p><section><h2>Alcance</h2>${$("#alcance table").outerHTML}</section>`;
    } else if (E.solapa === "dibujo" && D.res) {
      const m = { autor: "dibujo propio" };
      html = encabezado("Dibujo libre", m) + hojaDibujo();
    } else if (hojaExtra()) {
      html = hojaExtra();
    } else return avisar(E.solapa === "dibujo" ? "Primero apretá Simular." : E.solapa === "ubicacion" ? "Primero calculá la cobertura." : "Se imprime desde Simular, Armar o En mi ubicación.");
    $("#hoja").innerHTML = html + firma();
    await Promise.all([...$("#hoja").querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
    avisar("");
    window.print();
  } catch (e) { avisar("✖ " + e.message); }
}

function eventosArmar() {
  Object.assign(ACC, {
    "armar-esta": armarEsta, imprimir,
    "paso-menos": () => { A.paso--; pintarArmar(); }, "paso-mas": () => { A.paso++; pintarArmar(); },
    "armado-sim": async () => {
      const a = armados()[A.sel];
      try { elegirModelo(a.modelo, a.valores, null, a.calc ?? null, a.calc ? (await api("adaptado", a)).modelo : null); } catch (e) { avisar("✖ " + e.message); }
    },
    "armado-quitar": () => dialogo(`<h2>Quitar «${esc(armados()[A.sel].nombre)}»</h2><p>Se borran los pasos marcados y las notas. No se puede deshacer.</p><div class="acc"><button class="b ver" data-acc="cerrar">${ic("volver")}Dejarla</button><button class="b ro" data-acc="armado-quitar-si">${ic("quitar")}Quitar</button></div>`),
    "armado-quitar-si": async () => { E.datos.armados = (await api("quitar_armado", { nombre: armados()[A.sel].nombre })).armados; A.sel = 0; A.paso = 0; $("#dlg").close(); pintar(); },
  });
  document.addEventListener("click", (e) => { const b = e.target.closest("button[data-paso]"); if (b) { A.paso = Number(b.dataset.paso); pintarArmar(); } });
  document.addEventListener("change", async (e) => {
    const t = e.target, a = armados()[A.sel];
    if (t.dataset.armado !== undefined) { A.sel = Number(t.value); A.paso = 0; return pantallaArmar(); }
    if (t.dataset.hecho !== undefined) { const h = new Set(a.hechos); t.checked ? h.add(A.paso) : h.delete(A.paso); if (await guardarArmado({ ...a, hechos: [...h] })) pintarArmar(); }
    if (t.dataset.notas !== undefined) { if (await guardarArmado({ ...a, notas: t.value })) avisar("✔ Notas guardadas"); }
  });
  addEventListener("afterprint", () => { $("#hoja").innerHTML = ""; });
}
