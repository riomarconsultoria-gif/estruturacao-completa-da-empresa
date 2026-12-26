# nuvens reais da foto CC0 (Poly Haven, kloofendal_48d_partly_cloudy_puresky): em cima quanto há de nuvem, embaixo o claro-escuro dela
import sys, numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS=None
i=Image.open(sys.argv[1]).convert('RGB').resize((3072,1536),Image.LANCZOS).crop((0,0,3072,768)); a=np.asarray(i).astype(float)/255
r,g,b=a[...,0],a[...,1],a[...,2]
s=(b-r)/np.maximum(b,.05)                      # céu azul: alto; nuvem: perto de zero
az=np.linspace(0,1,3072)
fundo=np.clip(np.asarray(Image.fromarray((s*255).clip(0,255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).resize((96,24)).filter(ImageFilter.MaxFilter(5)).resize((3072,768),Image.BICUBIC)).astype(float)/255,.42,.60)
al=np.clip((fundo*.86-s)/(fundo*.86*.62),0,1); al=np.clip((al-.1)/.9,0,1); al=al*al*(3-2*al)
lum=r*.4+g*.35+b*.25
y=np.linspace(90,0,768)[:,None]
al=al*np.clip((y-1.5)/6,0,1)                   # some perto do horizonte, onde a foto só tem bruma
lo,hi=np.percentile(lum[al>.6],[2,98]); L=np.clip((lum-lo)/(hi-lo),0,1)
def bor(m,k): return np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(k))).astype(float)/255
I=np.clip((bor(al,6)-.62)*3,0,1); D=bor(L*I,14)/np.maximum(bor(I,14),.03); k=np.clip(bor(I,14)/.3,0,1); k=k*k*(3-2*k); D=bor(D*k+.75*(1-k),5); L=np.clip(I*L+(1-I)*np.maximum(D,L),0,1)  # na borda, a cor do miolo: sem contorno escuro
o=np.vstack([al,L]); Image.fromarray((o*255).astype('uint8')).save(sys.argv[2],quality=72,method=6); print(lo,hi,al.mean())
Image.fromarray((np.where(al[...,None]>0,1,0)*0+ (np.array([.35,.55,.82])*(1-al[...,None])+al[...,None]*(np.array([.62,.68,.78])*(1-L[...,None])+L[...,None]))*255).astype('uint8')).save(sys.argv[3])
