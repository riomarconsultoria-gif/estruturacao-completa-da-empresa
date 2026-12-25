import dem,tiles as t,io,urllib.request,numpy as np
from PIL import Image
c={}
def terr(lat,lon,z=14):
    x,y=t.xy(lat,lon,z);X,Y=int(x),int(y)
    if (X,Y) not in c: c[X,Y]=np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{X}/{Y}.png',timeout=25).read())).convert('RGB'),float)
    a=c[X,Y];i,j=min(255,int((y-Y)*256)),min(255,int((x-X)*256));return a[i,j,0]*256+a[i,j,1]+a[i,j,2]/256-32768
import tifffile;a=tifffile.imread('cop.tif')
def cop(lat,lon): return float(a[int((-20-lat)*3600),int((lon+55)*3600)])
for nome,f in (('SRTM',terr),('Copernicus',cop)):
    q=[(px*19/210,py*19/210,f(*dem.geo(px,py))) for px in range(12,2560,90) for py in range(5,1420,90)]
    A=np.array([(x,y,1) for x,y,_ in q]);z=np.array([v for *_,v in q]);s,res,*_=np.linalg.lstsq(A,z,rcond=None)
    print(nome,'min %.1f max %.1f'%(z.min(),z.max()),'inclinacao L-O %.2f%%  N-S(plan) %.2f%%'%(s[0]*100,s[1]*100),'desnivel L-O %.1f m'%(s[0]*230),'ruido %.1f m'%np.std(z-A@s))
