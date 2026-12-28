# Prepara as fotos de material para o 3D ao vivo: acerta a cor, reduz e salva em webp (cor e relevo).
# python texturas.py <pasta dos materiais>/tex <site>/assets/material ; os modelos de planta ficam ao lado, em <pasta dos materiais>/mod
import sys, os, glob, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
DE, PARA = sys.argv[1:3]; os.makedirs(PARA, exist_ok=True)
def rgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
# nome: foto, lado da cor, lado do relevo, tom, saturação, brilho médio na tela, contraste, força do relevo, desfoque do relevo (px em 2048)
LISTA = dict(madeira=('oak_wood_planks', 1024, 512, '#f6e0c4', .9, .47, 1.15, 2.2, 2), deck=('plank_flooring_04', 512, 512, '#ead0a4', .5, .47, .8, 7, 2), assoalho=('laminate_floor_02', 1024, 512, '#ffeccb', .8, .62, 1, 1.6, 2),
    pedra=('castle_wall_slates', 1024, 1024, '#efe4d6', .75, .5, 1, 14, 3), reboco=('painted_plaster_wall', 512, 512, '#ffffff', 0, .96, .3, 2.5, 3), concreto=('concrete_wall_008', 1024, 512, '#f6f1ea', .1, .78, 1, 4, 3),
    porcelanato=('large_floor_tiles_02', 1024, 512, '#f3ebdf', .1, .78, .33, 2, 3), asfalto=('clean_asphalt', 512, 512, '#ffffff', 0, .5, 1.3, 6, 2), grama=('leafy_grass', 1024, 512, '#ffffff', .9, .5, 1, 3, 2), casca=('bark_brown_02', 512, 512, '#ffffff', .9, .42, 1.1, 7, 2), linho=('rough_linen', 512, 512, '#ffffff', 0, .85, 1, 5, 1))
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
    # superfície: R = sombra das frestas, G = rugosidade (média .75, contraste reforçado), B = altura
    def cinza(k): x = np.asarray(Image.open(glob.glob(f'{DE}/{t}/{k}.*')[0]).convert('L').resize((512, 512), Image.LANCZOS)).astype(float) / 255; return np.rot90(x) if nome == 'deck' else x
    r = cinza('rug'); r = .75 + (r - r.mean()) * min(2.2, .11 / max(r.std(), .01)); o = cinza('ao'); al = cinza('alt'); al = (al - al.min()) / np.ptp(al)
    Image.fromarray((np.stack([o, r, al], -1).clip(0, 1) * 255).round().astype('uint8')).save(f'{PARA}/{nome}-face.webp', quality=78, method=6)
# ---------- raminhos: folhas fotografadas, soltas e sobrepostas, em cinza claro (a cor vem do material) ----------
MOD = os.path.join(os.path.dirname(DE.rstrip('/')), 'mod')
def recortes(modelo, base, caixas):
    cor = Image.open(glob.glob(f'{MOD}/{modelo}/textures/{base}diff_1k.*')[0]).convert('RGB'); alfa = Image.open(glob.glob(f'{MOD}/{modelo}/textures/{base}alpha_1k.png')[0]); alfa = alfa.convert('RGB').convert('L'); r = []
    for x0, y0, x1, y1, giro in caixas:  # cada folha sai com o cabo no meio da borda esquerda
        l = np.asarray(cor.crop((x0, y0, x1, y1)).convert('L')).astype(float); c = alfa.crop((x0, y0, x1, y1)); g = c.point(lambda v: 255 if v > 90 else 0); s = max(((x, y) for x in range(0, g.width, 9) for y in range(0, g.height, 9) if g.getpixel((x, y)) == 255), key=lambda p: -math.hypot(p[0] - g.width / 2, p[1] - g.height / 2)); ImageDraw.floodfill(g, s, 128)
        m = np.where(np.asarray(g.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(3))) > 0, np.asarray(c), 0).astype('uint8'); k = l[m > 200]  # só a folha do meio: pedaço da vizinha fica de fora
        l = np.clip(176 + (l - k.mean()) * 2.1, 40, 250); l[m < 60] = 176; i = Image.fromarray(l.astype('uint8')); i.putalpha(Image.fromarray(m)); r.append(i.rotate(giro, expand=True, resample=Image.BICUBIC))
    return r
