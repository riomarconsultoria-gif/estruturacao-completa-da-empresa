from entorno import *
import sys
rng=np.random.default_rng(3)
L=cb.mean(2);verde=(cb[:,:,1]-cb[:,:,0])/(cb[:,:,1]+cb[:,:,0]);vs=gf(verde,1.6/R);gf_L=gf(L,3.5/R)
inv=np.linalg.inv(np.vstack([afim('EPSG:32721').T,[0,0,1]]))
def m(lat,lon):
    X,Y=transform('EPSG:4326','EPSG:32721',list(lon),list(lat));p=inv@np.array([X,Y,np.ones(len(X))]);return p[0],p[1]
root=E.parse('osm2.xml').getroot();N={n.get('id'):(float(n.get('lat')),float(n.get('lon'))) for n in root.findall('node')}
W_=[({x.get('k'):x.get('v') for x in w.findall('tag')},[N[x.get('ref')] for x in w.findall('nd') if x.get('ref') in N]) for w in root.findall('way')]
pre=Image.new('L',(W,H));dp=ImageDraw.Draw(pre) # onde nao pode ter arvore
Q=lambda x,z:list(zip((x+HX)/R,(z+HZ)/R))
ruas=[];casas=[]
base=np.asarray(Image.open('e_base.png').convert('RGB'))
for t,p in W_:
    if len(p)<2: continue
    x,z=m([a for a,_ in p],[b for _,b in p])
    if x.max()<-HX or x.min()>HX or z.max()<-HZ or z.min()>HZ: continue
    if 'highway' in t and t['highway'] not in('footway','path','cycleway'):
        w={'trunk':14,'secondary':10,'tertiary':8,'residential':7,'construction':7}.get(t['highway'],4);dp.line(Q(x,z),fill=255,width=int(w/R)+3);ruas.append((t,x,z,w))
    elif 'building' in t:
        dp.polygon(Q(x,z),fill=255)
        a=abs(np.dot(x,np.roll(z,1))-np.dot(z,np.roll(x,1)))/2;cx,cz=x[:-1].mean(),z[:-1].mean()
        if abs(cx)<=117 and -76<=cz<=76: continue
        if a<25 or max(abs(cx),abs(cz))>560: continue
        i,j=int((cz+HZ)/R),int((cx+HX)/R);k=Image.new('L',(W,H));ImageDraw.Draw(k).polygon(Q(x,z),fill=1);c=np.median(base[np.asarray(k)>0],0)
        casas.append([[round(float(v),1) for q in zip(x[:-1],z[:-1]) for v in q],int(min(9,3.2+a/450)*10)/10,'%02x%02x%02x'%tuple(int(v) for v in c)])
    elif t.get('leisure') in('pitch','swimming_pool'): dp.polygon(Q(x,z),fill=255)
dp.rectangle([((-118+HX)/R),((-77+HZ)/R),((118+HX)/R),((78+HZ)/R)],fill=255)
pre=np.asarray(pre)>0
# casas que o OSM nao tem: manchas claras de telhado na foto do INPE, perto do terreno (contorno = retangulo aproximado)
from scipy.ndimage import label,find_objects,binary_opening
teto=(gf(L,.6/R)>112)&(gf(verde,1/R)<.03)&~pre&(np.maximum(np.abs(gx),np.abs(gz))<400);teto=binary_opening(teto,iterations=3);lb,nn=label(teto);achadas=0
for i in range(1,nn+1):
    zi,xi=np.nonzero(lb==i);A=len(zi)*R*R
    if not 70<A<2600: continue
    P=np.stack([xi*R-HX,zi*R-HZ],1);c=P.mean(0);w_,V=np.linalg.eigh(np.cov((P-c).T));q=(P-c)@V;a0,a1=np.percentile(q,4,0),np.percentile(q,96,0)
    if A/np.prod(a1-a0+1e-6)<.62: continue
    cc=base[lb==i].astype(float).mean(0)
    if cc.mean()<138 or cc[1]>cc[0]*1.03 or (a1-a0).min()<6.5: continue # campo de futebol, terra batida e acostamento nao sao telhado
    cs=[c+V@np.array(k) for k in((a0[0],a0[1]),(a1[0],a0[1]),(a1[0],a1[1]),(a0[0],a1[1]))];dp2=np.array(cs);achadas+=1
    k=Image.new('L',(W,H));ImageDraw.Draw(k).polygon(Q(dp2[:,0],dp2[:,1]),fill=1);pre=pre|(np.asarray(k)>0);col=np.median(base[lb==i],0)
    casas.append([[round(float(v),1) for p in cs for v in p],int(min(8,3.2+A/500)*10)/10,'%02x%02x%02x'%tuple(int(v) for v in col)])
