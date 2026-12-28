# python vistas.py <pasta com p-*.png e m-*.png> <site>/assets/vistas [largura] ; junta foto e recorte da água (transparente onde a água ao vivo aparece) em webp
import sys, os, glob, numpy as np
from PIL import Image, ImageFilter
de, para = sys.argv[1:3]; L = int(sys.argv[3]) if len(sys.argv) > 3 else 0; os.makedirs(para, exist_ok=True)
NOME = {'chao': 'rua', 'chao-pe': 'rua-pe'}
for a in sorted(glob.glob(f'{de}/p-*.png')):
    k = os.path.basename(a)[2:-4]; f = Image.open(a).convert('RGB'); f = f.resize((L, L // 2), Image.LANCZOS) if L and L < f.width else f; f = f.filter(ImageFilter.UnsharpMask(1.6, 90, 1)); m = f'{de}/m-{k}.png'  # nitidez: na tela a foto aparece ampliada
    if os.path.exists(m):
        agua = Image.open(m).convert('L').point(lambda v: 255 if v > 127 else 0).filter(ImageFilter.GaussianBlur(.6)).resize(f.size, Image.BILINEAR)
        if agua.getbbox(): f.putalpha(agua.point(lambda v: 255 - v))
    s = f'{para}/{NOME.get(k, k)}.webp'; f.save(s, quality=84, method=6, exact=True); print(s, f.size, f.mode, os.path.getsize(s) // 1024, 'KB')
