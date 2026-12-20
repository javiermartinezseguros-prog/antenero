"use strict";
// Cuaderno de estación, medición con el NanoVNA (dentro de Armar) y fichas de antena (dentro de Antenas).
const CU = { contactos: null, buscar: "", sel: null };
const hoy = () => new Date().toISOString();
const fechaAR = (f) => f.split("-").reverse().join("/");
const botonesCuaderno = () => bt("q-nuevo", "mas", "Nuevo contacto", "pri") + bt("q-exportar", "guardar", "Exportar ADIF", "ok") + bt("q-importar", "archivo", "Importar") + bt("imprimir", "imprimir", "Imprimir");
const visibles = () => { const b = CU.buscar.toLowerCase(); return (CU.contactos ?? []).map((c, i) => [c, i]).filter(([c]) => !b || Object.values(c).join(" ").toLowerCase().includes(b)).reverse(); };
function filasCuaderno() {
  const v = visibles();
  $("#qfilas").innerHTML = v.map(([c, i]) => `<tr data-q="${i}" tabindex="0" class="${i === CU.sel ? "sel" : ""}"><td>${fechaAR(c.fecha)}</td><td>${c.hora}</td><td><b>${esc(c.senal)}</b></td><td>${esc(c.banda)}</td><td class="n">${c.mhz.replace(".", ",")}</td><td>${esc(c.modo)}</td><td>${esc(c.rst_env)}</td><td>${esc(c.rst_rec)}</td><td>${esc(c.nota)}</td></tr>`).join("")
    || `<tr><td colspan="9">${CU.contactos.length ? "No encontré ningún contacto con eso." : "Todavía no hay contactos. Apretá «Nuevo contacto»."}</td></tr>`;
  $("#qcuenta").textContent = `${v.length} de ${CU.contactos.length} · doble clic para editar`;
}
async function pantallaCuaderno() {
  if (!CU.contactos) { try { CU.contactos = (await api("cuaderno")).contactos; } catch (e) { avisar("✖ " + e.message); return; } }
  if (E.solapa !== "cuaderno") return;
  $("#cuerpo").innerHTML = `<div class="card" style="flex:1;display:flex;flex-direction:column"><div class="fila" style="margin-top:0;justify-content:flex-start;gap:16px"><h2 style="margin:0">Cuaderno de estación</h2><input type="search" id="qbuscar" placeholder="Buscar señal, banda o nota…" value="${esc(CU.buscar)}" style="width:22rem" aria-label="Buscar contactos"></div>
    <div style="flex:1;overflow:auto;min-height:0"><table><thead><tr>${["Fecha", "UTC", "Señal", "Banda", "MHz", "Modo", "RST env.", "RST rec.", "Nota"].map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody id="qfilas"></tbody></table></div><p class="sub" id="qcuenta"></p></div>`;
  filasCuaderno();
}
function fichaContacto(i = null) {
  const ult = CU.contactos.at(-1) ?? {};
  const c = i === null ? { fecha: hoy().slice(0, 10), hora: hoy().slice(11, 16), senal: "", banda: ult.banda ?? "2 m", mhz: ult.mhz ?? "", modo: ult.modo ?? "FM", rst_env: "59", rst_rec: "59", nota: "" } : CU.contactos[i];
  const campoQ = (k, t, extra = "") => `<div class="fila">${t}<input id="q-${k}" value="${esc(c[k])}" ${extra}></div>`;
  CU.sel = i;
  dialogo(`<h2>${i === null ? "Nuevo contacto" : "Editar contacto"}</h2>${campoQ("senal", "Señal distintiva", "maxlength=15 autofocus")}${campoQ("fecha", "Fecha (UTC)", "type=date")}${campoQ("hora", "Hora (UTC)", "type=time")}
    ${campoQ("banda", "Banda", "maxlength=10")}${campoQ("mhz", "Frecuencia (MHz)", "inputmode=decimal")}${campoQ("modo", "Modo", "maxlength=10")}${campoQ("rst_env", "RST enviado", "maxlength=6")}${campoQ("rst_rec", "RST recibido", "maxlength=6")}${campoQ("nota", "Nota", "maxlength=200 style='width:22rem'")}
    <p id="err" class="error" hidden></p><div class="acc">${i === null ? "" : `<button class="b quitar" data-acc="q-quitar">${ic("quitar")}Quitar</button>`}${cerrar}<button class="b ok" data-acc="q-guardar">${ic("guardar")}Guardar</button></div>`);
}
function pedirArchivo(aceptar, seguir) {
  const i = Object.assign(document.createElement("input"), { type: "file", accept: aceptar });
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    if (f.size > 3e6) return avisar("✖ El archivo es demasiado grande (máximo 3 MB).");
    seguir(await f.text(), f.name);
  };
  i.click();
}

