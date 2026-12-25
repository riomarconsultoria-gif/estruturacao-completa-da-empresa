# figuras do levantamento: so fontes abertas (CBERS-4A/INPE e Sentinel-2)
import anel,dem,numpy as np
from PIL import Image,ImageDraw
from entorno import *
a=np.asarray(Image.open('e_base.png').convert('RGB'));im=Image.fromarray(a)
# geral no norte para cima: gira a base (planta) -11 graus
big=im.rotate(11,resample=Image.BICUBIC,expand=False,fillcolor=(60,70,45));w,h=big.size
c=big.crop((int(w*.13),int(h*.13),int(w*.87),int(h*.87)));c.save('f_mapa.webp',quality=74,method=6);print('mapa',c.size,c.size[0]*R,'m de largura')
def pt(x,z):
    t=math.radians(11);X,Z=x*math.cos(t)+z*math.sin(t),-x*math.sin(t)+z*math.cos(t);return (X/R+w/2-int(w*.13))/c.size[0]*100,(Z/R+h/2-int(h*.13))/c.size[1]*100
print('contorno %',[tuple(round(v,2) for v in pt((px-1289)*K,(py-829.5)*K)) for px,py in((12,5),(2552,5),(2552,1410),(12,1410))])
M_=(150,110)
for i,d in enumerate(['2026-02-16','2026-06-06','2026-11-28']):
    v,crs,cx,cy,_=anel.pega(d,meia=M_);z=np.moveaxis(v,0,2).astype(float);lo,hi=np.percentile(z,1),np.percentile(z,99);z=np.clip((z-lo)/(hi-lo),0,1)**.8*255
    o=Image.fromarray(z.astype('uint8')).resize((1200,880),Image.BICUBIC);D=ImageDraw.Draw(o);p=anel.px([(12,5),(2552,5),(2552,1410),(12,1410)],crs,cx,cy,4,M_);D.line(p+[p[0]],fill=(255,240,200),width=5)
    if i==2:
        for V in anel.VIAS: q=anel.px(V,crs,cx,cy,4,M_);D.line(q+[q[0]],fill=(255,255,255),width=5)
    o.save(f'f_{i}.webp',quality=78,method=6)
