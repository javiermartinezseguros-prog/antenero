"""Maquetas del Laboratorio: la app real con las pantallas nuevas puestas solo en la imagen. Uso: .venv/bin/python maqueta/lab.py"""
import os
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
datos = tempfile.TemporaryDirectory()
os.environ["ANTENERO_DATOS"] = datos.name
import antenas  # noqa: E402
import motor  # noqa: E402
from api import Api  # noqa: E402
from servidor import Servidor  # noqa: E402

JS = r"""
(pantalla) => {
const $=s=>document.querySelector(s);
const tabs=$('[data-solapa=antenas]').parentElement;
let t=tabs.querySelector('#tlab'); if(!t){t=tabs.querySelector('[data-solapa=antenas]').cloneNode(true);t.id='tlab';tabs.appendChild(t);}
tabs.querySelectorAll('[data-solapa]').forEach(b=>{b.removeAttribute('aria-current');b.removeAttribute('aria-selected');b.className='';b.style.borderBottom='';b.style.fontWeight=''});
t.innerHTML='<svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 001.3 2h13.4a1.5 1.5 0 001.3-2L14 9V3M7 15h10"/></svg>Laboratorio';
let lg=tabs.querySelector('#tlog'); if(!lg){lg=t.cloneNode(true);lg.id='tlog';tabs.insertBefore(lg,t);lg.lastChild.textContent='Cuaderno';lg.querySelector('svg').innerHTML='<path d="M5 3h13a1 1 0 011 1v16a1 1 0 01-1 1H5zM9 3v18M12 8h4M12 12h4"/>';}
const sim=tabs.querySelector('[data-solapa=simular]'); if(sim)sim.lastChild.textContent='Simular';
const otra={nanovna:'[data-solapa=armar]',ficha:'[data-solapa=antenas]',cuaderno:'#tlog'}[pantalla];if(otra){t.style.borderBottom='';t.style.fontWeight='';t=tabs.querySelector(otra);t.style.borderBottom='3px solid var(--a)';t.style.fontWeight='700';}
t.setAttribute('aria-selected','true');t.setAttribute('aria-current','page');t.style.borderBottom='3px solid var(--a)';t.style.fontWeight='700';
const b=(txt,c='')=>`<button class="b ${c}">${txt}</button>`;
const seg=(l,v)=>`<span style="display:inline-flex;background:var(--c);border-radius:8px;padding:2px">${l.map(x=>`<span style="padding:3px 12px;border-radius:6px;${x==v?'background:var(--a);color:var(--sa);font-weight:700':''}">${x}</span>`).join('')}</span>`;
const fila=(a,v)=>`<div class="fila">${a}<span style="border:2px solid var(--a);border-radius:7px;padding:1px 10px;min-width:6rem;text-align:right">${v}</span></div>`;
const L=(x1,y1,x2,y2,c='var(--t)',w=2.5,e='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${e}/>`;
const T=(x,y,s,a='middle',sz=16,c='var(--t)')=>`<text x="${x}" y="${y}" text-anchor="${a}" style="font-size:${sz}px;fill:${c}">${s}</text>`;
// respuesta real del filtro (cuadripolos en cascada, 50 ohm)
const resp=f=>{const w=2*Math.PI*f*1e6;let A=[1,0],B=[0,0],C=[0,0],D=[1,0];const m=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],s=(a,b)=>[a[0]+b[0],a[1]+b[1]];
 for(const [k,v] of [['C',22e-12],['L',68e-9],['C',39e-12],['L',68e-9],['C',22e-12]]){if(k=='C'){const y=[0,w*v];A=s(A,m(B,y));C=s(C,m(D,y));}else{const z=[0,w*v];B=s(B,m(A,z));D=s(D,m(C,z));}}
 const d=s(s(A,[B[0]/50,B[1]/50]),s([C[0]*50,C[1]*50],D));return 20*Math.log10(2/Math.hypot(...d));};
const curva=(W,H)=>{const X=f=>60+(f-20)/(500-20)*(W-80),Y=d=>20+(-d)/70*(H-60);let s='';
 for(let d=0;d>=-70;d-=10)s+=L(60,Y(d),W-20,Y(d),'var(--l)',1)+T(52,Y(d)+5,d,'end',14,'var(--s)');
 for(let f=100;f<=500;f+=100)s+=L(X(f),20,X(f),H-40,'var(--l)',1)+T(X(f),H-20,f,'middle',14,'var(--s)');
 let p='';for(let f=20;f<=500;f+=2)p+=(p?'L':'M')+X(f)+' '+Y(Math.max(-70,resp(f)));
 s+=`<path d="${p}" fill="none" stroke="var(--a)" stroke-width="3.5"/>`;
 for(const [f,n] of [[146,'2 m'],[292,'2.º armónico'],[438,'3.er armónico']]){const d=resp(f);s+=L(X(f),20,X(f),H-40,'var(--er)',1.5,'stroke-dasharray="5 4"')+`<circle cx="${X(f)}" cy="${Y(d)}" r="6" fill="var(--er)"/>`+T(X(f)+(f>400?-8:8),Y(d)+(f<200?24:-8),`${n}: ${(Math.round(d*10)/10+0).toFixed(1).replace('.',',')} dB`,f>400?'end':'start',15);}
 return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${s}${T(W-20,H-4,'MHz','end',14,'var(--s)')}${T(12,14,'dB','start',14,'var(--s)')}</svg>`;};
const esquema=()=>{let s='';const y=50;
 s+=L(60,y,200,y)+L(290,y,450,y)+L(540,y,680,y);
 for(const [x,n] of [[200,'L1 68 nH'],[450,'L2 68 nH']]){let p=`M${x} ${y}`;for(let i=0;i<4;i++)p+=`a11.25 11.25 0 0 1 22.5 0`;s+=`<path d="${p}" fill="none" stroke="var(--t)" stroke-width="2.5"/>`+T(x+45,y-20,n);}
 for(const [x,n] of [[120,'C1 22 pF'],[370,'C2 39 pF'],[620,'C3 22 pF']]){s+=L(x,y,x,95)+L(x-18,95,x+18,95,'var(--t)',4)+L(x-18,107,x+18,107,'var(--t)',4)+L(x,107,x,150)+L(x-14,150,x+14,150)+L(x-8,156,x+8,156)+T(x+26,105,n,'start')+`<circle cx="${x}" cy="${y}" r="4" fill="var(--t)"/>`;}
 for(const [x,n] of [[50,'Entrada'],[690,'Salida']])s+=`<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="var(--a)" stroke-width="3"/><circle cx="${x}" cy="${y}" r="3" fill="var(--a)"/>`+T(x,y+34,n);
 return `<svg viewBox="0 0 750 170" style="width:100%;height:auto">${s}</svg>`;};
// placa: milímetros
const PADS=[[5,15],[12,15],[22,15],[25,15],[28,15],[38,15],[45,15],[12,24],[25,24],[38,24]];
const placa=()=>{const k=13,X=x=>x*k,Y=y=>y*k;let s=`<rect x="0" y="0" width="${X(50)}" height="${Y(30)}" rx="8" fill="#0f5b38"/><rect x="${X(2)}" y="${Y(20)}" width="${X(46)}" height="${Y(8)}" fill="#c8792a"/>`;
 for(const [a,c] of [[[2,15],[13,15]],[[21,15],[29,15]],[[37,15],[48,15]]])s+=L(X(a[0]),Y(a[1]),X(c[0]),Y(c[1]),'#c8792a',k*1.8);
 for(const x of [12,25,38])s+=L(X(x),Y(15),X(x),Y(24),'#fff',2,'stroke-dasharray="4 3"');
 for(const [x,y,n] of [[11,11,'L1'],[27,11,'L2']])s+=`<rect x="${X(x)}" y="${Y(y)}" width="${X(12)}" height="${Y(6.5)}" rx="20" fill="none" stroke="#fff" stroke-width="2"/>`+T(X(x+6),Y(y)-6,n,'middle',18,'#fff');
 for(const [x,n] of [[12,'C1'],[25,'C2'],[38,'C3']])s+=`<circle cx="${X(x)}" cy="${Y(19.5)}" r="${X(2.6)}" fill="none" stroke="#fff" stroke-width="2"/>`+T(X(x+4),Y(20),n,'start',18,'#fff');
 for(const [x,y] of PADS)s+=`<circle cx="${X(x)}" cy="${Y(y)}" r="11" fill="#e8c15a"/><circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="#222"/>`;
 s+=T(X(3),Y(4),'ENTRADA','start',17,'#fff')+T(X(47),Y(4),'SALIDA','end',17,'#fff')+T(X(25),Y(4),'Filtro 2 m','middle',19,'#fff');
 return `<svg viewBox="-20 -34 ${X(50)+40} ${Y(30)+56}" style="width:100%;height:auto;max-height:470px">${L(0,-14,X(50),-14,'var(--s)',1.5)}${T(X(25),-20,'50 mm','middle',15,'var(--s)')}${s}</svg>`;};
const placa3d=()=>{const k=13,a=-28*Math.PI/180,P=(x,y,z=0)=>{const u=x-25,v=y-15,xr=u*Math.cos(a)-v*Math.sin(a),yr=u*Math.sin(a)+v*Math.cos(a);return [430+xr*k,250+yr*k*0.55-z*k*0.85];};
 const pol=(l,f,st='#0006')=>`<polygon points="${l.map(p=>P(...p).join(',')).join(' ')}" fill="${f}" stroke="${st}" stroke-width="1"/>`;
 let s=pol([[0,30,0],[50,30,0],[50,30,-1.6],[0,30,-1.6]],'#b9a45e')+pol([[0,0,0],[0,30,0],[0,30,-1.6],[0,0,-1.6]],'#9c8a4c')+pol([[0,0],[50,0],[50,30],[0,30]],'#137245')+pol([[2,20],[48,20],[48,28],[2,28]],'#c8792a')+[[2,13],[21,29],[37,48]].map(([a,b])=>pol([[a,14],[b,14],[b,16],[a,16]],'#c8792a')).join('');
 const caja=(x,y,w,d,h,c1,c2,c3)=>pol([[x,y+d,0],[x+w,y+d,0],[x+w,y+d,h],[x,y+d,h]],c2)+pol([[x,y,0],[x,y+d,0],[x,y+d,h],[x,y,h]],c3)+pol([[x,y,h],[x+w,y,h],[x+w,y+d,h],[x,y+d,h]],c1);
 const bob=x=>{let r='';for(let i=0;i<4;i++){const [ax,ay]=P(x+i*3.3,15,0),[bx,by]=P(x+i*3.3,15,6.5);r+=`<ellipse cx="${(ax+bx)/2}" cy="${(ay+by)/2}" rx="11" ry="${(ay-by)/2+4}" fill="none" stroke="#e08a3c" stroke-width="5"/>`;}return r;};
 const cer=x=>{const [cx,cy]=P(x,20,4.5);let r='';for(const y of [16,24]){const [px,py]=P(x,y,0);r+=L(cx,cy,px,py,'#cfd3da',3);}return r+`<ellipse cx="${cx}" cy="${cy}" rx="27" ry="22" fill="#e0a526" stroke="#7a5600" stroke-width="2"/>`+T(cx,cy+5,x==25?'390':'220','middle',14,'#222');};
 const sma=x=>caja(x,11.5,6,7,7,'#e8c767','#c9a23e','#a9852f')+(()=>{const [cx,cy]=P(x+(x<25?0:6),15,4);return `<circle cx="${cx}" cy="${cy}" r="17" fill="#d9b24a" stroke="#6b5416" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="5" fill="#fff"/>`;})();
 s+=sma(-1)+bob(12)+bob(28)+cer(12)+sma(45)+cer(38);
 for(const y of [16,24]){const [px,py]=P(25,y,0);s+=`<circle cx="${px}" cy="${py}" r="11" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 3"/>`;}
 const [dx,dy]=P(25,20,0);s+=`<ellipse cx="${dx}" cy="${dy}" rx="40" ry="24" fill="#fff3" stroke="#fff" stroke-width="3" stroke-dasharray="6 4"/>`;
 const fx=dx+95,fy=dy-150;s+=L(fx-10,fy,fx-22,fy+62,'#cfd3da',4)+L(fx+10,fy,fx+22,fy+62,'#cfd3da',4)+`<ellipse cx="${fx}" cy="${fy}" rx="30" ry="25" fill="#e0a526" stroke="#7a5600" stroke-width="2"/>`+T(fx,fy+5,'390','middle',15,'#222');
 s+=`<path d="M${dx+80} ${dy-95}Q${dx+40} ${dy-80} ${dx+14} ${dy-34}" fill="none" stroke="var(--a)" stroke-width="3" stroke-dasharray="7 5"/><path d="M${dx+8} ${dy-22}l2 -20 14 10z" fill="var(--a)"/>`;
 s+=`<path d="M${fx+18} ${fy+8}l0 34 9 -8 7 15 8 -4 -7 -14 12 -1z" fill="#fff" stroke="#000" stroke-width="2"/>`;
 const et=(x,y,z,t)=>{const [ex,ey]=P(x,y,z);return `<rect x="${ex-22}" y="${ey-17}" width="44" height="24" rx="5" fill="var(--p)" stroke="var(--a)" stroke-width="2"/>`+T(ex,ey+1,t,'middle',15);};
 s+=et(17,15,10,'L1')+et(33,15,10,'L2')+et(12,27,1,'C1')+et(38,27,1,'C3')+et(25,29,0,'C2');
 return `<svg viewBox="0 0 860 480" style="width:100%;height:auto;max-height:490px">${s}</svg>`;};
const num=(v,d=0)=>v.toFixed(d).replace('.',',');
const lista=['Filtro pasabajos 2 m','Filtro pasabajos HF','Filtro pasabanda 2 m','Atenuador 3 / 6 / 10 / 20 dB','Adaptador L de antena','Balun 1:1 y 4:1','Puente medidor de ROE','Carga fantasma 50 Ω'];
const card=(c,st='')=>`<div class="card" style="${st}">${c}</div>`;
const izq=card(`<h2>Circuitos listos</h2>${lista.map((n,i)=>`<div style="padding:5px 8px;border-bottom:1px solid var(--l);${i==0?'background:var(--a);color:var(--sa);border-radius:6px':''}">${n}</div>`).join('')}<p style="margin:12px 0 6px">${b('＋ Empezar en blanco','ok')}</p>`,'width:19rem');
const vistas=v=>`<h2 style="margin-top:0">${{'Circuito':'Filtro pasabajos 2 m','Placa':'Placa · Filtro 2 m','Placa en 3D':'Placa en 3D · Filtro 2 m','Armado':'Armado de la placa · Filtro 2 m','Bobina':'Bobina al aire','Toroide':'Toroide','Transmitir':'Mi equipo · Estación de 2 m','Osciloscopio':'Osciloscopio · Filtro 2 m','Fabricar':'Archivos para fabricar · Filtro 2 m','Componentes':'Mis componentes'}[v]}</h2>`;
let bot,cuerpo;
if(pantalla=='circuito'){bot=b('▷ Probar circuito','pri')+b('＋ Componente','ok')+b('Guardar proyecto')+b('Imprimir');
 cuerpo=card(vistas('Circuito')+esquema()+`<h2 style="margin-top:4px">Prueba: qué señal pasa en cada frecuencia</h2><div style="max-width:640px;margin:auto">${curva(720,330)}</div>`,'flex:1')+card(`<h2>Cambiar valores</h2>${fila('C1','22 pF')}${fila('L1','68 nH')}${fila('C2','39 pF')}${fila('L2','68 nH')}${fila('C3','22 pF')}<h2 style="margin-top:14px">Resultado</h2><p>✔ Deja pasar 2 m: pierde ${(-resp(146)).toFixed(2).replace('.',',')} dB</p><p>✔ Frena el 2.º armónico: ${(-resp(292)).toFixed(0)} dB</p><p class="sub" style="margin-top:10px">L1 y L2: 3 espiras de alambre de 1 mm, 6 mm de diámetro (aprox.).</p>`,'width:17rem');}
if(pantalla=='placa'){bot=b('▷ Revisar placa','pri')+b('Acomodar solo','ok')+b('Guardar proyecto')+b('Imprimir 1:1');
 cuerpo=card(vistas('Placa')+`<p class="sub">Arrastrá un componente para moverlo · R lo gira · clic derecho: menú</p>`+placa(),'flex:1')+card(`<h2>Placa</h2>${fila('Ancho','50 mm')}${fila('Alto','30 mm')}${fila('Caras de cobre','1')}${fila('Ancho de pista','1,8 mm')}<h2 style="margin-top:14px">Revisión</h2><p>✔ Todo conectado</p><p>✔ Sin pistas que se toquen</p><p style="margin-top:14px">${b('Archivos para fabricar','ver')}</p>`,'width:20rem');}
if(pantalla=='3d'){
 const ic=(d)=>`<svg viewBox="0 0 70 44" style="width:4.4rem;height:2.7rem;min-height:0;flex:none">${d}</svg>`;
 const cap=n=>L(28,24,24,43,'#9aa0a8',3)+L(42,24,46,43,'#9aa0a8',3)+`<ellipse cx="35" cy="17" rx="18" ry="15" fill="#e0a526" stroke="#7a5600" stroke-width="2"/>`+T(35,22,n,'middle',12,'#222');
 const bo=[0,1,2,3].map(k=>`<ellipse cx="${17+k*12}" cy="22" rx="6" ry="17" fill="none" stroke="#e08a3c" stroke-width="3.5"/>`).join('');
 const co='<rect x="16" y="8" width="30" height="28" fill="#c9a23e" stroke="#6b5416" stroke-width="2"/><circle cx="52" cy="22" r="11" fill="#d9b24a" stroke="#6b5416" stroke-width="2"/><circle cx="52" cy="22" r="3" fill="#fff"/>';
 const pz=[[cap('220'),'C1 · 22 pF','✔ puesto'],[cap('390'),'C2 · 39 pF','en la mano'],[cap('220'),'C3 · 22 pF','✔ puesto'],[bo,'L1 · 68 nH','✔ puesta'],[bo,'L2 · 68 nH','✔ puesta'],[co,'J1 · SMA','✔ puesto'],[co,'J2 · SMA','✔ puesto']];
 bot=b('Poner todos','pri')+b('Sacar todos','ok')+b('Guardar imagen')+b('Imprimir');
 cuerpo=card(vistas('Placa en 3D')+`<p class="sub">Arrastrá un componente de la bandeja a la placa · arrastrá el fondo para girar</p>`+placa3d(),'flex:1')+card(`<h2>Componentes</h2>${pz.map(x=>`<div style="display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--l);padding:2px 4px;${x[2]=='en la mano'?'background:var(--a);color:var(--sa);border-radius:6px':''}">${ic(x[0])}<span style="flex:1">${x[1]}</span><small>${x[2]}</small></div>`).join('')}<div style="border:2px solid var(--a);border-radius:8px;padding:6px 10px;margin-top:10px"><b>C2 · capacitor cerámico NP0</b><br>Dice <b>390</b> = 39 pF<br>No tiene polaridad</div>`,'width:22rem');}

if(pantalla=='bobina'||pantalla=='toroide'){
 // Wheeler (en pulgadas) para aire; AL publicado del T50-6 = 4,0 nH por espira al cuadrado
 const d=7/25.4,n=3,l=3.3/25.4,aire=d*d*n*n/(18*d+40*l)*1000,et=Math.round(Math.sqrt(1000/4));
 let bob='';for(let i=0;i<3;i++)bob+=`<ellipse cx="${150+i*46}" cy="100" rx="24" ry="66" fill="none" stroke="#e08a3c" stroke-width="13"/>`;
 bob+=L(126,34,60,34,'#e08a3c',13)+L(266,166,330,166,'#e08a3c',13)+L(150,195,242,195,'var(--a)',2)+T(196,218,'largo 3,3 mm','middle',16)+L(360,34,360,166,'var(--a)',2)+T(372,105,'Ø interior 6 mm','start',16);
 let tor=`<circle cx="190" cy="110" r="66" fill="none" stroke="#e5c84a" stroke-width="40"/>`;
 for(let i=0;i<16;i++){const a=(i*19+30)*Math.PI/180,C=Math.cos(a),S=Math.sin(a);tor+=L(190+40*C,110+40*S,190+92*C,110+92*S,'#c8702a',6,'stroke-linecap="round"');}
 tor+=T(190,116,'T50-6','middle',18)+T(330,70,'16 espiras','start',18)+T(330,98,'alambre 0,5 mm','start',16)+T(330,124,'unos 35 cm','start',16);
 bot=b('▷ Calcular','pri')+b('Usar en el circuito','ok')+b('Guardar proyecto')+b('Imprimir');
 const hoja=(t,f,r,dib)=>card(vistas(t)+`<div style="display:flex;gap:24px"><div style="width:21rem">${f}<p style="margin:14px 0;font-size:1.35rem">${r}</p><p class="sub">El resultado es aproximado: estirá o apretá las espiras hasta que mida lo pedido.</p></div><div style="flex:1"><svg viewBox="0 0 500 230" style="width:100%;height:auto">${dib}</svg></div></div>`,'flex:1');
 cuerpo=pantalla=='bobina'?hoja('Bobina',fila('Quiero','68 nH')+fila('Diámetro interior','6 mm')+fila('Alambre','1 mm'),`<b>${n} espiras</b>, estiradas a 3,3 mm (≈ ${num(aire)} nH)`,bob)
  :hoja('Toroide',fila('Quiero','1 µH')+fila('Núcleo','T50-6 (amarillo)')+fila('Alambre','0,5 mm'),`<b>${et} espiras</b> (≈ ${num(et*et*4/1000,2)} µH)`,tor);}
if(pantalla=='armado'){
 const pasos=['Juntá los materiales','Pasá el dibujo al cobre','Atacá y limpiá la placa','Perforá','Bobiná L1 y L2','Soldá los componentes','Probá que no haya cortos','Medí el filtro'];
 let s='';for(let i=0;i<3;i++)s+=`<ellipse cx="${330+i*55}" cy="120" rx="30" ry="70" fill="none" stroke="#e08a3c" stroke-width="16"/>`;
 s+=`<rect x="230" y="98" width="320" height="44" rx="20" fill="#9aa0a855" stroke="var(--t)" stroke-width="2"/>`+T(600,126,'mecha de 6 mm','start',18)+T(385,225,'3 espiras juntas; después estiralas a 3,3 mm','middle',18)+L(302,50,250,20,'var(--a)',2)+T(245,18,'alambre esmaltado de 1 mm','end',18);
 bot=b('✔ Paso hecho','pri')+b('◁ Anterior','ok')+b('Siguiente ▷')+b('Imprimir guía');
 cuerpo=card(vistas('Armado')+`<div style="display:flex;gap:6px;margin-bottom:8px">${pasos.map((x,i)=>`<span style="width:2rem;height:2rem;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid var(--a);${i==4?'background:var(--a);color:var(--sa);font-weight:700':''}">${i<4?'✔':i+1}</span>`).join('')}</div><h2>Paso 5 de 8: Bobiná L1 y L2</h2><svg viewBox="0 0 780 250" style="width:100%;height:auto">${s}</svg><ul style="padding-left:22px;margin-top:14px"><li>Enrollá 3 espiras de alambre sobre el vástago liso de una mecha de 6 mm.</li><li>Sacá la mecha y raspá el esmalte de las dos puntas antes de soldar.</li><li>Hacé dos bobinas iguales.</li></ul>`,'flex:1');}
if(pantalla=='nanovna'){
 const X=f=>70+(f-138)/14*760,Y=r=>300-(r-1)/4*270,f0=142.8,roe=f=>Math.min(5,1.15+((f-f0)/2.1)**2);let g='';
 for(let r=1;r<=5;r++)g+=L(70,Y(r),830,Y(r),'var(--l)',1)+T(60,Y(r)+5,r,'end',15,'var(--s)');
 for(let f=138;f<=152;f+=2)g+=T(X(f),324,f,'middle',15,'var(--s)');
 let q='';for(let f=138;f<=152;f+=.1)q+=(q?'L':'M')+X(f)+' '+Y(roe(f));
 g+=`<path d="${q}" fill="none" stroke="var(--a)" stroke-width="3.5"/>`+L(X(145.5),20,X(145.5),300,'var(--er)',2,'stroke-dasharray="6 4"')+T(X(145.5)+8,36,'lo que querés: 145,5','start',16)+`<circle cx="${X(f0)}" cy="${Y(1.15)}" r="7" fill="var(--er)"/>`+T(X(f0),Y(1.15)-16,'resuena en 142,8','middle',16)+T(830,344,'MHz','end',14,'var(--s)')+T(30,20,'ROE','start',14,'var(--s)');
 const nuevo=494*f0/145.5;
 bot=b('Abrir medición .s1p','pri')+b('Volví a medir','ok')+b('Guardar proyecto')+b('Imprimir');
 cuerpo=card(`<h2>Medir y ajustar · Ground plane 2 m</h2><p class="sub">Medición: ground-plane.s1p (ejemplo)</p><svg viewBox="0 0 860 350" style="width:100%;height:auto">${g}</svg>`,'flex:1')+card(`<h2>Qué hacer</h2><p style="font-size:1.35rem;margin:8px 0"><b>Cortá ${num(494-nuevo)} mm</b> al vertical</p>${fila('Largo actual','494 mm')}${fila('Largo nuevo',num(nuevo)+' mm')}<p style="margin-top:12px">Recortá los 4 radiales en la misma proporción.</p><p>Cortá de a poco: se puede sacar, no agregar.</p><h2 style="margin-top:16px">Medido</h2><p>ROE en 145,5 MHz: ${num(roe(145.5),1)}</p><p>ROE mínima: 1,15</p>`,'width:21rem');}

if(pantalla=='equipo'){
 const bl=[['Handy','5 W','146 MHz'],['Coaxial RG-58','10 m','pierde 1,9 dB'],['Filtro 2 m','de mis circuitos','pierde 0,1 dB'],['Yagi 5 el.','de mis antenas','gana 10,7 dBi']];
 const niv=['37,0 dBm · 5,0 W','35,1 dBm · 3,2 W','35,0 dBm · 3,2 W','45,7 dBm · 37 W'],que=['sale del equipo','llega al filtro','llega a la antena','potencia radiada (PIRE)'];
 let s='';bl.forEach((x,i)=>{const X=8+i*232;s+=`<rect x="${X}" y="30" width="180" height="96" rx="10" fill="var(--p)" stroke="var(--a)" stroke-width="3"/>`+T(X+90,58,x[0],'middle',19)+T(X+90,84,x[1],'middle',16,'var(--s)')+T(X+90,110,x[2],'middle',16)+T(X+90,162,niv[i],'middle',17)+T(X+90,186,que[i],'middle',14,'var(--s)');if(i<3)s+=L(X+180,78,X+232,78,'var(--t)',3)+`<path d="M${X+232} 78l-14 -8v16z" fill="var(--t)"/>`;});
 bot=b('▷ Calcular','pri')+b('＋ Bloque','ok')+b('Guardar proyecto')+b('Imprimir');
 cuerpo=card(vistas('Transmitir')+`<p class="sub">Unís los bloques en orden · clic derecho en un bloque: cambiar o quitar</p><svg viewBox="0 0 900 200" style="width:100%;height:auto;margin-top:20px">${s}</svg><h2 style="margin-top:28px">Resultado</h2><p>De 5 W llegan <b>3,2 W</b> a la antena: el 37 % se pierde en el camino, casi todo en el coaxial.</p><p style="margin-top:8px">💡 Con RG-213 en lugar de RG-58 llegarían unos 3,9 W.</p>`,'flex:1');}
if(pantalla=='instrumentos'){
 const onda=(y0,amp,col)=>{let d='';for(let x=0;x<=600;x++)d+=(x?'L':'M')+(20+x)+' '+(y0-amp*Math.sin(x/600*2*Math.PI*4));return `<path d="${d}" fill="none" stroke="${col}" stroke-width="3"/>`;};
 let g='<rect x="20" y="10" width="600" height="380" fill="#0b1220"/>';for(let i=1;i<10;i++)g+=L(20+i*60,10,20+i*60,390,'#2c3a55',1);for(let i=1;i<8;i++)g+=L(20,10+i*47.5,620,10+i*47.5,'#2c3a55',1);
 g+=onda(110,80,'#f5d90a')+onda(290,80*Math.pow(10,resp(292)/20),'#35e0ff')+T(30,34,'Entrada: 1 Vpp','start',18,'#f5d90a')+T(30,254,`Salida: ${num(Math.pow(10,resp(292)/20),3)} Vpp`,'start',18,'#35e0ff')+T(610,382,'3,4 ns en pantalla','end',15,'#fff');
 bot=b('▷ Medir','pri')+b('Congelar','ok')+b('Guardar imagen')+b('Imprimir');
 cuerpo=card(vistas('Osciloscopio')+`<svg viewBox="0 0 640 400" style="width:100%;height:auto;max-height:500px">${g}</svg>`,'flex:1')+card(`<h2>Generador</h2>${fila('Frecuencia','292 MHz')}${fila('Señal','1 Vpp')}${fila('Forma','senoidal')}<h2 style="margin-top:14px">Conectado a</h2>${fila('Circuito','Filtro 2 m')}<p style="margin-top:14px">La salida queda <b>${num(-resp(292))} dB</b> más abajo: el filtro frena el 2.º armónico.</p>`,'width:20rem');}
if(pantalla=='fabricar'){
 const f=[['Cobre','filtro2m-cobre.gbr'],['Máscara de soldadura','filtro2m-mascara.gbr'],['Texto de la placa','filtro2m-texto.gbr'],['Borde de la placa','filtro2m-borde.gbr'],['Perforaciones','filtro2m-agujeros.drl']];
 bot=b('Guardar todo en .zip','pri')+b('Abrir en KiCad','ok')+b('Imprimir 1:1');
 cuerpo=card(vistas('Fabricar')+`<p>Archivos para encargar la placa a una fábrica.</p><table style="margin-top:12px"><thead><tr><th>Capa</th><th>Archivo</th><th>Estado</th></tr></thead><tbody>${f.map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td><td>✔ listo</td></tr>`).join('')}</tbody></table><h2 style="margin-top:22px">Para el pedido</h2><p>Medida: 50 × 30 mm · 1 cara · FR4 de 1,6 mm · cobre 35 µm</p><p class="sub" style="margin-top:10px">Antenero no hace el pedido ni envía nada: subís el .zip en la página de la fábrica que elijas.</p>`,'flex:1');}

if(pantalla=='componentes'){
 const inv=[['Capacitor 22 pF NP0','4'],['Capacitor 39 pF NP0','2'],['Alambre esmaltado 1 mm','2 m'],['Alambre esmaltado 0,5 mm','5 m'],['Toroide T50-6','3'],['Conector SMA hembra','2'],['Placa simple faz 10×15 cm','1'],['Resistencia 51 Ω 2 W','1']];
 bot=b('＋ Agregar componente','pri')+b('Descontar lo usado','ok')+b('Lista para comprar')+b('Imprimir');
 cuerpo=card(vistas('Componentes')+`<table><thead><tr><th>Componente</th><th>Tengo</th></tr></thead><tbody>${inv.map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`).join('')}</tbody></table><p class="sub" style="margin-top:8px">Clic derecho: cambiar cantidad o quitar.</p>`,'flex:1')+card(`<h2>Qué podés armar</h2><p>✔ <b>Filtro pasabajos 2 m</b><br>Tenés todo.</p><p style="margin-top:12px">✖ <b>Atenuador 10 dB</b><br>Faltan 2 resistencias de 100 Ω y 1 de 68 Ω.</p><p style="margin-top:12px">✖ <b>Carga fantasma 50 Ω</b><br>Faltan 3 resistencias de 150 Ω 2 W.</p>`,'width:23rem');}
if(pantalla=='ficha'){
 const g=window.gp,cx=170,cy=190;let s=L(cx,cy,cx,50,'var(--t)',6)+L(cx,cy,40,300,'var(--t)',5)+L(cx,cy,300,300,'var(--t)',5)+L(cx,cy,80,330,'var(--t)',5)+L(cx,cy,262,268,'var(--t)',5)+`<circle cx="${cx}" cy="${cy}" r="9" fill="var(--er)"/>`+T(cx+14,110,`${g.v} mm`,'start',19)+T(292,330,`4 radiales de ${g.r} mm`,'middle',17)+T(cx+18,cy+4,'coaxial','start',15,'var(--s)');
 bot=b('Imprimir ficha','pri')+b('Armar esta antena','ok')+b('Simular')+b('Guardar PDF');
 cuerpo=card(`<h2>Fichas</h2>${['Ground plane 2 m','Flowerpot 2 m','J-pole de cobre','Yagi bibanda 2+3','Yagi bibanda 4+5','Moxon bibanda','Dipolo / V invertida','Discone'].map((n,i)=>`<div style="padding:5px 8px;border-bottom:1px solid var(--l);${i==0?'background:var(--a);color:var(--sa);border-radius:6px':''}">${n}</div>`).join('')}`,'width:17rem')+card(`<h2 style="margin-top:0">Ground plane 2 m</h2><p class="sub">Omnidireccional · 144 a 146 MHz · diseño: ${g.autor}</p><div style="display:flex;gap:16px;margin-top:8px"><svg viewBox="0 0 400 350" style="flex:1;min-width:0;height:auto;max-height:430px">${s}</svg><div style="width:22rem"><h2>Datos</h2>${fila('ROE en 145 MHz',g.roe)}${fila('Ganancia',g.gan+' dBi')}${fila('Impedancia','50 Ω')}<h2 style="margin-top:14px">Materiales</h2><ul style="padding-left:20px"><li>Varilla o alambre rígido, ${g.mat}</li><li>Conector SO-239 con brida</li><li>Coaxial de 50 Ω</li></ul><h2 style="margin-top:14px">Clave</h2><p>Doblá los radiales 45° hacia abajo y ajustá el vertical midiendo la ROE.</p></div></div>`,'flex:1');}
if(pantalla=='cuaderno'){
 const f=[['19/12/2026','14:05','QQ1AAA','2 m','145,500','FM','59','59','Desde casa, Yagi'],['19/12/2026','14:22','QQ2BBB','2 m','145,500','FM','59','57','Móvil'],['19/12/2026','21:10','QQ3CCC','40 m','7,090','SSB','57','55','Dipolo'],['20/12/2026','00:35','QQ4DDD','40 m','7,110','SSB','59','59',''],['20/12/2026','13:48','QQ1AAA','70 cm','433,500','FM','59','59','Prueba de la Moxon']];
 bot=b('＋ Nuevo contacto','pri')+b('Exportar ADIF','ok')+b('Importar')+b('Imprimir');
 cuerpo=card(`<div class="fila" style="margin-top:0;justify-content:flex-start;gap:16px"><h2 style="margin:0">Cuaderno de estación</h2><span style="border:2px solid var(--a);border-radius:7px;padding:2px 10px;min-width:18rem;color:var(--s)">Buscar señal, banda o nota…</span></div><table style="margin-top:10px"><thead><tr>${['Fecha','UTC','Señal','Banda','MHz','Modo','RST env.','RST rec.','Nota'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${f.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="sub" style="margin-top:8px">Contactos de ejemplo · 5 de 5</p>`,'flex:1');}

if(pantalla=='propio'){
 const R=(x,y,w,h_,f,s='#333',r=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h_}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="1.5"/>`;
 const C=(x,y,r,f,s='#333')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="1.5"/>`;
 const pata='#9aa0a8';
 const res=L(2,22,68,22,pata,3)+R(17,12,36,20,'#d9b98a','#7a5a30',8)+['#f2d21b','#7d3cc8','#7b4a1e','#c9a23e'].map((k,i)=>R(23+i*7,12,4,20,k,'none',0)).join('');
 const icono=[['Resistencia',res],['Capacitor',L(28,26,24,44,pata,3)+L(42,26,46,44,pata,3)+`<ellipse cx="35" cy="18" rx="17" ry="14" fill="#e0a526" stroke="#7a5600"/>`],
  ['Electrolítico',L(28,30,28,44,pata,3)+L(42,30,42,44,pata,3)+R(21,4,28,28,'#2b4b8c')+R(40,4,6,28,'#cfd3da','none',0)],
  ['Variable',R(16,10,38,28,'#e8e4da')+C(35,24,11,'#c9a23e')+L(29,18,41,30,'#333',3)],
  ['Bobina',[0,1,2,3].map(k=>`<ellipse cx="${18+k*11}" cy="22" rx="6" ry="16" fill="none" stroke="#e08a3c" stroke-width="3.5"/>`).join('')],
  ['Toroide',`<circle cx="35" cy="22" r="14" fill="none" stroke="#e5c84a" stroke-width="11"/>`+[0,1,2,3,4,5].map(k=>{const a=k*1.05;return L(35+7*Math.cos(a),22+7*Math.sin(a),35+22*Math.cos(a),22+22*Math.sin(a),'#c8702a',3)}).join('')],
  ['Diodo',L(2,22,68,22,pata,3)+R(19,13,32,18,'#222')+R(42,13,5,18,'#ddd','none',0)],
  ['LED',L(29,28,29,44,pata,3)+L(41,28,41,44,pata,3)+`<path d="M22 30V16a13 13 0 0126 0v14z" fill="#e5483b" stroke="#8a1f16"/>`],
  ['Transistor',[25,35,45].map(x=>L(x,26,x,44,pata,3)).join('')+`<path d="M19 27V15a16 13 0 0132 0v12z" fill="#222"/>`],
  ['Integrado',[0,1,2,3].map(k=>L(18+k*11,4,18+k*11,40,pata,3)).join('')+R(11,11,48,22,'#222')+C(18,27,2.5,'#ddd','none')],
  ['Cristal',L(28,30,28,44,pata,3)+L(42,30,42,44,pata,3)+R(18,8,34,24,'#cfd3da','#555',11)],
  ['Potenciómetro',[24,35,46].map(x=>L(x,30,x,44,pata,3)).join('')+C(35,21,17,'#8b9199')+C(35,21,7,'#ddd')],
  ['Llave',R(12,24,46,14,'#555')+L(35,26,50,6,'#cfd3da',7)],
  ['Conector',R(14,9,30,28,'#c9a23e','#6b5416',0)+C(50,23,11,'#d9b24a','#6b5416')+C(50,23,3,'#fff','none')],
  ['Pila 9 V',R(20,8,30,36,'#333')+R(20,8,30,11,'#c8702a','none',0)+C(28,6,4,pata)+C(43,6,5,pata)],
  ['Parlante',R(16,14,12,18,'#777')+`<path d="M28 14L50 4v38L28 32z" fill="#999" stroke="#333"/>`],
  ['Relé',R(16,10,38,28,'#1f6fb2')+[22,35,48].map(x=>L(x,38,x,44,pata,3)).join('')],
  ['Cable',`<path d="M6 34C20 0 36 48 50 16S66 14 66 20" fill="none" stroke="#c0392b" stroke-width="5"/>`]];
 const tile=(x,i)=>`<div style="border:${i==7?'3px solid var(--a)':'1px solid var(--l)'};border-radius:8px;text-align:center;padding:2px"><svg viewBox="0 0 70 46" style="width:100%;height:2.2rem;min-height:0">${x[1]}</svg><div style="font-size:.78rem;line-height:1.15">${x[0]}</div></div>`;
 const cajon=card(`<h2 style="margin-top:0">Cajón</h2><div style="border:2px solid var(--a);border-radius:7px;padding:2px 8px;color:var(--s)">Buscar componente…</div><p class="sub" style="margin:6px 0 4px">Todos · Pasivos · Activos · Conexión · Materiales</p><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px">${icono.map(tile).join('')}</div><p style="margin-top:6px">${b('＋ Crear componente','ok')}</p>`,'width:19rem');
 // esquema: pila 9 V, llave, resistencia 470, LED  (9 - 2) / 470 = 14,9 mA
 let e=L(80,55,190,55)+L(190,55,240,32)+L(250,55,330,55)+L(420,55,540,55)+L(540,55,540,92)+L(540,120,540,175)+L(540,175,80,175)+L(80,175,80,128)+L(80,102,80,55);
 e+=L(62,102,98,102)+L(70,128,90,128,'var(--t)',6)+T(108,120,'9 V','start')+`<circle cx="190" cy="55" r="5" fill="var(--t)"/><circle cx="250" cy="55" r="5" fill="var(--t)"/>`+T(218,20,'S1 llave');
 e+=`<rect x="330" y="43" width="90" height="24" fill="none" stroke="var(--t)" stroke-width="2.5"/>`+T(375,32,'R1 470 Ω');
 e+=`<path d="M522 92h36l-18 26z" fill="none" stroke="var(--t)" stroke-width="2.5"/>`+L(522,120,558,120)+L(562,96,580,82,'var(--er)',2)+L(566,110,584,96,'var(--er)',2)+T(512,110,'D1 LED','end');
 // 3D
 const k=1,P=(x,y,z=0)=>[300+(x*0.94+y*0.47)*k,95+(-x*0.17+y*0.55)*k-z];
 const pol=(l,f)=>`<polygon points="${l.map(p=>P(...p).join(',')).join(' ')}" fill="${f}" stroke="#0006"/>`;
 const caja=(x,y,w,d,z,c1,c2,c3)=>pol([[x,y+d,0],[x+w,y+d,0],[x+w,y+d,z],[x,y+d,z]],c2)+pol([[x+w,y,0],[x+w,y+d,0],[x+w,y+d,z],[x+w,y,z]],c3)+pol([[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]],c1);
 const ln=(a,b_,col,w)=>L(...P(...a),...P(...b_),col,w);
 let t=pol([[-210,-40],[210,-40],[210,90],[-210,90]],'#137245')+pol([[-210,90],[210,90],[210,90,-9],[-210,90,-9]],'#b9a45e');
 t+=ln([-140,0,2],[-70,0,2],'#c0392b',4)+ln([-25,0,2],[30,0,8],'#cfd3da',4)+ln([110,0,8],[160,0,2],'#cfd3da',4)+ln([160,30,2],[160,60,2],'#cfd3da',4)+ln([160,60,2],[-160,60,2],'#222',4)+ln([-160,60,2],[-160,20,2],'#222',4);
 t+=caja(-185,-22,48,44,52,'#c8702a','#333','#222');
 t+=caja(-70,-12,45,24,14,'#888','#555','#444')+ln([-48,0,14],[-30,0,46],'#cfd3da',8);
 const [ax,ay]=P(30,0,8),[bx,by]=P(110,0,8);t+=L(ax,ay,bx,by,'#d9b98a',22,'stroke-linecap="round"');
 ['#f2d21b','#7d3cc8','#7b4a1e','#c9a23e'].forEach((col,i)=>{const f=.2+i*.19,x=ax+(bx-ax)*f,y=ay+(by-ay)*f;t+=L(x,y-11,x,y+11,col,6);});
 const [lx,ly]=P(160,15,0);t+=L(lx-8,ly-22,lx-8,ly,pata,3)+L(lx+8,ly-22,lx+8,ly,pata,3)+`<path d="M${lx-17} ${ly-20}v-20a17 17 0 0134 0v20z" fill="#ff5a4a" stroke="#8a1f16" stroke-width="2"/><circle cx="${lx}" cy="${ly-40}" r="30" fill="#ff5a4a33"/>`;
 [['9 V',-160,0,75],['S1',-48,0,68],['R1',70,0,38],['D1',160,15,88]].forEach(([n,x,y,z])=>{const [ex,ey]=P(x,y,z);t+=`<rect x="${ex-22}" y="${ey-15}" width="44" height="22" rx="5" fill="var(--p)" stroke="var(--a)" stroke-width="2"/>`+T(ex,ey+1,n,'middle',14);});
 bot=b('▷ Probar','pri')+b('Pasar a placa','ok')+b('Guardar proyecto')+b('Imprimir');
 cuerpo=cajon+card(`<div class="fila" style="margin-top:0"><h2 style="margin:0">Mi circuito · Luz piloto</h2><span class="sub">✔ 14,9 mA · el LED prende</span></div><svg viewBox="30 0 590 195" style="width:100%;height:auto;max-height:200px">${e}</svg><h2 style="margin:4px 0">Así se ve armado</h2><svg viewBox="70 10 480 190" style="width:100%;height:auto;max-height:275px">${t}</svg>`,'flex:1');}
if(!['nanovna','ficha','cuaderno'].includes(pantalla)){
 const abierto={propio:0,circuito:0,placa:1,'3d':1,armado:1,fabricar:1,instrumentos:3,bobina:2,toroide:2,equipo:4,componentes:5}[pantalla],sel={propio:'✎ Mi circuito',circuito:'Filtro pasabajos 2 m',placa:'Diseñar la placa','3d':'Ver en 3D',armado:'Armado paso a paso',bobina:'Bobina al aire',toroide:'Toroide',fabricar:'Archivos para fabricar',instrumentos:'Osciloscopio',equipo:'Transmitir',componentes:'Lo que tengo'}[pantalla];
 const grupos=[['Circuitos',['✎ Mi circuito',...lista]],['Placas',['Diseñar la placa','Ver en 3D','Armado paso a paso','Archivos para fabricar']],['Bobinas y toroides',['Bobina al aire','Toroide']],['Instrumentos',['Osciloscopio','Analizador de filtros','Medidor de potencia']],['Mi equipo',['Transmitir','Recibir']],['Mis componentes',['Lo que tengo','Qué puedo armar']]];
 const menu=grupos.map(([g,l],k)=>`<div style="border-bottom:1px solid var(--l)"><div style="padding:8px 4px;font-weight:700">${k==abierto?'▾':'▸'} ${g}</div>${k==abierto?l.map(x=>`<div style="padding:4px 8px 4px 22px;border-radius:6px;${x==sel?'background:var(--a);color:var(--sa);font-weight:700':''}">${x}</div>`).join('')+'<div style="height:6px"></div>':''}</div>`).join('');
 cuerpo=card(menu,'width:17rem')+cuerpo;}
$('#botones').innerHTML=bot;
for(const e of document.body.querySelectorAll('*'))if(!e.children.length&&e.textContent.startsWith('Medidas según cada autor'))e.textContent=({nanovna:'Medición de ejemplo.',cuaderno:'Datos de ejemplo.',componentes:'Datos de ejemplo.',ficha:'Valores calculados con NEC2: comprobalos midiendo.'})[pantalla]||'Simulación con componentes ideales: comprobalo midiendo.';$('#cuerpo').innerHTML=cuerpo;
}
"""

