# Monta no Blender a mesma cena do site, com materiais fotografados, e salva um .blend.
# python monta.py <base exportada, sem extensão> <saida.blend> <dia|tarde> <pasta dos materiais>
# A base (.json + .bin) sai do exporta.js: posições, UV, cores e nomes de material, em metros, no eixo do Three.js.
import bpy, bmesh, json, sys, os, math, base64, random, numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
from types import SimpleNamespace
BASE, SAIDA, HORA, MAT = sys.argv[-4:]
d = json.load(open(BASE + '.json')); bruto = open(BASE + '.bin', 'rb').read()
bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene; raiz = cena.collection
C = Matrix.Rotation(math.pi / 2, 4, 'X')  # y para cima (site) -> z para cima (Blender)
random.seed(7); rng = np.random.default_rng(7); ALTO = d['cam']['pos'][1] > 30  # câmera de drone
def tab(o, n, t=np.float32): return np.frombuffer(bruto, t, n, o)

# ---------- materiais ----------
class No:
    def __init__(s, nome):
        s.m = bpy.data.materials.new(nome); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.saida = s.n('OutputMaterial')
    def n(s, tipo, **k):
        x = s.t.nodes.new('ShaderNode' + tipo)
        for a, v in k.items(): setattr(x, a, v)
        return x
    def liga(s, a, b): s.t.links.new(a, b)
    def volume(s, altura, metros, meio=.5): dp = s.n('Displacement'); dp.inputs['Scale'].default_value = metros; dp.inputs['Midlevel'].default_value = meio; s.liga(altura, dp.inputs['Height']); s.liga(dp.outputs[0], s.saida.inputs['Displacement']); s.m.displacement_method = 'BOTH'; s.m['volume'] = 1  # relevo que muda a forma, com sombra própria
    def fim(s, sh): s.liga(sh, s.saida.inputs['Surface']); return s.m
def rgb(h): return tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)
def img(p, cor=False):
    i = bpy.data.images.load(p, check_existing=True); i.colorspace_settings.name = 'sRGB' if cor else 'Non-Color'; return i
def arq(t, k):
    for e in ('jpg', 'png'):
        p = f'{MAT}/tex/{t}/{k}.{e}'
        if os.path.exists(p): return p
def ruido(q, vec, escala, det=6, a=.35, b=.65, x=0, y=1, estica=None):
    if estica: mp = q.n('Mapping'); mp.inputs['Scale'].default_value = estica; q.liga(vec, mp.inputs[0]); vec = mp.outputs[0]
    r = q.n('TexNoise'); r.inputs['Scale'].default_value = escala; r.inputs['Detail'].default_value = det; r.inputs['Roughness'].default_value = .62; q.liga(vec, r.inputs['Vector']); return faixa(q, r.outputs[0], a, b, x, y)
def faixa(q, v, a, b, x=0, y=1): m = q.n('MapRange', interpolation_type='SMOOTHSTEP'); m.inputs[1].default_value, m.inputs[2].default_value, m.inputs[3].default_value, m.inputs[4].default_value = a, b, x, y; q.liga(v, m.inputs[0]); return m.outputs[0]
def conta(q, op, a, b): m = q.n('Math', operation=op); [q.liga(v, m.inputs[i]) if hasattr(v, 'node') else setattr(m.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return m.outputs[0]
def lava(q, cor_, sat, val): h = q.n('HueSaturation'); h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val; q.liga(cor_, h.inputs['Color']); return h.outputs[0]
def tinge(q, cor_, tom, quanto, modo='MIX'): m = q.n('Mix', data_type='RGBA', blend_type=modo); q.liga(quanto, m.inputs[0]) if hasattr(quanto, 'node') else setattr(m.inputs[0], 'default_value', quanto); q.liga(cor_, m.inputs[6]); m.inputs[7].default_value = rgb(tom); return m.outputs[2]
def desgaste(q, cor_, rug_, uso):
    """Marcas de uso (surface imperfections), no lugar em que aparecem de verdade: chuva escorrida e respingo na parede, pó no que é deitado, brilho gasto no piso, poeira na rua. Sem trinca nem remendo: o condomínio é novo."""
    g = q.n('NewGeometry'); P = g.outputs['Position']; zn = q.n('SeparateXYZ'); q.liga(g.outputs['True Normal'], zn.inputs[0]); zp = q.n('SeparateXYZ'); q.liga(P, zp.inputs[0]); em_pe_ = faixa(q, conta(q, 'ABSOLUTE', zn.outputs[2], 0), .3, .6, 1, 0); deitado = faixa(q, zn.outputs[2], .6, .95)
    if uso == 'fora':
        esc = conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', ruido(q, P, 1, 7, .5, .78, estica=(7, 7, .22)), ruido(q, P, .5, 3, .4, .65)), em_pe_); cor_ = tinge(q, cor_, '#8f8778', conta(q, 'MULTIPLY', esc, .3), 'MULTIPLY')
        res = conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', faixa(q, zp.outputs[2], .02, .5, 1, 0), ruido(q, P, 7, 8, .35, .7)), em_pe_); cor_ = tinge(q, cor_, '#9c7f5e', conta(q, 'MULTIPLY', res, .3))
        cor_ = tinge(q, cor_, '#8d8674', conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', ruido(q, P, 2.2, 8, .4, .72), deitado), .4), 'MULTIPLY')
    if uso in ('piso', 'deque', 'calcada'):
        sujo = conta(q, 'MULTIPLY', ruido(q, P, 1.1, 9, .46, .74), deitado); cor_ = tinge(q, cor_, dict(piso='#cfc6b8', deque='#b5ab9c', calcada='#968c7c')[uso], conta(q, 'MULTIPLY', sujo, dict(piso=.35, deque=.6, calcada=.6)[uso]), 'MULTIPLY')
        if uso == 'deque': cor_ = tinge(q, cor_, '#a08b78', conta(q, 'MULTIPLY', ruido(q, P, .7, 5, .4, .75), .1))  # madeira queimada de sol
        if uso == 'calcada': cor_ = tinge(q, cor_, '#a98a66', conta(q, 'MULTIPLY', ruido(q, P, .45, 9, .52, .75), .3))  # terra trazida pela chuva
        risco = conta(q, 'MAXIMUM', ruido(q, P, 1, 2, .66, .72, estica=(2.2, 150, 1)), ruido(q, P, 1, 2, .67, .73, estica=(120, 3, 1))); rug_ = conta(q, 'ADD', rug_, conta(q, 'ADD', ruido(q, P, 1.7, 9, .3, .7, -.07, .13), conta(q, 'MULTIPLY', risco, .07)))
    if uso == 'calcada' and not ALTO: cor_ = tinge(q, cor_, '#9c6446', conta(q, 'MULTIPLY', faixa(q, conta(q, 'MULTIPLY', zp.outputs[1], -1), 67.7, 68.75), ruido(q, P, 2.6, 8, .35, .7, .15, 1)))  # poeira vermelha da rua de terra na beira da portaria
    if uso == 'gramado':  # de longe não há folha por folha: manchas em três tamanhos fazem o papel
        cor_ = tinge(q, cor_, '#c9c27a', conta(q, 'MULTIPLY', ruido(q, P, .11, 9, .42, .68), .5), 'MULTIPLY'); cor_ = tinge(q, cor_, '#8f9a5a', conta(q, 'MULTIPLY', ruido(q, P, .9, 8, .45, .68), .55), 'MULTIPLY'); cor_ = tinge(q, cor_, '#6d7d48', conta(q, 'MULTIPLY', ruido(q, P, 5, 6, .5, .7), .6), 'MULTIPLY')
        if ALTO: cor_ = lava(q, tinge(q, tinge(q, cor_, '#a08e58', conta(q, 'MULTIPLY', ruido(q, P, .035, 10, .45, .66), .45)), '#3f4a22', conta(q, 'MULTIPLY', ruido(q, P, 1.6, 7, .52, .7), .5)), .86, .92)  # do alto, relva verde-limão lê como tinta
    if uso == 'rua':
        cor_ = tinge(q, cor_, '#8a8378', conta(q, 'MULTIPLY', ruido(q, P, .8, 9, .45, .7), .2), 'MULTIPLY'); cor_ = tinge(q, cor_, '#8d7b64', conta(q, 'MULTIPLY', ruido(q, P, .3, 9, .5, .75), .1))  # mancha forte lia como carpete
    if uso == 'movel':
        cor_ = tinge(q, cor_, '#b9ad99', conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', ruido(q, P, 9, 8, .4, .75), deitado), .1)); rug_ = conta(q, 'ADD', rug_, ruido(q, P, 4, 9, .3, .72, -.05, .12))
    if uso == 'carro':
        cor_ = tinge(q, cor_, '#8c7a62', conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', faixa(q, zp.outputs[2], .35, 1, 1, 0), ruido(q, P, 6, 9, .35, .7)), .35)); rug_ = conta(q, 'ADD', rug_, ruido(q, P, 3, 9, .35, .7, 0, .1))
    return cor_, rug_
def foto(nome, tex, metros, tom='#ffffff', mistura=1, relevo=.4, prof=.012, rug=(.35, .95), sat=1, val=1, canto=.006, verniz=0, metal=0, var=.12, contraste=1, plano='foto', uso=None, volume=0, meio=.5):
    """Material de foto em escala real: usa a UV 'foto' (metros), relevo da foto e canto levemente arredondado."""
    q = No(nome); uv = q.n('UVMap', uv_map=plano); mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (1 / metros,) * 3; q.liga(uv.outputs[0], mp.inputs[0])
    def t(k, cor=False): x = q.n('TexImage', image=img(arq(tex, k), cor)); q.liga(mp.outputs[0], x.inputs[0]); return x.outputs[0]
    hs = q.n('HueSaturation'); hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val; fonte = t('cor', True)
    if contraste < 1: bc = q.n('Mix', data_type='RGBA'); bc.inputs[0].default_value = contraste; bc.inputs[6].default_value = (.4, .39, .38, 1); q.liga(fonte, bc.inputs[7]); fonte = bc.outputs[2]  # parede pintada: quase lisa
    q.liga(fonte, hs.inputs['Color'])
    mx = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); mx.inputs[0].default_value = mistura; q.liga(hs.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = rgb(tom)
    # manchas largas e suaves: nenhuma superfície real tem um tom só
    pos = q.n('NewGeometry'); ru = q.n('TexNoise'); ru.inputs['Scale'].default_value = .55; ru.inputs['Detail'].default_value = 5; q.liga(pos.outputs['Position'], ru.inputs['Vector'])
    fx = q.n('MapRange'); fx.inputs[1].default_value = .3; fx.inputs[2].default_value = .7; fx.inputs[3].default_value = 1 - var; fx.inputs[4].default_value = 1 + var * .4; q.liga(ru.outputs[0], fx.inputs[0])
    m2 = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); m2.inputs[0].default_value = 1; q.liga(mx.outputs[2], m2.inputs[6]); q.liga(fx.outputs[0], m2.inputs[7])
    r = q.n('MapRange'); r.inputs[3].default_value, r.inputs[4].default_value = rug; q.liga(t('rug'), r.inputs[0]); co_, ru_ = desgaste(q, m2.outputs[2], r.outputs[0], uso) if uso else (m2.outputs[2], r.outputs[0])
    p = q.n('BsdfPrincipled'); q.liga(co_, p.inputs['Base Color']); p.inputs['Metallic'].default_value = metal; q.liga(ru_, p.inputs['Roughness'])
    if volume: q.volume(t('alt'), volume, meio)
    b = q.n('Bump'); b.inputs['Strength'].default_value = relevo; b.inputs['Distance'].default_value = prof; q.liga(t('alt'), b.inputs['Height'])
    if canto: bv = q.n('Bevel', samples=4); bv.inputs['Radius'].default_value = canto; q.liga(bv.outputs[0], b.inputs['Normal'])
    q.liga(b.outputs[0], p.inputs['Normal']); p.inputs['Coat Weight'].default_value = verniz; p.inputs['Coat Roughness'].default_value = .12
    return q.fim(p.outputs[0])
def liso(nome, cor, rug=.5, metal=0, canto=.004, verniz=0, sheen=0, luz=0, corluz=None, uso=None):
    q = No(nome); p = q.n('BsdfPrincipled'); p.inputs['Base Color'].default_value = rgb(cor); p.inputs['Roughness'].default_value = rug; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = verniz; p.inputs['Coat Roughness'].default_value = .03; p.inputs['Sheen Weight'].default_value = sheen
    if uso: c_ = q.n('RGB'); c_.outputs[0].default_value = rgb(cor); r_ = q.n('Value'); r_.outputs[0].default_value = rug; a, b = desgaste(q, c_.outputs[0], r_.outputs[0], uso); q.liga(a, p.inputs['Base Color']); q.liga(b, p.inputs['Roughness'])
    if luz: p.inputs['Emission Color'].default_value = rgb(corluz or cor); p.inputs['Emission Strength'].default_value = luz
    if canto: bv = q.n('Bevel', samples=4); bv.inputs['Radius'].default_value = canto; q.liga(bv.outputs[0], p.inputs['Normal'])
    return q.fim(p.outputs[0])
def rampa(q, cor_, tons):
    """Troca a cor da foto por uma escala de tons (escuro, claro, onde o claro começa), mantendo o desenho da folha."""
    bw = q.n('RGBToBW'); q.liga(cor_, bw.inputs[0]); r = q.n('ValToRGB'); e = r.color_ramp.elements; e[0].color, e[1].color = rgb(tons[0]), rgb(tons[1]); e[0].position, e[1].position = .01, tons[2]; q.liga(bw.outputs[0], r.inputs[0]); return r.outputs[0]
def vidro(nome, cor='#f6faf8', ior=1.45, passa=.99):
    q = No(nome); tr = q.n('BsdfTransparent'); tr.inputs[0].default_value = tuple(c * passa for c in rgb(cor)[:3]) + (1,); gl = q.n('BsdfGlossy'); gl.inputs['Roughness'].default_value = .0; fr = q.n('Fresnel'); ge = q.n('NewGeometry'); io = q.n('MapRange'); io.inputs[3].default_value = ior; io.inputs[4].default_value = 1 / ior; q.liga(ge.outputs['Backfacing'], io.inputs[0]); q.liga(io.outputs[0], fr.inputs[0])  # lâmina fina: por trás, sem o inverso, o vidro virava espelho além de 44 graus
    lp = q.n('LightPath'); sem = q.n('Math', operation='SUBTRACT'); sem.inputs[0].default_value = 1; q.liga(lp.outputs['Is Shadow Ray'], sem.inputs[1]); fo = q.n('Value'); fo.name = 'reflexo'; fo.outputs[0].default_value = 1; rf = q.n('Math', operation='MULTIPLY'); q.liga(fr.outputs[0], rf.inputs[0]); q.liga(fo.outputs[0], rf.inputs[1]); f = q.n('Math', operation='MULTIPLY', use_clamp=True); q.liga(rf.outputs[0], f.inputs[0]); q.liga(sem.outputs[0], f.inputs[1])
    mx = q.n('MixShader'); q.liga(f.outputs[0], mx.inputs[0]); q.liga(tr.outputs[0], mx.inputs[1]); q.liga(gl.outputs[0], mx.inputs[2])
    P = ge.outputs['Position']; po_ = q.n('BsdfDiffuse'); po_.inputs[0].default_value = (.8, .78, .74, 1); suja = q.n('MixShader'); q.liga(conta(q, 'ADD', ruido(q, P, 2.4, 9, .45, .8, .002, .022), ruido(q, P, 1, 6, .58, .8, 0, .02, (14, 14, .8))), suja.inputs[0]); q.liga(mx.outputs[0], suja.inputs[1]); q.liga(po_.outputs[0], suja.inputs[2]); return q.fim(suja.outputs[0])  # pó e chuva seca: vidro perfeito é o que mais entrega o computador
def desenho(q, i):
    """Imagem que o próprio site desenhou (planta, calçada, quadros), com a repetição original."""
    p = f'/tmp/claude-0/desenho_{os.path.basename(BASE)}_{i["id"]}.png' if not os.path.isdir(os.path.dirname(SAIDA)) else os.path.join(os.path.dirname(SAIDA), f'desenho_{os.path.basename(BASE)}_{i["id"]}.png')
    with open(p, 'wb') as f: f.write(base64.b64decode(i['map']['png'].split(',')[1]))  # sempre: a numeração muda a cada exportação
    uv = q.n('UVMap', uv_map='site'); mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (*i['map']['rep'], 1); mp.inputs['Location'].default_value = (*i['map']['off'], 0); q.liga(uv.outputs[0], mp.inputs[0]); x = q.n('TexImage', image=img(p, True)); q.liga(mp.outputs[0], x.inputs[0]); return x
def com_desenho(nome, i, grao='concrete_wall_008', metros=2.2, rug=.85, relevo=.35, prof=.01, forca=.75, vc=False, acesa=0, uso=None, volume=0, ganho=1):
    """Desenho do site por cima do grão de uma foto: guarda a paginação certa e tira a cara de pintura chapada."""
    q = No(nome); x = desenho(q, i) if i.get('map', {}).get('png') else None
    uv = q.n('UVMap', uv_map='foto'); mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (1 / metros,) * 3; q.liga(uv.outputs[0], mp.inputs[0])
    g = q.n('TexImage', image=img(arq(grao, 'cor'), True)); q.liga(mp.outputs[0], g.inputs[0]); bw = q.n('RGBToBW'); q.liga(g.outputs[0], bw.inputs[0]); mr = q.n('MapRange'); mr.inputs[1].default_value = .1; mr.inputs[2].default_value = .55; mr.inputs[3].default_value = 1 - forca * .55; mr.inputs[4].default_value = 1 + forca * .25; q.liga(bw.outputs[0], mr.inputs[0])
    m = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); m.inputs[0].default_value = 1; m.inputs[7].default_value = tuple(v * ganho for v in rgb(i['cor'] or '#ffffff')[:3]) + (1,)
    cor_ = [x.outputs[0]] if x else []
    if vc: cor_.append(q.n('VertexColor', layer_name='cor').outputs[0])
    cor_.append(q.n('ObjectInfo').outputs['Color'])  # cor própria de cada cópia
    while len(cor_) > 1: a = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); a.inputs[0].default_value = 1; q.liga(cor_.pop(), a.inputs[6]); q.liga(cor_.pop(), a.inputs[7]); cor_.append(a.outputs[2])
    q.liga(cor_[0], m.inputs[6])
    m2 = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); m2.inputs[0].default_value = 1; q.liga(m.outputs[2], m2.inputs[6]); q.liga(mr.outputs[0], m2.inputs[7])
    p = q.n('BsdfPrincipled'); r_ = q.n('Value'); r_.outputs[0].default_value = rug; co_, ru_ = desgaste(q, m2.outputs[2], r_.outputs[0], uso) if uso else (m2.outputs[2], r_.outputs[0]); q.liga(co_, p.inputs['Base Color']); q.liga(ru_, p.inputs['Roughness'])
    if volume and x: bv_ = q.n('RGBToBW'); q.liga(x.outputs[0], bv_.inputs[0]); q.volume(faixa(q, bv_.outputs[0], .25, .6), volume, 1)  # só a junta desce
    a = q.n('TexImage', image=img(arq(grao, 'alt'))); q.liga(mp.outputs[0], a.inputs[0]); b = q.n('Bump'); b.inputs['Strength'].default_value = relevo; b.inputs['Distance'].default_value = prof * .5; q.liga(a.outputs[0], b.inputs['Height'])
    if x: b2 = q.n('Bump'); b2.inputs['Strength'].default_value = relevo; b2.inputs['Distance'].default_value = prof; q.liga(x.outputs[0], b2.inputs['Height']); q.liga(b.outputs[0], b2.inputs['Normal']); b = b2
    q.liga(b.outputs[0], p.inputs['Normal'])
    if acesa: p.inputs['Emission Strength'].default_value = acesa; e_ = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); e_.inputs[0].default_value = 1; e_.inputs[7].default_value = rgb('#ffbf7a'); q.liga(m.outputs[2], e_.inputs[6]); q.liga(e_.outputs[2], p.inputs['Emission Color'])
    if i.get('alfa') or i.get('transp'):
        if x: q.liga(x.outputs[1], p.inputs['Alpha'])
        elif i.get('op') is not None: p.inputs['Alpha'].default_value = i['op']
    return q.fim(p.outputs[0])
