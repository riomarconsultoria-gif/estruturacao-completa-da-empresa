# Quanta luz do céu (direta e rebatida) chega em cada ponto dentro e em volta da casa, comparada com o campo aberto. O 3D ao vivo multiplica a luz do ambiente por isto.
# python luz.py <casa>.tri <site>/assets/luz/<casa>.webp [direções] ; precisa de numpy, pillow e embreex. A base vem de luz.js.
# Saída: imagem sem perda, 624 x 768 (F = 2: um ponto a cada 27 cm; o site descobre F pela largura), dois pixels por ponto da GRADE (x corre mais rápido, depois y e z). Bytes 0-3: média e inclinação em x, y, z (v/127,5: média de 0 a 2; inclinação de -1 a 1); bytes 4-5: tom (vermelho/verde e azul/verde, de 0 a 2). Passos de 2 e de 4 em 255: o arquivo cai pela metade e a diferença não se vê.
import sys, numpy as np
from PIL import Image
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
F = 2; GRADE, MIN, MAX = (36 * F, 16 * F, 52 * F), np.array([-9.9, .15, -29.5], np.float32), np.array([9.9, 8.4, .8], np.float32)  # metros, no sistema da casa em lote de 19 m (z para fora é positivo)
SOIS = np.array([[.6935, .6444, .3222], [.5054, .6409, -.5778]], np.float32)  # de frente e de fundo: média dos dois
SOL, CEU = 4.5 * np.pi, 1.; CHAO = np.array([.17, .18, .1], np.float32)
arq, saida = sys.argv[1:3]; M = int(sys.argv[3]) if len(sys.argv) > 3 else 256; rng = np.random.default_rng(3)
t = np.fromfile(arq, np.float32).reshape(-1, 13); V = t[:, :9].reshape(-1, 3, 3).copy(); alb = np.clip(t[:, 9:12], .02, .8); passa = t[:, 12]
cena = rtcs.EmbreeScene(); TriangleMesh(cena, V); N = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)

def acha(o, d):
    """Primeira peça que segura o raio (o vidro deixa passar quase tudo). Devolve índice (-1: nada) e distância."""
    n = len(o); idx = np.full(n, -1); dist = np.full(n, 1e6, np.float32); vivo = np.arange(n); base = np.zeros(n, np.float32)
    for _ in range(5):
        if not len(vivo): break
        r = cena.run((o[vivo] + d[vivo] * base[vivo, None]).astype(np.float32), d[vivo].astype(np.float32), query='INTERSECT', output=1); q = r['primID']; ok = q >= 0
        fica = ok & (rng.random(len(q)) >= passa[np.maximum(q, 0)]); a = vivo[fica]; idx[a] = q[fica]; dist[a] = base[a] + r['tfar'][fica]
        vai = ok & ~fica; b = vivo[vai]; base[b] += r['tfar'][vai] + 2e-3; vivo = b
    return idx, dist
def sol_em(p, n):
    s = np.zeros(len(p), np.float32)
    for S in SOIS: c = np.maximum(n @ S, 0); k = np.flatnonzero(c > 0); i, _ = acha(p[k] + n[k] * 2e-3, np.repeat(S[None], len(k), 0)); s[k] += np.where(i < 0, c[k], 0) * SOL / 2
    return s
