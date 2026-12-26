# python3 junta.py saida.png largura altura colunas nomes… : junta fotos de tamanhos diferentes
import sys; from PIL import Image
s,w,h,c,*n=sys.argv[1:]; w,h,c=int(w),int(h),int(c); f=Image.new('RGB',(w*c,h*-(-len(n)//c)))
for i,x in enumerate(n):
    a=Image.open(f'x-{x}.png').convert('RGB'); a.thumbnail((w-6,h-6)); f.paste(a,(i%c*w,i//c*h))
f.save(s)