s = Servidor(Api(), motor.RAIZ / "web")
threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    nav = pw.chromium.launch(channel="chrome")
    p = nav.new_context(viewport={"width": 1366, "height": 768}, bypass_csp=True).new_page()
    p.on("pageerror", lambda e: print("ERROR", e))
    p.goto(s.url)
    p.wait_for_selector("#filas tr")
    m = antenas.MODELOS["gp2m"]
    v = antenas.valores_de_fabrica(m)
    b = motor.simular(m, v)["bandas"][0]
    coma = lambda x, d: f"{x:.{d}f}".replace(".", ",")
    p.evaluate("d => window.gp = d", {"v": round(v["v"]), "r": round(v["r"]), "autor": m["autor"], "roe": coma(b["roe"], 2), "gan": coma(b["ganancia"], 1), "mat": f"Ø {m['diametro']:g} mm".replace(".", ",")})
    for tema in ("claro", "oscuro"):
        p.evaluate("t => document.documentElement.classList.toggle('oscuro', t)", tema == "oscuro")
        for i, pantalla in enumerate(("circuito", "placa", "3d", "armado", "bobina", "toroide", "nanovna", "equipo", "instrumentos", "fabricar", "componentes", "ficha", "cuaderno", "propio"), 1):
            p.evaluate(JS, pantalla)
            p.screenshot(path=RAIZ / "maqueta" / "lab" / f"{i}-{pantalla}-{tema}.png")
    nav.close()
s.shutdown()
datos.cleanup()
