"use strict";
// Motor del banco de pruebas: simula el circuito en el tiempo (análisis nodal, regla trapezoidal y Newton para diodos y transistores).

function resolverLineal(a, b, n) {
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let f = c + 1; f < n; f++) if (Math.abs(a[f][c]) > Math.abs(a[p][c])) p = f;
    if (Math.abs(a[p][c]) < 1e-18) throw new Error("El circuito no se puede calcular: revisá que no haya un corto sobre la pila o dos fuentes enfrentadas.");
    if (p !== c) { const t = a[c]; a[c] = a[p]; a[p] = t; const u = b[c]; b[c] = b[p]; b[p] = u; }
    for (let f = c + 1; f < n; f++) {
      const m = a[f][c] / a[c][c];
      if (!m) continue;
      for (let k = c; k < n; k++) a[f][k] -= m * a[c][k];
      b[f] -= m * b[c];
    }
  }
  for (let f = n - 1; f >= 0; f--) { let s = b[f]; for (let k = f + 1; k < n; k++) s -= a[f][k] * b[k]; b[f] = s / a[f][f]; }
  return b;
}
const exp = (x) => x < 60 ? Math.exp(x) : Math.exp(60) * (1 + x - 60);
// freno para que la exponencial no se dispare entre una vuelta y otra
function frenar(nuevo, viejo, vt, is) {
  const critico = vt * Math.log(vt / (Math.SQRT2 * is));
  if (nuevo > critico && Math.abs(nuevo - viejo) > 2 * vt) return viejo > 0 ? viejo + vt * Math.log(Math.max(1e-9, 1 + (nuevo - viejo) / vt)) : vt * Math.log(nuevo / vt);
  return nuevo;
}

/* red: lo que devuelve lab_netlist. Opciones: duracion y paso en segundos, amplitud del generador, cargas {id: ohm}.
   Devuelve las últimas muestras de cada nodo, la envolvente completa, corrientes y potencias. */
