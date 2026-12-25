import json,rasterio,numpy as np,dem,urllib.request
from rasterio.warp import transform
from rasterio.windows import from_bounds
from PIL import Image,ImageDraw
q=lambda d:{"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":[-54.5476,-20.4434]},"datetime":f"{d}T00:00:00Z/{d}T23:59:59Z","limit":5}
E={}
def pega(d,asset='visual',meia=(210,150)):
    r=json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search',json.dumps(q(d)).encode(),{'Content-Type':'application/json'}),timeout=40))
    x=r['features'][0]
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt'):
        with rasterio.open(x['assets'][asset]['href']) as s:
            cx,cy=[a[0] for a in transform('EPSG:4326',s.crs,[dem.geo(1289,829)[1]],[dem.geo(1289,829)[0]])]
            v=s.read(window=from_bounds(cx-meia[0],cy-meia[1],cx+meia[0],cy+meia[1],s.transform),boundless=True);return v,s.crs,cx,cy,x['id']
def px(pts,crs,cx,cy,k,meia=(210,150)):
    g=[dem.geo(*p) for p in pts];X,Y=transform('EPSG:4326',crs,[a[1] for a in g],[a[0] for a in g]);return [((a-cx+meia[0])*k,(cy+meia[1]-b)*k) for a,b in zip(X,Y)]
VIAS=[[(488,482),(2042,482),(2042,1309),(488,1309)],[(420,414),(2111,414),(2111,1379),(420,1379)]]
if __name__=='__main__':
    o=Image.new('RGB',(2*1050,2*750))
    for i,d in enumerate(['2026-02-16','2026-06-06','2026-11-28','2026-12-08']):
        v,crs,cx,cy,_=pega(d);a=np.moveaxis(v,0,2).astype(float);lo,hi=np.percentile(a,1),np.percentile(a,99);a=np.clip((a-lo)/(hi-lo),0,1)**.8*255
        im=Image.fromarray(a.astype('uint8')).resize((1050,750),Image.BICUBIC);dr=ImageDraw.Draw(im)
        for P,c in ((VIAS[0],'white'),(VIAS[1],'white'),([(12,5),(2552,5),(2552,1410),(12,1410)],'yellow')): p=px(P,crs,cx,cy,2.5);dr.line(p+[p[0]],fill=c,width=2)
        dr.text((8,8),d,fill='white');o.paste(im,(1050*(i%2),750*(i//2)))
    o.save('anel.png')
    # prova numerica: solo exposto dentro das vias da planta x dentro da quadra 3, em 28/11 (indice vermelho-verde)
    from PIL import ImageDraw as D
    v,crs,cx,cy,_=pega('2026-11-28');r,g=v[0].astype(float),v[1].astype(float);nd=(r-g)/(r+g);big=np.asarray(Image.fromarray(nd).resize((1050,750),Image.BILINEAR))
    def masc(P,furo=None):
        m=Image.new('L',(1050,750));dd=D.Draw(m);dd.polygon(px(P,crs,cx,cy,2.5),fill=1)
        if furo:dd.polygon(px(furo,crs,cx,cy,2.5),fill=0)
        return np.asarray(m)>0
    via=masc(VIAS[1],VIAS[0]);mi=masc([(560,560),(1970,560),(1970,1240),(560,1240)]);print('solo na via',big[via].mean().round(3),'miolo da quadra 3',big[mi].mean().round(3))
    fora=[]
    for ang in range(0,360,15):
        for dist in (15,30,45):
            dx,dy=int(dist*2.5*np.cos(np.radians(ang))),int(dist*2.5*np.sin(np.radians(ang)));fora.append((np.roll(big,(dy,dx),(0,1))[via].mean()-np.roll(big,(dy,dx),(0,1))[mi].mean(),dist,ang))
    print('contraste no lugar',round(big[via].mean()-big[mi].mean(),3),'melhor contraste deslocando 15-45 m',max(fora))