NOITE = HORA != 'dia'
def pedra_irregular(k, i, prof=.04):
    """Pedra assentada: o desenho de cada pedra é o do site; as manchas e a aspereza são calculadas, senão cada pedra fica lisa como azulejo."""
    q = No(k); x = desenho(q, i); pos = q.n('NewGeometry'); alt = []
    for e in (3.5, 26): r = q.n('TexNoise'); r.inputs['Scale'].default_value = e; r.inputs['Detail'].default_value = 9; r.inputs['Roughness'].default_value = .68; q.liga(pos.outputs['Position'], r.inputs['Vector']); alt.append(r.outputs[0])
    cor_ = x.outputs[0]
    for h, a, b in ((alt[0], .72, 1.2), (alt[1], .7, 1.25)): mr = q.n('MapRange'); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .7; mr.inputs[3].default_value = a; mr.inputs[4].default_value = b; q.liga(h, mr.inputs[0]); m = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); m.inputs[0].default_value = 1; q.liga(cor_, m.inputs[6]); q.liga(mr.outputs[0], m.inputs[7]); cor_ = m.outputs[2]
    m = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); m.inputs[0].default_value = 1; q.liga(cor_, m.inputs[6]); m.inputs[7].default_value = rgb(i['cor']); p = q.n('BsdfPrincipled'); q.liga(m.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .92; n = None
    for h, f in ((x.outputs[0], prof), (alt[0], prof * .8), (alt[1], prof * .3)): b = q.n('Bump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = f; q.liga(h, b.inputs['Height']); n and q.liga(n, b.inputs['Normal']); n = b.outputs[0]
    q.liga(n, p.inputs['Normal']); return q.fim(p.outputs[0])
def tabua(k, i, tom, val, sat=.75):
    """Fiadas de madeira: a foto dá o veio e o desenho do site abre a junta escura entre as réguas."""
    m = foto(k, 'oak_wood_planks', 1.2, tom, sat=sat, val=val, relevo=.3, prof=.004, rug=(.38, .68), plano='site'); q = No.__new__(No); q.m, q.t = m, m.node_tree; x = desenho(q, i); p = next(n for n in q.t.nodes if n.type == 'BSDF_PRINCIPLED')
    bw = q.n('RGBToBW'); q.liga(x.outputs[0], bw.inputs[0]); mr = q.n('MapRange'); mr.inputs[1].default_value = .02; mr.inputs[2].default_value = .07; mr.inputs[3].default_value = .22; q.liga(bw.outputs[0], mr.inputs[0])
    c = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); c.inputs[0].default_value = 1; q.liga(p.inputs['Base Color'].links[0].from_socket, c.inputs[6]); q.liga(mr.outputs[0], c.inputs[7]); b = q.n('Bump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .012; q.liga(mr.outputs[0], b.inputs['Height']); q.liga(p.inputs['Normal'].links[0].from_socket, b.inputs['Normal']); q.liga(c.outputs[2], p.inputs['Base Color']); q.liga(b.outputs[0], p.inputs['Normal']); return m
def grao(q, P, tam):
    """Grãos de `tam` metros: sorte de cada um (três números) e o relevo de bolinha."""
    v = q.n('TexVoronoi'); v.inputs['Scale'].default_value = 1 / tam; q.liga(P, v.inputs['Vector']); s_ = q.n('SeparateColor'); q.liga(v.outputs['Color'], s_.inputs[0]); return s_.outputs, faixa(q, v.outputs['Distance'], .1, .75, 1, 0)
def relevos(q, p, lista):
    n = None
    for h, f, k in lista: b = q.n('Bump'); b.inputs['Strength'].default_value = k; b.inputs['Distance'].default_value = f; q.liga(h, b.inputs['Height']); n and q.liga(n, b.inputs['Normal']); n = b.outputs[0]
    q.liga(n, p.inputs['Normal'])
def borracha(k, cor_):
    """Piso de parquinho: grão de borracha prensado, cada um com seu tom, e a marca de quem pisa."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']; s_, alto_ = grao(q, P, .0045); c = q.n('RGB'); c.outputs[0].default_value = rgb(TINTA.get(k.split('_')[0], cor_)); c = tinge(q, c.outputs[0], '#20261a', conta(q, 'MULTIPLY', s_[0], .5)); c = tinge(q, c, '#cfd0a8', conta(q, 'MULTIPLY', conta(q, 'GREATER_THAN', s_[1], .9), .28)); c = tinge(q, c, '#5b5444', conta(q, 'MULTIPLY', ruido(q, P, 1.3, 8, .45, .72), .35), 'MULTIPLY')
    r_ = q.n('Value'); r_.outputs[0].default_value = .82; c, r_ = desgaste(q, c, r_.outputs[0], 'piso'); p = q.n('BsdfPrincipled'); q.liga(c, p.inputs['Base Color']); q.liga(r_, p.inputs['Roughness']); relevos(q, p, ((ruido(q, P, 3, 4, .3, .7), .004, .5), (alto_, .0016, .8))); return q.fim(p.outputs[0])
TINTA = dict(saibro='#7e3c18', quadraAzul='#466a8a', quadraVerde='#57802f', borrachaEscura='#465f2c', borrachaClara='#97a052', borracha='#74853c', azul='#4b4e86')  # mais fechadas que no site: o sol da foto clareia
def quadra(k, cor_):
    """Piso acrílico: tinta fosca com areia fina, de tom quase igual em toda a quadra."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']; s_, alto_ = grao(q, P, .0028); c = q.n('RGB'); c.outputs[0].default_value = rgb(TINTA.get(k.split('_')[0], cor_)); c = tinge(q, c.outputs[0], '#ffffff', conta(q, 'MULTIPLY', s_[0], .05)); c = tinge(q, c, '#8f8a82', conta(q, 'MULTIPLY', ruido(q, P, 95, 3, .4, .66), .3), 'MULTIPLY'); c = tinge(q, c, '#e9dcc6', conta(q, 'MULTIPLY', ruido(q, P, .5, 10, .45, .8), .06)); c = tinge(q, c, '#4c4a46', conta(q, 'MULTIPLY', ruido(q, P, 2.6, 9, .56, .76), .3), 'MULTIPLY')
    r_ = q.n('Value'); r_.outputs[0].default_value = .84; c, r_ = desgaste(q, c, r_.outputs[0], 'piso'); p = q.n('BsdfPrincipled'); q.liga(c, p.inputs['Base Color']); q.liga(r_, p.inputs['Roughness']); relevos(q, p, ((ruido(q, P, .8, 5, .3, .7), .006, .35), (alto_, .0007, .75))); return q.fim(p.outputs[0])
def areia(k):
    """Quadra de areia: ondulação rasa, covas de pé que mudam a forma do chão e o grão."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']
    def covas(e, gira, es): mp = q.n('Mapping'); mp.inputs['Rotation'].default_value = (0, 0, gira); mp.inputs['Scale'].default_value = es; tr = q.n('TexNoise'); tr.inputs['Scale'].default_value = 3; q.liga(P, tr.inputs['Vector']); so = q.n('VectorMath', operation='SCALE'); so.inputs['Scale'].default_value = .14; q.liga(tr.outputs['Color'], so.inputs[0]); ad = q.n('VectorMath', operation='ADD'); q.liga(P, ad.inputs[0]); q.liga(so.outputs[0], ad.inputs[1]); q.liga(ad.outputs[0], mp.inputs[0]); v = q.n('TexVoronoi', feature='SMOOTH_F1'); v.inputs['Scale'].default_value = e; v.inputs['Smoothness'].default_value = .35; q.liga(mp.outputs[0], v.inputs['Vector']); return faixa(q, v.outputs['Distance'], .08, .5)
    pes = conta(q, 'MULTIPLY', covas(2.7, .5, (1, 1.8, 1)), covas(3.3, -.7, (1.9, 1, 1))); alt = conta(q, 'ADD', conta(q, 'MULTIPLY', pes, .5), conta(q, 'ADD', ruido(q, P, 1.1, 4, .3, .7, 0, .35), ruido(q, P, 11, 5, .3, .7, 0, .15))); q.volume(alt, .06, 0)
    s_, alto_ = grao(q, P, .0016); r = q.n('ValToRGB'); e = r.color_ramp.elements; e[0].color, e[1].color = rgb('#b79a72'), rgb('#ecdcbd'); e[0].position, e[1].position = .15, .85; q.liga(alt, r.inputs[0]); c = tinge(q, r.outputs[0], '#6b5236', conta(q, 'MULTIPLY', conta(q, 'GREATER_THAN', s_[0], .82), .35)); c = tinge(q, c, '#fff6e2', conta(q, 'MULTIPLY', conta(q, 'GREATER_THAN', s_[1], .8), .4)); c = tinge(q, c, '#c9ad83', conta(q, 'MULTIPLY', ruido(q, P, .6, 7, .4, .7), .4), 'MULTIPLY')
    p = q.n('BsdfPrincipled'); q.liga(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; relevos(q, p, ((ruido(q, P, 60, 5, .3, .7), .003, .6), (alto_, .0007, .8))); return q.fim(p.outputs[0])
def brasa(k):
    """Fundo da fogueira: carvão empilhado, aceso nas frestas."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']; v = q.n('TexVoronoi'); v.inputs['Scale'].default_value = 13; q.liga(P, v.inputs['Vector']); b = q.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); b.inputs['Scale'].default_value = 13; q.liga(P, b.inputs['Vector']); q.volume(faixa(q, v.outputs['Distance'], 0, .75, 1, 0), .06, 0)
    f = conta(q, 'MULTIPLY', faixa(q, b.outputs['Distance'], .01, .16, 1, 0), ruido(q, P, 6, 5, .35, .6)); p = q.n('BsdfPrincipled'); p.inputs['Base Color'].default_value = rgb('#1d1815'); p.inputs['Roughness'].default_value = .95; p.inputs['Emission Color'].default_value = rgb('#ff5a14'); q.liga(conta(q, 'MULTIPLY', f, 9), p.inputs['Emission Strength']); relevos(q, p, ((ruido(q, P, 40, 6, .3, .7), .006, .7),)); return q.fim(p.outputs[0])
def predio(n, i):
    """Portaria, clube e pisos do lazer (nomes de src/predios.js)."""
    k = f'{n}_{i["id"]}'; c = i['cor']; massa = lambda tom=c: foto(k, 'painted_plaster_wall', 2.4, tom, relevo=.18, prof=.004, rug=(.6, .9), sat=.12, val=2.05, var=.06); piso = lambda grao, metros, relevo, prof, forca: com_desenho(k, i, grao, metros, .9, relevo, prof, forca)
    teto = lambda: foto(k, 'painted_plaster_wall', 3.4, c, relevo=.03, prof=.002, rug=(.75, .95), sat=.05, val=2.1, var=.02, contraste=.15)  # forro pintado é liso: mancha ali parece infiltração
    F = dict(pedra=lambda: pedra_irregular(k, i), pedraClube=lambda: pedra_irregular(k, i), pisoPedra=lambda: pedra_irregular(k, i, .012), ripado=lambda: tabua(k, i, '#f0d2ac', .8), madeira=lambda: tabua(k, i, '#f0d2ac', .8), forro=lambda: tabua(k, i, '#e0b288', .6),
        nogueira=lambda: foto(k, 'walnut_veneer_02', 1.6, '#8f6c52', relevo=.1, prof=.002, rug=(.35, .6)), pergola=lambda: foto(k, 'oak_veneer_05', 1.2, '#e9cc9c', sat=.95, val=1.15, relevo=.3, prof=.003, rug=(.5, .8)), viga=lambda: foto(k, 'oak_veneer_05', 1.2, '#e9cc9c', sat=.95, val=1.15, relevo=.3, prof=.003, rug=(.5, .8)),
        concreto=lambda: foto(k, 'concrete_wall_008', 2.4, '#e4dfd6', sat=.3, val=1.8), reboco=massa, gesso=teto, branco=massa, forroS=teto, claro=massa, int=lambda: foto(k, 'painted_plaster_wall', 3.4, '#f4ece0', relevo=.05, prof=.002, rug=(.75, .95), sat=.05, val=2.2, var=.03, contraste=.25), obra=lambda: com_desenho(k, i, 'painted_plaster_wall', 1, .85, .7, .02, .1, ganho=2.1), terracota=lambda: massa('#b8603f'), terra=lambda: foto(k, 'red_laterite_soil_stones', 1.1, '#a08068', relevo=1, prof=.04, rug=(.9, 1), canto=0),
        porcelana=lambda: foto(k, 'large_floor_tiles_02', 3.2, '#dccbb0', sat=.2, val=1.75, relevo=.08, prof=.002, rug=(.16, .3), contraste=.4), chapa=lambda: com_desenho(k, i, rug=.45, relevo=.6, prof=.02, forca=.15), vidro=lambda: vidro(k), luz=lambda: lampada(k, 9 if NOITE else 2.4, 90 if NOITE else 45), led=lambda: lampada(k, 6, 14), fogo=lambda: brasa(k),
        linho=lambda: tecido(k, c), cru=lambda: tecido(k, c), verdeOliva=lambda: tecido(k, c), tapete=lambda: tecido(k, c, .8), musgo=lambda: tecido(k, '#3a4329'), sofa=lambda: tecido(k, '#434d30', .8), tecido=lambda: tecido(k, '#cfc3ae'), sebe=lambda: liso(k, '#1a260e', 1, canto=0),
        pisoClaro=lambda: piso('concrete_wall_008', 1.7, .4, .008, .9), vagas=lambda: piso('concrete_wall_008', 1.6, .5, .008, .8), gramado=lambda: piso('leafy_grass', 1.4, .8, .02, .9), forracao=lambda: piso('leafy_grass', 1.4, .8, .03, .9), brita=lambda: piso('asphalt_02', .9, 1, .04, .8), areia=lambda: areia(k), borracha=lambda: borracha(k, c), travertino=lambda: foto(k, 'concrete_wall_008', 1.5, '#e9dfd0', sat=.35, val=1.9, relevo=.04, prof=.001, rug=(.1, .3), uso='movel'),
        basquete=lambda: com_desenho(k, i, 'asphalt_02', .3, .55, .5, .0012, .1), linha=lambda: com_desenho(k, i, 'asphalt_02', .8, .7, .3, .001, .6, uso='piso'), azul=lambda: liso(k, TINTA['azul'], .32, uso='movel'),
        **{x: (lambda: liso(k, '#10171a', .05, verniz=1)) for x in ('guarita', 'visor', 'janela', 'janelao')}, **{x: (lambda: quadra(k, c)) for x in ('saibro', 'quadraAzul', 'quadraVerde')}, **{x: (lambda: borracha(k, c)) for x in ('borrachaEscura', 'borrachaClara')})
    return F[n]() if n in F else com_desenho(k, i, forca=.3) if i.get('map') else liso(k, c, i['rug'], i['met'])
def material(i):
    if (i['nome'] or '').startswith(('predio_', 'piso_')): return predio(i['nome'].split('_', 1)[1], i)
    n = i['nome'].replace('casa_', '') if i['nome'] else ''; id_ = i['id']; k = f'{n or "m"}_{id_}'
    if n.startswith('lata'): return None
    F = dict(
        branco=lambda: foto(k, 'painted_plaster_wall', 2.4, '#f6f1e8', relevo=.18, prof=.004, rug=(.6, .9), sat=.12, val=2.05, var=.06, uso='fora'),
        int=lambda: foto(k, 'painted_plaster_wall', 3.4, '#f4ece0', mistura=1, relevo=.05, prof=.002, rug=(.75, .95), sat=.05, val=2.2, var=.03, contraste=.25),
        forro=lambda: liso(k, '#f4efe6', .9), concreto=lambda: foto(k, 'concrete_wall_008', 2.4, '#e4dfd6', sat=.3, val=1.8, uso='fora'), passo=lambda: foto(k, 'concrete_wall_008', 2.2, '#f2ece1', sat=.25, val=2.0, uso='piso'),
        conc=lambda: foto(k, 'concrete_wall_008', 2.6, '#dfdad2', sat=.3, val=1.0), piso=lambda: foto(k, 'large_floor_tiles_02', 3.2, '#efe7da', sat=.25, val=1.9, relevo=.25, prof=.004, rug=(.3, .6), var=.1, uso='piso'),
        mad=lambda: foto(k, 'oak_wood_planks', 1.9, '#e8d6bd', sat=.6, val=.8, relevo=.3, prof=.004, rug=(.62, .86)), madE=lambda: foto(k, 'oak_wood_planks', 1.9, '#e8d6bd', sat=.6, val=.8, relevo=.3, prof=.004, rug=(.62, .86)),
        deck=lambda: foto(k, 'plank_flooring_04', 1.7, '#ffdfa8', sat=.8, val=2.35, relevo=.5, prof=.008, rug=(.4, .75), uso='deque'), assoalho=lambda: foto(k, 'laminate_floor_02', 2.4, '#f2e2c8', sat=.7, val=.95, relevo=.15, prof=.002, rug=(.34, .58), uso='piso'),
        pedra=lambda: foto(k, 'castle_wall_slates', 2.2, '#f3e6d6', sat=.6, val=1.15, relevo=.5, prof=.03, rug=(.75, 1), canto=0, volume=.055), preto=lambda: liso(k, '#17150f', .38, .4, uso='movel'), tronco=lambda: foto(k, 'bark_brown_02', .9, '#e8d6c2', sat=.7, val=1.3, relevo=1, prof=.02),
        sofa=lambda: tecido(k, i['cor'], .8), almofada=lambda: tecido(k, i['cor']), coral=lambda: tecido(k, i['cor']), tecido=lambda: tecido(k, '#d9d0c1'), pano=lambda: cortina(k),
        tapete=lambda: com_desenho(k, i, 'wool_boucle', .7, 1, .6, .008, .5), armario=lambda: liso(k, i['cor'], .42, canto=.003, uso='movel'), aro=lambda: liso(k, '#c9ccce', .22, .9), brita=lambda: foto(k, 'concrete_wall_008', 1, '#a39c8f'), solar=lambda: liso(k, '#0c1420', .12, .3, verniz=1), corten=lambda: foto(k, 'concrete_wall_008', 1.6, '#a5522c', sat=.6, val=1),
        telha=lambda: com_desenho(k, i), luz=lambda: lampada(k, 9 if NOITE else 1.7, 90 if NOITE else 28), lanterna=lambda: liso(k, '#7d1512', .2, verniz=1), brasa=lambda: liso(k, '#4a1808', .9, luz=6, corluz='#ff5a1a'), azul=lambda: foto(k, 'concrete_wall_008', 1.1, '#93d3d6', sat=.1, val=1.7, relevo=.3, prof=.004, rug=(.45, .8), canto=.015), chama=lambda: chama(k), agua=lambda: agua(k), raso=lambda: agua(k),
        janela=lambda: janela(k, i), campo=lambda: campo(k, i), sebe=lambda: liso(k, '#1a260e', 1, canto=0), cobogo=lambda: com_desenho(k, i), ripado=lambda: com_desenho(k, i, 'oak_wood_planks', 1.5))
    if i['cor'] == '#776c5a' and i.get('vc'): return terra(k) if ALTO else terra_de_perto(k)
    if i.get('alfa') and i['cor'] == '#e8e2ea': return lavanda(k, i)
    if i['cor'] == '#e8e4db' and not i['nome']: return tinta_gasta(k)
    if n.startswith('vidro'): return vidro(k)
    if n.startswith('quadro'): return com_desenho(k, i, 'rough_linen', .35, .8, .3, .002, .15)
    if n in F: return F[n]()
    if n in ('guia', 'sarjeta'): return foto(k, 'concrete_wall_008', 1.8, '#e6e1d8' if n == 'guia' else '#d8c9b2', sat=.35, val=1.7, relevo=.6, prof=.01, canto=.012, uso='calcada')
    if n in ('calcada', 'calcada_escura'): return com_desenho(k, i, 'concrete_wall_008', 1.7, .88, .45, .006, 1, uso='calcada', volume=.005)
    if n == 'casca': return foto(k, 'bark_brown_02', .5, '#c79f7d', relevo=1, prof=.03, canto=0, volume=.035, meio=0)  # só para cima, senão a calçada de baixo aparece
    if i['tipo'] == 'MeshBasicMaterial' or i['tipo'] == 'ShaderMaterial': return None
    if i.get('met', 0) > .9 and i.get('transp'): return vidro(k)
    if i.get('rug', 1) < .2 and not i.get('map'): return vidro(k, '#5f6b6c', 1.5, .5)
    return com_desenho(k, i, vc=i.get('vc'))
def lavanda(k, i):
    """Espiga lilás: a luz atravessa a flor; sem isso o canteiro na sombra fica quase preto."""
    q = No(k); x = desenho(q, i); v = q.n('VertexColor', layer_name='cor'); g = q.n('Gamma'); g.inputs[1].default_value = .45; q.liga(v.outputs[0], g.inputs[0]); m = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); m.inputs[0].default_value = 1; q.liga(x.outputs[0], m.inputs[6]); q.liga(g.outputs[0], m.inputs[7])
    h = q.n('HueSaturation'); h.inputs['Hue'].default_value = .545; h.inputs['Saturation'].default_value = .85; h.inputs['Value'].default_value = 1.4; q.liga(m.outputs[2], h.inputs['Color']); a, b = q.n('BsdfDiffuse'), q.n('BsdfTranslucent'); q.liga(h.outputs[0], a.inputs[0]); q.liga(h.outputs[0], b.inputs[0])
    s = q.n('MixShader'); s.inputs[0].default_value = .45; q.liga(a.outputs[0], s.inputs[1]); q.liga(b.outputs[0], s.inputs[2]); f = q.n('MixShader'); q.liga(x.outputs[1], f.inputs[0]); q.liga(q.n('BsdfTransparent').outputs[0], f.inputs[1]); q.liga(s.outputs[0], f.inputs[2]); return q.fim(f.outputs[0])
def terra(k, meio=74.3, borda=7.6):
    """Rua de terra vizinha: solo avermelhado batido, sulcos dos pneus, pedrisco e beirada irregular."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']; se = q.n('SeparateXYZ'); q.liga(P, se.inputs[0]); z = conta(q, 'ADD', conta(q, 'MULTIPLY', se.outputs[1], -1), conta(q, 'ADD', -meio, ruido(q, P, .22, 3, .3, .7, -.35, .35)))
    pista = conta(q, 'ABSOLUTE', conta(q, 'SUBTRACT', conta(q, 'ABSOLUTE', z, 0), 2), 0); sulco = conta(q, 'MULTIPLY', faixa(q, conta(q, 'ABSOLUTE', conta(q, 'SUBTRACT', pista, .75), 0), .1, .42, 1, 0), ruido(q, P, .5, 5, .3, .55, .45, 1))
    r = q.n('ValToRGB'); e = r.color_ramp.elements; e[0].color, e[1].color = rgb('#94654a'), rgb('#b58a69'); e[0].position, e[1].position = .1, .9; q.liga(ruido(q, P, .7, 12, .2, .8), r.inputs[0]); c = tinge(q, r.outputs[0], '#c79c76', conta(q, 'MULTIPLY', sulco, .55)); c = tinge(q, c, '#5f3a27', conta(q, 'MULTIPLY', ruido(q, P, 9, 8, .5, .8), .3))
    v = q.n('TexVoronoi'); v.inputs['Scale'].default_value = 26; q.liga(P, v.inputs['Vector']); sv = q.n('SeparateColor'); q.liga(v.outputs['Color'], sv.inputs[0]); pedra = conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', faixa(q, v.outputs['Distance'], .2, .38, 1, 0), conta(q, 'GREATER_THAN', sv.outputs[0], .72)), conta(q, 'SUBTRACT', 1, conta(q, 'MULTIPLY', sulco, .8))); c = tinge(q, c, '#b9a590', conta(q, 'MULTIPLY', pedra, .75))
    if ALTO: c = lava(q, tinge(q, c, '#8a7455', conta(q, 'ADD', .35, conta(q, 'MULTIPLY', ruido(q, P, .09, 9, .4, .65, estica=(.35, 1, 1)), .45))), .8, .84)
    p = q.n('BsdfPrincipled'); q.liga(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = .1; n = None
    for h, f in ((conta(q, 'MULTIPLY', sulco, -1), .06), (ruido(q, P, 2.2, 8, .25, .75), .05), (ruido(q, P, 30, 6, .3, .7), .008), (pedra, .012)): b = q.n('Bump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = f; q.liga(h, b.inputs['Height']); n and q.liga(n, b.inputs['Normal']); n = b.outputs[0]
    q.liga(n, p.inputs['Normal']); a = faixa(q, conta(q, 'ADD', conta(q, 'ABSOLUTE', z, 0), ruido(q, P, 2.5, 6, .3, .7, -.4, .4)), borda - .45, borda, 1, 0); m = q.n('MixShader'); q.liga(a, m.inputs[0]); q.liga(q.n('BsdfTransparent').outputs[0], m.inputs[1]); q.liga(p.outputs[0], m.inputs[2]); return q.fim(m.outputs[0])
def grumo(x, z, escala, semente):
    """Ruído suave em numpy, de 0 a 1."""
    r = np.random.default_rng(semente).random((256, 256)); u, v = np.asarray(x) * escala, np.asarray(z) * escala; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return (r[i % 256, j % 256] * (1 - a) + r[(i + 1) % 256, j % 256] * a) * (1 - b) + (r[i % 256, (j + 1) % 256] * (1 - a) + r[(i + 1) % 256, (j + 1) % 256] * a) * b
def relevo_rua(x, z, meio=74.3):
    """Altura da rua de terra (eixos do site), marca dos pneus, distância ao meio da pista e pontos baixos."""
    lado = z - meio + (grumo(x, z, .11, 1) - .5) * .9; a = np.abs(lado); sulco = sum(np.exp(-((a - t + (grumo(x, z, .3, s) - .5) * .28) / .19) ** 2) * (.35 + .65 * grumo(x, z, .16, s + 9)) for t, s in ((1.2, 2), (2.8, 3)))
    buraco = np.clip((grumo(x, z, .42, 4) - .7) / .16, 0, 1) * np.clip((6 - a) / 1.5, 0, 1); h = .1 - .115 * sulco + .03 * np.exp(-((a - 2) / .32) ** 2) + .04 * (grumo(x, z, .9, 5) - .5) + .022 * (grumo(x, z, 3.1, 6) - .5) + .01 * (grumo(x, z, 7.5, 7) - .5) - .055 * buraco
    desce = np.clip((lado - 5.4) / 2.2, 0, 1); h = -.112 + np.clip(h * np.clip((z - 68.4) / 1.3, .08, 1), .004, None); h = h - (h + .245) * desce * desce * (3 - 2 * desce)
    perto_ = np.clip((8.5 - np.abs(x + 97.26)) / 1.5, 0, 1) * np.clip((69.7 - z) / 1, 0, 1); sobra = .014 + .034 * (grumo(x, z, 1.7, 11) - .5) + .03 * (grumo(x, z, 8, 12) - .5) - .9 * np.clip(68.46 + .24 * (grumo(x, z, .6, 13) - .5) - z, 0, None); h = h + (sobra - h) * perto_  # em frente à portaria a terra sobe e escorre para cima da guia
    return h, np.clip(sulco, 0, 1), lado, np.clip(buraco + .3 * sulco, 0, 1)
def leito(cx):
    """Malha da rua de terra: fina perto de quem olha, larga ao longe."""
    p = [0.]; d_ = .06
    while p[-1] < 800: d_ = d_ if p[-1] < 14 else min(2.5, d_ * 1.05); p.append(p[-1] + d_)
    p = np.array(p); x = cx + np.concatenate([-p[:0:-1], p]); x = x[(x > -400) & (x < 400)]; z = np.arange(66.45, 83, .07); X, Z = np.meshgrid(x, z); h, su, la, ba = relevo_rua(X, Z); nx, nz = len(x), len(z); i = np.arange(nx * nz).reshape(nz, nx)
    me = bpy.data.meshes.new('riodoce'); me.from_pydata(np.stack([X, -Z, h], -1).reshape(-1, 3).tolist(), [], np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], -1).reshape(-1, 4).tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    for n, v in (('sulco', su), ('lado', la), ('baixo', ba)): me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', v.ravel().astype(np.float32))
    return me
def terra_de_perto(k):
    """Terra vermelha do Cerrado fotografada, em duas escalas para não repetir; poeira clara no sulco e barro escuro nos pontos baixos."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']; at = lambda n: q.n('Attribute', attribute_name=n).outputs['Fac']; su, ba, la = at('sulco'), at('baixo'), conta(q, 'ABSOLUTE', at('lado'), 0); onde = ruido(q, P, .8, 6, .42, .58)
    def t(ch, cor=False):
        r = []
        for m, g in ((2, .3), (3.3, 1.25)): mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (1 / m,) * 3; mp.inputs['Rotation'].default_value = (0, 0, g); q.liga(P, mp.inputs[0]); x = q.n('TexImage', image=img(arq('red_laterite_soil_stones', ch), cor)); q.liga(mp.outputs[0], x.inputs[0]); r.append(x.outputs[0])
        m = q.n('Mix', data_type='RGBA'); q.liga(onde, m.inputs[0]); q.liga(r[0], m.inputs[6]); q.liga(r[1], m.inputs[7]); return m.outputs[2]
    c = tinge(q, lava(q, t('cor', True), .82, 1.55), '#fff6e8', 1., 'MULTIPLY'); c = tinge(q, c, '#a97b5a', conta(q, 'MULTIPLY', conta(q, 'ADD', conta(q, 'MULTIPLY', su, .75), ruido(q, P, .33, 7, .45, .75, 0, .45)), .6)); c = tinge(q, c, '#5a2f20', conta(q, 'MULTIPLY', ba, ruido(q, P, 1.7, 7, .3, .6, .25, .7)))
    c = tinge(q, c, '#8a7a4c', conta(q, 'MULTIPLY', faixa(q, la, 5.9, 7.4), ruido(q, P, 3.4, 8, .42, .62, 0, .6))); c = tinge(q, c, '#a3896a', ruido(q, P, .14, 5, .35, .7, 0, .6), 'MULTIPLY')
    p = q.n('BsdfPrincipled'); q.liga(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = .1; n = None
    for h, f in ((ruido(q, P, 13, 7, .3, .7), .012), (t('alt'), .03)): b = q.n('Bump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = f; q.liga(h, b.inputs['Height']); n and q.liga(n, b.inputs['Normal']); n = b.outputs[0]
    q.liga(n, p.inputs['Normal']); a = faixa(q, conta(q, 'ADD', la, conta(q, 'ADD', ruido(q, P, 1.1, 6, .3, .7, -.55, .55), ruido(q, P, 7, 5, .3, .7, -.2, .2))), 7.0, 7.35, 1, 0); m = q.n('MixShader'); q.liga(a, m.inputs[0]); q.liga(q.n('BsdfTransparent').outputs[0], m.inputs[1]); q.liga(p.outputs[0], m.inputs[2]); return q.fim(m.outputs[0])
def tinta_gasta(k):
    """Faixa de pedestres: branco sujo, falhado onde o pneu passa."""
    q = No(k); P = q.n('NewGeometry').outputs['Position']; c = q.n('RGB'); c.outputs[0].default_value = rgb('#d8d3c6'); p = q.n('BsdfPrincipled'); p.inputs['Roughness'].default_value = .8; q.liga(tinge(q, c.outputs[0], '#8d8272', ruido(q, P, 1.6, 9, .4, .75, 0, .55)), p.inputs['Base Color'])
    falha = conta(q, 'MAXIMUM', conta(q, 'MULTIPLY', ruido(q, P, 14, 9, .5, .62), ruido(q, P, .8, 5, .38, .62)), ruido(q, P, 45, 5, .62, .7, 0, .6)); m = q.n('MixShader'); q.liga(falha, m.inputs[0]); q.liga(p.outputs[0], m.inputs[1]); q.liga(q.n('BsdfTransparent').outputs[0], m.inputs[2]); return q.fim(m.outputs[0])
def tecido(k, cor, metros=.5):
    m = foto(k, 'rough_linen', metros, cor, sat=0, val=2.0, relevo=.6, prof=.003, rug=(.8, 1), canto=.012, var=.05, contraste=.35); t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BUMP')  # vincos largos: sem eles o estofado parece inflado
    c = t.nodes.new('ShaderNodeBump'); r = t.nodes.new('ShaderNodeTexNoise'); g = t.nodes.new('ShaderNodeNewGeometry'); r.inputs['Scale'].default_value = 5; r.inputs['Detail'].default_value = 3; r.inputs['Distortion'].default_value = 1.2; c.inputs['Strength'].default_value = .45; c.inputs['Distance'].default_value = .02
    t.links.new(g.outputs['Position'], r.inputs['Vector']); t.links.new(r.outputs[0], c.inputs['Height']); t.links.new(b.inputs['Normal'].links[0].from_socket, c.inputs['Normal']); t.links.new(c.outputs[0], b.inputs['Normal']); return m
def janela(k, i):
    m = com_desenho(k, i, 'rough_linen', .5, .03, 0, 0, .15, acesa=2.2 if NOITE else 0); p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['IOR'].default_value = 1.9; return m  # vidro duplo de dia: reflete o quintal
def campo(k, i):
    """Terreno vizinho: o satélite dá os tons e a grama fotografada dá o grão; brilho baixo, senão de longe o campo parece água."""
    q = No(k); x = desenho(q, i); pos = q.n('NewGeometry'); mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (1 / 2.6,) * 3; q.liga(pos.outputs['Position'], mp.inputs[0]); g = q.n('TexImage', image=img(arq('leafy_grass', 'cor'), True)); q.liga(mp.outputs[0], g.inputs[0])
    r = q.n('TexNoise'); r.inputs['Scale'].default_value = .09; r.inputs['Detail'].default_value = 9; q.liga(pos.outputs['Position'], r.inputs['Vector']); s = q.n('MapRange'); s.inputs[1].default_value = .42; s.inputs[2].default_value = .62; q.liga(r.outputs[0], s.inputs[0])
    a = q.n('Mix', data_type='RGBA'); q.liga(s.outputs[0], a.inputs[0]); q.liga(rampa(q, g.outputs[0], ('#2c3a14', '#7f9142', .5)), a.inputs[6]); q.liga(rampa(q, g.outputs[0], ('#54492a', '#ac9a60', .5)), a.inputs[7]); b = q.n('Mix', data_type='RGBA'); b.inputs[0].default_value = .35; q.liga(a.outputs[2], b.inputs[6]); q.liga(x.outputs[0], b.inputs[7])
    co = b.outputs[2]  # touceiras, capim seco e terra aparecendo
    P = pos.outputs['Position']; co = tinge(q, co, '#a5925f', conta(q, 'MULTIPLY', ruido(q, P, .05, 12, .47, .62), .6)); co = tinge(q, co, '#333d1b', conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', ruido(q, P, .55, 6, .52, .6), ruido(q, P, .06, 5, .35, .6)), .75)); co = lava(q, tinge(q, co, '#2e371a', conta(q, 'MULTIPLY', ruido(q, P, 2.4, 5, .55, .68), .5)), .76, .82)
    if not ALTO: co = lava(q, tinge(q, co, '#6b4a30', ruido(q, P, .5, 8, .4, .7, .3, .85)), .9, .6)  # do chão, o que aparece entre as touceiras é terra e palha
    p = q.n('BsdfPrincipled'); q.liga(co, p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = .05; return q.fim(p.outputs[0])
def cortina(k):
    q = No(k); a = q.n('BsdfDiffuse'); b = q.n('BsdfTranslucent'); a.inputs[0].default_value = b.inputs[0].default_value = rgb('#f3ece0'); m = q.n('MixShader'); m.inputs[0].default_value = .45; g = q.n('NewGeometry'); bu = q.n('Bump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .012; q.liga(conta(q, 'ADD', ruido(q, g.outputs['Position'], 7, 4, .3, .7), ruido(q, g.outputs['Position'], 1, 2, .3, .7, 0, .12, estica=(260, 260, 90))), bu.inputs['Height']); q.liga(bu.outputs[0], a.inputs['Normal']); q.liga(bu.outputs[0], b.inputs['Normal']); q.liga(a.outputs[0], m.inputs[1]); q.liga(b.outputs[0], m.inputs[2]); return q.fim(m.outputs[0])
def chama(k):
    """Fogo da lareira: línguas de ruído que afinam para cima, com luz própria; o desenho do site lia como papel recortado."""
    q = No(k); u = q.n('UVMap', uv_map='site'); se = q.n('SeparateXYZ'); q.liga(u.outputs[0], se.inputs[0]); mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (5, 1.5, 1); q.liga(u.outputs[0], mp.inputs[0]); r = q.n('TexNoise'); r.inputs['Scale'].default_value = 1; r.inputs['Detail'].default_value = 5; r.inputs['Distortion'].default_value = 1.1; q.liga(mp.outputs[0], r.inputs['Vector'])
    lado = conta(q, 'POWER', conta(q, 'ABSOLUTE', conta(q, 'SUBTRACT', se.outputs[0], .5), 0), 2); f = conta(q, 'SUBTRACT', conta(q, 'ADD', conta(q, 'MULTIPLY', r.outputs[0], 2.6), -.35), conta(q, 'ADD', conta(q, 'MULTIPLY', se.outputs[1], 1.7), conta(q, 'MULTIPLY', lado, 4.5)))
    c = q.n('ValToRGB'); e = c.color_ramp.elements; e[0].color, e[1].color = rgb('#c22a04'), rgb('#ffe2a0'); e[0].position, e[1].position = .1, 1; e.new(.45).color = rgb('#ff7a18'); q.liga(f, c.inputs[0]); em = q.n('Emission'); q.liga(c.outputs[0], em.inputs[0]); fo = q.n('MapRange'); fo.inputs[1].default_value = .05; fo.inputs[2].default_value = 1; fo.inputs[3].default_value = 1.2; fo.inputs[4].default_value = 9; q.liga(f, fo.inputs[0]); q.liga(fo.outputs[0], em.inputs[1])
    a = q.n('MapRange', interpolation_type='SMOOTHSTEP'); a.inputs[1].default_value = .02; a.inputs[2].default_value = .5; q.liga(f, a.inputs[0]); m = q.n('MixShader'); q.liga(a.outputs[0], m.inputs[0]); q.liga(q.n('BsdfTransparent').outputs[0], m.inputs[1]); q.liga(em.outputs[0], m.inputs[2]); return q.fim(m.outputs[0])
def lampada(k, ve, joga):
    q = No(k); e = q.n('Emission'); e.inputs[0].default_value = rgb('#ffd9ab' if NOITE else '#ffeedb'); lp = q.n('LightPath'); m = q.n('MapRange'); m.inputs[3].default_value = joga; q.liga(lp.outputs['Is Camera Ray'], m.inputs[0]); lw = q.n('LayerWeight'); fa = q.n('MapRange'); fa.inputs[3].default_value = ve; fa.inputs[4].default_value = ve * .45; q.liga(lw.outputs['Facing'], fa.inputs[0]); q.liga(fa.outputs[0], m.inputs[4]); q.liga(m.outputs[0], e.inputs[1]); return q.fim(e.outputs[0])
def agua(k):
    q = No(k); g = q.n('BsdfGlass'); g.inputs['IOR'].default_value = 1.33; g.inputs['Roughness'].default_value = 0; g.inputs[0].default_value = (.86, .97, .98, 1); pos = q.n('NewGeometry'); alt = []
    for e, f in ((1.1, 1), (3.1, .45), (8, .16)): r = q.n('TexNoise'); r.inputs['Scale'].default_value = e; r.inputs['Detail'].default_value = 2; q.liga(pos.outputs['Position'], r.inputs['Vector']); v = q.n('Math', operation='MULTIPLY'); v.inputs[1].default_value = f; q.liga(r.outputs[0], v.inputs[0]); alt.append(v.outputs[0])
    s = alt[0]
    for x in alt[1:]: a = q.n('Math', operation='ADD'); q.liga(s, a.inputs[0]); q.liga(x, a.inputs[1]); s = a.outputs[0]
    b = q.n('Bump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .035; q.liga(s, b.inputs['Height']); q.liga(b.outputs[0], g.inputs['Normal'])
    t = q.n('BsdfTransparent'); t.inputs[0].default_value = (.75, .95, .97, 1); lp = q.n('LightPath'); m = q.n('MixShader'); q.liga(lp.outputs['Is Shadow Ray'], m.inputs[0]); q.liga(g.outputs[0], m.inputs[1]); q.liga(t.outputs[0], m.inputs[2]); return q.fim(m.outputs[0])

# ---------- geometria ----------
def uv_foto(co, tri, veio):
    """UV em metros por triângulo: na madeira, o veio segue o lado mais comprido da peça; no resto, u é horizontal e v é o prumo."""
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]; n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    ch = np.abs(n[:, 1]) > .7; u = np.cross(np.tile([0., 1, 0], (len(n), 1)), n); u[ch] = [1, 0, 0]; u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9)
    if veio:
        L = np.stack([b - a, c - b, a - c], 1); t = np.linalg.norm(L, axis=2); o = np.argsort(t, axis=1)[:, 1]; e = L[np.arange(len(L)), o]; e = e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); s = np.sign(e[np.arange(len(e)), np.argmax(np.abs(e), 1)]); u = e * s[:, None]
    v = np.cross(n, u); s = np.where(np.abs(v[:, 1]) > .3, np.sign(v[:, 1]), 1); v *= s[:, None]
    return np.stack([np.stack([(p * u).sum(1), (p * v).sum(1)], 1) for p in (a, b, c)], 1).reshape(-1, 2)
VEIO = {'predio_nogueira', 'predio_pergola', 'predio_viga', 'casa_mad', 'casa_madE', 'casa_deck', 'casa_assoalho', 'casa_tronco'}
nomes = {i['id']: i for i in d['mats']}; feitos = {}
def mat(i):
    if i not in feitos: feitos[i] = material(nomes[i])
    return feitos[i]
def matriz(m): return Matrix([m[i::4] for i in range(4)])
def malha(nome, co, tri, mundo, veio, uv=None, cor=None, mats=(), im=None, nor=None):
    me = bpy.data.meshes.new(nome); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.astype(np.float32).ravel()); k = len(tri); me.loops.add(k * 3); me.loops.foreach_set('vertex_index', tri.astype(np.int32).ravel()); me.polygons.add(k); me.polygons.foreach_set('loop_start', np.arange(0, k * 3, 3, dtype=np.int32))
    if im is not None: me.polygons.foreach_set('material_index', im.astype(np.int32))
    wc = co if mundo is None else (np.c_[co, np.ones(len(co))] @ np.array(mundo).T)[:, :3]
    me.uv_layers.new(name='foto').data.foreach_set('uv', uv_foto(wc, tri, veio).astype(np.float32).ravel())
    if uv is not None: me.uv_layers.new(name='site').data.foreach_set('uv', uv[tri.ravel()].ravel())
    if cor is not None: me.color_attributes.new('cor', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.c_[cor[tri.ravel()], np.ones(k * 3)].astype(np.float32).ravel())
    for m in mats: me.materials.append(m)
    me.update()
    if nor is not None and k: me.polygons.foreach_set('use_smooth', np.ones(k, bool)); me.normals_split_custom_set_from_vertices([tuple(x) for x in nor])
    return me
def objeto(nome, me, m, col=raiz): o = bpy.data.objects.new(nome, me); o.matrix_world = m; col.objects.link(o); return o
def carrega(p):
    n = p['nv']; co = tab(p['pos'], n * 3).reshape(-1, 3); tri = tab(p['idx'], p['ni'], np.uint32).reshape(-1, 3); uv = tab(p['uv'], n * 2).reshape(-1, 2) if p['uv'] is not None else None; cor = tab(p['cor'], n * 3).reshape(-1, 3) if p['cor'] is not None else None; nor = tab(p['nor'], n * 3).reshape(-1, 3) if p['nor'] is not None else None
    return co, tri, uv, cor, nor
def instancias(p): return [matriz(p['M']) @ matriz(x) for x in tab(p['inst']['m'], p['inst']['n'] * 16).reshape(-1, 16).tolist()]
def carimba(nome, mats, filho, col=raiz):
    """Repete 'filho' em cada matriz (uma face por cópia): milhares de plantas sem pesar na memória."""
    if not mats: return
    q = np.array([[-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0]]); co = np.concatenate([(np.c_[q, np.ones(4)] @ np.array(m).T)[:, :3] for m in mats]); me = bpy.data.meshes.new(nome); me.from_pydata(co.tolist(), [], [list(range(i, i + 4)) for i in range(0, len(co), 4)]); o = bpy.data.objects.new(nome, me); col.objects.link(o)
    o.instance_type = 'FACES'; o.use_instance_faces_scale = True; o.show_instancer_for_render = False; o.show_instancer_for_viewport = False; f = filho.copy(); raiz.objects.link(f); f.parent = o; f.matrix_parent_inverse = Matrix(); f.matrix_basis = Matrix.Identity(4) if not filho.get('base') else Matrix(np.array(filho['base']).reshape(4, 4).tolist()); return o
# ---------- estofado com tecido simulado ----------
def caixa(L, W, H, p):
    """Capa de almofadão em malha fina: vértices, faces, UV em metros por canto e índice da grade."""
    v, f, uv, ix = [], [], [], {}; nx, ny, nz = (max(2, round(a / p)) for a in (L, W, H))
    def pt(t):
        if t not in ix: ix[t] = len(v); v.append(((t[0] / nx - .5) * L, (t[1] / ny - .5) * W, (t[2] / nz - .5) * H))
        return ix[t]
    for a, b, da, db, lados in ((nx, ny, L / nx, W / ny, ((lambda i, j: (i, j, nz), 0), (lambda i, j: (i, j, 0), 1))), (nx, nz, L / nx, H / nz, ((lambda i, j: (i, 0, j), 0), (lambda i, j: (i, ny, j), 1))), (ny, nz, W / ny, H / nz, ((lambda i, j: (nx, i, j), 0), (lambda i, j: (0, i, j), 1)))):
        for onde, inv in lados:
            for i in range(a):
                for j in range(b): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)][::-1 if inv else 1]; f.append([pt(onde(*k)) for k in q]); uv += [(x * da, y * db) for x, y in q]
    return np.array(v), f, uv, ix, (nx, ny, nz)
def simula(v, f, pano, franze, sobra, pressao, quadros=26):
    """Enche a capa com ar e deixa o pano assentar (sem gravidade: a peça volta depois à medida do site)."""
    me = bpy.data.meshes.new('t'); me.from_pydata(v.tolist(), [], f); o = bpy.data.objects.new('t', me); raiz.objects.link(o); g = o.vertex_groups.new(name='pano')
    for i, w in enumerate(pano): g.add([i], float(w), 'REPLACE')
    m = o.modifiers.new('pano', 'CLOTH'); t = m.settings; t.quality = 6; t.mass = .2; t.tension_stiffness = t.compression_stiffness = 20; t.shear_stiffness = 5; t.bending_stiffness = .15; t.tension_damping = t.compression_damping = t.shear_damping = 12; t.air_damping = 5
    t.vertex_group_shrink = 'pano'; t.shrink_min = franze; t.shrink_max = -sobra; t.use_pressure = True; t.uniform_pressure_force = pressao; t.effector_weights.gravity = 0; m.collision_settings.use_collision = False; m.point_cache.frame_end = quadros
    for q in range(1, quadros + 1): cena.frame_set(q)
    w = np.empty(len(v) * 3, np.float32); o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices.foreach_get('co', w); bpy.data.objects.remove(o); cena.frame_set(1); return w.reshape(-1, 3)
CAPAS = {}
def capa(L, W, H, jeito):
    """Capa costurada: a borda franze, o meio sobra. Peças iguais usam a mesma conta."""
    k = (*(round(x, 2) for x in (L, W, H)), jeito)
    if k in CAPAS: return CAPAS[k]
    murcho, franze, sobra, pressao, raio = dict(solta=(.92, .006, .03, .5, .07), justa=(.97, .003, .012, .35, .022), almofada=(.45, 0, .03, 2, .10), cama=(.9, .015, .045, .25, .05), manta=(1, 0, .028, .1, .03))[jeito]
    v, f, uv, ix, (nx, ny, nz) = caixa(L, W, H, max(.012, min(.03, max(L, W) / 40))); q = v.copy(); raio = min(raio, W * .3); a = np.array([L / 2 - raio, W / 2 - raio]); d = np.maximum(np.abs(q[:, :2]) - a, 0); n = np.linalg.norm(d, axis=1)
    q[:, :2] = np.where(d.min(1)[:, None] > 0, np.sign(q[:, :2]) * (a + d * (d.max(1) / np.maximum(n, 1e-9))[:, None]), q[:, :2]); q[:, 2] *= murcho  # quina redonda, vista de cima
    face = np.abs(np.abs(v[:, 2]) - H / 2) < 1e-6; pano = np.where(face, np.clip(np.minimum(L / 2 - np.abs(v[:, 0]), W / 2 - np.abs(v[:, 1])) / .035, 0, 1), np.clip((H / 2 - np.abs(v[:, 2])) / .035, 0, 1))
    w = simula(q + rng.normal(0, .0012, q.shape), f, pano, franze, sobra, pressao); lo, hi = w.min(0), w.max(0); w = (w - (lo + hi) / 2) * np.array([L, W, H]) / (hi - lo)
    if jeito not in ('cama', 'manta'):  # vivo: o cordãozinho da costura
        w, uv = list(map(tuple, w)), list(uv)
        for z in ((nz // 2,) if jeito == 'almofada' else (0, nz)):
            l = [ix[i, 0, z] for i in range(nx)] + [ix[nx, j, z] for j in range(ny)] + [ix[i, ny, z] for i in range(nx, 0, -1)] + [ix[0, j, z] for j in range(ny, 0, -1)]; P = np.array([w[i] for i in l]); P = (P + np.roll(P, 1, 0) + np.roll(P, -1, 0)) / 3; t = np.roll(P, -1, 0) - np.roll(P, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); a = np.cross(t, [0, 0, 1.]); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a); r = .004; P += a * r * .8 * np.sign((a * P).sum(1, keepdims=True)); b0, m = len(w), len(l)
            for i in range(m): w += [tuple(P[i] + r * (math.cos(g) * a[i] + math.sin(g) * b[i])) for g in np.arange(6) * math.pi / 3]
            for i in range(m):
                for j in range(6): f.append([b0 + i * 6 + j, b0 + i * 6 + (j + 1) % 6, b0 + (i + 1) % m * 6 + (j + 1) % 6, b0 + (i + 1) % m * 6 + j]); uv += [(i * .02, j * .004), (i * .02, j * .004 + .004), (i * .02 + .02, j * .004 + .004), (i * .02 + .02, j * .004)]
        w = np.array(w)
    CAPAS[k] = w, f, uv; return CAPAS[k]
def pecas(co, tri):
    """Separa as peças soltas de uma malha: índices dos triângulos de cada uma."""
    _, inv = np.unique(co.round(4), axis=0, return_inverse=True); t = inv.ravel()[tri]; pai = list(range(t.max() + 1))
    def raiz_(a):
        while pai[a] != a: pai[a] = pai[pai[a]]; a = pai[a]
        return a
    for a, b, c in t.tolist(): pai[raiz_(b)] = raiz_(a); pai[raiz_(c)] = raiz_(a)
    g = np.array([raiz_(a) for a in t[:, 0].tolist()]); return [np.where(g == x)[0] for x in np.unique(g)]
def estofa(nm, co, tri, M, m):
    """Troca cada bloco de canto arredondado (assento, encosto, almofada, colchão) por uma capa simulada na mesma medida; cortina lisa vira cortina franzida. Devolve o que não mudou."""
    fica = np.ones(len(tri), bool); V, F, U = [], [], []; n0 = 0
    def junta(w, f, uv): nonlocal n0; V.append(w); F.extend([[i + n0 for i in q] for q in f]); U.extend(uv); n0 += len(w)
    for ts in pecas(co, tri):
        pt = co[tri[ts]]; q = pt.reshape(-1, 3)
        if nm == 'casa_pano' and np.ptp(q[:, 1]) > 1.5:
            e = 0 if np.ptp(q[:, 0]) > np.ptp(q[:, 2]) else 2; lo, hi = q.min(0), q.max(0); L, H = hi[e] - lo[e], hi[1] - lo[1]; c = (lo[2 - e] + hi[2 - e]) / 2; nx, nz = round(L / .008), 50; x, z = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, nz + 1)); fa = random.uniform(0, 6)
            on = 2 * math.pi * (x * L / .115 + .16 * np.sin(x * 9 + fa) + .10 * np.sin(z * 2.6 + x * 17 + fa)); am = (.022 + .022 * z) * (1 + .35 * np.sin(x * 23 + fa * 2)); w = np.zeros((nz + 1, nx + 1, 3)); w[..., e] = lo[e] + L * x + .010 * np.sin(on * 2) * (.4 + z); w[..., 1] = hi[1] - H * z; w[..., 2 - e] = c + am * np.sin(on) + .012 * z * np.sin(x * 5 + fa)
            f = [[i * (nx + 1) + j, i * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j] for i in range(nz) for j in range(nx)]; junta(w.reshape(-1, 3), f, [(k % (nx + 1) / nx * L * 1.9, k // (nx + 1) / nz * H) for q_ in f for k in q_]); fica[ts] = False; continue
        if len(ts) != 108 or nm == 'casa_pano': continue
        n = np.cross(pt[:, 1] - pt[:, 0], pt[:, 2] - pt[:, 0]); ar = np.linalg.norm(n, axis=1); n /= np.maximum(ar[:, None], 1e-9); a = n[ar.argmax()]; b = n[np.where(np.abs(n @ a) < .1, ar, 0).argmax()]; R = np.stack([a, b, np.cross(a, b)]); p = q @ R.T; lo, hi = p.min(0), p.max(0); tam = hi - lo; o = np.argsort(-tam); L, W, H = tam[o]
        if H < .05: continue
        jeito = 'cama' if W > 1.1 else 'manta' if nm == 'casa_sofa' and L > 1.9 and W < .65 and H < .3 else 'almofada' if nm == 'casa_almofada' or H > .2 and W < .5 and L > .7 and nm == 'casa_tecido' else 'justa' if W > .9 or L > 1.5 or H < .12 or W / L < .75 and nm == 'casa_sofa' and L > .9 else 'solta'
        if jeito == 'manta': L += .03; H += .032  # por cima do edredom, que estufa
        w, f, uv = capa(L, W, H, jeito); E = R[o]; E[2] *= np.sign(np.linalg.det(E)); gira = np.diag(random.choice([(1, 1, 1), (-1, -1, 1), (1, -1, -1), (-1, 1, -1)])); junta(w @ gira @ E + ((lo + hi) / 2) @ R, f, uv); fica[ts] = False
    if V: me = bpy.data.meshes.new(nm + '_pano'); me.from_pydata(np.concatenate(V).tolist(), [], F); me.uv_layers.new(name='foto').data.foreach_set('uv', np.array(U, np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.materials.append(m); objeto(nm + '_pano', me, C @ M)
    return tri[fica]
def fina(o):
    """Malha que se divide sozinha até o tamanho do pixel, para o relevo da pedra mudar a forma de verdade."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free(); m = o.modifiers.new('fina', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.levels = m.render_levels = 1; m.use_adaptive_subdivision = True; m.adaptive_pixel_size = 3
def traz(mod, filtro):
    f = f'{MAT}/mod/{mod}/{mod}.blend'
    with bpy.data.libraries.load(f, link=False) as (de, para): para.objects = [o for o in de.objects if filtro(o)]
    return [o for o in para.objects if o and o.type == 'MESH']
def une(nome, objs, manter=False):
    """Junta as peças de um modelo num objeto só, com a base no chão."""
    c = bpy.data.collections.new('tmp'); raiz.children.link(c); cop = []
    for o in objs: x = o.copy(); x.data = o.data.copy(); x.modifiers.clear(); x.parent = None; x.matrix_world = o.matrix_world.copy() if manter else Matrix(); c.objects.link(x); cop.append(x)
    with bpy.context.temp_override(active_object=cop[0], selected_editable_objects=cop, selected_objects=cop): bpy.ops.object.join()
    o = cop[0]; o.name = nome; raiz.children.unlink(c); return o

# ---------- o que sai do site e é trocado ----------
camera = Vector(d['cam']['pos']); olhos = [camera] + [Vector(tuple(map(float, v.split(',')))) for v in os.environ.get('VISTAS', '').split()]
carros, folhas, sebes, troncos, sol_alvo = [], [], [], {}, None
grupos_carro = [p for p in d['partes'] if any((nomes[x]['nome'] or '').startswith('casa_lata') for x in (p['mat'] if isinstance(p['mat'], list) else [p['mat']])) and p['nv'] > 40]
caixas = []  # onde está o carro antigo: (primeira matriz, min, max)
for p in grupos_carro:
    co = carrega(p)[0]; ms = instancias(p) if p['inst'] else [matriz(p['M'])]; lo, hi = co.min(0), co.max(0)
    if hi[2] - lo[2] < 3 and hi[0] - lo[0] < 3: continue
    caixas.append((p['inst']['n'] if p['inst'] else 0, tuple(np.round(np.array(ms[0]).ravel(), 2)), lo - [.3, .6, .35], hi + [.3, .3, .35])); carros += [(m @ Vector(((lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2)), m.to_3x3() @ (Vector((-1, 0, 0)) if hi[0] - lo[0] > hi[2] - lo[2] else Vector((0, 0, 1)))) for m in ms]
def sem_carro(p, co, tri):
    ms0 = tuple(np.round(np.array((instancias(p) if p['inst'] else [matriz(p['M'])])[0]).ravel(), 2)); n = p['inst']['n'] if p['inst'] else 0
    for k, m, lo, hi in caixas:
        if k == n and m == ms0: tri = tri[~((co[tri] >= lo) & (co[tri] <= hi)).all(axis=(1, 2))]
    return tri
jardim = {}
FORA_ = ('copa:', 'moita:', 'mata', 'grama'); POLI = (-105.7, -21.3, 7.9, 13.2)  # poliesportiva: x, z, meia largura, meio fundo
QUADRAS = [tuple((v - m) * 19 / 210 for v, m in zip(q, (1289, 829.5) * 2)) for q in ((46.7, 38, 216.7, 450), (250, 30, 361.7, 252), (249, 309, 361, 507), (46.7, 452, 204.5, 726))]  # x0, z0, x1, z1 no site: as mesmas medidas de BEDS em predios.js
AREIA = (-89.03, -38.14, 5.2, 9.1)  # quadra de areia no site: meio (x, z) e meias medidas
chao_ob = None; solidos = []; piscinas = []; vasos = []; QUADRO_LADO = liso('quadro_lado', '#17150f', .5)
for p in d['partes']:
    ids = p['mat'] if isinstance(p['mat'], list) else [p['mat']]; nm = nomes[ids[0]]['nome'] or ''
    if nm == 'predio_planta': co = carrega(p)[0].reshape(4, -1, 3); vasos = [(*co[j].mean(0)[[0, 2]], float(co[j][:, 1].min()), float(np.ptp(co[j][:, 1]))) for j in range(4)]; continue  # os quatro vasos do salão ganham planta de verdade
    if p['nome'] == 'riodoce':  # inteira, também por cima do trecho pintado na planta, para não ter emenda no meio da pista
        if not ALTO: me = leito(min(olhos, key=lambda v: abs(v.z - 74.3)).x); me.materials.append(mat(ids[0])); objeto('riodoce', me, Matrix()); continue
        me = bpy.data.meshes.new('riodoce'); me.from_pydata([(-400, -83, -.112), (400, -83, -.112), (400, -66.45, -.112), (-400, -66.45, -.112)], [], [(0, 1, 2, 3)]); me.materials.append(mat(ids[0])); objeto('riodoce', me, Matrix()); continue
    if p['nome'] == 'jardim:2': jardim.setdefault('2', []).extend(instancias(p))  # a flor vai com o desenho do site, com folhagem verde por baixo
    if p['nome'] in ('jardim:0', 'jardim:1', 'jardim:3'): jardim.setdefault(p['nome'][7:], []).extend(instancias(p)); continue
    if p['nome'] == 'copa:palma': troncos['palma'] = instancias(p); continue
    if p['nome'] == 'tronco:palma': continue
    if p['nome'].startswith('tronco:'): troncos[p['nome'][7:]] = instancias(p); continue
    if p['nome'] == 'mata': troncos['mata'] = instancias(p); continue
    if p['nome'] == 'moita:longe': troncos['moita'] = instancias(p); continue
    if p['nome'].startswith(FORA_) or nm.startswith('casa_lata') or nm in ('casa_halo',): continue
    if not nm and not p['nome'] and p['nv'] == 4 and p['inst'] and nomes[ids[0]]['tipo'] == 'MeshStandardMaterial' and nomes[ids[0]].get('transp') and nomes[ids[0]].get('map'): continue  # placa de pétalas do site: aqui as flores caem uma a uma
    co, tri, uv, cor, nor = carrega(p); tri = sem_carro(p, co, tri) if nm.startswith('casa_') else tri
    if not len(tri): continue
    if nm == 'predio_linha': co = co.copy(); na = (abs(co[:, 0] - AREIA[0]) < AREIA[2]) & (abs(co[:, 2] - AREIA[1]) < AREIA[3]); po_ = (abs(co[:, 0] - POLI[0]) < POLI[2]) & (abs(co[:, 2] - POLI[1]) < POLI[3]); co[:, 1] = np.where(na, .076, np.where(po_, .019, .013)) + (np.arange(len(co)) // 4 % 25) * 2e-5  # tinta rente ao piso (no site flutua 3 cm e faria sombra); só a fita da areia tem altura
    ms = instancias(p) if p['inst'] else [matriz(p['M'])]
    if nm == 'casa_agua' and not p['inst']: v = np.array([ms[0] @ Vector(x) for x in co[np.unique(tri)]]); piscinas.append((v.min(0), v.max(0))); continue  # vira bacia de verdade, no fim
    if nm in ('casa_verde', 'casa_viva'):  # cada cartão de folha vira um ramo de verdade
        q = co[tri[::2, 0]], co[tri[::2, 1]], co[tri[::2, 2]]; (folhas if nm == 'casa_verde' else sebes).append((ms, q, bool(p['inst']))); continue
    mm = [mat(x) for x in ids]
    if not any(mm): continue
    if nm in ('casa_sofa', 'casa_almofada', 'casa_tecido', 'casa_pano') and not p['inst']:
        tri = estofa(nm, co, tri, ms[0], mm[0])
        if not len(tri): continue
    im = None
    if len(ids) > 1:
        im = np.zeros(len(tri), int)
        for g in p['grupos']: im[g['start'] // 3:(g['start'] + g['count']) // 3] = g['materialIndex']
    if nm.startswith('casa_quadro'): im = (np.stack([np.linalg.norm(co[tri[:, a]] - co[tri[:, b]], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))]).min(0) < .07).astype(int); mm = [mm[0], QUADRO_LADO]  # a pintura fica só na frente
    me = malha(p['nome'] or nm or 'peca', co, tri, None if p['inst'] else ms[0], nm in VEIO, uv, cor, mm, im, nor if not nm.startswith('casa_') or nm in ('casa_sofa', 'casa_almofada', 'casa_tecido', 'casa_pano', 'casa_coral', 'casa_tronco') else None)
    if nm in ('predio_borracha', 'predio_azul'):  # rampas, escorregador e balanço: quina arredondada, como peça moldada
        b_ = bmesh.new(); b_.from_mesh(me); bmesh.ops.remove_doubles(b_, verts=b_.verts, dist=1e-4); bmesh.ops.bevel(b_, geom=[e for e in b_.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .44], offset=.07 if nm == 'predio_borracha' else .012, offset_type='OFFSET', segments=4, profile=.5, affect='EDGES', clamp_overlap=True); bmesh.ops.recalc_face_normals(b_, faces=b_.faces); bmesh.ops.triangulate(b_, faces=b_.faces); b_.to_mesh(me); b_.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=.7)
    tons = tab(p['inst']['c'], len(ms) * 3).reshape(-1, 3).tolist() if p['inst'] and p['inst']['c'] is not None else None
    for k, m in enumerate(ms):
        o = objeto(p['nome'] or nm or 'peca', me, C @ m); o.color = (*(tons[k] if tons else (1, 1, 1)), 1)
        if p['nome'] == 'chao': chao_ob = o
        elif nm.startswith(('predio_', 'piso_')) and nm not in ('predio_vidro', 'piso_gramado') or nm.startswith(('guia', 'calcada')) or nm.startswith('casa_') and not nm.startswith('casa_vidro') and (m.translation - camera).length < 90: solidos.append(o)
for me in {o.data for o in raiz.objects if o.type == 'MESH' and any(m and m.get('volume') for m in o.data.materials)}: [fina(o) for o in raiz.objects if o.data == me and not o.modifiers]
bpy.context.view_layer.update()

# ---------- chão: gramado e asfalto ----------
_r = [p for p in d['partes'] if p['nome'] == 'riodoce']; RIO_DOCE = float(tab(_r[0]['pos'], _r[0]['nv'] * 3)[2::3].min()) if _r else 1e6  # z do site onde começa a rua de terra
def chao(ob, i, grama):
    q = No('gramado' if grama else 'asfalto'); x = desenho(q, i); uv = q.n('UVMap', uv_map='foto')
    def cam(tex, metros, k, cor=False): mp = q.n('Mapping'); mp.inputs['Scale'].default_value = (1 / metros,) * 3; q.liga(uv.outputs[0], mp.inputs[0]); t = q.n('TexImage', image=img(arq(tex, k), cor)); q.liga(mp.outputs[0], t.inputs[0]); return t.outputs[0]
    s = q.n('SeparateColor'); q.liga(x.outputs[0], s.inputs[0]); p = q.n('BsdfPrincipled'); m = q.n('Mix', data_type='RGBA'); hs = q.n('HueSaturation')
    if grama:
        dif = q.n('Math', operation='SUBTRACT'); q.liga(s.outputs[1], dif.inputs[0]); q.liga(s.outputs[2], dif.inputs[1]); mr = q.n('MapRange'); mr.inputs[1].default_value = .02; mr.inputs[2].default_value = .08; q.liga(dif.outputs[0], mr.inputs[0]); q.liga(mr.outputs[0], m.inputs[0])
        po = q.n('NewGeometry'); ru = q.n('TexNoise'); ru.inputs['Scale'].default_value = .35; ru.inputs['Detail'].default_value = 9; q.liga(po.outputs['Position'], ru.inputs['Vector']); se = q.n('MapRange'); se.inputs[1].default_value = .4; se.inputs[2].default_value = .68; se.inputs[4].default_value = .6; q.liga(ru.outputs[0], se.inputs[0]); va = q.n('Mix', data_type='RGBA'); q.liga(se.outputs[0], va.inputs[0]); folha_ = cam('leafy_grass', 1.6, 'cor', True)  # trechos mais secos, e pouco brilho: ao sol o gramado lia como tinta
        q.liga(rampa(q, folha_, ('#28390f', '#789338', .5)), va.inputs[6]); q.liga(rampa(q, folha_, ('#3b3f17', '#98964c', .5)), va.inputs[7]); q.liga(va.outputs[2], hs.inputs['Color']); alt = cam('leafy_grass', 1.6, 'alt'); q.liga(x.outputs[0], m.inputs[6]); q.liga(hs.outputs[0], m.inputs[7]); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = .08
    else:
        bw = q.n('RGBToBW'); q.liga(x.outputs[0], bw.inputs[0]); mr = q.n('MapRange'); mr.inputs[1].default_value = .42; mr.inputs[2].default_value = .62; q.liga(bw.outputs[0], mr.inputs[0]); q.liga(mr.outputs[0], m.inputs[0])
        q.liga(cam('clean_asphalt', 2.7, 'cor', True), hs.inputs['Color']); hs.inputs['Saturation'].default_value = .3; hs.inputs['Value'].default_value = .62; alt = cam('clean_asphalt', 2.7, 'alt'); q.liga(hs.outputs[0], m.inputs[6]); m.inputs[7].default_value = (.55, .54, .5, 1); po = q.n('NewGeometry'); sx = q.n('SeparateXYZ'); q.liga(po.outputs['Position'], sx.inputs[0]); lg = q.n('Math', operation='LESS_THAN'); lg.inputs[1].default_value = -RIO_DOCE; q.liga(sx.outputs[1], lg.inputs[0]); te = q.n('Mix', data_type='RGBA'); q.liga(lg.outputs[0], te.inputs[0]); q.liga(m.outputs[2], te.inputs[6]); q.liga(rampa(q, cam('concrete_wall_008', 1.4, 'cor', True), ('#6f4f33', '#b08a63', .6)), te.inputs[7]); m = te  # Rio Doce: rua de terra
    co_, ru_ = desgaste(q, m.outputs[2], None, 'gramado') if grama else desgaste(q, m.outputs[2], cam('clean_asphalt', 2.7, 'rug'), 'rua')
    if grama and not ALTO: pe_ = po.outputs['Position']; co_ = tinge(q, co_, '#463a20', conta(q, 'MULTIPLY', conta(q, 'MULTIPLY', mr.outputs[0], faixa(q, q.n('CameraData').outputs['View Distance'], 9, 17, 1, 0)), ruido(q, pe_, 7, 6, .25, .6, .6, .95)))  # de perto, o que aparece entre os fios é terra e palha
    q.liga(co_, p.inputs['Base Color']); ru_ and q.liga(ru_, p.inputs['Roughness'])
    q.liga(x.outputs[1], p.inputs['Alpha']); b = q.n('Bump'); b.inputs['Strength'].default_value = .7 if grama else 1; b.inputs['Distance'].default_value = .012 if grama else .02; q.liga(alt, b.inputs['Height']); q.liga(b.outputs[0], p.inputs['Normal']); ob.data.materials.clear(); ob.data.materials.append(q.fim(p.outputs[0]))
idc = next(p['mat'] for p in d['partes'] if p['nome'] == 'chao'); ida = next(p['mat'] for p in d['partes'] if p['nome'] == 'asfalto')
bm = bmesh.new(); bm.from_mesh(chao_ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.normal_update(); anda = {}  # a borda do gramado recua 6 cm: passava por cima da quina da guia
for e in bm.edges:
    if len(e.link_faces) == 1:
        a, b = (v.co for v in e.verts); t = (b - a).normalized(); lado = e.link_faces[0].normal.cross(t); lado *= 1 if lado.dot(e.link_faces[0].calc_center_median() - a) > 0 else -1
        for v in e.verts: anda.setdefault(v, []).append(lado)
for v, ls in anda.items(): v.co += sum(ls, Vector()).normalized() * .06
bm.to_mesh(chao_ob.data); bm.free()
chao(chao_ob, nomes[idc], True); chao(bpy.data.objects['asfalto'], nomes[ida], False)

# ---------- grama de verdade perto da câmera ----------
def folha_viva(o, tons=None, luz=.35, val=1, so=('leaves', 'grass', 'fern', 'calathea', 'shrub')):
    """Folha deixa a luz passar: é o que mais separa planta de plástico."""
    for i, m in enumerate(list(o.data.materials)):
        if not any(x in m.name for x in so): continue
        im = {k: next((n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and k in os.path.basename(n.image.filepath).lower()), None) for k in ('diff', 'alpha', 'nor')}
        q = No('viva_' + m.name); x = q.n('TexImage', image=im['diff']); cor_ = rampa(q, x.outputs[0], tons) if tons else x.outputs[0]
        oi = q.n('ObjectInfo'); mr = q.n('MapRange'); mr.inputs[3].default_value = .75 * val; mr.inputs[4].default_value = 1.2 * val; q.liga(oi.outputs['Random'], mr.inputs[0]); mu = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); mu.inputs[0].default_value = 1; q.liga(cor_, mu.inputs[6]); q.liga(mr.outputs[0], mu.inputs[7])
        p = q.n('BsdfPrincipled'); p.inputs['Roughness'].default_value = .5; q.liga(mu.outputs[2], p.inputs['Base Color']); tl = q.n('BsdfTranslucent'); q.liga(mu.outputs[2], tl.inputs[0]); mx = q.n('MixShader'); mx.inputs[0].default_value = luz; q.liga(p.outputs[0], mx.inputs[1]); q.liga(tl.outputs[0], mx.inputs[2]); sai = mx.outputs[0]
        if im['nor']: nm = q.n('NormalMap'); tn = q.n('TexImage', image=im['nor']); q.liga(tn.outputs[0], nm.inputs['Color']); q.liga(nm.outputs[0], p.inputs['Normal'])
        if im['alpha']: a = q.n('TexImage', image=im['alpha']); tr = q.n('BsdfTransparent'); m2 = q.n('MixShader'); q.liga(a.outputs[0], m2.inputs[0]); q.liga(tr.outputs[0], m2.inputs[1]); q.liga(sai, m2.inputs[2]); sai = m2.outputs[0]
        o.data.materials[i] = q.fim(sai)
    return o
gr = traz('grass_bermuda_01', lambda n: 'geometry' not in n and 'dead' not in n and any(x in n for x in ('medium', 'small', 'seedling')))
def tapete_de_grama(k, lado=.26, n=150):
    objs = []
    for _ in range(n): g = random.choice(gr); x = g.copy(); s = random.uniform(.42, .8); x.matrix_world = Matrix.Translation((random.uniform(-.5, .5) * lado, random.uniform(-.5, .5) * lado, -.004)) @ Matrix.Rotation(random.uniform(0, 6.3), 4, 'Z') @ Matrix.Rotation(random.gauss(0, .22), 4, 'X') @ Matrix.Diagonal((s, s, s * random.uniform(.6, 1), 1)); objs.append(x)
    o = une(f'grama_{k}', objs, True); return folha_viva(o, ('#33491a', '#b2cf63', .36), .35)
px = np.array(img(next(n.image.filepath for n in chao_ob.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'desenho' in n.image.filepath), True).pixels[:], np.float32); im0 = next(n.image for n in chao_ob.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'desenho' in n.image.filepath); W, H = im0.size; px = px.reshape(H, W, 4)
bb = [chao_ob.matrix_world @ Vector(c) for c in bpy.data.objects['asfalto'].bound_box]; x0, x1 = min(v.x for v in bb), max(v.x for v in bb); y0, y1 = min(v.y for v in bb), max(v.y for v in bb)
dep = bpy.context.evaluated_depsgraph_get(); arv = []
for o in solidos:
    me = o.data; M = o.matrix_world; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = (np.c_[v.reshape(-1, 3), np.ones(len(me.vertices))] @ np.array(M).T)[:, :3]
    if v[:, 2].min() > .95: continue
    t = np.empty(len(me.polygons) * 3, np.int32); me.loops.foreach_get('vertex_index', t); arv.append(BVHTree.FromPolygons(v.tolist(), t.reshape(-1, 3).tolist()))
cb = C @ camera; pos = [[], [], []]; alcance = 30
VISTAS = [C @ v for v in olhos[1:]]  # outros pontos de vista (eixos do site): também ganham grama e cerca de perto
def perto(x, y): return math.hypot(x - cb.x, y - cb.y) <= alcance and (y >= cb.y - 6 or not d['lote']) or any(math.hypot(x - v.x, y - v.y) <= 20 for v in VISTAS)
gy0, gy1 = min([cb.y - (6 if d['lote'] else alcance)] + [v.y - 20 for v in VISTAS]), max([cb.y + alcance + 6] + [v.y + 20 for v in VISTAS])
for gx in np.arange(cb.x - alcance, cb.x + alcance, .2):
    for gy in np.arange(gy0, gy1, .2):
        x, y = gx + random.uniform(-.06, .06), gy + random.uniform(-.06, .06)
        if not perto(x, y): continue
        i, j = int((x - x0) / (x1 - x0) * W), int((y - y0) / (y1 - y0) * H)
        if not (0 <= i < W and 0 <= j < H): continue
        r, g, b, a = px[j, i]
        if a < .5 or not (g > r and g > b * 1.6): continue
        toca = lambda f: any(t.ray_cast(Vector((x + dx * f, y + dy * f, .48)), Vector((0, 0, -1)), .5)[0] is not None for t in arv for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)))
        if toca(.05): continue
        apara = .62 if toca(.13) else 1  # rente à guia, tufo menor: chega na borda sem cair por cima
        pos[random.randrange(3)].append(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(random.choice((0, 1.5708, 3.1416, 4.7124)) + random.uniform(-.2, .2), 4, 'Z') @ Matrix.Scale(random.uniform(.9, 1.15) * apara, 4) @ Matrix.Diagonal((1, 1, max(.45, 1 + .75 * noise.noise(Vector((x * .55, y * .55, 0))) + .45 * noise.noise(Vector((x * 2.1, y * 2.1, 5)))), 1)))  # touceiras: corte de máquina nunca fica parelho
for k in range(3): carimba(f'gramado_{k}', pos[k], tapete_de_grama(k))
print('tapetes de grama', sum(map(len, pos)))

# ---------- espalhado no chão: folhas caídas, flores de ipê e pedrinhas ----------
def bvh(o): me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); return BVHTree.FromPolygons((np.c_[v.reshape(-1, 3), np.ones(len(me.vertices))] @ np.array(o.matrix_world).T)[:, :3].tolist(), [list(p.vertices) for p in me.polygons])
cobertos = [bvh(o) for o in solidos]; rua_ = [bvh(o) for o in raiz.objects if o.type == 'MESH' and o.name.split('.')[0] in ('chao', 'asfalto')]; sarj = [bvh(o) for o in raiz.objects if o.type == 'MESH' and o.name.split('.')[0] == 'sarjeta']; rua_ += sarj
pes = [(m.translation, k) for k in ('amarelo', 'ipe', 'verde') for m in troncos.get(k, [])]; caidas = {k: [] for k in ('folha0', 'folha1', 'folha2', 'amarelo', 'ipe', 'pedra0', 'pedra1')}
def cai(x, y, tipos, escala, z=.004):
    if any(lo[0] < x < hi[0] and lo[2] < -y < hi[2] for lo, hi in piscinas): return
    h = [r[0].z for t in cobertos + rua_ if (r := t.ray_cast(Vector((x, y, .6)), Vector((0, 0, -1)), .9))[0] is not None]
    if not h or any(t.ray_cast(Vector((x, y, max(h) + .05)), Vector((0, 0, 1)), 9)[0] is not None for t in cobertos): return
    caidas[random.choice(tipos)].append(Matrix.Translation((x, y, max(h) + z)) @ Matrix.Rotation(random.uniform(0, 6.3), 4, 'Z') @ Matrix.Rotation(random.gauss(0, .25), 4, 'X') @ Matrix.Rotation(random.gauss(0, .25), 4, 'Y') @ Matrix.Scale(escala, 4))
vistas_ = [(cb.x, cb.y)] + [(v.x, v.y) for v in VISTAS]
for t_, k in pes:  # embaixo de cada árvore, mais perto do tronco cai mais
    x_, y_ = t_.x, -t_.z
    if min(math.hypot(x_ - a, y_ - b) for a, b in vistas_) > 24: continue
    for _ in range(110): a, r_ = random.uniform(0, 6.3), abs(random.gauss(0, 2.2)); cai(x_ + math.cos(a) * r_, y_ + math.sin(a) * r_, ('folha0', 'folha1', 'folha2') if k == 'verde' or random.random() < .3 else (k,), random.uniform(.7, 1.25))
for a, b in vistas_:
    for _ in range(260): cai(a + random.uniform(-16, 16), b + random.uniform(-16, 16), ('folha0', 'folha1', 'folha2'), random.uniform(.6, 1.1))
    for _ in range(2500):  # pedrinha junta na sarjeta
        x, y = a + random.uniform(-9, 9), b + random.uniform(-9, 9)
        if any(t.ray_cast(Vector((x, y, .6)), Vector((0, 0, -1)), .9)[0] is not None for t in sarj): cai(x, y, ('pedra0', 'pedra1'), random.uniform(.4, 1.5), .001)
def folhinha(nome, tons, comp, larg, curva):
    v, f = [], []; n = 7
    for i in range(n + 1): u = i / n; w = larg * math.sin(math.pi * min(1, u * .92 + .05)) ** .8; z = curva * math.sin(u * 2.6) * comp; v += [((u - .5) * comp, -w, z + w * .35), ((u - .5) * comp, 0, z), ((u - .5) * comp, w, z + w * .3)]
    for i in range(n): f += [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for j in (0, 1)]
    me = bpy.data.meshes.new(nome); me.from_pydata(v, [], f); me.polygons.foreach_set('use_smooth', [True] * len(f)); q = No(nome); oi = q.n('ObjectInfo'); r = q.n('ValToRGB'); e = r.color_ramp.elements; e[0].color, e[1].color = rgb(tons[0]), rgb(tons[-1])
    for i, t in enumerate(tons[1:-1]): e.new((i + 1) / (len(tons) - 1)).color = rgb(t)
    q.liga(oi.outputs['Random'], r.inputs[0]); p = q.n('BsdfPrincipled'); p.inputs['Roughness'].default_value = .6; q.liga(r.outputs[0], p.inputs['Base Color']); tl = q.n('BsdfTranslucent'); q.liga(r.outputs[0], tl.inputs[0]); mx = q.n('MixShader'); mx.inputs[0].default_value = .25; q.liga(p.outputs[0], mx.inputs[1]); q.liga(tl.outputs[0], mx.inputs[2]); me.materials.append(q.fim(mx.outputs[0])); o = bpy.data.objects.new(nome, me); raiz.objects.link(o); o.location.z = -500; return o
SECA = ('#4a3018', '#8a5f2c', '#6b4a22', '#a8843e', '#5d6a26')
for i, (c_, l_, u_) in enumerate(((.062, .012, .10), (.05, .014, -.08), (.078, .011, .16))): carimba(f'folha{i}', caidas[f'folha{i}'], folhinha(f'folha_seca_{i}', SECA, c_, l_, u_))
carimba('flor_amarela', caidas['amarelo'], folhinha('petala_amarela', ('#e0a800', '#f6cf2e', '#c98f0a'), .042, .014, .2)); carimba('flor_roxa', caidas['ipe'], folhinha('petala_roxa', ('#8d5fa8', '#c9a2dd', '#7a4a94'), .042, .014, .2))
for i in range(2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=.006, location=(0, 0, -500)); o = bpy.context.object; o.name = f'pedrinha_{i}'
    for v in o.data.vertices: v.co *= 1 + .55 * noise.noise(v.co * 160 + Vector((i * 9, 0, 0))); v.co.z *= .6
    o.data.materials.append(liso(f'pedrinha_{i}', ('#8d877c', '#a5907a')[i], .9, canto=0)); carimba(f'pedra{i}', caidas[f'pedra{i}'], o)
print('no chão', {k: len(v) for k, v in caidas.items()})

# ---------- árvores e arbustos ----------
def arvore(nome, mod, filtro, altura, cor=None, val=1, luz=.4):
    o = une(nome, traz(mod, filtro)); z = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', z); z = z.reshape(-1, 3); s = altura / (z[:, 2].max() - max(0, z[:, 2].min())); o['base'] = [x for l in Matrix.Scale(s, 4) for x in l]; return folha_viva(o, cor, luz, val, ('leaves',))
JAC = lambda n: n == 'jacaranda_tree_LOD1'
PEQ = lambda n: 'tree_small_02' in n and 'LOD' not in n or n == 'tree_small_02_LOD0'
print('tree_small_02:', [o.name for o in traz('tree_small_02', lambda n: True)][:12])
fl = dict(amarelo=arvore('ipe_amarelo', 'jacaranda_tree', JAC, 6.2, ('#d6a200', '#fff04e', .07), luz=.45), ipe=arvore('ipe_roxo', 'jacaranda_tree', JAC, 6.2, ('#4a2a63', '#c79bdc', .1), luz=.45), verde=arvore('oiti', 'jacaranda_tree', JAC, 6.4, ('#16260a', '#7f9c3c', .14)))
def em_pe(m, giro=True, e=1): t, r, s = m.decompose(); return C @ Matrix.Translation(t) @ (r.to_matrix().to_4x4() if giro else Matrix.Rotation(random.uniform(0, 6.3), 4, 'Y')) @ Matrix.Diagonal((s.x * e, s.y * e, s.z * e, 1)) @ C.inverted()
def leque(g, u, p, az, v, f, tom, mi, K=46):
    """Uma folha em leque: cabo largo na base e gomos dobrados em V, presos até 60% e soltos na ponta, onde caem. u vai da folha nova (0) à velha (1)."""
    up = Vector((0, 0, 1)); e = math.radians(80 - 90 * u ** .9 + g.uniform(-6, 6)); seca = u > .93; t0 = 1 if seca else .3 + .3 * (1 - u) + g.uniform(-.1, .1); cabo = g.uniform(.72, 1.02); R = g.uniform(.92, 1.14); dirs, pts = [], [p.copy()]
    for j in range(6): T = Vector((math.cos(az) * math.cos(e), math.sin(az) * math.cos(e), math.sin(e))); dirs.append(T); p = p + T * (cabo / 5); pts.append(p.copy()); e -= math.radians(2 + 3 * u)
    for a in (0, 1):
        for j in range(5):
            w = [(dirs[q].cross(up).normalized() if a else dirs[q].cross(up).cross(dirs[q]).normalized()) * (.017 + .045 * (1 - q / 5) ** 3) for q in (j, j + 1)]; c = len(v); v.extend((pts[j] - w[0], pts[j] + w[0], pts[j + 1] + w[1], pts[j + 1] - w[1])); tom.extend([max(t0, .72)] * 4); f.append((c, c + 1, c + 2, c + 3)); mi.append(1)
    T, o = dirs[5], pts[5]; S = T.cross(up).normalized(); Nn = S.cross(T); da = 2.5 / K
    def pt(ang, q, alto, cai): r = q * R * (.8 + .2 * math.cos(ang)); return o + (T * math.cos(ang) + S * math.sin(ang)) * r + Nn * (alto - .2 * r * r - .16 * r * abs(math.sin(ang))) - up * cai
    for k in range(K):
        a = (2 * k + 1 - K) * da; mole = g.uniform(.05, .2) * (2 if seca else 1); torce = g.uniform(-.03, .03); fim = g.uniform(.93, 1.04); c = len(v); tt = min(1, max(0, t0 + g.uniform(-.09, .09)))
        for q in (.02, .25, .45, .6, .72, .86, 1):
            s_ = max(0, (q - .6) / .4); la = da * (1 - s_) ** .8 + .002; x = q if q <= .6 else .6 + (q - .6) * fim; cai = mole * s_ * s_; d = .024 * min(1, q / .6) * (1 - .7 * s_); v.extend((pt(a - la + torce * s_, x, -d, cai), pt(a + torce * s_, x, d, cai), pt(a + la + torce * s_, x, -d, cai))); tom.extend([tt, min(1, tt + .12), tt] if s_ < .9 else [min(1, tt + .2)] * 3)
        for j in range(6): f.extend((c + 3 * j + b, c + 3 * j + b + 1, c + 3 * j + b + 4, c + 3 * j + b + 3) for b in (0, 1)); mi.extend([1] * 2)
def palmeira(semente, H=5.4, azul=False):
    """Palmeira alta: fuste com anéis, palmito verde e copa cheia, folíolo por folíolo; as folhas de baixo já secas. azul: a baixa, de folha em leque pregueada."""
    g = random.Random(semente); v, f, tom, mi = [], [], [], []
    def tubo(pts, raios, n, t, m):
        b = len(v)
        for (x, y, z), r in zip(pts, raios): v.extend((x + math.cos(6.2832 * j / n) * r, y + math.sin(6.2832 * j / n) * r, z) for j in range(n)); tom.extend([t] * n)
        for i in range(len(pts) - 1): f.extend((b + i * n + j, b + i * n + (j + 1) % n, b + (i + 1) * n + (j + 1) % n, b + (i + 1) * n + j) for j in range(n)); mi.extend([m] * n)
    pende = g.uniform(-.16, .16); eixo = lambda z: (pende * (z / H) ** 2, 0, z); zs = [i * .045 for i in range(int((H - (0 if azul else .7)) / .045) + 1)]
    tubo([eixo(z) for z in zs], [((.19 if azul else .135) + .13 * math.exp(-z / .22) + .03 * math.sin(3.1 * z / H)) * (1.05 if i % 4 == 0 else 1) for i, z in enumerate(zs)], 18, 0, 0)
    N = 28; up = Vector((0, 0, 1))
    if not azul: tubo([eixo(H - .75 + i * .1) for i in range(10)], [.15 - .0085 * i for i in range(10)], 14, .72, 1)
    for i in range(26 if azul else 0): leque(g, i / 25, Vector(eixo(H - .3 * i / 25)), i * 2.39996 + g.uniform(-.2, .2), v, f, tom, mi)
    for i in range(0 if azul else N):
        u = i / (N - 1); az = i * 2.39996 + g.uniform(-.25, .25); e = math.radians(84 - 104 * u ** .85 + g.uniform(-7, 7)); L = (1.9 + 1.1 * min(1, u * 2.4)) * g.uniform(.92, 1.08); seca = u > .93; n = 16; p = Vector(eixo(H + .12 - .3 * u)); pts, dirs = [p.copy()], []
        for j in range(n): e -= math.radians((3.2 + 3.4 * u) * (.45 + 1.1 * j / n) * (.6 if e < -1 else 1)); d_ = Vector((math.cos(az) * math.cos(e), math.sin(az) * math.cos(e), math.sin(e))); p = p + d_ * (L / n); pts.append(p.copy()); dirs.append(d_)
        dirs.append(dirs[-1]); t0 = 1 if seca else .35 + .3 * (1 - u) + g.uniform(-.08, .08)
        for a, b in ((up, 0), (None, 1)):  # talo: duas fitas em cruz
            for j in range(n):
                w = [(dirs[q].cross(up).normalized() if a else dirs[q].cross(up).cross(dirs[q]).normalized()) * (.02 * (1 - q / (n + 1)) + .003) for q in (j, j + 1)]; c = len(v); v.extend((pts[j] - w[0], pts[j] + w[0], pts[j + 1] + w[1], pts[j + 1] - w[1])); tom.extend([max(t0, .62)] * 4); f.append((c, c + 1, c + 2, c + 3)); mi.append(1)
        for q in range(66):
            t = .1 + .9 * q / 65; k = min(n - 1, int(t * n)); b = pts[k].lerp(pts[k + 1], t * n - k); T = dirs[k]; S = T.cross(up).normalized(); Nn = S.cross(T); c_ = .62 * math.sin(math.pi * min(1, t * .84 + .12)) ** .55 * (.75 if u < .12 else 1)
            for lado in (-1, 1):
                ang = math.radians(62 - 34 * t + g.uniform(-6, 6)); d_ = (T * math.cos(ang) + (S * lado + Nn * g.uniform(-.1, .55)).normalized() * math.sin(ang)).normalized(); l = c_ * g.uniform(.86, 1.1); w = d_.cross(Nn).normalized(); x = b.copy(); c = len(v); tt = t0 if seca else min(.8, max(0, t0 + g.uniform(-.14, .14)))
                for j, larg in enumerate((.007, .019, .015, .0015)): v.extend((x - w * larg, x + w * larg)); tom.extend([tt] * 2); d_ = (d_ - up * (.2 + .16 * j + (.5 if seca else 0))).normalized(); x = x + d_ * (l / 3)
                f.extend((c + 2 * j, c + 2 * j + 1, c + 2 * j + 3, c + 2 * j + 2) for j in range(3)); mi.extend([1] * 3)
    me = bpy.data.meshes.new('palmeira'); me.from_pydata([tuple(x) for x in v], [], f); me.attributes.new('tom', 'FLOAT', 'POINT').data.foreach_set('value', tom); me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [True] * len(f))
    q = No('palmeira_tronco'); co = q.n('TexCoord').outputs['Object']; se = q.n('SeparateXYZ'); q.liga(co, se.inputs[0]); an = conta(q, 'SINE', conta(q, 'ADD', conta(q, 'MULTIPLY', se.outputs[2], 34.9), ruido(q, co, 5, 4, .3, .7, 0, 1.6)), 0); c = q.n('RGB'); c.outputs[0].default_value = rgb('#a1978a'); c = tinge(q, c.outputs[0], '#6a6055', ruido(q, co, 9, 9, .4, .65, 0, .8, estica=(1, 1, .25))); c = tinge(q, c, '#4d443b', conta(q, 'MULTIPLY', faixa(q, an, .72, 1), .6)); c = tinge(q, c, '#7a8468', ruido(q, co, 1.3, 6, .5, .7, 0, .35))
    p = q.n('BsdfPrincipled'); p.inputs['Roughness'].default_value = .95; q.liga(c, p.inputs['Base Color']); bu = q.n('Bump'); bu.inputs['Strength'].default_value = .7; bu.inputs['Distance'].default_value = .01; q.liga(conta(q, 'SUBTRACT', ruido(q, co, 30, 6, .3, .7), an), bu.inputs['Height']); q.liga(bu.outputs[0], p.inputs['Normal']); me.materials.append(q.fim(p.outputs[0]))
    q = No('palmeira_folha'); r = q.n('ValToRGB'); e = r.color_ramp.elements; e[0].color, e[1].color = rgb('#52665a' if azul else '#24400f'), rgb('#8f7a52' if azul else '#a08a55'); e.new(.45).color = rgb('#8a9b89' if azul else '#4f7a26'); e.new(.8).color = rgb('#b0b9a4' if azul else '#8fa84a'); q.liga(q.n('Attribute', attribute_name='tom').outputs['Fac'], r.inputs[0]); p = q.n('BsdfPrincipled'); p.inputs['Roughness'].default_value = .42; q.liga(r.outputs[0], p.inputs['Base Color']); tl = q.n('BsdfTranslucent'); q.liga(r.outputs[0], tl.inputs[0]); mx = q.n('MixShader'); mx.inputs[0].default_value = .18 if azul else .35; q.liga(p.outputs[0], mx.inputs[1]); q.liga(tl.outputs[0], mx.inputs[2]); me.materials.append(q.fim(mx.outputs[0]))
    o = bpy.data.objects.new(f'palmeira_{semente}', me); raiz.objects.link(o); o.location.z = -500; return o
for j in range(3): carimba(f'arv_palma{j}', [em_pe(m) for m in troncos.get('palma', [])[j::3]], palmeira(j + 1))
carimba('arv_leque', [em_pe(m) for m in troncos.get('leque', [])], palmeira(4, 1.8, True))
def formas(o):  # o mesmo ipê em três portes, dois deles espelhados; os dois primeiros, colados ao clube, ficam na forma original: espelhados, o galho entra no telhado
    for e in ((1, 1, 1), (-1.1, .92, .92), (.9, -1.08, 1.06)): c = o.copy(); c['base'] = [x for l in Matrix(np.array(o['base']).reshape(4, 4).tolist()) @ Matrix.Diagonal((*e, 1)) for x in l]; yield c
for k in ('amarelo', 'ipe'):
    for j, f in enumerate(formas(fl[k])): carimba(f'arv_{k}{j}', [em_pe(m) for i, m in enumerate(troncos.get(k, [])) if max(0, i - 1) % 3 == j], f)
copas = [(fl['verde'], .4), (arvore('copada_a', 'island_tree_01', lambda n: n == 'island_tree_01_LOD1', 6.5, ('#1b2b0d', '#6f8c3a', .14)), .35), (arvore('copada_b', 'island_tree_02', lambda n: n == 'island_tree_02_LOD1', 5.7, ('#22300f', '#8ea04a', .14)), .25)]; sorteio = random.Random(29)  # três formas de copa: uma só repetida denuncia o cenário; sorteio próprio, para não mexer nos canteiros
def reparte(nome, ms, retas=False):  # retas: no jardim a de tronco deitado fica torta demais e dá lugar às outras duas
    qual = [q if q < 2 or not retas else i % 2 for i, q in enumerate(sorteio.choices(range(3), [p for _, p in copas], k=len(ms)))]
    for j, (f, _) in enumerate(copas): carimba(f'{nome}{j}', [m for m, q in zip(ms, qual) if q == j], f)
reparte('arv_verde', [em_pe(m) for m in troncos.get('verde', [])], True); reparte('arv_longe', [em_pe(m) for m in troncos.get('longe', [])])
mata = [(m, m.to_scale().y) for m in troncos.get('mata', [])]
for m in bpy.data.materials:  # tronco cinza de oliveira vira casca parda, como a do Cerrado
    if m.name.startswith('island_tree') and 'leaves' not in m.name and m.node_tree:
        for p in [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED' and n.inputs['Base Color'].links]: q = SimpleNamespace(n=lambda tipo, **k: (lambda n: ([setattr(n, a, b) for a, b in k.items()], n)[1])(m.node_tree.nodes.new('ShaderNode' + tipo)), liga=m.node_tree.links.new); q.liga(tinge(q, p.inputs['Base Color'].links[0].from_socket, '#8d6f55', 1., 'MULTIPLY'), p.inputs['Base Color'])
PASTO = -.25  # altura do terreno vizinho
def no_pasto(x, z, giro, e, xy=1, funda=0): return C @ Matrix.Translation((x, PASTO - funda * e, z)) @ C.inverted() @ Matrix.Rotation(giro, 4, 'Z') @ Matrix.Diagonal((e * xy, e * xy, e, 1))
reparte('arv_mata', [no_pasto(m.translation.x, m.translation.z, random.uniform(0, 6.3), s * sorteio.uniform(.8, 1.35), sorteio.uniform(.9, 1.15), .16) for m, s in mata if s > .7])
arb = une('arbusto', traz('searsia_lucida', lambda n: n == 'searsia_lucida_c_LOD1')); folha_viva(arb, ('#18280c', '#7f9a45', .3), so=('leaves',))
carimba('arv_moita', [em_pe(m, e=1.6) for m in troncos.get('moita', [])] + [no_pasto(m.translation.x, m.translation.z, random.uniform(0, 6.3), s * 3.2) for m, s in mata if s <= .7] + [no_pasto(m.translation.x + sorteio.uniform(-2.6, 2.6), m.translation.z + sorteio.uniform(-2.6, 2.6), sorteio.uniform(0, 6.3), sorteio.uniform(.7, 1.7)) for m, s in mata if s > .7 and not ALTO for _ in range(sorteio.randrange(1, 4) if min((m.translation - v).length for v in olhos) < 60 else sorteio.randrange(3))], arb)
if not ALTO and min(abs(v.z - 74.3) for v in olhos) < 12:  # rua de terra perto: cascalho solto e touceiras de braquiária na beira e no pasto
    olho = min(olhos, key=lambda v: abs(v.z - 74.3)); rn = np.random.default_rng(41); x, z = rn.uniform(-640, 560, 9000), rn.uniform(110, 590, 9000); fica = (np.hypot(x - olho.x, z - olho.z) > 230) & (grumo(x, z, .011, 51) + .25 * grumo(x, z, .05, 52) > .72)
    reparte('arv_fundo', [no_pasto(a, b, sorteio.uniform(0, 6.3), sorteio.uniform(.9, 1.7), 1.25, .1) for a, b in zip(x[fica], z[fica])]); print('mata ao fundo', int(fica.sum()))  # sem ela o pasto acaba numa linha reta
    capim = traz('grass_medium_01', lambda n: 'geonodes' not in n and n.endswith('LOD1') and any(x in n for x in ('tall', 'mid', 'large')))
    def touceira(j, tons):
        objs = []
        for _ in range(30): x = sorteio.choice(capim).copy(); a, r, e = sorteio.uniform(0, 6.3), .3 * math.sqrt(sorteio.random()), sorteio.uniform(1.1, 2.1); x.matrix_world = Matrix.Translation((math.cos(a) * r, math.sin(a) * r, -.01)) @ Matrix.Rotation(sorteio.uniform(0, 6.3), 4, 'Z') @ Matrix.Rotation(sorteio.gauss(0, .2), 4, 'X') @ Matrix.Scale(e, 4); objs.append(x)
        return folha_viva(une(f'touceira_{j}', objs, True), tons, .35)
    tuf = [touceira(j, t) for j, t in enumerate((('#33491a', '#a3bd58', .4), ('#33491a', '#b3bb63', .4), ('#5d5227', '#d2c080', .45), ('#6b5a30', '#dccb93', .45)))]; lug = [[] for _ in tuf]
    rn = np.random.default_rng(29)
    def espalha(n, alcance, exp):
        r, a = alcance * rn.random(n) ** exp, rn.random(n) * 6.2832; x, z = olho.x + np.cos(a) * r, olho.z + np.sin(a) * r; return (x, z, r, *relevo_rua(x, z))
    x, z, r, h, _, la, _ = (np.concatenate(v) for v in zip(espalha(110000, 72, .5), espalha(60000, 190, .5))); mancha, fino, ac = grumo(x, z, .13, 21), grumo(x, z, .8, 22), rn.random(len(x)); beira = la > 5.2; meio_ = (np.abs(la) < .55) & (mancha > .55)  # no meio da pista nasce mato entre as rodas
    chega = np.clip((la - 5.4) / 1.7, 0, 1); chance = np.where(beira, (.35 + .9 * mancha) * np.where(r < 30, 1, .7) * chega * np.where(la < 7.2, np.clip(fino * 1.8 - .2, .1, 1.3), 1.25), np.where(meio_, .22 * fino, 0)); e = np.where(beira, (.55 + 1.3 * mancha * fino + .45 * ac ** 3) * np.where(la < 8, rn.uniform(.3, .95, len(x)), 1) * np.where(r > 72, 1.7, 1), .28 + .2 * fino); fica = rn.random(len(x)) < chance; seco = grumo(x, z, .09, 23) * .6 + rn.random(len(x)) * .4 + .3 * np.clip((7.8 - la) / 1.5, 0, 1) > .52; y = np.where(la < 7.6, np.maximum(PASTO, h - .012), PASTO)
    for i in np.flatnonzero(fica): lug[sorteio.randrange(2) + 2 * int(seco[i])].append(C @ Matrix.Translation((x[i], y[i], z[i])) @ C.inverted() @ Matrix.Rotation(sorteio.uniform(0, 6.3), 4, 'Z') @ Matrix.Diagonal((e[i] * 1.15, e[i] * 1.15, e[i], 1)))
    for j, f in enumerate(tuf): carimba(f'capim_{j}', lug[j], f)
    solto = [[] for _ in range(4)]
    x, z, r, h, su, la, _ = espalha(45000, 11, .7); trilha = np.minimum(np.abs(np.abs(la) - 1.2), np.abs(np.abs(la) - 2.8)); na_guia = z < 69.1; h = np.where((z < 68.66) & (np.abs(x - olho.x) < 7.5), np.maximum(h, .0135), h)
    fica = (z > np.where(np.abs(x - olho.x) < 7.5, 68.2, 68.8)) & (la < 6.6) & (rn.random(len(x)) < np.where(na_guia, .55, np.clip((trilha - .18) / .55, 0, 1) * (.12 + 1.5 * grumo(x, z, 1.1, 31) ** 3)))  # o pneu joga a pedra para fora da trilha
    for i in np.flatnonzero(fica): t_ = .25 + .4 * sorteio.random() + 2.2 * sorteio.random() ** 14; solto[sorteio.randrange(4)].append(C @ Matrix.Translation((x[i], h[i] + .0015 * t_, z[i])) @ C.inverted() @ Matrix.Rotation(sorteio.uniform(0, 6.3), 4, 'Z') @ Matrix.Scale(t_, 4))
    for i, c_ in enumerate(('#8a4e34', '#94603f', '#74452f', '#9c775d')):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=.0085, location=(0, 0, -500)); o = bpy.context.object; o.name = f'cascalho_{i}'
        for w in o.data.vertices: w.co *= 1 + .6 * noise.noise(w.co * 130 + Vector((i * 7, 3, 0))); w.co.z *= .62
        o.data.materials.append(liso(f'cascalho_{i}', c_, .95, canto=0)); carimba(f'solto_{i}', solto[i], o)
    print('rua de terra: capim', sum(map(len, lug)), 'cascalho', sum(map(len, solto)))
# canteiros do clube e da portaria: folha larga, folha fina e forração, no lugar e no tamanho de cada planta do site
def moita(nome, mod, pecas, altura, n=1, raio=0, val=1):
    fs = traz(mod, lambda x: x in pecas); objs = []
    for j in range(n): f = fs[j % len(fs)]; x = f.copy(); a, r = random.uniform(0, 6.3), raio * math.sqrt(random.random()); s = random.uniform(.8, 1.2) if n > 1 else 1; x.matrix_world = Matrix.Translation((math.cos(a) * r, math.sin(a) * r, 0)) @ Matrix.Rotation(random.uniform(0, 6.3), 4, 'Z') @ Matrix.Scale(s, 4); objs.append(x)
    o = une(nome, objs, True); z = max(v.co.z for v in o.data.vertices); o['base'] = [x for l in Matrix.Scale(altura / z, 4) for x in l]; return folha_viva(o, val=val)
if jardim:
    PLANTAS = {'0': [moita(f'folha_larga_{x}', 'calathea_orbifolia_01', [f'calathea_orbifolia_01_{x}'], .78, val=1.75) for x in 'abc'] + [moita('samambaia_alta', 'fern_02', ['fern_02_b', 'fern_02_c'], .72, 4, .3, 1.35)], '1': [moita(f'folha_fina_{x}', 'fern_02', [f'fern_02_{x}'], .7) for x in 'bc'], '3': [moita(f'forracao_{j}', 'shrub_04', [f'shrub_04_{x}_LOD2' for x in 'abcd'], .42, 14, .34) for j in range(2)]}
    PLANTAS['2'] = [moita(f'pe_lavanda_{x}', 'fern_02', [f'fern_02_{x}'], .5, 3, .22, 1.5) for x in 'bc']
    def fora_da_quadra(m):  # a moita ocupa até 95 cm de raio, vezes o tamanho sorteado: perto da mureta, nascia dentro da quadra
        for x0, z0, x1, z1 in QUADRAS:
            t = m.translation; f_ = .95 * m.to_scale().x; d_ = (t.x - x0 + f_, x1 + f_ - t.x, t.z - z0 + f_, z1 + f_ - t.z)
            if t.y > -1 and min(d_) > 0: i_ = d_.index(min(d_)); m.translation = t + Vector(((-d_[0], 0, 0), (d_[1], 0, 0), (0, 0, -d_[2]), (0, 0, d_[3]))[i_])
        return m
    jardim = {g: [fora_da_quadra(m) for m in ms] for g, ms in jardim.items()}
    for g, ms in jardim.items():
        sorte = [random.randrange(len(PLANTAS[g])) for _ in ms]
        for j, f in enumerate(PLANTAS[g]): carimba(f'canteiro_{g}{j}', [em_pe(m) for m, s in zip(ms, sorte) if s == j], f)
    print('plantas nos canteiros', {g: len(ms) for g, ms in jardim.items()})
for j, (x, z, base, alto_) in enumerate(vasos):
    tam = 'dcdd'[j]; f = arvore(f'vaso_{j}', 'pachira_aquatica_01', lambda n: n in (f'pachira_aquatica_01_leaves_{tam}', f'pachira_aquatica_01_bark_{tam}'), alto_ * 1.05); carimba(f'vaso_{j}_p', [C @ Matrix.Translation((x, base, z)) @ C.inverted() @ Matrix.Rotation(j * 2.1, 4, 'Z')], f)
def ramos(lista, filhos, tam, limite=60):
    sai = [[] for _ in filhos]
    for ms, (a, b, c), viz in lista:
        for m in ms:
            if viz and (m.translation - camera).length > limite: pass
            M = np.array(m); w = lambda v: (np.c_[v, np.ones(len(v))] @ M.T)[:, :3]
            A, B, D_ = w(a), w(b), w(c); ce = (B + D_) / 2
            for q in ce:
                if (Vector(q) - camera).length > limite: 
                    if random.random() < .5: continue
                v = C @ Vector(q); s = tam * random.uniform(.7, 1.25); sai[random.randrange(len(filhos))].append(Matrix.Translation(v) @ Matrix.Rotation(random.uniform(0, 6.3), 4, 'Z') @ Matrix.Rotation(random.gauss(0, .55), 4, 'X') @ Matrix.Scale(s, 4))
    for k, f in enumerate(filhos): carimba(f'ramos_{f.name}', sai[k], f)
def ramo(mod, n, base): o = une('ramo_' + n, traz(mod, lambda x: x == n)); o['base'] = [x for l in Matrix.Translation((0, 0, base)) for x in l]; return o
ramos(folhas, [folha_viva(ramo('pachira_aquatica_01', 'pachira_aquatica_01_leaves_a', -.55), ('#12260a', '#6f9438', .3)), folha_viva(ramo('pachira_aquatica_01', 'pachira_aquatica_01_leaves_b', -.4), ('#12260a', '#6f9438', .3))], .5)
ramos(sebes, [folha_viva(ramo('searsia_lucida', f'searsia_lucida_{x}_LOD1', -.4), ('#26400f', '#a3c25c', .3), .45, so=('leaves',)) for x in 'fg'], .5)
# cerca viva fechada: ramos saindo de toda a face do miolo, para a caixa de dentro não aparecer
GALHOS = [bpy.data.objects[f'ramo_searsia_lucida_{x}_LOD1'].copy() for x in 'fg']
for g in GALHOS: del g['base']  # aqui o ramo nasce na própria face, sem o recuo de ramo()
cheia = [[], []]
for o in [o for o in bpy.data.objects if o.type == 'MESH' and any(m and m.name.startswith('sebe') for m in o.data.materials)]:
    M = o.matrix_world
    for f in o.data.polygons:
        v = [M @ o.data.vertices[i].co for i in f.vertices]; n = (v[1] - v[0]).cross(v[2] - v[0]); area = n.length / 2
        if area < 1e-4: continue
        n.normalize(); n = Vector((0, 0, 1)) if abs(n.z) > .5 else n
        if n.z > .5 and v[0].z < .3: continue  # base
        k = area * (130 if n.z > .5 else 85)
        for _ in range(int(k) + (random.random() < k % 1)):
            a, b = random.random(), random.random(); a, b = (1 - a, 1 - b) if a + b > 1 else (a, b); pt = v[0] + (v[1] - v[0]) * a + (v[2] - v[0]) * b
            if not perto(pt.x, pt.y): continue
            eixo = (n + Vector((random.gauss(0, .35), random.gauss(0, .35), .55 + random.gauss(0, .3)))).normalized(); cheia[random.randrange(2)].append(Matrix.Translation(pt - n * .05) @ eixo.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(random.uniform(0, 6.3), 4, 'Z') @ Matrix.Scale(random.uniform(.3, .5), 4))
for k, g in enumerate(GALHOS): carimba(f'cerca_{k}', cheia[k], g)
print('ramos na cerca', sum(map(len, cheia)))

# ---------- carro ----------
def carro(tinta):
    antes = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{MAT}/../carro/CarConcept.glb'); novos = [o for o in bpy.data.objects if o not in antes]; ms = [o for o in novos if o.type == 'MESH' and o.name != 'Cube' and 'License' not in o.name and 'Emblem' not in o.name]; col = bpy.data.collections.new('carro')
    pint = liso('pintura', tinta, .3, .55, canto=0, verniz=1, uso='carro'); fos = liso('fosco', '#0d0d0e', .45, .2, canto=0); vd = vidro('vidro_carro', '#5a6466', 1.5, .42); interno = liso('interno', '#2a2725', .7, canto=0)
    for o in ms:
        for s in o.material_slots:
            n = s.material.name
            if n.startswith('Paint 1'): s.material = pint
            elif n.startswith('Paint 2'): s.material = fos
            elif n == 'Glass' or n.startswith('Glass'): s.material = vd
            elif n.startswith(('Interior', 'Panel', 'Dashboard', 'Floormat')): s.material = interno
            elif n.startswith('Headlight'): s.material = liso('farol', '#f4f7ff', .1, verniz=1, luz=8 if NOITE else 1.5, corluz='#fff4e0')
        M = o.matrix_world.copy(); [c.objects.unlink(o) for c in list(o.users_collection)]; col.objects.link(o); o.parent = None; o.matrix_world = M
    for o in novos:
        if o not in ms: bpy.data.objects.remove(o)
    return col
if carros:
    col = {}
    for k, (t_, fr) in enumerate(carros):
        t = ['#aeb3b8', '#3b3f44', '#d9d6cf', '#5b2a22'][0 if k == 0 or (t_ - camera).length < 24 else k % 4]; col[t] = col.get(t) or carro(t); o = bpy.data.objects.new('carro', None); o.instance_type = 'COLLECTION'; o.instance_collection = col[t]; raiz.objects.link(o)
        o.matrix_world = Matrix.Translation(C @ Vector((t_.x, .3, t_.z))) @ Matrix.Rotation(math.atan2(fr.x, fr.z), 4, 'Z')

# ---------- piscina: bacia de azulejo com água por cima ----------
FUNDO = 1.35
def azulejo(k, eixos):
    q = No(f'azulejo{k}'); g = q.n('NewGeometry'); se = q.n('SeparateXYZ'); q.liga(g.outputs['Position'], se.inputs[0]); cb = q.n('CombineXYZ'); [q.liga(se.outputs[e], cb.inputs[i]) for i, e in enumerate(eixos)]
    b = q.n('TexBrick', offset=0); b.inputs['Scale'].default_value = 1; b.inputs['Brick Width'].default_value = b.inputs['Row Height'].default_value = .2; b.inputs['Mortar Size'].default_value = .004; b.inputs['Color1'].default_value = rgb('#cfe6e6'); b.inputs['Color2'].default_value = rgb('#bcdadb'); b.inputs['Mortar'].default_value = rgb('#8fb4b6'); q.liga(cb.outputs[0], b.inputs['Vector'])
    # a rede de luz do sol no fundo entra desenhada: o render não calcula a luz que a onda concentra
    ru = q.n('TexNoise'); ru.inputs['Scale'].default_value = 1.6; q.liga(g.outputs['Position'], ru.inputs['Vector']); mv = q.n('Mix', data_type='RGBA'); mv.inputs[0].default_value = .22; q.liga(g.outputs['Position'], mv.inputs[6]); q.liga(ru.outputs['Color'], mv.inputs[7])
    vo = q.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = 2.6; q.liga(mv.outputs[2], vo.inputs['Vector']); mr = q.n('MapRange', interpolation_type='SMOOTHERSTEP'); mr.inputs[1].default_value = .16; mr.inputs[2].default_value = 0; mr.inputs[3].default_value = .9; mr.inputs[4].default_value = 1.6; q.liga(vo.outputs[0], mr.inputs[0])
    m = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY', clamp_result=False); m.inputs[0].default_value = 1; q.liga(b.outputs[0], m.inputs[6]); q.liga(mr.outputs[0], m.inputs[7])
    # quanto mais fundo, mais azul
    fu = q.n('MapRange'); fu.inputs[1].default_value = .3; fu.inputs[2].default_value = -1; q.liga(se.outputs[2], fu.inputs[0]); az = q.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); q.liga(fu.outputs[0], az.inputs[0]); q.liga(m.outputs[2], az.inputs[6]); az.inputs[7].default_value = (.3, .8, .88, 1)
    p = q.n('BsdfPrincipled'); q.liga(az.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .4; return q.fim(p.outputs[0])
def furar(m, caixas_):
    """Some com o material dentro da piscina (deque, gramado e contrapiso), sem mexer na malha."""
    t = m.node_tree; sa = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); l = sa.inputs['Surface'].links
    if not l: return
    vem = l[0].from_socket; n = lambda k, **a: [x := t.nodes.new('ShaderNode' + k), [setattr(x, i, j) for i, j in a.items()]][0]; g = n('NewGeometry'); se = n('SeparateXYZ'); t.links.new(g.outputs['Position'], se.inputs[0]); soma = None
    for lo, hi in caixas_:
        prod = None
        for e, a, b in ((0, lo[0], hi[0]), (1, -hi[2], -lo[2])):
            c1 = n('Math', operation='GREATER_THAN'); c1.inputs[1].default_value = a + .004; t.links.new(se.outputs[e], c1.inputs[0]); c2 = n('Math', operation='LESS_THAN'); c2.inputs[1].default_value = b - .004; t.links.new(se.outputs[e], c2.inputs[0])
            for c_ in (c1, c2):
                if prod is None: prod = c_
                else: mu = n('Math', operation='MULTIPLY'); t.links.new(prod.outputs[0], mu.inputs[0]); t.links.new(c_.outputs[0], mu.inputs[1]); prod = mu
        if soma is None: soma = prod
        else: mu = n('Math', operation='MAXIMUM'); t.links.new(soma.outputs[0], mu.inputs[0]); t.links.new(prod.outputs[0], mu.inputs[1]); soma = mu
    tr = n('BsdfTransparent'); mx = n('MixShader'); t.links.new(soma.outputs[0], mx.inputs[0]); t.links.new(vem, mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], sa.inputs['Surface'])
if piscinas:
    M_ = [azulejo(0, (0, 1)), azulejo(1, (0, 2)), azulejo(2, (1, 2))]; ag = agua('agua_piscina')
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); cobre = {m.name for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(('casa_deck', 'casa_azul', 'casa_piso', 'grama')) for m in o.data.materials if m}
    for lo, hi in piscinas:  # tudo o que estiver entre a água e o fundo
        for fx, fz in ((.2, .3), (.5, .5), (.8, .7)):
            p_ = Vector((lo[0] + (hi[0] - lo[0]) * fx, -(lo[2] + (hi[2] - lo[2]) * fz), hi[1] + .001))
            for _ in range(14):
                ok, l_, _, ix, ob_, _ = cena.ray_cast(dg, p_, Vector((0, 0, -1)))
                if not ok or l_.z < hi[1] - FUNDO: break
                m = ob_.data.materials[ob_.data.polygons[ix].material_index]; m and cobre.add(m.name); p_ = l_ - Vector((0, 0, .001))
    for k in cobre: furar(bpy.data.materials[k], piscinas); bpy.data.materials[k]['furado'] = 1
    for lo, hi in piscinas:
        x0, x1, y0, y1, t_ = lo[0], hi[0], -hi[2], -lo[2], hi[1] - .02; f = t_ - FUNDO
        me = bpy.data.meshes.new('bacia'); me.from_pydata([(x0, y0, f), (x1, y0, f), (x1, y1, f), (x0, y1, f), (x0, y0, t_ + .01), (x1, y0, t_ + .01), (x1, y1, t_ + .01), (x0, y1, t_ + .01)], [], [(0, 1, 2, 3), (0, 4, 5, 1), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)])
        [me.materials.append(m) for m in M_]; [setattr(p_, 'material_index', [0, 1, 1, 2, 2][i]) for i, p_ in enumerate(me.polygons)]; raiz.objects.link(bpy.data.objects.new('bacia', me))
        me = bpy.data.meshes.new('agua_piscina'); me.from_pydata([(x0, y0, t_), (x1, y0, t_), (x1, y1, t_), (x0, y1, t_)], [], [(0, 1, 2, 3)]); me.materials.append(ag); raiz.objects.link(bpy.data.objects.new('agua_piscina', me))

# ---------- luz de dentro: spots de teto, um a cada 2,4 m ----------
for o in [o for o in solidos if o.data.name.startswith(('casa_forro', 'casa_madE'))][:2]:
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; x0_, x1_, y0_, y1_, z_ = min(v.x for v in bb), max(v.x for v in bb), min(v.y for v in bb), max(v.y for v in bb), (min if o.data.name.startswith('casa_forro') else max)(v.z for v in bb) - .06
    for a in range(nx := max(1, round((x1_ - x0_) / 2.4))):
        for b_ in range(ny := max(1, round((y1_ - y0_) / 2.6))):
            l = bpy.data.lights.new('spot', 'AREA'); l.shape = 'DISK'; l.size = .14; l.spread = math.radians(130); l.energy = 26 if NOITE else 15; l.color = (1, .78, .55) if NOITE else (1, .9, .78); q_ = bpy.data.objects.new('spot', l); q_.location = (x0_ + (a + .5) * (x1_ - x0_) / nx, y0_ + (b_ + .5) * (y1_ - y0_) / ny, z_); raiz.objects.link(q_); q_.visible_camera = False
# ---------- câmera (o céu entra na hora da foto) ----------
v = C.to_3x3() @ (Vector(d['luz']['de']) - Vector(d['luz']['para'])); cena['sol'] = math.atan2(v.y, v.x); cena['noite'] = NOITE; cena['mat'] = MAT
if ALTO:  # o terreno do site acaba a 1 km e o céu de baixo aparecia como mar: pasto e mata até o horizonte
    q = No('longe'); P = q.n('NewGeometry').outputs['Position']; b = q.n('RGB'); b.outputs[0].default_value = rgb('#68703f'); c = tinge(q, b.outputs[0], '#a08f62', ruido(q, P, .004, 9, .42, .6)); c = tinge(q, c, '#2f3a1c', conta(q, 'MULTIPLY', ruido(q, P, .0025, 10, .5, .58), .85))
    p = q.n('BsdfPrincipled'); q.liga(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = 0; me = bpy.data.meshes.new('longe'); me.from_pydata([(x * 4e5, y * 4e5, -1.5) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)]); me.materials.append(q.fim(p.outputs[0])); objeto('longe', me, Matrix())
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); raiz.objects.link(cam); cena.camera = cam; cd.clip_end = 8e5; cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(d['cam']['fov']); qx, qy, qz, qw = d['cam']['q']
from mathutils import Quaternion
cam.matrix_world = C @ (Matrix.Translation(d['cam']['pos']) @ Quaternion((qw, qx, qy, qz)).to_matrix().to_4x4())
cena.render.engine = 'CYCLES'; cena.cycles.device = 'CPU'; cena.cycles.use_denoising = True; cena.cycles.max_bounces = 10; cena.cycles.transparent_max_bounces = 24; cena.cycles.caustics_reflective = False; cena.cycles.caustics_refractive = False; cena.cycles.sample_clamp_indirect = 6; cena.view_settings.view_transform = 'AgX'; cena.view_settings.look = 'AgX - Medium High Contrast'
cena['lote'] = json.dumps(d['lote'])
bpy.ops.file.make_paths_absolute(); bpy.ops.wm.save_as_mainfile(filepath=SAIDA, compress=False, relative_remap=False); print('salvo', SAIDA)
