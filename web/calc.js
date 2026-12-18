"use strict";
// Calculadora: medidas de una antena para un rango de frecuencias.
const C = { familia: "Dipolo", desde: "14.0", hasta: "14.35", diametro: "", res: null, error: "", calculando: false };
const miles = (v) => Number(v).toLocaleString("es-AR");

const botonesCalc = () => `<button class="b pri" data-acc="calcular" ${C.calculando ? "disabled" : ""}>${ic("calc")}Calcular medidas</button>
  <button class="b ver" data-acc="calc-ver" ${C.res ? "" : "disabled"}>${ic("cubo")}Ver en 3D y modificar</button><button class="b" data-acc="calc-copiar" ${C.res ? "" : "disabled"}>${ic("copiar")}Copiar medidas</button>`;

function pantallaCalc() {
  const campo = (id, t, ej) => `<div class="fila">${t}<input type="number" step="any" data-c="${id}" value="${C[id]}" placeholder="${ej}" style="width:7rem" aria-label="${t}"></div>`;
  $("#cuerpo").innerHTML = `<div class="card lista" style="width:15rem"><h2>Antena</h2>${E.datos.familias.map((f) => `<button data-familia="${esc(f)}" aria-pressed="${f === C.familia}">${esc(f)}</button>`).join("")}</div>
    <div class="card" style="width:22rem"><h2>Tu frecuencia</h2>${campo("desde", "Desde (MHz)", "14,0")}${campo("hasta", "Hasta (MHz)", "14,35")}${campo("diametro", "Diámetro del conductor (mm)", "automático")}
    <p class="sub" style="margin-top:10px">Para una sola frecuencia, poné la misma dos veces. El diámetro vacío usa el del diseño de partida.</p></div>
    <div class="card" style="flex:1" id="medidas"></div>`;
  pintarCalc();
}

function filasMedidas(r) {
  const m = r.modelo, filas = m.params.map((p) => [`${p.fila}${p.columna === "Medida" ? "" : ` · ${p.columna.toLowerCase()}`}`, `${miles(p.valor)} ${p.unidad}`]);
  if (m.tipo === "dipolo") filas.push(["Cada rama", `${miles(Math.round(m.params[0].valor / 2))} mm`]);
  filas.push(["Diámetro del conductor", `${coma(m.diametro, Number.isInteger(m.diametro) ? 0 : 1)} mm`]);
  return filas;
}

function pintarCalc() {
  const z = $("#medidas"); if (E.solapa !== "calc" || !z) return;
  const r = C.res;
  if (C.calculando) { z.innerHTML = `<h2>Medidas</h2><p><span class="rueda"></span>Calculando y ajustando… en HF puede tardar unos segundos.</p>`; return; }
  if (C.error) { z.innerHTML = `<h2>Medidas</h2><p class="error" role="alert">✖ ${esc(C.error)}</p>`; return; }
  if (!r) { z.innerHTML = `<h2>Medidas</h2><p>Elegí la antena, escribí tu rango y apretá <b>Calcular medidas</b>.</p>`; return; }
  const m = r.modelo, mhz = (f) => coma(f, 3).replace(/,?0+$/, "");
  const roe = m.sin_roe ? `<p class="aviso">Sin ROE: ${esc(m.sin_roe)}. Las medidas salen solo de la proporción: cortá largo y ajustá midiendo.</p>`
    : `<table><thead><tr><th>Frecuencia</th><th class="n">ROE</th></tr></thead><tbody>${[r.desde, (r.desde + r.hasta) / 2, r.hasta].map((f, i) => `<tr><td>${mhz(f)} MHz</td><td class="n">${coma(r.roe[i], 2)}</td></tr>`).join("")}</tbody></table>
      <p class="${r.peor <= 2 ? "sub" : "aviso"}" style="margin:8px 0">${r.peor <= 2 ? "✔ ROE de 2 o menos en todo el rango." : `⚠ La ROE llega a ${coma(r.peor, 1)}: esta antena no cubre todo el rango sin acoplador.`}</p>`;
  z.innerHTML = `<h2>${esc(C.familia)} <small>${esc(m.bandas[0].nombre)} · ganancia ${coma(r.ganancia)} dBi${r.altura ? ` a ${miles(r.altura)} m` : ""}</small></h2>${roe}
    <table><thead><tr><th>Medida</th><th class="n">Valor</th></tr></thead><tbody>${filasMedidas(r).map(([a, b]) => `<tr><td>${esc(a)}</td><td class="n"><b>${b}</b></td></tr>`).join("")}</tbody></table>
    <p class="sub" style="margin-top:8px">Calculado a partir del diseño de ${esc(m.autor)}. Son medidas de partida: cortá un poco más largo y ajustá midiendo.</p>${m.nota ? `<p class="sub">${esc(m.nota)}</p>` : ""}`;
}

async function calcular() {
  if (C.calculando) return;
  C.calculando = true; C.error = ""; C.res = null; $("#botones").innerHTML = botonesCalc(); pintarCalc(); trabajando("Calculando…");
  try { C.res = await api("calcular", { familia: C.familia, desde: C.desde, hasta: C.hasta, diametro: C.diametro }); avisar("✔ Listo"); }
  catch (e) { C.error = e.message; avisar(""); }
  C.calculando = false;
  if (E.solapa === "calc") { $("#botones").innerHTML = botonesCalc(); pintarCalc(); }
}

function eventosCalc() {
  const olvidar = () => { C.res = null; C.error = ""; $("#botones").innerHTML = botonesCalc(); pintarCalc(); };
  Object.assign(ACC, {
    calcular,
    "calc-ver": () => { const r = C.res; if (r) elegirModelo(r.ident, null, r.altura, r.calc, r.modelo); },
    "calc-copiar": async () => {
      const r = C.res; if (!r) return;
      await navigator.clipboard.writeText([`${C.familia} para ${r.modelo.bandas[0].nombre}`, ...filasMedidas(r).map((f) => f.join(": "))].join("\n"));
      avisar("✔ Medidas copiadas");
    },
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-familia]"); if (!b) return;
    C.familia = b.dataset.familia; b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); olvidar();
  });
  document.addEventListener("input", (e) => { const k = e.target.dataset.c; if (k) { C[k] = e.target.value; if (C.res || C.error) olvidar(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.c) calcular(); });
}
