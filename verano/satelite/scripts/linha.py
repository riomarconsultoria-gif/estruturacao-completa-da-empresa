import json,rasterio,numpy as np,dem,urllib.request,concurrent.futures as cf
from rasterio.warp import transform
from rasterio.windows import from_bounds
from PIL import Image,ImageDraw
q={"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":[-54.5476,-20.4434]},"datetime":"2026-02-01T00:00:00Z/2026-12-25T00:00:00Z","query":{"eo:cloud_cover":{"lt":70}},"limit":200,"sortby":[{"field":"properties.datetime","direction":"asc"}]}
r=json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search',json.dumps(q).encode(),{'Content-Type':'application/json'}),timeout=40))
can=[dem.geo(*p) for p in ((12,5),(2552,5),(2552,1410),(12,1410))]
def f(x):
    d=x['properties']['datetime'][:10]
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='30',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt'):
            with rasterio.open(x['assets']['visual']['href']) as s:
                X,Y=transform('EPSG:4326',s.crs,[c[1] for c in can],[c[0] for c in can]);cx,cy=np.mean(X),np.mean(Y);v=s.read(window=from_bounds(cx-210,cy-150,cx+210,cy+150,s.transform))
        im=Image.fromarray(np.moveaxis(v,0,2)).resize((336,240),Image.BICUBIC);dr=ImageDraw.Draw(im);dr.polygon([((a-cx+210)*.8,(cy+150-b)*.8) for a,b in zip(X,Y)],outline='yellow');dr.text((5,5),d,fill='white');return d,im,v.mean()
    except Exception as e: return d,None,print(d,str(e)[:90]) or 999
u={}
for x in r['features']: u.setdefault(x['properties']['datetime'][:10],x)
with cf.ThreadPoolExecutor(10) as p: R=[t for t in p.map(f,u.values())]
ok=[t for t in R if t[1] is not None and t[2]<140]; print(len(R),len(ok),[t[0] for t in ok])
c=7;o=Image.new('RGB',(336*c,240*((len(ok)+c-1)//c)))
for i,t in enumerate(ok): o.paste(t[1],(336*(i%c),240*(i//c)))
o.save('linha.png');print(o.size)
