# Recorta duas folhas fotografadas do jacarandá (Poly Haven, CC0) para as árvores de perto do 3D ao vivo. python fronde.py <pasta das texturas do modelo> <saida.webp>
import sys, numpy as np
from PIL import Image
P, SAIDA = sys.argv[1:3]; M = P + '/jacaranda_tree_leaves_'; cor = Image.open(M + 'diff_1k.png').convert('L'); alfa = Image.open(M + 'alpha_1k.png').convert('L')
def recorte(caixa, tira, vira):  # cabo na esquerda; cinza claro, porque a cor vem da árvore
    a = np.asarray(alfa.crop(caixa)).copy(); x0, y0, x1, y1 = tira; a[y0:y1, x0:x1] = 0; g = np.asarray(cor.crop(caixa)).astype(float); m = a > 100; g = np.where(m, np.clip(g / g[m].mean() * .8, 0, 1), .8)
    if vira: a, g = a[:, ::-1], g[:, ::-1]
    return Image.merge('RGBA', [Image.fromarray((g * 255).astype('uint8'))] * 3 + [Image.fromarray(a)]).resize((512, 256), Image.LANCZOS)
W = Image.new('RGBA', (512, 512)); W.paste(recorte((160, 20, 1012, 480), (0, 320, 270, 460), False), (0, 0)); W.paste(recorte((250, 600, 1024, 1014), (0, 0, 170, 110), True), (0, 256))
r = np.asarray(W).copy(); r[..., :3][r[..., 3] < 40] = 200; Image.fromarray(r).save(SAIDA, quality=84, method=6)
# Com um terceiro argumento (o <saida> de "arvore.py vistas"), grava também vistas.webp e rumos.webp ao lado: a cor vaza para fora do recorte, senão a borda da árvore escurece de longe.
if len(sys.argv) > 3:
    import os
    def vaza(c, a):
        c, w = c * a[..., None], a.copy(); pilha = [(c, w)]
        while pilha[-1][0].shape[0] > 8: c, w = pilha[-1]; h = c.shape[0] // 2; pilha.append((c.reshape(h, 2, h, 2, -1).sum((1, 3)), w.reshape(h, 2, h, 2).sum((1, 3))))
        r = pilha[-1][0] / np.maximum(pilha[-1][1], 1e-4)[..., None]
        for c, w in pilha[-2::-1]: r = r.repeat(2, 0).repeat(2, 1); k = np.minimum(w, 1)[..., None]; r = c / np.maximum(w, 1e-4)[..., None] * k + r * (1 - k)
        return r
    v = np.asarray(Image.open(sys.argv[3] + '.png').convert('RGBA')).astype(float) / 255; n = np.asarray(Image.open(sys.argv[3] + '-rumo.png').convert('RGBA')).astype(float) / 255; pasta = os.path.dirname(SAIDA)
    Image.fromarray((np.dstack([vaza(v[..., :3], v[..., 3]), v[..., 3]]).clip(0, 1) * 255).round().astype('uint8')).save(pasta + '/vistas.webp', quality=80, alpha_quality=60, method=6, exact=True)
    Image.fromarray((vaza(n[..., :3], n[..., 3]).clip(0, 1) * 255).round().astype('uint8')).resize((1024, 1024), Image.LANCZOS).save(pasta + '/rumos.webp', quality=82, method=6)
