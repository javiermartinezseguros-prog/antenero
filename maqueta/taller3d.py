"""Maquetas de «Mi equipo en 3D»: la app real con las pantallas nuevas puestas solo en la imagen. Uso: .venv/bin/python maqueta/taller3d.py"""
import os
import sys
import tempfile
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
datos = tempfile.TemporaryDirectory()
os.environ["ANTENERO_DATOS"] = datos.name
import motor  # noqa: E402
from api import Api  # noqa: E402
from servidor import Servidor  # noqa: E402

JS = r"""
(pantalla) => {
const $=s=>document.querySelector(s);
const b=(t,c='')=>`<button class="b ${c}">${t}</button>`;
const card=(h,st='flex:1')=>`<div class="card" style="${st}">${h}</div>`;
const fila=(a,v)=>`<div class="fila"><span>${a}</span><b>${v}</b></div>`;
const menu=(act)=>`<div class="card" style="width:14.5rem">${['Circuitos','Placas','Bobinas y toroides','Instrumentos'].map(g=>`<div class="grupo"><button class="tit">▸ ${g}</button></div>`).join('')}
 <div class="grupo"><button class="tit">▾ Mi equipo</button>${['Armar en 3D','Probar el equipo','Revisar y fabricar','Transmitir','Recibir'].map(x=>`<button class="hijo" aria-current="${x==act}">${x}</button>`).join('')}</div>
 <div class="grupo"><button class="tit">▸ Mis componentes</button></div></div>`;
const poner=(botones,cuerpo,act,pie)=>{$('#botones').innerHTML=botones;$('#cuerpo').innerHTML=menu(act)+cuerpo;$('#pie').textContent=pie;$('#trabajo').textContent='Maqueta · datos de ejemplo';};

// ---- la caja y los módulos en 3D ----
const MODS=[
 {n:'Batería 12 V',x:6,y:8,w:40,d:30,col:'#2b2b2b',bat:true},
 {n:'Oscilador 7,030',x:52,y:8,w:38,d:30,p:[['cristal','7,030',12,10],['tran','2N2222',28,13],['cap','100p',12,23],['res','10k',27,24]]},
 {n:'Excitador',x:96,y:8,w:34,d:30,p:[['tran','2N2219',12,12],['tor','1u',23,18],['res','470',12,24]]},
 {n:'Final 1 W',x:96,y:46,w:34,d:30,p:[['tran','BD139',17,10],['trafo','4:1',12,21],['cap','100n',28,22]]},
 {n:'Filtro 40 m',x:48,y:46,w:42,d:30,p:[['tor','1u3',11,12],['tor','1u3',31,12],['cap','470p',6,23],['cap','820p',21,23],['cap','470p',36,23]]},
];
const SUELTOS={antena:[6,58],llave:[44,104],perilla:[88,104],led:[122,104]};
function equipo(alto,opts={}){
 const P=proyectar(-18,48), W=140,H=96, mover=([x,y,z])=>[x-W/2,y-H/2,z], k=opts.k??4.1;
 const xy=q=>{const p=P(mover(q));return `${(p[0]*k).toFixed(1)},${(p[1]*k).toFixed(1)}`;};
 const pol=(l,f,s='#0006',e='')=>`<polygon points="${l.map(xy).join(' ')}" fill="${f}" stroke="${s}" ${e}/>`;
 let s=pol([[0,0,0],[W,0,0],[W,H,0],[0,H,0]],'#aeb4bd');
 s+=pol([[0,0,0],[W,0,0],[W,0,26],[0,0,26]],'#8b929c')+pol([[0,0,0],[0,H,0],[0,H,26],[0,0,26]],'#99a0aa')+pol([[W,0,0],[W,H,0],[W,H,26],[W,0,26]],'#99a0aa66');
 const nombres=[];
 for(const m of [...MODS].sort((a,c)=>a.y-c.y)){
  if(opts.falta===m.n){s+=pol([[m.x,m.y,1],[m.x+m.w,m.y,1],[m.x+m.w,m.y+m.d,1],[m.x,m.y+m.d,1]],'#fff5','#0b62d6','stroke-width="3" stroke-dasharray="8 5"');continue;}
  if(m.bat){s+=formas([{k:'caja',x:m.x,y:m.y,z:1,w:m.w,d:m.d,h:16,col:'#33363d'},{k:'texto',x:m.x+m.w/2,y:m.y+m.d/2,z:20,txt:'12 V · 2,2 Ah'}],mover,P,k).sort((a,c)=>a[0]-c[0]).map(a=>a[1]).join('');}
  else{s+=pol([[m.x,m.y,4],[m.x+m.w,m.y,4],[m.x+m.w,m.y+m.d,4],[m.x,m.y+m.d,4]],'#137245',opts.sel===m.n?'#ffd23f':'#0008',opts.sel===m.n?'stroke-width="5"':'');
   const t=[];for(const [tp,v,a,c] of m.p)t.push(...formas(pieza({tipo:tp,valor:v,id:''}).filter(q=>q.k!=='texto'),q=>mover([q[0]+m.x+a,q[1]+m.y+c,q[2]+4]),P,k));
   s+=t.sort((a,c)=>a[0]-c[0]).map(a=>a[1]).join('');}
  nombres.push([m.n,P(mover([m.x+m.w/2,m.y+m.d+3,4]))]);
 }
 const cable=(a,c,col,z=20)=>`<path d="M${xy(a)}Q${xy([(a[0]+c[0])/2,(a[1]+c[1])/2,z])} ${xy(c)}" fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round"/>`;
 s+=cable([44,20,17],[54,20,5],'#d32f2f')+cable([30,38,17],[100,70,5],'#d32f2f',34)+cable([86,22,6],[100,22,6],'#f57c00')+cable([114,36,6],[112,48,6],'#f57c00')+cable([98,62,6],[88,62,6],'#f57c00')+cable([50,62,6],[4,62,12],'#f57c00')+cable([58,38,5],[46,96,14],'#1565c0',30);
 // conectores y mandos
 s+=formas(pieza({tipo:'salida',valor:'',haciaDerecha:false}),q=>mover([q[0]+4,q[1]+62,q[2]+9]),P,k).sort((a,c)=>a[0]-c[0]).map(a=>a[1]).join('');
 s+=pol([[0,H,0],[W,H,0],[W,H,20],[0,H,20]],'#5c6470e0');
 const frente=[...formas([{k:'prisma',col:'#1b1d22',base:Array.from({length:18},(_,i)=>[46+6*Math.cos(i*Math.PI/9),H+1+3*Math.sin(i*Math.PI/9)]),z:6,h:8},{k:'prisma',col:'#1b1d22',base:Array.from({length:18},(_,i)=>[90+8*Math.cos(i*Math.PI/9),H+1+3*Math.sin(i*Math.PI/9)]),z:4,h:12},{k:'prisma',col:opts.on?'#4cff6a':'#2f6b3a',base:Array.from({length:12},(_,i)=>[124+3*Math.cos(i*Math.PI/6),H+1+1.6*Math.sin(i*Math.PI/6)]),z:9,h:5}],mover,P,k)].sort((a,c)=>a[0]-c[0]).map(a=>a[1]).join('');
 s+=frente;
 for(const [n,x] of [['Llave',46],['Encendido',90],['Luz',124]]){const q=P(mover([x,H+6,0]));s+=`<text x="${q[0]*k}" y="${q[1]*k+16}" text-anchor="middle" style="font-size:14px;fill:var(--t)">${n}</text>`;}
 const et=(n,q,extra='')=>{const w=n.length*7.4+14;return `<g transform="translate(${q[0]*k} ${q[1]*k})"><rect x="${-w/2}" y="-11" width="${w}" height="22" rx="6" fill="var(--p)" stroke="var(--a)" stroke-width="1.5"/><text text-anchor="middle" y="5" style="font-size:13px;fill:var(--t)">${n}</text></g>`;};
 s+=nombres.map(([n,q])=>et(opts.medidas?.[n]?`${n}  ▸ ${opts.medidas[n]}`:n,q)).join('')+et('Antena',P(mover([2,74,16])));
 return `<svg viewBox="-330 -215 660 ${opts.vh??450}" style="width:100%;height:${alto}px">${s}</svg>`;
}
const mini=(lista)=>{const P=proyectar(-25,35),k=2.6;return `<svg class="mini" viewBox="-30 -30 60 42">${lista.map(([tp,v,x])=>formas(pieza({tipo:tp,valor:v,id:''}).filter(q=>q.k!=='texto'),q=>[q[0]+x,q[1],q[2]],P,k).map(a=>a[1]).join('')).join('')}</svg>`;};
const bandeja=()=>`<h2 style="margin-top:0">Cajón de módulos</h2><input type="search" placeholder="Buscar módulo…" style="width:100%">
 <div style="margin:5px 0">${['Todos','RF','Audio','Energía','Caja y mandos','Míos'].map((x,i)=>`<button class="chip" aria-pressed="${!i}">${x}</button>`).join('')}</div>
 ${[['Oscilador','tran','2N2222'],['Amplificador','trafo','4:1'],['Filtro','tor','1u'],['Mezclador','ci8','NE612'],['Audio','ci8','LM386'],['Fuente / batería','elec','100u']].map(([n,t,v])=>`<button class="pz" style="padding:0 6px">${mini([[t,v,0]])}<span>${n}</span></button>`).join('')}
 <button class="b ok" style="width:100%;margin-top:6px">＋ Módulo nuevo, mío</button>`;

if(pantalla==='inicio'){
 const tarj=(t,d,m,act)=>`<div class="card" style="width:12.6rem;text-align:center;${act?'border:3px solid var(--a)':''}">${mini(m).replace('class="mini"','style="width:100%;height:4.6rem"')}<h2 style="margin:4px 0">${t}</h2><p class="sub">${d}</p></div>`;
 poner(b('＋ Empezar en blanco','pri')+b('Abrir mi equipo','ok'),card(`<h2 style="margin-top:0">¿Qué querés armar?</h2><p>Empezá en blanco o partí de un ejemplo y cambialo como quieras.</p>
  <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:12px">${tarj('En blanco','Una caja vacía y el cajón de módulos.',[['salida','',0]],false)+tarj('Transmisor CW 40 m','1 W, a cristal. El más simple.',[['cristal','7,030',-6],['tran','',7]],true)+tarj('Receptor 40 m','Conversión directa, con parlante.',[['ci8','NE612',0]],false)+tarj('Transceptor QRP','Transmite y recibe.',[['tor','1u',-6],['ci8','',7]],false)+tarj('Amplificador para handy','2 m, con filtro.',[['trafo','4:1',0]],false)+tarj('Medidor de ROE','Accesorio de prueba.',[['diodo','',-5],['pot','',6]],false)+tarj('Fuente 12 V','Para el banco.',[['elec','1000u',-5],['ci8','',6]],false)}</div>`),'Armar en 3D','Simulación: ayuda a encontrar errores antes de fabricar; el equipo se comprueba midiendo.');
}
if(pantalla==='armar'){
 poner(b('▷ Probar el equipo','pri')+b('Guardar','ok')+b('Girar (R)','editar')+b('Imprimir'),
  card(`<div class="fila" style="margin-top:0;justify-content:flex-start;gap:10px"><h2 style="margin:0">Transmisor CW 40 m</h2><span class="chip" aria-pressed="true">Caja abierta</span><span class="chip">Frente</span><span class="chip">Vista de arriba</span></div><p class="sub">Arrastrá módulos a la caja · unilos tocando un borne y después otro · doble clic en un módulo para abrirlo</p>${equipo(440,{sel:'Filtro 40 m'})}
  <p><span style="color:#d32f2f">━</span> alimentación &nbsp; <span style="color:#f57c00">━</span> radiofrecuencia &nbsp; <span style="color:#1565c0">━</span> manipulación</p>`)+
  card(bandeja()+`<div class="marco"><b>Filtro 40 m</b> (elegido)<br>Pasa hasta 7,3 MHz<br><button class="b editar" style="margin-top:4px">Abrir y cambiar componentes</button></div>`,'width:20rem'),'Armar en 3D','Los cables de radiofrecuencia largos cambian el resultado: la app avisa, no lo calcula.');
}
if(pantalla==='probar'){
 const onda=(f,amp,col)=>`<svg viewBox="0 0 280 74" style="width:100%;background:#0b1220;border-radius:6px"><path d="${Array.from({length:281},(_,x)=>`${x?'L':'M'}${x} ${37-amp*Math.sin(x/f)}`).join('')}" fill="none" stroke="${col}" stroke-width="2.5"/></svg>`;
 poner(b('■ Apagar','ro')+b('Manipular (barra espaciadora)','pri')+b('Guardar informe','ok')+b('Volver a armar','ver'),
  card(`<div class="fila" style="margin-top:0"><h2 style="margin:0">Probando · transmitiendo</h2><b style="color:#1e8449">● Encendido</b></div><p class="sub">Tocá un punto del equipo para conectar ahí el osciloscopio</p>${equipo(400,{on:true,sel:'Final 1 W',medidas:{'Oscilador 7,030':'12 mW','Excitador':'150 mW','Final 1 W':'1,1 W','Filtro 40 m':'1,0 W'}})}
  <p class="aviso">⚠ El transistor final disipa 1,4 W: ponele disipador o se va a recalentar.</p>`)+
  card(`<h2 style="margin-top:0">Instrumentos</h2><p>Osciloscopio · salida del final</p>${onda(9,27,'#35e0ff')}
  <p>En la antena</p>${onda(9,31,'#f5d90a')}${fila('Potencia en la antena','1,0 W')}${fila('Frecuencia','7,030 MHz')}${fila('2.º armónico','−46 dBc ✔')}${fila('3.er armónico','−61 dBc ✔')}${fila('Consumo','210 mA')}${fila('Batería dura','unas 9 h')}`,'width:20rem'),'Probar el equipo','Valores de una simulación: comprobalos midiendo el equipo fabricado.');
}
if(pantalla==='modulo'){
 const t=(x,y,s,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" style="font-size:15px;fill:var(--t)">${s}</text>`,l=d=>`<path d="${d}" fill="none" stroke="var(--t)" stroke-width="2.5"/>`;
 let e=l('M40 190H150M164 190H230M230 190V60M230 190V250M230 190H292M292 160V220M292 175L340 145V110M292 205L340 235V280M340 110V92M340 40V20M340 20H230V60M340 110H430M444 110H560M340 280H230M230 250V280M340 280V310M150 172V208M164 172V208M430 92V128M444 92V128M322 300H358M328 308H352M334 316H346');
 e+=`<circle cx="312" cy="190" r="48" fill="none" stroke="var(--t)" stroke-width="2.5"/>`+l('M326 217L338 232L322 232')+[[220,60],[220,200],[330,40]].map(([x,y])=>`<rect x="${x}" y="${y}" width="20" height="52" fill="var(--p)" stroke="var(--t)" stroke-width="2.5"/>`).join('');
 e+=t(157,160,'C1 100 nF')+t(205,92,'R1 10k','end')+t(205,232,'R2 2k2','end')+t(318,72,'L1 22 µH','end')+t(375,195,'Q1 BD139','start')+t(437,148,'C2 100 nF')+t(375,260,'emisor a masa','start')+t(40,175,'entra','start')+t(560,95,'sale','end')+t(230,14,'+12 V');
 poner(b('▷ Probar este módulo','pri')+b('Usar en mi equipo','ok')+b('Guardar como módulo mío')+b('Volver al equipo','ver'),
  card(`<h2 style="margin-top:0">Módulo «Final 1 W» por dentro</h2><p class="sub">Cambiá valores o componentes, igual que en Mi circuito. Acá sí se simulan transistores e integrados.</p><svg viewBox="0 0 600 330" style="width:100%;height:250px">${e}</svg>
  <div style="display:flex;gap:12px"><div style="flex:1"><p>Entrada (150 mW)</p><svg viewBox="0 0 300 80" style="width:100%;background:#0b1220"><path d="${Array.from({length:301},(_,x)=>`${x?'L':'M'}${x} ${40-13*Math.sin(x/9)}`).join('')}" fill="none" stroke="#f5d90a" stroke-width="2.5"/></svg></div><div style="flex:1"><p>Salida (1,1 W) · se ve algo recortada</p><svg viewBox="0 0 300 80" style="width:100%;background:#0b1220"><path d="${Array.from({length:301},(_,x)=>`${x?'L':'M'}${x} ${40-Math.max(-30,Math.min(30,37*Math.sin(x/9+3.1)))}`).join('')}" fill="none" stroke="#35e0ff" stroke-width="2.5"/></svg></div></div>`)+
  card(`<h2 style="margin-top:0">Q1 · Transistor</h2><div class="fila">Modelo<select><option>BD139</option></select></div><p class="sub">También 2N2222, 2N2219, 2N3904, BS170…</p><h2>Funcionamiento</h2>${fila('Ganancia','8,7 dB')}${fila('Potencia de salida','1,1 W')}${fila('Corriente','165 mA')}${fila('Calor en Q1','1,4 W ⚠')}${fila('Rendimiento','56 %')}`,'width:19rem'),'Armar en 3D','Los modelos de transistores son aproximados, sobre todo en VHF y UHF.');
}
if(pantalla==='revisar'){
 const r=(ok,t,d)=>`<tr><td style="font-size:1.3rem">${ok?'✅':'⚠️'}</td><td><b>${t}</b><br><span class="sub">${d}</span></td></tr>`;
 poner(b('Guardar todo para fabricar (.zip)','pri')+b('Imprimir plantillas 1:1','ok')+b('Imprimir guía de armado')+b('Volver a armar','ver'),
  card(`<h2 style="margin-top:0">¿Está listo para fabricar?</h2><table><tbody>${r(1,'Conexiones','Ningún borne quedó suelto.')+r(1,'Todo entra en la caja','140 × 96 × 45 mm; nada se choca.')+r(1,'Armónicos','El peor está 46 dB abajo.')+r(1,'Batería','210 mA: unas 9 horas.')+r(0,'Calor','Q1 necesita disipador de por lo menos 20 °C/W.')+r(0,'Antena','Probalo siempre con carga de 50 Ω o antena conectada.')}</tbody></table>
  <h2>Cuando lo fabriques, medí esto</h2><ul><li>Potencia en la antena: esperado 1,0 W</li><li>Frecuencia: 7,030 MHz</li><li>Consumo al transmitir: 210 mA</li></ul>`)+
  card(`<h2 style="margin-top:0">Lo que te llevás</h2>${['Lista de materiales (38 piezas)','Placas de cada módulo (Gerber y 1:1)','Plantilla para perforar la caja','Plano de cableado','Guía de armado paso a paso'].map(x=>fila(x,'✔')).join('')}
  <h2>Falta comprar</h2><p>Según «Lo que tengo»: BD139, cristal 7,030 MHz, 2 toroides T37-2.</p>`,'width:23rem'),'Revisar y fabricar','Antenero no envía ni compra nada: los archivos quedan en tu computadora.');
}
}
"""
NOMBRES = ["inicio", "armar", "probar", "modulo", "revisar"]
destino = RAIZ / "maqueta" / "lab"
s = Servidor(Api(), motor.RAIZ / "web")
threading.Thread(target=s.serve_forever, daemon=True).start()
errores = []
with sync_playwright() as pw:
    nav = pw.chromium.launch(channel="chrome")
    for tema in ("claro", "oscuro"):
        p = nav.new_page(viewport={"width": 1366, "height": 768}, bypass_csp=True)
        p.on("pageerror", lambda e: errores.append(str(e)))
        p.goto(s.url)
        p.wait_for_selector("#filas tr")
        p.click("[data-solapa=lab]")
        p.wait_for_selector("#esq")
        p.evaluate(f"document.documentElement.classList.toggle('oscuro', {str(tema == 'oscuro').lower()})")
        for i, nombre in enumerate(NOMBRES, 1):
            p.evaluate(JS, nombre)
            p.wait_for_timeout(300)
            p.screenshot(path=destino / f"e{i}-{nombre}-{tema}.png")
        p.close()
    nav.close()
s.shutdown()
ims = [Image.open(destino / f"e{i}-{n}-claro.png").convert("RGB") for i, n in enumerate(NOMBRES, 1)]
ims[0].save(destino / "Antenero-equipo-3D-maquetas.pdf", save_all=True, append_images=ims[1:], resolution=130)
print(errores or "sin errores")