def raminho(nome, folhas, lado, camadas, solta=False):
    """camadas: (quantas, raio inicial, raio final, tamanho da folha, claro), de baixo para cima; tudo em fração do lado. solta: o raio é o do meio da folha, não o do cabo."""
    sorte = np.random.default_rng(11); T = lado * 2; tela = Image.new('LA', (T, T), (120, 0))
    for n, r0, r1, tam, claro in camadas:
        for i in range(n):
            f = folhas[int(sorte.integers(len(folhas)))]; e = tam * T * sorte.uniform(.8, 1.15) / f.width; f = f.resize((max(1, int(f.width * e)), max(1, int(f.height * e))), Image.LANCZOS)
            a = i * 2.39996 + sorte.uniform(-.4, .4); d = T * (r0 + (r1 - r0) * np.sqrt((i + .5) / n)); g = a + sorte.uniform(-.5, .5) * (4 if solta else 1)
            q = Image.new('LA', (2 * f.width, 2 * f.width), (176, 0)); q.paste(f, (f.width, f.width - f.height // 2)); q = q.rotate(-np.degrees(g), resample=Image.BICUBIC); L, A = q.split(); L = L.point(lambda v, k=claro * sorte.uniform(.86, 1.12): min(255, int(v * k)))
            h = f.width / 2 * solta; x, y = int(T / 2 + np.cos(a) * d - f.width - np.cos(g) * h), int(T / 2 + np.sin(a) * d - f.width - np.sin(g) * h); sombra = Image.new('L', (T, T), 0); sombra.paste(A, (x + 5, y + 7)); sombra = sombra.filter(ImageFilter.GaussianBlur(7)).point(lambda v: int(v * .4)); tl, ta = tela.split(); tl = Image.composite(Image.new('L', (T, T), 30), tl, sombra); tela = Image.merge('LA', (tl, ta))
            novo = Image.new('LA', (T, T), (176, 0)); novo.paste(Image.merge('LA', (L, A)), (x, y)); tela = Image.alpha_composite(tela.convert('RGBA'), novo.convert('RGBA')).convert('LA')
    tl, ta = tela.split(); cheio = np.asarray(tl).astype(float); m = np.asarray(ta).astype(float) / 255; peso, soma = m.copy(), cheio * m
    for _ in range(5): peso, soma = [sum(np.roll(np.roll(v, dx, 0), dy, 1) for dx in (-3, 0, 3) for dy in (-3, 0, 3)) for v in (peso, soma)]  # a cor vaza para fora do recorte: sem halo escuro
    cheio = np.where(m > .9, cheio, soma / np.maximum(peso, 1e-3)); cheio[peso < 1e-3] = 176
    im = Image.fromarray(cheio.clip(0, 255).astype('uint8')).convert('RGB'); im.putalpha(ta); im = im.resize((lado, lado), Image.LANCZOS); im.save(f'{PARA}/{nome}.webp', quality=82, method=6, exact=True); print(nome, 'cobre', round(float((np.asarray(im)[..., 3] > 115).mean()), 2), os.path.getsize(f'{PARA}/{nome}.webp') // 1024, 'KB')
raminho('ramo', recortes('searsia_lucida', 'searsia_lucida_', [(45, 65, 200, 215, 0), (20, 205, 185, 410, 0), (175, 225, 335, 410, 0), (275, 135, 460, 250, 0), (360, 225, 500, 395, 0)]), 512, [(44, .03, .43, .125, .72), (40, .02, .39, .12, .95), (28, .01, .31, .11, 1.18)], True)
