// Lóbulo de radiación en 3D (datos de nec2c). Arrastrar para girar, rueda para acercar.
let giro=-35, alto=22, zoom=1, banda='2m', fantasma=true;
function simular3d(){
 const o=SIM.orig,m=SIM.mod;
 const fila=(t,b,k,d,u='')=>`<tr><td>${t}</td><td class="n">${nf(o[b][k],d)}${u}</td><td class="n"><b>${nf(m[b][k],d)}${u}</b></td></tr>`;
 const izq=simular().split('<div class="card" style="width:470px">')[0].replace('width:500px','width:480px');
 return izq+`<div class="card" style="flex:1"><h2>Radiación en 3D <small>arrastrá para girar · rueda para acercar</small></h2><div class="r" style="justify-content:flex-start">${sg(['3D','Cortes','ROE'],0)}<span id="bandas" class="sg"></span> Original ${interr(true)}</div><canvas id="c3" width="788" height="360" style="display:block;cursor:grab"></canvas><table style="font-size:15px;margin-top:6px"><tr><th></th><th class="n">ROE</th><th class="n">Ganancia</th><th class="n">Frente / espalda</th></tr><tr><td>Original</td><td class="n" id="o1"></td><td class="n" id="o2"></td><td class="n" id="o3"></td></tr><tr><td><b>Tuya</b></td><td class="n" id="m1"></td><td class="n" id="m2"></td><td class="n" id="m3"></td></tr></table></div>`}
function dibuja3d(){
 const cv=document.getElementById('c3'),x=cv.getContext('2d'),css=getComputedStyle(document.documentElement),v=n=>css.getPropertyValue(n);
 x.clearRect(0,0,cv.width,cv.height);
 const a=giro*Math.PI/180,b=alto*Math.PI/180,max=Math.max(...E3.orig[banda].flat()),S=170*zoom;
 const proy=(X,Y,Z)=>{const u=X*Math.cos(a)-Y*Math.sin(a),w=X*Math.sin(a)+Y*Math.cos(a);return [cv.width/2+u*S,cv.height/2-(Z*Math.cos(b)-w*Math.sin(b))*S,w*Math.cos(b)+Z*Math.sin(b)]};
 const puntos=d=>d.map((fila,i)=>fila.map((g,j)=>{const t=i*6*Math.PI/180,p=j*6*Math.PI/180,r=Math.max(0,(g-max+30)/30);return [...proy(r*Math.sin(t)*Math.cos(p),r*Math.sin(t)*Math.sin(p),r*Math.cos(t)),r]}));
 const linea=(p,q,c,w)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()};
 for(let k=-5;k<=5;k++){linea(proy(k/4,-1.25,-.8),proy(k/4,1.25,-.8),v('--l'),1);linea(proy(-1.25,k/4,-.8),proy(1.25,k/4,-.8),v('--l'),1)}
 const P1=puntos(E3.mod[banda]),caras=[];
 for(let i=0;i<30;i++)for(let j=0;j<60;j++){const q=[P1[i][j],P1[i+1][j],P1[i+1][j+1],P1[i][j+1]];caras.push({q,z:(q[0][2]+q[2][2])/2,r:(q[0][3]+q[2][3])/2})}
 caras.sort((p,q)=>p.z-q.z).forEach(c=>{x.beginPath();c.q.forEach((p,n)=>n?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fillStyle=`hsla(${240-240*c.r},85%,52%,.82)`;x.fill();x.strokeStyle='#0004';x.lineWidth=.6;x.stroke()});
 if(fantasma){const P0=puntos(E3.orig[banda]);x.setLineDash([5,4]);for(const i of [15])for(let j=0;j<60;j++)linea(P0[i][j],P0[i][j+1],v('--t'),2);for(const j of [0,30])for(let i=0;i<30;i++)linea(P0[i][j],P0[i+1][j],v('--t'),2);x.setLineDash([])}
 // antena en el centro, a escala ampliada; el frente es +X
 const AN=[[1022,0],[320,230],[959,370],[323,399],[297,500]],k=1/1500;
 linea(proy(-.17,0,0),proy(.17,0,0),v('--t'),4);AN.forEach((e,i)=>linea(proy((e[1]-250)*k,-e[0]*k/2,0),proy((e[1]-250)*k,e[0]*k/2,0),i==2?v('--er'):v('--t'),3));
 linea(proy(1.05,0,0),proy(1.35,0,0),v('--t'),2);const f=proy(1.45,0,0);x.fillStyle=v('--t');x.font='15px sans-serif';x.fillText('frente',f[0]-18,f[1]);
 for(let n=0;n<150;n++){x.fillStyle=`hsl(${240-240*n/150},85%,52%)`;x.fillRect(14,190-n,16,1.5)}x.fillStyle=v('--t');x.fillText(nf(max,1)+' dBi',36,48);x.fillText(nf(max-15,1),36,120);x.fillText(nf(max-30,1),36,192);
 document.getElementById('bandas').innerHTML=`<b class="${banda=='2m'?'on':''}" data-b="2m">2 m</b><b class="${banda=='70'?'on':''}" data-b="70">70 cm</b>`;
 [['o','orig'],['m','mod']].forEach(([p,k2])=>{const s=SIM[k2][banda];document.getElementById(p+1).textContent=nf(s.swr,2);document.getElementById(p+2).textContent=nf(s.fwd,1)+' dBi';document.getElementById(p+3).textContent=nf(s.fb,0)+' dB'});
}
function inicia3d(){
 const cv=document.getElementById('c3');let de=null;
 cv.onpointerdown=e=>{de=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)};cv.onpointerup=()=>de=null;
 cv.onpointermove=e=>{if(!de)return;giro+=(e.clientX-de[0])*.5;alto=Math.max(-89,Math.min(89,alto+(e.clientY-de[1])*.5));de=[e.clientX,e.clientY];dibuja3d()};
 cv.onwheel=e=>{e.preventDefault();zoom=Math.max(.5,Math.min(2.5,zoom*(e.deltaY<0?1.1:.9)));dibuja3d()};
 document.getElementById('bandas').onclick=e=>{if(e.target.dataset.b){banda=e.target.dataset.b;dibuja3d()}};
 dibuja3d();
}
