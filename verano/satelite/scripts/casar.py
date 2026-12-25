import re,json,numpy as np,math
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as gf
src=open('../site/src/vivo.js').read()
arv=[(int(a),int(b)) for a,b in re.findall(r'\[(\d+), (\d+)\]',src[src.index('const ARV'):src.index("'ipe'")]) if 376<int(a) and int(b)<1290]
P=np.array(arv,float);print('arvores nos lotes',len(P))
im=np.asarray(Image.open('z19.jpg').convert('RGB'),float);L=im.mean(2)
D=gf(L,14)-gf(L,3.5)          # copa = mais escura que o entorno
D=np.clip(D,-20,40)
GR=156543.03392*math.cos(math.radians(-20.4433))/2**19; K=19/210; print('m/px sat',GR)
C=np.array([1289.,829.])
def T(p,cx,cy,r,s):
    q=(P if p is None else p)-C; c,sn=math.cos(r),math.sin(r); k=s*K/GR
    return np.stack([cx+k*(q[:,0]*c-q[:,1]*sn),cy+k*(q[:,0]*sn+q[:,1]*c)],1)
def nota(cx,cy,r,s,p=None):
    q=np.rint(T(p,cx,cy,r,s)).astype(int); ok=(q[:,0]>=0)&(q[:,1]>=0)&(q[:,0]<D.shape[1])&(q[:,1]<D.shape[0])
    return D[q[ok,1],q[ok,0]].sum()/len(q)
res=[]
for r in np.radians(np.arange(-16,-3,.5)):
  for s in (.94,.97,1.,1.03):
    for cx in range(480,820,5):
      for cy in range(480,740,5): res.append((nota(cx,cy,r,s),cx,cy,r,s))
res.sort(reverse=True)
def fino(b):
    b=list(b)
    for st in [(3,3,.006,.01),(1,1,.002,.004),(.5,.5,.001,.002)]:
        m=True
        while m:
            m=False
            for i in range(4):
                for d in (-st[i],st[i]):
                    c=b[1:];c[i]+=d;n=nota(*c)
                    if n>b[0]+1e-6:b=[n]+c;m=True
    return b
b=fino(res[0]);print('melhor',[round(float(x),4) for x in b],'graus',round(math.degrees(b[3]),2),'media geral',np.mean([x[0] for x in res]),'dp',np.std([x[0] for x in res]))
print('outros picos',[(round(float(x[0]),1),x[1],x[2],round(math.degrees(x[3]),1),x[4]) for x in res[:400:60]])
# controle: mesmas contagens com arvores embaralhadas
rng=np.random.default_rng(1);ctl=[]
for k in range(12):
    Q=np.stack([rng.uniform(380,2550,len(P)),rng.uniform(10,1280,len(P))],1);ctl.append(max(nota(cx,cy,r,s,Q) for r in np.radians(np.arange(-16,-3,2)) for s in (.97,1.) for cx in range(480,820,10) for cy in range(480,740,10)))
print('controle max',max(ctl),'media',np.mean(ctl))
json.dump(dict(cx=b[1],cy=b[2],r=b[3],s=b[4],GR=GR,n=-20.4418,w=-54.5493),open('reg.json','w'))
I=Image.open('z19.jpg').convert('RGB');d=ImageDraw.Draw(I)
for x,y in T(None,*b[1:]): d.ellipse((x-11,y-11,x+11,y+11),outline='yellow',width=2)
def poli(pts,cor,w=2): q=T(np.array(pts,float),*b[1:]); d.line([tuple(v) for v in q]+[tuple(q[0])],fill=cor,width=w)
poli([(376,5),(2552,5),(2552,1410),(517,1410),(12,1410),(12,5)],'cyan');poli([(517,514),(2011,514),(2011,1278),(517,1278)],'white');poli([(0,1560),(2578,1560),(2578,1659),(0,1659)],'orange')
I.save('casado.jpg',quality=90)