print('casas achadas na foto',achadas)
liso=np.sqrt(np.maximum(0,gf(L*L,3.5/R)-gf(L,3.5/R)**2)) # gramado de campo: verde mas sem textura de copa
# arvores: malha sacudida; mais fina perto do terreno
arv=[]
def semeia(passo,r0,r1):
    for z in np.arange(-HZ+8,HZ-8,passo):
        for x in np.arange(-HX+8,HX-8,passo):
            a,b=x+rng.uniform(-.42,.42)*passo,z+rng.uniform(-.42,.42)*passo;d=math.hypot(max(0,abs(a)-117),max(0,abs(b)-76))
            if not r0<=d<r1: continue
            i,j=int((b+HZ)/R),int((a+HX)/R)
            if not(0<=i<H and 0<=j<W) or pre[i,j] or vs[i,j]<-.022 or (liso[i,j]<3.2 and gf_L[i,j]>78): continue
            if vs[i,j]<.0 and rng.random()>.55: continue
            arv.append((d,round(a,1),round(b,1),round(float(np.clip(passo*(.62 if vs[i,j]>.0 else .42)*rng.uniform(.8,1.25),2.2,6.5)),1)))
semeia(6.6,0,170);semeia(9,170,330);semeia(13,330,520);arv.sort();print('arvores',len(arv),'ate 60 m',sum(a[0]<60 for a in arv),'casas',len(casas))
# chao: suaviza o tile da mata sob as copas, realca as ruas, emenda da avenida
im=Image.fromarray(base);cam_=Image.new('RGBA',(W,H));d=ImageDraw.Draw(cam_)
for t,x,z,w in ruas:
    if t['highway']=='service' or 'residential'!=t['highway']: continue
    terra=t.get('surface')=='unpaved' or t.get('name')=='Rua Rio Doce'
    if terra: d.line(Q(x,z),fill=(201,150,108,150),width=int(w/R),joint='curve')
cam_=cam_.filter(ImageFilter.GaussianBlur(1.6));im.paste(cam_,(0,0),cam_)
a=np.asarray(im).astype(float)/255
lum=a.mean(2,keepdims=True);a=lum+(a-lum)*1.06;a=np.clip(a,0,1)**.9*.95 # mata menos fechada: a cena escurece o chao
a=np.clip(a,0,1);Image.fromarray((a*255).astype('uint8')).save('chao.webp',quality=int(sys.argv[1]) if len(sys.argv)>1 else 62,method=6)
json.dump({'fonte':'Ruas e casas: (c) colaboradores do OpenStreetMap, ODbL 1.0 (opendatacommons.org/licenses/odbl). Mata, 37 casas e chao: CBERS-4A/INPE 13/09/2025 e dados modificados do Copernicus Sentinel 2026.','meio':[HX,HZ],'arvores':[v for t in arv for v in t[1:]],'casas':casas},open('entorno.json','w'),separators=(',',':'))
print({f:os.path.getsize(f)//1024 for f in('chao.webp','entorno.json')})
o=Image.fromarray((a*255).astype('uint8'));dd=ImageDraw.Draw(o)
for _,x,z,s in arv: X,Y=(x+HX)/R,(z+HZ)/R;q=s/2/R;dd.ellipse((X-q,Y-q,X+q,Y+q),outline=(255,255,0))
for c,h,k in casas: dd.polygon([((c[i]+HX)/R,(c[i+1]+HZ)/R) for i in range(0,len(c),2)],outline=(255,0,0))
dd.rectangle(((-116+HX)/R,(-75+HZ)/R,(116+HX)/R,(75+HZ)/R),outline='cyan');o.crop((400,300,1650,1400)).save('e_ver2.jpg',quality=85)
