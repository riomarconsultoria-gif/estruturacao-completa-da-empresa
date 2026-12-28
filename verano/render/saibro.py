# saibro.py <foto.webp> <referencia.jpg>: gira só o vermelho do piso para o terracota da perspectiva oficial (sem recalcular a foto)
import sys, numpy as np
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB'); h,s,v=[np.asarray(c,dtype=np.float32) for c in im.convert('HSV').split()]
def med(h,s,v): m=((h<18)|(h>248))&(s>90)&(v>90); hh=np.where(h>128,h-256,h); return m,float(np.median(hh[m])),float(np.median(s[m])),float(np.median(v[m]))
rh,rs,rv=[np.asarray(c,dtype=np.float32) for c in Image.open(sys.argv[2]).convert('RGB').convert('HSV').split()]
n=rh.shape[0]; ref=med(rh[int(n*.75):],rs[int(n*.75):],rv[int(n*.75):])[1:]; H=h.shape[0]; ch=slice(int(H*.52),None)
_,mh,ms,mv=med(h[ch],s[ch],v[ch]); print('oficial',ref,'foto',(mh,ms,mv))
if len(sys.argv)>3:
    hh=np.where(h>128,h-256,h); p=np.clip((22-np.abs(hh-mh))/10,0,1)*np.clip((s-60)/40,0,1); p[:int(H*.5)]=0
    h2=(hh+(ref[0]-mh)*p)%256; v2=v*(1-p*(1-float(sys.argv[4])))
    Image.merge('HSV',[Image.fromarray(np.clip(a,0,255).round().astype('uint8')) for a in (h2,s,v2)]).convert('RGB').save(sys.argv[3],quality=88,method=6)
