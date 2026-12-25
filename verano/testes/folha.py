import sys
from PIL import Image
out,cols,*fs=sys.argv[1:]; cols=int(cols); im=[Image.open(f'x-{f}.png').convert('RGB') for f in fs]; w,h=im[0].size
o=Image.new('RGB',(w*cols,h*((len(im)+cols-1)//cols)))
for i,m in enumerate(im): o.paste(m,((i%cols)*w,(i//cols)*h))
if o.width>2000: o=o.resize((2000,int(o.height*2000/o.width)),Image.LANCZOS)
o.save(out)
