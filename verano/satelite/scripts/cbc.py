import rasterio,numpy as np,dem,sys
from rasterio.warp import transform
from rasterio.windows import from_bounds
from PIL import Image,ImageDraw
import concurrent.futures as cf
B='https://data.inpe.br/bdc/data/CB4A-WPM-PCA-FUSED/v001/'
def f(p):
    n=p.split('_')[-3]
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='60'):
            with rasterio.open(B+p) as s:
                c=[dem.geo(*q) for q in ((12,5),(2552,5),(2552,1410),(12,1410))];X,Y=transform('EPSG:4326',s.crs,[a[1] for a in c],[a[0] for a in c]);cx,cy=np.mean(X),np.mean(Y)
                v=s.read(window=from_bounds(cx-900,cy-700,cx+900,cy+700,s.transform));r=s.res[0]
                np.save(f'cb_{n}.npy',v);print(n,s.crs,'res',r,v.shape,v.dtype,v.min(),v.max(),'centro',cx,cy)
                im=Image.fromarray(np.moveaxis(v[:3],0,2).astype('uint8'));d=ImageDraw.Draw(im);d.polygon([((a-cx+900)/r,(cy+700-b)/r) for a,b in zip(X,Y)],outline='yellow');im.save(f'cb_{n}.png')
    except Exception as e: print(n,e)
with cf.ThreadPoolExecutor(3) as p: list(p.map(f,['213/139/2026/1/CBERS4A_WPM_PCA_RGB321_20260115_213_139.tif','213/139/2025/9/CBERS4A_WPM_PCA_RGB321_20250913_213_139.tif','213/139/2025/7/CBERS4A_WPM_PCA_RGB321_20250713_213_139.tif']))
