import subprocess, json, re, sys, math
B='/tmp/claude-1000/s/431521097253/scratchpad/lic/x/usr/bin/nec2c'
# DK7ZB 2+3: (largo, posición) en mm; el 3.º es el alimentado
BASE=[(1022,0),(320,230),(939,370),(323,399),(297,500)]
def run(els,f0,step,n,pat=False):
    d=['CM antenero','CE']
    for i,(L,x) in enumerate(els,1):
        seg=31 if L>600 else 11
        d.append(f'GW {i} {seg} {x/1000} {-L/2000} 0 {x/1000} {L/2000} 0 0.003')
    d+=['GE 0',f'EX 0 3 {16} 0 1 0',f'FR 0 {n} 0 0 {f0} {step}']
    d.append('RP 0 1 361 1000 90 0 0 1' if pat else 'XQ')
    d.append('EN')
    open('a.nec','w').write('\n'.join(d)+'\n')
    subprocess.run([B,'-ia.nec','-oa.out'],check=True,capture_output=True)
    return open('a.out').read()
def sweep(els,f0,step,n):
    out=run(els,f0,step,n); res=[]
    for k,blk in enumerate(out.split('ANTENNA INPUT PARAMETERS')[1:]):
        for ln in blk.splitlines():
            p=ln.split()
            if len(p)>=11 and p[0]=='3':
                z=complex(float(p[6]),float(p[7])); g=abs((z-50)/(z+50))
                res.append((round(f0+k*step,3),round((1+g)/(1-g),3),round(z.real,1),round(z.imag,1))); break
    return res
def pattern(els,f):
    out=run(els,f,0,1,True).split('RADIATION PATTERNS')[1]
    g={}
    for ln in out.splitlines():
        p=ln.split()
        if len(p)>6:
            try: th,ph,tot=float(p[0]),float(p[1]),float(p[4])
            except ValueError: continue
            g[int(ph)]=tot
    return g
def full(els):
    r={}
    for b,f0,st,n,fc in (('2m',144,0.1,21,145),('70',430,0.5,21,435)):
        sw=sweep(els,f0,st,n); g=pattern(els,fc); c=[x for x in sw if x[0]==fc][0]
        r[b]={'sw':sw,'pat':[g[a] for a in sorted(g)],'fwd':g[0],'fb':g[0]-g[180],'swr':c[1],'z':c[2:]}
    return r
mod=list(BASE); mod[2]=(959,370)   # excitado 20 mm más largo
o={'orig':full(BASE),'mod':full(mod)}
json.dump(o,open('r.json','w'))
for k in o:
    for b,v in o[k].items(): print(k,b,'SWR',v['swr'],'Z',v['z'],'dBi',v['fwd'],'F/B',round(v['fb'],1))
