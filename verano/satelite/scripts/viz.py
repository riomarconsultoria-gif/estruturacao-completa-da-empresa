from entorno import *
inv=np.linalg.inv(np.vstack([afim('EPSG:32721').T,[0,0,1]]))
def m(p): X,Y=transform('EPSG:4326','EPSG:32721',[b for _,b in p],[a for a,_ in p]);q=inv@np.array([X,Y,np.ones(len(X))]);return q[0],q[1]
root=E.parse('osm2.xml').getroot();N={n.get('id'):(float(n.get('lat')),float(n.get('lon'))) for n in root.findall('node')}
def d(x,z): return np.hypot(np.maximum(0,np.abs(x)-116.6),np.maximum(0,np.maximum(z-52.5,-75-z)))
S=[]
for w in root.findall('way'):
    t={x.get('k'):x.get('v') for x in w.findall('tag')};p=[N[x.get('ref')] for x in w.findall('nd') if x.get('ref') in N]
    if len(p)<2: continue
    x,z=m(p);xi=np.concatenate([np.linspace(a,b,30) for a,b in zip(x[:-1],x[1:])]);zi=np.concatenate([np.linspace(a,b,30) for a,b in zip(z[:-1],z[1:])]);D=d(xi,zi);k=D.argmin()
    rumo=(math.degrees(math.atan2(xi[k],-zi[k]))-11)%360
    if t.get('name') or t.get('ref') or t.get('highway')=='trunk': S.append((round(float(D[k])),round(rumo),t.get('name'),t.get('ref'),t.get('highway') or t.get('leisure') or t.get('amenity') or t.get('landuse') or t.get('building')))
seen=set()
for s in sorted(S,key=lambda s:s[0]):
    if s[2:] in seen: continue
    seen.add(s[2:]);print(*s)
    if len(seen)>34: break
for n in root.findall('node'):
    t={x.get('k'):x.get('v') for x in n.findall('tag')}
    if t.get('name'): x,z=m([N[n.get('id')]]);print('no',round(float(d(x,z)[0])),t.get('name'),{k:v for k,v in t.items() if k in('amenity','shop','leisure','office','tourism')})
for w in root.findall('way'):
    t={x.get('k'):x.get('v') for x in w.findall('tag')}
    if t.get('name')=='Rua Canto do Rio Vermelho':
        x,z=m([N[q.get('ref')] for q in w.findall('nd')]);print('CANTO',t,[(round(a/K+1289),round(b/K+829.5)) for a,b in zip(x,z)])
for n in root.findall('node'):
    t={x.get('k'):x.get('v') for x in n.findall('tag')}
    if t.get('amenity')=='police': x,z=m([N[n.get('id')]]);print('POL',t.get('name'),round(float(d(x,z)[0])),'rumo',round((math.degrees(math.atan2(x[0],-z[0]))-11)%360))
