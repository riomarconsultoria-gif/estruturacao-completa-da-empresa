# Carro do 3D ao vivo: reduz o modelo "CarConcept" (Khronos glTF Sample Assets, CC-BY 4.0) e salva num arquivo pequeno.
# python carro.py <CarConcept.glb> <site>/assets/material/carro.json [triângulos]. Logotipos e emblemas ficam de fora.
import base64, bpy, sys, json, struct, numpy as np, math
from mathutils import Matrix, Vector
GLB, SAIDA = sys.argv[1:3]; ALVO = int(sys.argv[3]) if len(sys.argv) > 3 else 11000; LONGE = ALVO < 6000
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=GLB)
def classe(n):
    if n.startswith('Paint 1'): return 'lata'
    if n.startswith('Glass') or n.startswith('Window'): return 'vidroC'
    if n.startswith('Headlight'): return 'luz'
    if n.startswith(('Brakelight', 'Signallight')): return 'lanterna'
    if n.startswith('Rim'): return 'aro'
    if n.startswith('Tire'): return 'pneu'
    if n.startswith(('Interior', 'Panel', 'Floormat', 'Dashboard', 'Hardware', 'Mechanical', 'Brake', 'Disc')): return 'dentro'
    return 'preto'
por = {}; nomes = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Cube' and 'License' not in o.name and 'Emblem' not in o.name and 'Wipers' not in o.name and 'HoodInterior' not in o.name and (not o.name.startswith('Interior') or o.name.startswith('InteriorFloor'))]:
    me = o.data; me.calc_loop_triangles(); M = o.matrix_world; N = M.inverted().transposed().to_3x3(); vs = np.array([M @ v.co for v in me.vertices])
    for t in me.loop_triangles:
        n = me.materials[t.material_index].name if me.materials else ''; nomes[n] = nomes.get(n, 0) + 1
        if classe(n) == 'dentro': continue  # o vidro escuro esconde o interior
        por.setdefault(classe(n), []).append([tuple(np.round(vs[i], 5)) for i in t.vertices])
print({k: len(v) for k, v in por.items()}); print(sorted(nomes.items(), key=lambda x: -x[1]))
tudo = np.array([p for l in por.values() for t in l for p in t]); CHAO = tudo[:, 2].min(); MEIO = -(tudo[:, 1].min() + tudo[:, 1].max()) / 2  # rodas em y = 0, meio do carro na origem, frente em -x
total = {'lata': .42, 'preto': .24, 'aro': .13, 'pneu': .11, 'vidroC': .05, 'luz': .025, 'lanterna': .025}; saida = {}
for k, tri in por.items():
    pts = {}; f = [[pts.setdefault(p, len(pts)) for p in t] for t in tri]; me = bpy.data.meshes.new(k); me.from_pydata(list(pts), [], [t for t in f if len(set(t)) == 3]); o = bpy.data.objects.new(k, me); bpy.context.collection.objects.link(o)
    w = o.modifiers.new('w', 'WELD'); w.merge_threshold = (.03 if k == 'aro' else .012) if LONGE else .003; q = o.modifiers.new('d', 'DECIMATE'); q.ratio = min(1, ALVO * total.get(k, .05) / max(1, len(f))); q.use_collapse_triangulate = True
    g = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); g.set_sharp_from_angle(angle=math.radians(38)) if hasattr(g, 'set_sharp_from_angle') else None; g.shade_smooth() if not hasattr(g, 'set_sharp_from_angle') else None; g.calc_loop_triangles()
    v, idx = saida.setdefault({'pneu': 'preto'}.get(k, k), ({}, []))  # reduzido à parte, mas desenhado junto: não custa outra chamada
    lim = np.array(list(pts)); lo, hi = lim.min(0) - .01, lim.max(0) + .01
    for t in g.loop_triangles:
        q = [g.vertices[i].co for i in t.vertices]
        if any((np.array(c) < lo).any() or (np.array(c) > hi).any() for c in q): continue  # farpa da redução
        for li, vi in zip(t.loops, t.vertices): p, n = g.vertices[vi].co, g.corner_normals[li].vector; idx.append(v.setdefault((*(round(c * 10000) for c in (p.y + MEIO, p.z - CHAO, p.x)), *(round(c * 127) for c in (n.y, n.z, n.x))), len(v)))
partes, bruto = [], b''
for k, (v, idx) in saida.items():
    a = np.array(list(v)); partes.append([k, len(a), len(idx)]); bruto += a[:, :3].astype('<i2').tobytes() + a[:, 3:].astype('i1').tobytes() + b'\0' * (-len(a) * 3 % 2) + np.array(idx, '<u2').tobytes()
c = json.dumps(partes).encode(); c += b' ' * (len(c) % 2); json.dump(base64.b64encode(struct.pack('<I', len(c)) + c + bruto).decode(), open(SAIDA, 'w')); print(partes, len(bruto))
