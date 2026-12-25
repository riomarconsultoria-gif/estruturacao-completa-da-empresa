import math,sys,io,urllib.request,concurrent.futures as cf
from PIL import Image,ImageDraw
def xy(lat,lon,z):
    n=2**z; return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def ll(x,y,z):
    n=2**z; return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n)))),x/n*360-180
def mosaico(n,s,w,e,z,url,out):
    x0,y0=xy(n,w,z);x1,y1=xy(s,e,z);X0,Y0,X1,Y1=int(x0),int(y0),int(x1),int(y1)
    im=Image.new('RGB',((X1-X0+1)*256,(Y1-Y0+1)*256))
    def f(t):
        x,y=t
        for k in range(3):
            try: return t,urllib.request.urlopen(urllib.request.Request(url.format(z=z,x=x,y=y),headers={'User-Agent':'geo-check/1.0'}),timeout=25).read()
            except Exception as ex: er=ex
        return t,None
    falhas=0
    with cf.ThreadPoolExecutor(12) as p:
        for (x,y),b in p.map(f,[(x,y) for x in range(X0,X1+1) for y in range(Y0,Y1+1)]):
            if b: im.paste(Image.open(io.BytesIO(b)).convert('RGB'),((x-X0)*256,(y-Y0)*256))
            else: falhas+=1
    c=im.crop((int((x0-X0)*256),int((y0-Y0)*256),int((x1-X0)*256),int((y1-Y0)*256)));c.save(out,quality=92);print(out,c.size,'falhas',falhas);return c
ESRI='https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
if __name__=='__main__':
    n,s,w,e=map(float,sys.argv[1:5]);mosaico(n,s,w,e,int(sys.argv[5]),ESRI,sys.argv[6])
