// Catálogo. Ganancia en dBi según el autor (dBd + 2,15). Medidas: ver FUENTES.md
// [nombre, bandas, tipo, ganancia, guía(1)/ficha(0), autor, dibujo]
const CAT=[
['Yagi bibanda 2+3 elementos','2 m y 70 cm','Direccional','6,3 / 8,4',1,'DK7ZB','yg'],
['Yagi bibanda 4+5 elementos','2 m y 70 cm','Direccional','9,3 / 10,2',0,'DK7ZB','yg'],
['Yagi bibanda 5+8 elementos','2 m y 70 cm','Direccional','10,6 / 11,0',0,'DK7ZB','yg'],
['Yagi bibanda de mano (satélite)','2 m y 70 cm','Direccional','7,8 / 11,7',0,'SQ5CBA','yg'],
['Moxon bibanda compacta','2 m y 70 cm','Direccional','6,1 / 7,5',0,'DK7ZB','yg'],
['Flowerpot bibanda','2 m y 70 cm','Omnidireccional','70 cm: 5,2',1,'VK2ZOI','fp'],
['J-pole bibanda de cinta','2 m y 70 cm','Omnidireccional','—',1,'WB6IQN','j'],
['Yagi de cinta métrica 3 elementos','2 m','Direccional','—',1,'WB2HOL','yg'],
['Yagi económica 3, 4 o 6 elementos','2 m','Direccional','—',1,'WA5VJB','yg'],
['Yagi 5 elementos','2 m','Direccional','10,7',0,'SQ5CBA','yg'],
['HB9CV 2 elementos','2 m','Direccional','6,3',0,'DK7ZB','yg'],
['Ground plane','2 m o 70 cm','Omnidireccional','—',1,'K5HEP','gp'],
['Flowerpot','2 m','Omnidireccional','—',1,'VK2ZOI','fp'],
['J-pole de caño de cobre','2 m o 70 cm','Omnidireccional','3,1',1,'SQ5CBA','j'],
['Slim Jim','2 m','Omnidireccional','—',0,'SQ5CBA','j'],
['Turnstile (satélite)','2 m','Omnidireccional','—',0,'EA4EOZ','gp'],
['Yagi económica 6, 8 u 11 elementos','70 cm','Direccional','—',1,'WA5VJB','yg'],
['Yagi 7 elementos','70 cm','Direccional','12,5',0,'SQ5CBA','yg'],
['Dipolo vertical bibanda','2 m y 70 cm','Omnidireccional','4,8 / 6,8',0,'DK7ZB','dip'],
['Vertical bibanda con bobina','2 m y 70 cm','Omnidireccional','—',0,'colección LU9JZX','gp'],
['Discone multibanda','2 m, 70 cm y más','Omnidireccional','—',0,'colección LU9JZX','gp'],
['Colineal de caño de cobre','2 m','Omnidireccional','—',0,'colección LU9JZX','j'],
['Cuadra cúbica 5 elementos','2 m','Direccional','—',0,'colección LU9JZX','lp'],
['Moxon de alambre','HF: 10 a 20 m','Direccional','—',0,'DK7ZB','yg'],
['Dipolos en abanico','HF multibanda','Bidireccional','—',0,'DK7ZB','dip'],
['Windom (alimentada fuera del centro)','HF multibanda','Bidireccional','—',0,'fórmula','dip'],
['Hilo de media onda con 49:1','HF multibanda','Bidireccional','—',0,'fórmula','dip'],
['Delta loop','HF','Bidireccional','—',0,'fórmula','lp'],
['Dipolo y V invertida','HF','Bidireccional','—',1,'fórmula','dip'],
['Vertical 1/4 de onda','HF, 2 m, 70 cm','Omnidireccional','—',0,'fórmula','gp'],
['Loop y cuadra','HF, 2 m','Bidireccional','—',0,'fórmula','lp']];
// DK7ZB 2+3, varillas de 6 mm: [elemento, largo mm, posición mm, es de 2 m]
const Y23=[['Reflector 2 m',1022,0,1],['Reflector 70 cm',320,230,0],['Excitado (alimentado)',939,370,1],['Director 1 de 70 cm',323,399,0],['Director 2 de 70 cm',297,500,0]];
function catalogo(){
 const mini={dip:L(10,45,330,45,AZ,4)+`<circle cx="170" cy="45" r="6" fill="var(--er)"/>`,fp:cano(20,320,45)+bobina(70,45,9),j:L(20,30,320,30,CU,6)+L(210,62,320,62,CU,6)+L(320,30,320,62,CU,6),gp:L(170,8,170,50,AZ,5)+L(170,50,90,88,AZ,5)+L(170,50,250,88,AZ,5),yg:L(30,45,310,45,INK,4)+[[50,80],[95,28],[150,72],[165,28],[220,26],[280,24]].map(e=>L(e[0],45-e[1]/2,e[0],45+e[1]/2,AZ,4)).join(''),lp:R(125,8,90,75,'none',AZ)};
 const vis=CAT,s=CAT[0];
 return `<div class="card" style="width:890px"><h2>Catálogo de antenas <small>${vis.length} modelos · ${vis.filter(c=>c[4]).length} con guía de armado</small></h2><div class="r" style="justify-content:flex-start">${sg(['Todas','2 m y 70 cm','2 m','70 cm','HF'],0)} ${sg(['Todo tipo','Direccionales','Omni'],0)}<span class="in" style="width:150px;color:var(--s)">⌕ Buscar…</span></div><table style="font-size:16px"><tr><th>Antena</th><th>Bandas</th><th>Tipo</th><th class="n">Ganancia dBi</th><th>Guía</th></tr>${vis.map((c,i)=>`<tr class="${i==0?'sel':''}"><td>${c[0]}</td><td>${c[1]}</td><td>${c[2]=='Omnidireccional'?'Omni':c[2]}</td><td class="n">${c[3]}</td><td>${c[4]?'✔ Sí':'—'}</td></tr>`).join('')}</table></div>
 <div class="card" style="flex:1"><h2>${s[0]}</h2>${svg(390,110,mini[s[6]])}<div class="sub">Diseño de ${s[5]}</div><table style="margin:8px 0">${[['Bandas','2 m y 70 cm'],['Bajada','Un solo coaxial'],['Ganancia 2 m','6,3 dBi'],['Ganancia 70 cm','8,4 dBi'],['Largo del soporte','50 cm'],['Elementos','5 varillas de 6 mm'],['Dificultad','Media']].map(r=>`<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join('')}</table><p class="sub">Valores publicados por el autor, sin medir por nosotros.</p></div>`}
function ficha(){
 return `<div class="card" style="width:600px"><h2>Vista desde arriba <small>a escala</small></h2>${svg(570,500,L(40,240,530,240,INK,8)+Y23.map((e,i)=>{const x=60+e[2]*.9,h=e[1]*.4,c=i==2?'var(--er)':e[3]?AZ:CU;return L(x,240-h/2,x,240+h/2,c,6)+T(x,[24,62,24,470,445][i]||30,i+1+'','','middle')}).join(''))}</div>
 <div class="card" style="flex:1"><h2>Yagi bibanda 2+3 <small>diseño DK7ZB</small></h2><table><tr><th>N.º y elemento</th><th class="n">Largo</th><th class="n">Posición</th></tr>${Y23.map((e,i)=>`<tr><td>${i+1}. ${e[0]}</td><td class="n">${e[1]} mm</td><td class="n">${e[2]} mm</td></tr>`).join('')}</table><p style="margin-top:12px"><b>Posición</b>: distancia desde el reflector de 2 m, a lo largo del soporte.</p><p style="margin-top:10px">Varillas de aluminio de 6 mm. El excitado va cortado al medio y aislado del soporte.</p><p style="margin-top:10px">Choque: 40 cm de coaxial RG-188 sobre caño PVC de 16 a 20 mm.</p><p class="av" style="margin-top:12px">⚠ Para otro diámetro de varilla, las medidas cambian.</p></div>`}