// ---------- NanoVNA ----------
const NV = { texto: "", nombre: "", mhz: "", largo: "", pieza: -1 };
function pantallaMedir() {
  const a = armados()[A.sel], piezas = A.guia?.piezas ?? [];
  // se ajusta el elemento excitado, no el reflector
  if (NV.pieza < 0 || NV.pieza >= piezas.length) NV.pieza = Math.max(0, piezas.findIndex(([n]) => /excitad|radiad|irradia|activo|dipolo/i.test(n)));
  NV.largo ||= piezas.length ? String(Math.round(piezas[NV.pieza][2])) : "";
  NV.mhz ||= String((A.guia?.centro) ?? 145.5);
  $("#botones").innerHTML = bt("n-abrir", "archivo", "Abrir medición .s1p", "pri") + bt("n-volver", "volver", "Volver a los pasos", "ver");
  $("#cuerpo").innerHTML = tarjeta(`<h2 style="margin-top:0">Medir y ajustar · ${esc(a.nombre)}</h2><div id="ncurva"><p>Medí la antena con el NanoVNA, guardá el archivo <b>.s1p</b> y abrilo acá. Te digo cuánto cortar o alargar.</p></div>`)
    + tarjeta(`<div class="fila">Frecuencia que querés (MHz)<input id="n-mhz" value="${esc(NV.mhz)}" style="width:6rem"></div><div class="fila">Pieza<select id="n-pieza" aria-label="Pieza que vas a cortar" style="max-width:13rem">${piezas.map(([n], i) => `<option value="${i}" ${i === NV.pieza ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div><div class="fila">Largo actual (mm)<input id="n-largo" value="${esc(NV.largo)}" style="width:6rem"></div><p class="sub">Poné el largo que tiene hoy la pieza que vas a cortar.</p><div id="nres"></div>`, "width:22rem");
  $("#pie").textContent = "Medido con tu NanoVNA: cortá de a poco y volvé a medir.";
  if (NV.texto) calcularMedida();
}
async function calcularMedida() {
  NV.mhz = $("#n-mhz").value; NV.largo = $("#n-largo").value;
  let r;
  try { r = await api("lab_medicion", { archivo: NV.texto, mhz: NV.mhz.replace(",", "."), largo: NV.largo.replace(",", ".") }); }
  catch (e) { $("#nres").innerHTML = `<p class="error">✖ ${esc(e.message)}</p>`; return; }
  const cambio = r.largo - r.nuevo;
  $("#ncurva").innerHTML = `<p class="sub">Medición: ${esc(NV.nombre)}</p>${grafico(r.puntos.map(([f, roe]) => ({ f, roe })), "roe", { min: 1, max: 5, marca: r.quiero, etiqueta: "ROE", alto: 330, ancho: 800 })}`;
  $("#nres").innerHTML = `${r.aviso ? `<p class="aviso">${esc(r.aviso)}</p>` : ""}<p class="grande"><b>${Math.abs(cambio) < 1 ? "No toques nada" : `${cambio > 0 ? "Cortá" : "Alargá"} ${dec(Math.abs(cambio), 0)} mm`}</b></p><p>Largo nuevo: <b>${dec(r.nuevo, 0)} mm</b></p><p class="sub">Cortá de a poco: se puede sacar, no agregar.</p>
    <h2>Medido</h2><p>Resuena en ${dec(r.fmin, 3)} MHz (ROE ${dec(r.roe_min)})</p><p>En ${dec(r.quiero, 3)} MHz: ROE ${dec(r.roe)} · ${dec(r.r, 0)} ${r.x < 0 ? "−" : "+"} j${dec(Math.abs(r.x), 0)} Ω</p>`;
}

// ---------- fichas ----------
const FI = { sel: null };
const fichables = () => E.datos.catalogo.filter((a) => a.modelo);
async function pantallaFicha() {
  const lista = fichables(), a = lista.find((x) => x.modelo === FI.sel) ?? lista[0];
  FI.sel = a.modelo;
  $("#botones").innerHTML = bt("imprimir", "imprimir", "Imprimir o guardar PDF", "pri") + bt("f-armar", "armar", "Armar esta antena", "ok") + bt("f-simular", "cubo", "Simular") + bt("f-volver", "volver", "Volver al catálogo", "ver");
  $("#cuerpo").innerHTML = tarjeta(`<h2 style="margin-top:0">Fichas</h2>${lista.map((x) => `<button class="hijo" data-ficha="${x.modelo}" aria-current="${x.modelo === a.modelo}">${esc(x.nombre)}</button>`).join("")}`, "width:19rem", "flista") + tarjeta("<span class='rueda'></span> Armando la ficha…", "flex:1", "fhoja");
  const m = E.datos.modelos[a.modelo], valores = Object.fromEntries(m.params.map((p) => [p.id, p.valor]));
  let g, r;
  try { [g, r] = await Promise.all([api("guia", { modelo: a.modelo, valores }), api("simular", { modelo: a.modelo, valores, altura: 0 })]); }
  catch (e) { $("#fhoja").innerHTML = `<p class="error">✖ ${esc(e.message)}</p>`; return; }
  if (FI.sel !== a.modelo || !$("#fhoja")) return;
  const plano = g.pasos.find((p) => p.dibujo.tipo === "plano"), materiales = g.pasos[0].dibujo.lista;
  $("#fhoja").innerHTML = `<h2 style="margin-top:0">${esc(a.nombre)}</h2><p class="sub">${esc(a.tipo)} · ${esc(a.bandas)} · diseño: ${esc(m.autor)}</p>
    <div style="display:flex;gap:16px;flex-wrap:wrap"><div style="flex:1;min-width:20rem">${plano ? dibujo(plano) : ""}${tabla(["Pieza", "Cantidad", "Largo"], g.piezas.map(([n, c, l]) => [esc(n), c, mmt(l)]))}</div>
    <div style="width:22rem"><h2 style="margin-top:0">Datos</h2>${tabla(["Banda", "ROE", "Ganancia"], r.mia.bandas.map((b) => [esc(b.nombre), m.sin_roe ? "—" : dec(b.roe), `${dec(b.ganancia, 1)} dBi`]))}
    <h2>Materiales</h2><ul style="padding-left:20px">${materiales.map(([, n, c]) => `<li>${esc(n)}: ${esc(c)}</li>`).join("")}</ul>${m.nota ? `<p class="sub">${esc(m.nota)}</p>` : ""}${m.sin_roe ? `<p class="sub">Sin ROE: ${esc(m.sin_roe)}.</p>` : ""}</div></div>`;
}

function eventosCuaderno() {
  Object.assign(ACC, {
    "q-nuevo": () => fichaContacto(),
    "q-guardar": async () => {
      const contacto = Object.fromEntries(["fecha", "hora", "senal", "banda", "mhz", "modo", "rst_env", "rst_rec", "nota"].map((k) => [k, $("#q-" + k).value]));
      try { CU.contactos = (await api("cuaderno_guardar", { contacto, indice: CU.sel })).contactos; $("#dlg").close(); CU.sel = null; filasCuaderno(); avisar("✔ Contacto guardado"); }
      catch (e) { $("#err").textContent = e.message; $("#err").hidden = false; }
    },
    "q-quitar": () => dialogo(`<h2>Quitar el contacto con ${esc(CU.contactos[CU.sel].senal)}</h2><p>No se puede deshacer.</p><div class="acc">${cerrar}<button class="b ro" data-acc="q-quitar-si">${ic("quitar")}Quitar</button></div>`),
    "q-quitar-si": async () => { CU.contactos = (await api("cuaderno_quitar", { indice: CU.sel })).contactos; CU.sel = null; $("#dlg").close(); filasCuaderno(); },
    "q-exportar": async () => CU.contactos.length ? bajar("cuaderno-antenero.adi", (await api("cuaderno_adif")).texto) : avisar("Todavía no hay contactos para exportar."),
    "q-importar": () => pedirArchivo(".adi,.adif", async (texto) => {
      try { const r = await api("cuaderno_importar", { archivo: texto }); CU.contactos = r.contactos; filasCuaderno(); avisar(`✔ Sumados ${r.sumados} · repetidos ${r.repetidos}${r.malos ? ` · con errores ${r.malos}` : ""}`); }
      catch (e) { avisar("✖ " + e.message); }
    }),
    "n-medir": () => { E.medir = true; NV.texto = ""; NV.largo = ""; NV.mhz = ""; NV.pieza = -1; pantallaMedir(); },
    "n-volver": () => { E.medir = false; pintar(); },
    "n-abrir": () => pedirArchivo(".s1p", (texto, nombre) => { NV.texto = texto; NV.nombre = nombre; calcularMedida(); }),
    "f-abrir": () => { FI.sel = E.elegida?.modelo ?? FI.sel; E.ficha = true; E.solapa = "antenas"; pintar(); },
    "f-volver": () => { E.ficha = false; pintar(); },
    "f-simular": () => { E.ficha = false; elegirModelo(FI.sel); },
    "f-armar": () => { E.ficha = false; elegirModelo(FI.sel); armarEsta(); },
  });
  document.addEventListener("input", (e) => { if (e.target.id === "qbuscar") { CU.buscar = e.target.value; filasCuaderno(); } });
  document.addEventListener("change", (e) => {
    if (e.target.id === "n-pieza") { NV.pieza = Number(e.target.value); $("#n-largo").value = Math.round(A.guia.piezas[NV.pieza][2]); if (NV.texto) calcularMedida(); }
  });
  document.addEventListener("change", (e) => { if ((e.target.id === "n-mhz" || e.target.id === "n-largo") && NV.texto) calcularMedida(); });
  document.addEventListener("dblclick", (e) => { const f = e.target.closest("tr[data-q]"); if (f) fichaContacto(Number(f.dataset.q)); });
  document.addEventListener("click", (e) => {
    const f = e.target.closest("tr[data-q]"); if (f) { CU.sel = Number(f.dataset.q); document.querySelectorAll("tr[data-q]").forEach((x) => x.classList.toggle("sel", x === f)); }
    const h = e.target.closest("button[data-ficha]"); if (h) { FI.sel = h.dataset.ficha; const y = $("#flista").scrollTop; pantallaFicha().then(() => {}); $("#flista").scrollTop = y; }
  });
  document.addEventListener("keydown", (e) => { const f = e.target.closest?.("tr[data-q]"); if (f && e.key === "Enter") { e.preventDefault(); fichaContacto(Number(f.dataset.q)); } });
}

function menuCuaderno(e) {
  const f = e.target.closest("tr[data-q]");
  if (f) { CU.sel = Number(f.dataset.q); document.querySelectorAll("tr[data-q]").forEach((x) => x.classList.toggle("sel", x === f)); }
  const i = f ? CU.sel : null;
  return [["mas", "Nuevo contacto", "", () => fichaContacto()], ["editar", "Editar", "Enter", () => fichaContacto(i), i === null], "-", ["quitar", "Quitar", "", () => { CU.sel = i; ACC["q-quitar"](); }, i === null, true]];
}

// Hoja para imprimir del Laboratorio, el Cuaderno y las fichas
function hojaExtra() {
  const titulo = (t) => `<h1>${esc(t)}</h1><p>Antenero ${meta("version")} · ${new Date().toLocaleDateString("es-AR")}</p>`;
  if (E.solapa === "cuaderno") return titulo("Cuaderno de estación") + $("#qfilas").closest("table").outerHTML.replace(/ tabindex="0"| class="[^"]*"/g, "");
  if (E.solapa === "antenas" && E.ficha) return titulo("Ficha de antena") + $("#fhoja").innerHTML;
  if (E.solapa !== "lab") return null;
  if (LB.vista === "caja") return CJ.eq ? hojaCaja() : null;
  const c = CIR(), t = V3.placa;
  const lista = () => tabla(["Id", "Componente", "Valor"], c.partes.filter((p) => tipo(p).patillas.length).map((p) => [p.id, esc(tipo(p).nombre), esc(valorVisible(p))]));
  if (["placa", "3d", "armado", "fabricar"].includes(LB.vista) && t) {
    const planos = `<h2>Cobre, tamaño real (imprimí al 100 %, sin ajustar a la página, sin espejar)</h2>${plano2d(t, c, { soloCobre: true, mm: true })}<h2>Componentes (vista de arriba)</h2>${plano2d(t, c, { mm: true })}${lista()}`;
    const guia = LB.vista === "armado" ? `<h2>Paso a paso</h2>${pasosArmado(t, c).map((p, i) => `<section><h2>☐ Paso ${i + 1}: ${esc(p.titulo)}</h2><div class="dibujolab">${p.dibujo()}</div><ul class="textos">${p.textos.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`).join("")}` : "";
    return titulo(c.nombre) + planos + (LB.vista === "3d" ? `<h2>En 3D</h2>${escena(t, c, { alto: 380 })}` : "") + guia;
  }
  if (LB.vista === "circuito") { const [x, y, w, h] = marco(c); return titulo(c.nombre) + `<svg viewBox="${x} ${y} ${w} ${h}" style="width:100%">${esquema(c, false)}</svg>${$("#lresultado").innerHTML}${lista()}`; }
  return titulo("Laboratorio") + $("#lzona").innerHTML.replace(/<input [^>]*value="([^"]*)"[^>]*>/g, "<b>$1</b>").replace(/<button[\s\S]*?<\/button>/g, "");
}
