# Prepara as fotos de material para o 3D ao vivo: acerta a cor, reduz e salva em webp (cor e relevo).
# python texturas.py <pasta dos materiais>/tex <site>/assets/material
import sys, os, glob, numpy as np
from PIL import Image, ImageFilter
DE, PARA = sys.argv[1:3]; os.makedirs(PARA, exist_ok=True)
def rgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
# nome: foto, lado da cor, lado do relevo, tom, saturação, brilho médio na tela, contraste, força do relevo, desfoque do relevo (px em 2048)
LISTA = dict(madeira=('oak_wood_planks', 1024, 512, '#f6e0c4', .9, .47, 1.15, 2.2, 2), deck=('plank_flooring_04', 512, 512, '#ead0a4', .5, .47, .8, 7, 2), assoalho=('laminate_floor_02', 1024, 512, '#ffeccb', .8, .62, 1, 1.6, 2),
    pedra=('castle_wall_slates', 1024, 1024, '#efe4d6', .75, .5, 1, 14, 3), reboco=('painted_plaster_wall', 512, 512, '#ffffff', 0, .96, .3, 2.5, 3), concreto=('concrete_wall_008', 1024, 512, '#f6f1ea', .1, .78, 1, 4, 3),
    porcelanato=('large_floor_tiles_02', 1024, 512, '#f3ebdf', .1, .78, .33, 2, 3), asfalto=('clean_asphalt', 512, 512, '#ffffff', 0, .5, 1.3, 6, 2), grama=('leafy_grass', 1024, 512, '#ffffff', .9, .5, 1, 3, 2), linho=('rough_linen', 512, 512, '#ffffff', 0, .85, 1, 5, 1))
for nome, (t, lc, ln, tom, sat, media, contraste, forca, desfoque) in LISTA.items():
    a = np.asarray(Image.open(glob.glob(f'{DE}/{t}/cor.*')[0]).convert('RGB').resize((lc, lc), Image.LANCZOS)).astype(float) / 255; a = a ** 2.2
    if nome == 'deck': a = np.rot90(a)  # o veio sempre corre na horizontal da imagem
    if nome == 'pedra':  # iguala as pedras muito claras: repetidas no muro, denunciam a imagem
        b = np.asarray(Image.fromarray((a.mean(2) * 255).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(26))).astype(float) / 255; a = a * (b.mean() / np.maximum(b, .02) ** 1)[..., None] ** .6
    m = a.mean((0, 1)); a = np.clip(m + (a - m) * contraste, .002, None); l = (a @ [.2126, .7152, .0722])[..., None]
    c = (l + (a - l) * sat) * rgb(tom); c = np.clip(c, 0, None) * media ** 2.2 / (c @ [.2126, .7152, .0722]).mean()
    Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype('uint8')).save(f'{PARA}/{nome}.webp', quality=82, method=6)
    h = np.asarray(Image.open(glob.glob(f'{DE}/{t}/alt.*')[0]).convert('L').resize((2048, 2048)).filter(ImageFilter.GaussianBlur(desfoque)).resize((ln, ln), Image.BOX)).astype(float) / 255  # relevo tirado da altura: o mapa pronto some ao reduzir
    if nome == 'deck': h = np.rot90(h)
    if nome == 'linho':  # dobras e amassado largo do tecido, sem emenda
        gx, gy = np.meshgrid(*[np.arange(ln) / ln * 2 * np.pi] * 2); sorte = np.random.default_rng(4)
        for i in range(14): u, v = sorte.integers(-3, 4, 2); h = h + .05 * np.sin(u * gx + v * gy + sorte.uniform(0, 6.3) + 1.1 * np.sin(gx * sorte.integers(1, 3) + i) + .9 * np.sin(gy * sorte.integers(1, 3) - i)) / 2
    dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([-dx * forca, dy * forca, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255).round().astype('uint8')).save(f'{PARA}/{nome}-relevo.webp', quality=90, method=6); print(nome, 'relevo', round(float(np.abs(n[..., :2]).mean()), 3))