def luz(o, d, bate=4):
    """Luz que chega em o vinda de d, sem o sol direto."""
    n = len(o); L = np.zeros((n, 3), np.float32); peso = np.ones((n, 3), np.float32); vivo = np.arange(n); verso = np.zeros(n, bool)
    for b in range(bate):
        i, q = acha(o, d); chao = np.where(d[:, 1] < -1e-4, -o[:, 1] / np.minimum(d[:, 1], -1e-4), 1e6); no_chao = chao < q; nada = (i < 0) & ~no_chao
        L[vivo[nada]] += peso[nada] * CEU; f = ~nada; vivo, peso, o, d, i, q, chao, no_chao = [x[f] for x in (vivo, peso, o, d, i, q, chao, no_chao)]
        if not len(vivo): break
        p = o + d * np.where(no_chao, chao, q)[:, None]; m = np.where(no_chao[:, None], np.array([0, 1, 0], np.float32), N[np.maximum(i, 0)]); costas = (m * d).sum(1) > 0; m = np.where(costas[:, None], -m, m).astype(np.float32); a = np.where(no_chao[:, None], CHAO, alb[np.maximum(i, 0)])
        if b == 0: verso[vivo] = costas & ~no_chao & (passa[np.maximum(i, 0)] == 0)
        peso = peso * a; L[vivo] += peso * (sol_em(p, m) / np.pi)[:, None]
        u = rng.normal(size=(len(p), 3)).astype(np.float32); d = m + u / np.linalg.norm(u, axis=1, keepdims=True); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); o = p + m * 2e-3
    return L, verso
k = np.arange(M) + .5; y = 1 - 2 * k / M; a = k * np.pi * (3 - 5 ** .5); r = np.sqrt(1 - y * y); D = np.stack([np.cos(a) * r, y, np.sin(a) * r], 1).astype(np.float32); EIXOS = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], np.float32); C = np.maximum(EIXOS @ D.T, 0) * 4 * np.pi / M
aberto = np.where(D[:, 1:2] >= 0, CEU, CHAO * (np.pi * CEU + SOL * SOIS[:, 1].mean()) / np.pi); E0 = C @ aberto
gx, gy, gz = [np.linspace(MIN[e], MAX[e], GRADE[e], dtype=np.float32) for e in range(3)]; P = np.stack(np.meshgrid(gx, gy, gz, indexing='ij'), -1).reshape(-1, 3); fora = np.zeros((len(P), 6), np.float32); ruim = np.zeros(len(P), bool)
for s in range(0, len(P), 6000):
    q = P[s:s + 6000]; L, verso = luz(np.repeat(q, M, 0), np.tile(D, (len(q), 1))); L = L.reshape(len(q), M, 3); ruim[s:s + 6000] = verso.reshape(-1, M).mean(1) > .3
    E = np.einsum('em,pmc->pec', C, L); lum = np.array([.3, .59, .11]); v = (E @ lum) / (E0 @ lum); m = E.mean(1) / E0.mean(0); g = np.maximum(m[:, 1], 1e-3)
    fora[s:s + 6000] = np.stack([v.mean(1), (v[:, 0] - v[:, 1]) / 2, (v[:, 2] - v[:, 3]) / 2, (v[:, 4] - v[:, 5]) / 2, m[:, 0] / g, m[:, 2] / g], 1)
G = fora.reshape(*GRADE, 6); R = ruim.reshape(GRADE)
while R.any():  # ponto dentro de parede ou móvel: recebe a média dos vizinhos de fora
    s = np.zeros_like(G); w = np.zeros(GRADE)
    for e in range(3):
        for u in (-1, 1): bom = ~np.roll(R, u, e); s += np.roll(G, u, e) * bom[..., None]; w += bom
    novo = R & (w > 0); G[novo] = (s / np.maximum(w, 1)[..., None])[novo]; R &= ~novo
B = np.clip(np.concatenate([G[..., :1] * 127.5, G[..., 1:4] * 127.5 + 127.5, G[..., 4:] * 127.5], -1).round(), 0, 255).astype(np.uint8); B[..., 0] = B[..., 0] // 2 * 2; B[..., 1:] = np.minimum(B[..., 1:] + 2, 255) // 4 * 4; Image.fromarray(B.transpose(2, 1, 0, 3).reshape(192 * F * F, 312 * F, 3)).save(saida, lossless=True, quality=100, method=6)
print(saida, B.shape, 'média', G[..., 0].min().round(2), G[..., 0].mean().round(2), G[..., 0].max().round(2), 'dentro de peça', int(ruim.sum()))
