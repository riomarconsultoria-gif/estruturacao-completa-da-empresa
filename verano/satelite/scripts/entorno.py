"""Entorno real em volta da implantacao, no sistema da planta (m; x = direita da planta, z = para baixo). So fontes abertas:
CBERS-4A/INPE 13/09/2025 (2 m, CC BY 4.0), Copernicus Sentinel-2 (10 m) e OpenStreetMap (ODbL)."""
import json,math,os,numpy as np,rasterio,dem,xml.etree.ElementTree as E
from rasterio.warp import transform
from rasterio.windows import from_bounds
from scipy.ndimage import map_coordinates as mc,gaussian_filter as gf,zoom
from PIL import Image,ImageDraw,ImageFilter
import anel
K=19/210; HX,HZ,R=720,600,.7; W,H=int(2*HX/R),int(2*HZ/R)
gx,gz=np.meshgrid((np.arange(W)+.5)*R-HX,(np.arange(H)+.5)*R-HZ)
def planta(x,z): return x/K+1289,z/K+829.5
r=json.load(open('reg.json'))
# a relacao planta -> UTM e afim nesta escala: ajusta com 4 cantos
def afim(crs):
    P=[(-700,-600),(700,-600),(700,600),(-700,600)];g=[dem.geo(*planta(*p)) for p in P];X,Y=transform('EPSG:4326',crs,[a[1] for a in g],[a[0] for a in g])
    A=np.array([(x,z,1) for x,z in P]);return np.linalg.lstsq(A,np.array([X,Y]).T,rcond=None)[0]
def amostrar(url,cache,ordem=3):
    if os.path.exists(cache+'.npz'): d=np.load(cache+'.npz',allow_pickle=True);v,t,crs=d['v'],d['t'],str(d['crs'])
    else:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt'):
            with rasterio.open(url) as s:
                lat,lon=dem.geo(1289,829.5);(cx,),(cy,)=transform('EPSG:4326',s.crs,[lon],[lat]);w=from_bounds(cx-1000,cy-1000,cx+1000,cy+1000,s.transform).round_offsets().round_lengths();v=s.read(window=w,boundless=True);t=np.array(s.window_transform(w))[:6];crs=s.crs.to_string()
        np.savez(cache,v=v,t=t,crs=crs)
    M=afim(crs);X=gx*M[0,0]+gz*M[1,0]+M[2,0];Y=gx*M[0,1]+gz*M[1,1]+M[2,1]
    c,l=(X-t[2])/t[0]-.5,(Y-t[5])/t[4]-.5;return np.stack([mc(b.astype(float),[l,c],order=ordem,mode='nearest') for b in v],2)
def s2(d,a):
    import urllib.request;x=json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search',json.dumps(anel.q(d)).encode(),{'Content-Type':'application/json'}),timeout=40))['features'][0];return x['assets'][a]['href']
def cam(d,a):
    c=f'c_{d}_{a}';return amostrar(None if os.path.exists(c+'.npz') else s2(d,a),c)
cb=amostrar(anel and 'https://data.inpe.br/bdc/data/CB4A-WPM-PCA-FUSED/v001/213/139/2025/9/CBERS4A_WPM_PCA_RGB321_20250913_213_139.tif','c_cbers')
cor=cam('2026-04-02','visual');red,nir=cam('2025-09-14','red')[:,:,0],cam('2025-09-14','nir')[:,:,0];ndvi=(nir-red)/(nir+red+1)
if __name__=='__main__':
    L=cb.mean(2);det=np.clip(L/gf(L,9/R),.45,1.9)
    c=np.clip(cor/255,0,1);c=np.stack([gf(c[:,:,i],2) for i in range(3)],2)
    out=np.clip(c**.72*1.12,0,1)*det[:,:,None]**.75
    Image.fromarray((np.clip(out,0,1)*255).astype('uint8')).save('e_base.png')
    verde=(cb[:,:,1]-cb[:,:,0])/(cb[:,:,1]+cb[:,:,0]);print('verde cbers',np.percentile(verde,[5,25,50,75,95]).round(3),'ndvi seca',np.percentile(ndvi,[5,25,50,75,95]).round(3),'lum',np.percentile(L,[5,25,50,75,95]).round())
    Image.fromarray(np.clip((verde+.15)/.4*255,0,255).astype('uint8')).save('e_verde.png');Image.fromarray(np.clip(ndvi*400,0,255).astype('uint8')).save('e_ndvi.png');print(W,H)
