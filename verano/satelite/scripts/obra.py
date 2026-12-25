import json,rasterio,numpy as np,dem,concurrent.futures as cf
from rasterio.warp import transform
from rasterio.windows import from_bounds
from PIL import Image,ImageDraw
F=json.load(open('s2.json'));alvo=['2026-11-13','2026-10-19','2026-09-04','2026-07-31','2026-06-06','2026-04-02','2026-02-16','2025-12-18','2025-10-11','2025-09-14']
can=[dem.geo(*p) for p in ((12,5),(2552,5),(2552,1410),(12,1410))]
def f(x):
    d,vis,red,nir=x
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='30',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt'):
            with rasterio.open(vis) as s:
                X,Y=transform('EPSG:4326',s.crs,[c[1] for c in can],[c[0] for c in can]);cx,cy=np.mean(X),np.mean(Y);w=from_bounds(cx-420,cy-300,cx+420,cy+300,s.transform);v=s.read(window=w)
            m=[]
            for u in (red,nir):
                with rasterio.open(u) as s:
                    w2=from_bounds(min(X)+20,min(Y)+45,max(X)-20,max(Y)-45,s.transform);m.append(s.read(1,window=w2).astype(float))
        n=(m[1]-m[0])/(m[1]+m[0]+1e-6);im=Image.fromarray(np.moveaxis(v,0,2)).resize((420,300),Image.BICUBIC);dr=ImageDraw.Draw(im);dr.polygon([((a-cx+420)/2,(cy+300-b)/2) for a,b in zip(X,Y)],outline='yellow');dr.text((6,6),d,fill='white');return d,round(float(n.mean()),3),im
    except Exception as e: return d,str(e)[:90],None
u={x[0]:x for x in F};L=[u[d] for d in alvo if d in u]
with cf.ThreadPoolExecutor(5) as p: R=list(p.map(f,L))
o=Image.new('RGB',(420*5,600))
for i,(d,n,im) in enumerate(R):
    print(d,'verde medio',n)
    if im:o.paste(im,(420*(i%5),300*(i//5)))
o.save('obra.png')
