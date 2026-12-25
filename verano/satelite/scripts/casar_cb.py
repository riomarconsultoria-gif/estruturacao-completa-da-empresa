# encaixe so com a foto aberta (CBERS-4A/INPE, 2 m): as arvores da planta procuram copas escuras numa janela de +-60 m; sorteios usam a MESMA busca
from entorno import *
import re,time
src=open('../site/src/vivo.js').read()
P=np.array([(int(a),int(b)) for a,b in re.findall(r'\[(\d+), (\d+)\]',src[src.index('const ARV'):src.index("'ipe'")]) if 376<int(a) and int(b)<1290],float);P=(P-[1289,829.5])*K
L=cb.mean(2);D=np.clip(gf(L,5/R)-gf(L,1.2/R),-20,40)
def busca(P,passo=1.4):
    m=(-9,)
    for g in np.radians(np.arange(-8,8.1,1)):
        for s in(.96,1,1.04):
            c,n=math.cos(g),math.sin(g);x=((P[:,0]*c-P[:,1]*n)*s+HX)/R;z=((P[:,0]*n+P[:,1]*c)*s+HZ)/R;x,z=np.rint(x).astype(int),np.rint(z).astype(int);w=int(60/R);k=int(passo/R)
            A=sum(D[b-w:b+w+1:k,a-w:a+w+1:k] for a,b in zip(x,z))/len(P);j=A.argmax()
            if A.flat[j]>m[0]: b,a=divmod(int(j),A.shape[1]);m=(float(A.flat[j]),round((a*k-w)*R,1),round((b*k-w)*R,1),round(math.degrees(g),1),s)
    return m
t=time.time();print('planta: nota, dx m, dz m, giro, escala',busca(P))
rng=np.random.default_rng(4);C=[]
while time.time()-t<40 and len(C)<200: C.append(busca(np.stack([rng.uniform(-82,114,len(P)),rng.uniform(-74,41,len(P))],1))[0])
print('sorteios',len(C),'max %.2f media %.2f dp %.2f'%(max(C),np.mean(C),np.std(C)))
