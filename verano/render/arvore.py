# Leva uma árvore escaneada (Poly Haven, CC0) para o 3D ao vivo, de dois jeitos:
#   python arvore.py vistas <modelo.blend> <objeto> <saida>  -> <saida>.webp (tom e recorte) e <saida>-rumo.webp (para onde cada ponto olha): 8 x 8 vistas em volta e de cima
#   python arvore.py malha  <modelo.blend> <objeto> <saida>  -> <saida>.json: tronco e galhos simplificados + folhas (posição, eixo, face, tamanho), para as árvores de perto
# As duas saem do mesmo modelo, em unidades de altura = 1 e base no chão.
import bpy, sys, json, math, base64, numpy as np
from mathutils import Matrix, Vector
MODO, ARQ, OBJ, SAIDA = sys.argv[-4:]; N, LADO = 8, 256
bpy.ops.wm.read_factory_settings(use_empty=True); cena = bpy.context.scene
with bpy.data.libraries.load(ARQ) as (a, b): b.objects = [o for o in a.objects if o == OBJ]
arv = b.objects[0]; me = arv.data; nv = len(me.vertices); co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); alto = co[:, 2].max(); me.calc_loop_triangles(); nt = len(me.loop_triangles)
tri = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tri); tri = tri.reshape(-1, 3); mi = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', mi); nomes = [m.name if m else '' for m in me.materials]; folha = np.isin(mi, [i for i, n in enumerate(nomes) if 'leaves' in n])
co = co / alto; meio = np.array([co[:, 0].min() + co[:, 0].max(), co[:, 1].min() + co[:, 1].max(), 1.]) / 2; raio = float(np.linalg.norm(co - meio, axis=1).max()); copa = co[tri[folha]].reshape(-1, 3).mean(0); print('altura', alto, 'meio', meio.round(3), 'raio', round(raio, 3), 'copa', copa.round(3), nomes)
deY = lambda v: (float(v[0]), float(-v[2]), float(v[1]))  # y para cima (site) -> z para cima (Blender)
if MODO == 'vistas':
    def tira(nome): return next((n.image for m in me.materials if m and 'leaves' in m.name for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and nome in n.image.name), None)
    def mat(ehfolha, rumo):
        m = bpy.data.materials.new('x'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); L = t.links.new; n = lambda k, **p: (lambda x: [setattr(x, a, v) for a, v in p.items()] and x or x)(t.nodes.new('ShaderNode' + k))
        em, sai = n('Emission'), n('OutputMaterial'); g = n('NewGeometry')
        if rumo:  # metade a face de verdade, metade o lado da copa em que ela está: luz macia, sem folha preta
            vt = n('VectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='OBJECT'); L(g.outputs['Normal'], vt.inputs[0]); tc = n('TexCoord'); fora = n('VectorMath', operation='SUBTRACT'); L(tc.outputs['Object'], fora.inputs[0]); fora.inputs[1].default_value = [x * alto for x in copa]; fn = n('VectorMath', operation='NORMALIZE'); L(fora.outputs[0], fn.inputs[0])
            dt = n('VectorMath', operation='DOT_PRODUCT'); L(vt.outputs[0], dt.inputs[0]); L(fn.outputs[0], dt.inputs[1]); sg = n('Math', operation='SIGN'); L(dt.outputs['Value'], sg.inputs[0]); s1 = n('VectorMath', operation='SCALE'); L(vt.outputs[0], s1.inputs[0]); L(sg.outputs[0], s1.inputs['Scale']) if ehfolha else None; s1.inputs['Scale'].default_value = 1
            s2 = n('VectorMath', operation='SCALE'); L(fn.outputs[0], s2.inputs[0]); s2.inputs['Scale'].default_value = .9 if ehfolha else .15; ad = n('VectorMath', operation='ADD'); L(s1.outputs[0], ad.inputs[0]); L(s2.outputs[0], ad.inputs[1]); no = n('VectorMath', operation='NORMALIZE'); L(ad.outputs[0], no.inputs[0])
            md = n('VectorMath', operation='MULTIPLY_ADD'); L(no.outputs[0], md.inputs[0]); md.inputs[1].default_value = md.inputs[2].default_value = (.5,) * 3; L(md.outputs[0], em.inputs[0])
        else:  # tom da folha com a sombra que a própria copa faz; o azul marca o que é madeira
            ao = n('AmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = alto * .16; po = n('Math', operation='POWER'); L(ao.outputs['AO'], po.inputs[0]); po.inputs[1].default_value = .8; tom = n('Math', operation='MULTIPLY'); L(po.outputs[0], tom.inputs[0]); tom.inputs[1].default_value = .8 if ehfolha else .55
            if ehfolha: ic = n('TexImage', image=tira('diff')); bw = n('RGBToBW'); L(ic.outputs[0], bw.inputs[0]); mr = n('MapRange'); L(bw.outputs[0], mr.inputs[0]); mr.inputs[2].default_value = .22; mr.inputs[3].default_value = .55; mr.inputs[4].default_value = 1; L(mr.outputs[0], tom.inputs[1])
            cc = n('CombineColor'); L(tom.outputs[0], cc.inputs[0]); L(tom.outputs[0], cc.inputs[1]); cc.inputs[2].default_value = 0 if ehfolha else 1; L(cc.outputs[0], em.inputs[0])
        if ehfolha: ia = n('TexImage', image=tira('alpha')); tr, mx = n('BsdfTransparent'), n('MixShader'); L(ia.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], sai.inputs[0])
        else: L(em.outputs[0], sai.inputs[0])
        return m
    me.calc_loop_triangles(); R = raio * 1.02
    for j in range(N):  # j: linha de cima para baixo na imagem invertida (v cresce para cima, como na placa de vídeo)
        for i in range(N):
            u, v = i / (N - 1) * 2 - 1, j / (N - 1) * 2 - 1; x, z = (u + v) / 2, (u - v) / 2; f = np.array([x, max(1 - abs(x) - abs(z), 0), z]); f /= np.linalg.norm(f)
            d = np.array([1., 0, 0]) if f[1] > .999 else np.cross([0, 1, 0], f); d /= np.linalg.norm(d); c = np.cross(f, d); M = Matrix([deY(d), deY(c), deY(f)]).to_4x4(); o = bpy.data.objects.new('v', me); cena.collection.objects.link(o)
            o.matrix_world = Matrix.Translation(((i + .5) * 2 * R, (j + .5) * 2 * R, 0)) @ M @ Matrix.Translation(-Vector(meio)) @ Matrix.Scale(1 / alto, 4)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cena.collection.objects.link(cam); cena.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2 * R * N; cam.location = (R * N, R * N, 20); cam.data.clip_end = 60
    r = cena.render; r.engine = 'CYCLES'; r.resolution_x = r.resolution_y = N * LADO; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '8'; cena.view_settings.view_transform = 'Raw'; cena.cycles.use_denoising = False; cena.cycles.max_bounces = 0; cena.cycles.transparent_max_bounces = 64; r.threads_mode = 'FIXED'; r.threads = 4
    for rumo in (False, True):
        cena.cycles.samples = 24 if not rumo else 12
        for i, nm in enumerate(nomes): me.materials[i] = mat('leaves' in nm, rumo)
        r.filepath = f'{SAIDA}{"-rumo" if rumo else ""}.png'; bpy.ops.render.render(write_still=True)
    print('RAIO', R, 'MEIO', [float(meio[0]), .5, float(-meio[1])])
else:
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    rng = np.random.default_rng(5)
    def pecas(t): k = coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (nv, nv)); return connected_components(k, False)[1]
    # folhas: os 86 mil raminhos do modelo viram maços do tamanho de uma folha de jacarandá numa árvore de 6 m; cada maço guarda centro, eixo, face e tamanho
    tf = tri[folha]; g = pecas(tf); us = np.unique(tf); soma = np.bincount(g[us], minlength=g.max() + 1); ok = soma > 0; C = np.stack([np.bincount(g[us], co[us, e], g.max() + 1)[ok] / soma[ok] for e in range(3)], 1); QUER = 2600
    lado = .02
    while len(np.unique(np.floor(C / lado), axis=0)) > QUER: lado *= 1.03
    _, q = np.unique(np.floor(C / lado), axis=0, return_inverse=True); q = q.ravel(); fim = []
    for i in range(q.max() + 1):
        x = C[q == i]
        if len(x) < 4 or (len(x) < 9 and rng.random() < .4): continue
        c = x.mean(0); _, sv, vt = np.linalg.svd(x - c, full_matrices=False); fora = c - copa * [1, 1, .85]; e = vt[0] * np.sign(vt[0] @ fora or 1) + .5 * fora / np.linalg.norm(fora) + rng.normal(0, .25, 3); e /= np.linalg.norm(e); h = np.cross(e, np.cross(fora / np.linalg.norm(fora) + rng.normal(0, .5, 3), e)); fim.append(np.r_[c, e, h / np.linalg.norm(h), lado * rng.uniform(1.5, 2.3), lado * rng.uniform(1, 1.4)])
    f = np.array(fim); print('raminhos', len(C), 'maços', len(f), 'lado', round(lado, 4))
    me2 = bpy.data.meshes.new('pau'); tp = tri[~folha]; g = pecas(tp); area = np.linalg.norm(np.cross(co[tp[:, 1]] - co[tp[:, 0]], co[tp[:, 2]] - co[tp[:, 0]]), axis=1) / 2; por = np.bincount(g[tp[:, 0]], area, g.max() + 1); fica = np.argsort(-por)[:170]; tp = tp[np.isin(g[tp[:, 0]], fica)]; print('madeira: área mantida', round(float(por[fica].sum() / por.sum()), 2)); us = np.unique(tp); mapa = np.full(nv, -1); mapa[us] = np.arange(len(us)); me2.from_pydata(co[us].tolist(), [], mapa[tp].tolist()); o = bpy.data.objects.new('pau', me2); cena.collection.objects.link(o); bpy.context.view_layer.objects.active = o; antes = len(me2.polygons)
    md = o.modifiers.new('w', 'WELD'); md.merge_threshold = .0016; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 9000 / antes); dg = bpy.context.evaluated_depsgraph_get(); fi = o.evaluated_get(dg).to_mesh(); fi.calc_loop_triangles(); print('madeira', antes, '->', len(fi.loop_triangles))
    v = np.array([x.co for x in fi.vertices]); n = np.array([x.normal for x in fi.vertices]); t = np.array([x.vertices for x in fi.loop_triangles]); y = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    b64 = lambda a, tp: base64.b64encode(a.astype(tp).tobytes()).decode()
    json.dump(dict(raio=raio * 1.02, meio=[float(meio[0]), .5, float(-meio[1])], copa=[float(copa[0]), float(copa[2]), float(-copa[1])], pau=dict(pos=b64((y(v) * 20000).round(), '<i2'), nor=b64((y(n) * 127).round(), 'i1'), idx=b64(t, '<u2')), folhas=b64(np.c_[(y(f[:, :3]) * 20000).round(), (y(f[:, 3:6]) * 20000).round(), (y(f[:, 6:9]) * 20000).round(), (f[:, 9:] * 20000).round()], '<i2')), open(SAIDA + '.json', 'w'))
