import json,math,urllib.request,io,numpy as np,tifffile
r=json.load(open('reg.json'))
import tiles as t
X0,Y0=t.xy(r['n'],r['w'],19)
def geo(px,py):
    qx,qy=px-1289,py-829;c,s=math.cos(r['r']),math.sin(r['r']);k=r['s']*(19/210)/r['GR']
    return t.ll(X0+(r['cx']+k*(qx*c-qy*s))/256,Y0+(r['cy']+k*(qx*s+qy*c))/256,19)
if __name__=='__main__':
    print('centro',geo(1289,829),'portaria',geo(217,1368))
    u='https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S21_00_W055_00_DEM/Copernicus_DSM_COG_10_S21_00_W055_00_DEM.tif'
    b=urllib.request.urlopen(u,timeout=60).read();open('cop.tif','wb').write(b);a=tifffile.imread('cop.tif');print(a.shape)
    def z(lat,lon):
        y=(-20-lat)*a.shape[0]-.5;x=(lon+55)*a.shape[1]-.5;i,j=int(y),int(x);f,g=y-i,x-j
        return a[i,j]*(1-f)*(1-g)+a[i+1,j]*f*(1-g)+a[i,j+1]*(1-f)*g+a[i+1,j+1]*f*g
    for py in (5,400,830,1280,1600): print(py,[round(float(z(*geo(px,py))),1) for px in (12,500,1000,1500,2000,2552)])