function simularTiempo(red, { duracion, paso, amplitud = 2, cargas = {}, muestras = 4000, cubos = 300 } = {}) {
  const f = red.marca || 1e6;
  paso ??= 1 / (f * 60);
  duracion ??= Math.max(60e-6, 300 / f);
  const pasos = Math.min(400000, Math.ceil(duracion / paso));
  const els = red.elementos.map((e) => ({ ...e }));
  // las capacidades de los transistores son capacitores aparte
  for (const e of [...els]) {
    if (e.t === "tran") els.push({ t: "cap", n: [e.n[0], e.n[2]], v: e.cbe, interno: true }, { t: "cap", n: [e.n[0], e.n[1]], v: e.cbc, interno: true });
    if (e.t === "mosfet") els.push({ t: "cap", n: [e.n[0], e.n[2]], v: e.cgs, interno: true }, { t: "cap", n: [e.n[0], e.n[1]], v: e.cgd, interno: true });
  }
  let nv = red.nodos - 1, extra = 0;
  for (const e of els) {
    if (e.t === "fuente" || e.t === "trafo") e.rama = nv + extra++;
    if (e.t === "cap") { e.g = 2 * e.v / paso; e.u = 0; e.i = 0; }
    if (e.t === "bob") { e.g = paso / (2 * e.v); e.u = 0; e.i = 0; }
    if (e.t === "diodo") e.vd = 0;
    if (e.t === "tran") { e.vbe = 0; e.vbc = 0; }
    if (e.t === "mosfet") { e.vgs = 0; e.vds = 0; }
    if (e.t === "salida" && cargas[e.id] !== undefined) e.v = cargas[e.id];
  }
  const n = nv + extra, lineal = !els.some((e) => ["diodo", "tran", "mosfet"].includes(e.t));
  const base = Array.from({ length: n }, () => new Float64Array(n));
  const sumar = (a, i, j, v) => { if (i && j) a[i - 1][j - 1] += v; };
  const cond = (a, i, j, g) => { sumar(a, i, i, g); sumar(a, j, j, g); sumar(a, i, j, -g); sumar(a, j, i, -g); };
  for (let k = 0; k < nv; k++) base[k][k] += 1e-9;
  for (const e of els) {
    const [i, j] = e.n;
    if (e.t === "res") cond(base, i, j, 1 / e.v);
    else if (e.t === "cap" || e.t === "bob") cond(base, i, j, e.g);
    else if (e.t === "generador" || e.t === "salida") cond(base, i, 0, 1 / e.v);
    else if (e.t === "fuente") for (const [q, s] of [[i, 1], [j, -1]]) { if (q) { base[q - 1][e.rama] += s; base[e.rama][q - 1] += s; } }
    else if (e.t === "trafo") for (const [q, c] of [[e.n[2], 1], [e.n[3], -1], [e.n[0], -e.v], [e.n[1], e.v]]) { if (q) { base[e.rama][q - 1] += c; base[q - 1][e.rama] += c; } }
  }
  const a = Array.from({ length: n }, () => new Float64Array(n)), filas = new Array(n), b = new Float64Array(n);
  let v = new Float64Array(n);
  const V = (i) => i ? v[i - 1] : 0;
  const guardadas = Math.min(muestras, pasos), t0 = pasos - guardadas;
  const ondas = Array.from({ length: red.nodos }, () => new Float32Array(guardadas));
  const porCubo = Math.max(1, Math.floor(pasos / cubos));
  const corrientes = {};
  for (const e of els) if (e.id) corrientes[e.id] = new Float32Array(guardadas);
  const bajo = Array.from({ length: red.nodos }, () => []), alto = Array.from({ length: red.nodos }, () => []);
  const min = new Array(red.nodos).fill(0), max = new Array(red.nodos).fill(0);
  const acum = {}, medir = (id, x) => { acum[id] = (acum[id] ?? 0) + x; };
  let fallas = 0;
  for (let k = 0; k < pasos; k++) {
    const t = (k + 1) * paso;
    const fijo = new Float64Array(n);
    const inyectar = (i, j, amp) => { if (i) fijo[i - 1] -= amp; if (j) fijo[j - 1] += amp; }; // sale de i, entra en j
    for (const e of els) {
      if (e.t === "cap") { e.ieq = e.g * e.u + e.i; inyectar(e.n[1], e.n[0], e.ieq); }
      else if (e.t === "bob") { e.ieq = e.i + e.g * e.u; inyectar(e.n[0], e.n[1], e.ieq); }
      else if (e.t === "fuente") fijo[e.rama] += e.v;
      else if (e.t === "generador") inyectar(0, e.n[0], amplitud * Math.sin(2 * Math.PI * f * t) / e.v);
    }
    for (let vuelta = 0; ; vuelta++) {
      for (let r = 0; r < n; r++) { a[r].set(base[r]); filas[r] = a[r]; }
      b.set(fijo);
      const corr = (q, x) => { if (q) b[q - 1] -= x; }; // x sale del nodo q
      for (const e of els) {
        if (e.t === "diodo") {
          const vd = e.vd;
          let i = e.is * (exp(vd / e.vt) - 1) + 1e-12 * vd, g = e.is * exp(vd / e.vt) / e.vt + 1e-12;
          if (e.vz) { const z = exp(-(vd + e.vz) / (2 * e.vt)); i -= 1e-6 * z; g += 1e-6 * z / (2 * e.vt); }
          cond(a, e.n[0], e.n[1], g); const ieq = i - g * vd; corr(e.n[0], ieq); corr(e.n[1], -ieq);
        } else if (e.t === "tran") { // Ebers-Moll
          const [B, C, E] = e.n, vt = 0.02585, eb = exp(e.vbe / vt), ec = exp(e.vbc / vt);
          const icc = e.is * (eb - 1), iec = e.is * (ec - 1), gf = e.is * eb / vt, gr = e.is * ec / vt;
          const ib = icc / e.bf + iec / e.br + 1e-12 * e.vbe, ic = icc - iec * (1 + 1 / e.br);
          const gpi = gf / e.bf + 1e-12, gmu = gr / e.br + 1e-12, gmc = gf, gor = -gr * (1 + 1 / e.br);
          // ib y ic linealizadas respecto de vbe y vbc
          const ib0 = ib - gpi * e.vbe - gmu * e.vbc, ic0 = ic - gmc * e.vbe - gor * e.vbc;
          const fila = (q, dbe, dbc) => { sumar(a, q, B, dbe + dbc); sumar(a, q, E, -dbe); sumar(a, q, C, -dbc); };
          fila(B, gpi, gmu); fila(C, gmc, gor); fila(E, -(gpi + gmc), -(gmu + gor));
          corr(B, ib0); corr(C, ic0); corr(E, -(ib0 + ic0));
          e.ic = ic; e.ib = ib;
        } else if (e.t === "mosfet") {
          const [G, D, S] = e.n, ov = e.vgs - e.vt, vds = Math.max(e.vds, 0);
          let id = 0, gm = 0, gds = 1e-9;
          if (ov > 0) {
            if (vds < ov) { id = e.k * (2 * ov - vds) * vds; gm = 2 * e.k * vds; gds += 2 * e.k * (ov - vds); }
            else { id = e.k * ov * ov; gm = 2 * e.k * ov; gds += e.k * ov * 0.02; }
          }
          if (e.vds < 0) { gds = 1; id = e.vds; gm = 0; } // diodo interno
          const id0 = id - gm * e.vgs - gds * e.vds;
          sumar(a, D, G, gm); sumar(a, D, D, gds); sumar(a, D, S, -gm - gds);
          sumar(a, S, G, -gm); sumar(a, S, D, -gds); sumar(a, S, S, gm + gds);
          corr(D, id0); corr(S, -id0); e.id_ = id;
        }
      }
      const x = resolverLineal(filas, b, n);
      let cambio = 0;
      for (let q = 0; q < n; q++) cambio = Math.max(cambio, Math.abs(x[q] - v[q]));
      v = Float64Array.from(x);
      if (lineal) break;
      let frenado = 0;
      for (const e of els) {
        if (e.t === "diodo") { const nuevo = V(e.n[0]) - V(e.n[1]), lim = frenar(nuevo, e.vd, e.vt, e.is); frenado = Math.max(frenado, Math.abs(lim - nuevo)); e.vd = lim; }
        else if (e.t === "tran") {
          const be = V(e.n[0]) - V(e.n[2]), bc = V(e.n[0]) - V(e.n[1]), lbe = frenar(be, e.vbe, 0.02585, e.is), lbc = frenar(bc, e.vbc, 0.02585, e.is);
          frenado = Math.max(frenado, Math.abs(lbe - be), Math.abs(lbc - bc)); e.vbe = lbe; e.vbc = lbc;
        } else if (e.t === "mosfet") {
          const gs = V(e.n[0]) - V(e.n[2]), ds = V(e.n[1]) - V(e.n[2]), paso_ = (nuevo, viejo) => viejo + Math.max(-1, Math.min(1, nuevo - viejo));
          const lg = paso_(gs, e.vgs), ld = viejo_ds(ds, e.vds);
          frenado = Math.max(frenado, Math.abs(lg - gs), Math.abs(ld - ds)); e.vgs = lg; e.vds = ld;
        }
      }
      if (cambio < 1e-4 && frenado < 1e-3) break;
      if (vuelta >= 60) { fallas++; break; }
    }
    if (fallas > 50) throw new Error("No pude calcular este circuito: revisá cómo están unidos el transistor y la pila.");
    for (const e of els) {
      if (e.t !== "cap" && e.t !== "bob") continue;
      const u = V(e.n[0]) - V(e.n[1]);
      e.i = e.t === "cap" ? e.g * u - e.ieq : e.g * u + e.ieq;
      e.u = u;
    }
    const enVentana = k >= t0;
    for (let q = 0; q < red.nodos; q++) {
      const x = V(q);
      if (enVentana) ondas[q][k - t0] = x;
      if (x < min[q]) min[q] = x;
      if (x > max[q]) max[q] = x;
      if ((k + 1) % porCubo === 0) { bajo[q].push(min[q]); alto[q].push(max[q]); min[q] = 1e30; max[q] = -1e30; }
      else if (k % porCubo === 0) { min[q] = x; max[q] = x; }
    }
    if (enVentana) {
      for (const e of els) {
        if (!e.id) continue;
        const u = V(e.n[0]) - V(e.n[1] ?? 0);
        corrientes[e.id][k - t0] = e.t === "res" ? u / e.v : e.t === "cap" || e.t === "bob" ? e.i : e.t === "fuente" ? -v[e.rama] : e.t === "salida" ? V(e.n[0]) / e.v
          : e.t === "generador" ? (amplitud * Math.sin(2 * Math.PI * f * t) - V(e.n[0])) / e.v : e.t === "tran" ? e.ic : e.t === "mosfet" ? e.id_
          : e.t === "diodo" ? e.is * (exp(e.vd / e.vt) - 1) - (e.vz ? 1e-6 * exp(-(e.vd + e.vz) / (2 * e.vt)) : 0) : 0;
      }
      for (const e of els) {
        if (e.t === "fuente") medir(e.id, -v[e.rama]);
        else if (e.t === "tran") medir(e.id, Math.abs((V(e.n[1]) - V(e.n[2])) * e.ic) + Math.abs(e.vbe * e.ib));
        else if (e.t === "mosfet") medir(e.id, Math.abs((V(e.n[1]) - V(e.n[2])) * e.id_));
        else if (e.t === "res" && !e.interno) medir(e.id, (V(e.n[0]) - V(e.n[1])) ** 2 / e.v);
        else if (e.t === "salida") medir(e.id, (V(e.n[0]) ** 2) / e.v);
      }
    }
  }
  for (const id in acum) acum[id] /= guardadas;
  return { paso, ondas, corrientes, bajo, alto, promedio: acum, duracion: pasos * paso };
}
function viejo_ds(nuevo, viejo) { return viejo + Math.max(-2, Math.min(2, nuevo - viejo)); }

// Lo que lee un instrumento en un nodo: continua, alterna eficaz, pico a pico y frecuencia.
function lectura(sim, nodo) {
  const o = sim.ondas[nodo], n = o.length;
  let suma = 0, min = Infinity, max = -Infinity;
  for (const x of o) { suma += x; if (x < min) min = x; if (x > max) max = x; }
  const cc = suma / n;
  let cuad = 0;
  for (const x of o) cuad += (x - cc) ** 2;
  const vpp = max - min, cruces = [];
  let abajo = false;
  for (let k = 1; k < n; k++) {
    if (o[k] - cc < -vpp * 0.1) abajo = true;
    else if (abajo && o[k] >= cc) { cruces.push(k - 1 + (cc - o[k - 1]) / (o[k] - o[k - 1])); abajo = false; }
  }
  const frec = vpp > 0.005 && cruces.length > 2 ? (cruces.length - 1) / ((cruces.at(-1) - cruces[0]) * sim.paso) : 0;
  return { cc, ca: Math.sqrt(cuad / n), vpp, frec };
}
if (typeof module !== "undefined") module.exports = { simularTiempo, lectura };
