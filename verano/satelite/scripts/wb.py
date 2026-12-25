import json,urllib.request,hashlib,concurrent.futures as cf,tiles as t
d=json.load(urllib.request.urlopen('https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json',timeout=40))
x,y=t.xy(-20.4433,-54.5476,17)
def f(k):
    u=d[k]['itemURL'].replace('{level}','17').replace('{row}',str(int(y))).replace('{col}',str(int(x)))
    try: return k,d[k]['itemTitle'][-11:-1],hashlib.md5(urllib.request.urlopen(u,timeout=25).read()).hexdigest()[:8]
    except Exception as e: return k,d[k]['itemTitle'][-11:-1],'erro'
ks=sorted(d,key=lambda k:d[k]['itemTitle'])[::3]
ant=None
with cf.ThreadPoolExecutor(12) as p:
    for k,dt,h in p.map(f,ks):
        if h!=ant and h!='erro': print(dt,k,h)
        ant=h if h!='erro' else ant
