# python fotografa.py <cena.blend> <saida.png|.exr> <largura> <altura> <amostras> ; opções no ambiente: EXPO, FOV, POS=x,y,z ROT=rumo,inclina (graus, eixos do site), PANO=1
# CEU=nome do HDRI, FORCA=força do céu, LUZ=força das luzes da casa, SHIFT=sobe o quadro sem inclinar a câmera (linhas verticais retas)
import bpy, sys, os, math, numpy as np
from mathutils import Matrix, Euler, Vector
b, saida, W, H, n = sys.argv[-5:]; bpy.ops.wm.open_mainfile(filepath=b); falta = [i.filepath for i in bpy.data.images if i.source == 'FILE' and not i.packed_file and not os.path.exists(bpy.path.abspath(i.filepath))]
if falta: sys.exit(f'Error: {len(falta)} texturas fora do lugar, a foto sairia rosa: {falta[:3]}')
c = bpy.context.scene; r = c.render; r.resolution_x, r.resolution_y, r.resolution_percentage = int(W), int(H), 100; c.cycles.samples = int(n); c.cycles.use_adaptive_sampling = True; c.cycles.adaptive_threshold = .02
ceu = os.environ.get('CEU') or ('evening_road_01_puresky' if c['noite'] else 'kloofendal_48d_partly_cloudy_puresky')
w = bpy.data.worlds.new('ceu'); c.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; env = t.nodes.new('ShaderNodeTexEnvironment'); mp = t.nodes.new('ShaderNodeMapping'); tc = t.nodes.new('ShaderNodeTexCoord'); env.image = bpy.data.images.load(f"{c['mat']}/hdr/{ceu}.hdr"); t.links.new(tc.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], env.inputs[0]); t.links.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = float(os.environ.get('FORCA', 1))
if 'SOLDE' in os.environ: v = Vector(tuple(map(float, os.environ['SOLDE'].split(',')))); c['sol'] = math.atan2(-v.z, v.x) # direção do sol nos eixos do site
hw, hh = env.image.size; e = np.empty(hw * hh * 4, np.float32); env.image.pixels.foreach_get(e); lu = e.reshape(hh, hw, 4)[:, :, :3].sum(2); lin, col = np.unravel_index(np.argmax(lu), lu.shape)
mp.inputs['Rotation'].default_value = (0, 0, math.pi - (col + .5) / hw * 2 * math.pi - c['sol'] + math.radians(float(os.environ.get('GIRO', 0)))); print('ceu', ceu, 'sol a', round((lin + .5) / hh * 180 - 90, 1), 'graus') # o sol da foto do céu cai no mesmo rumo do sol do site
if 'SOLDE' in os.environ and not os.environ.get('CEU'): # céu físico: sol na altura exata da hora do site; do céu fotografado ficam só as nuvens e a bruma do horizonte
    s = t.nodes.new('ShaderNodeTexSky'); s.sky_type = 'MULTIPLE_SCATTERING'; s.altitude = 550; s.sun_elevation = math.asin(v.y / v.length); s.sun_rotation = math.pi / 2 - c['sol']; s.sun_intensity = float(os.environ.get('SOLEIRA', .8)); s.aerosol_density = 1.3 # 550 m: altitude de Campo Grande
    f = e.reshape(hh, hw, 4); la = (np.arange(hh) + .5) / hh * math.pi - math.pi / 2; lo = (np.arange(hw) + .5) / hw * 2 * math.pi; l0, o0 = la[lin], lo[col]; perto = np.degrees(np.arccos(np.clip(np.sin(la)[:, None] * math.sin(l0) + np.cos(la)[:, None] * math.cos(l0) * np.cos(lo - o0)[None], -1, 1)))
    passo = lambda x, a, b: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1)); al = passo(f[:, :, 0] / np.maximum(f[:, :, 2], 1e-6), .56, .86) * passo(perto, 9, 17); al = al * passo(np.degrees(la), 2, 9)[:, None] if os.environ.get('BRUMA') else np.maximum(al, 1 - passo(np.degrees(la), .5, 7)[:, None])
    g = np.repeat(al[:, :, None], 4, 2).astype(np.float32); g[:, :, 3] = 1; masc = bpy.data.images.new('nuvens', hw, hh, float_buffer=True); masc.colorspace_settings.name = 'Non-Color'; masc.pixels.foreach_set(g.ravel()); masc.pack(); nu = t.nodes.new('ShaderNodeTexEnvironment'); nu.image = masc; t.links.new(mp.outputs[0], nu.inputs[0])
    fo = t.nodes.new('ShaderNodeVectorMath'); fo.operation = 'SCALE'; fo.inputs['Scale'].default_value = .0655; t.links.new(s.outputs[0], fo.inputs[0]) # .0655: iguala o azul do céu calculado ao da foto
    mi = t.nodes.new('ShaderNodeMix'); mi.data_type = 'RGBA'; t.links.new(nu.outputs[0], mi.inputs[0]); cl = t.nodes.new('ShaderNodeVectorMath'); cl.operation = 'SCALE'; cl.inputs['Scale'].default_value = 1.35; t.links.new(env.outputs[0], cl.inputs[0]); t.links.new(fo.outputs[0], mi.inputs[6]); t.links.new(cl.outputs[0], mi.inputs[7]); t.links.new(mi.outputs[2], bg.inputs[0]); print('ceu fisico, sol a', round(math.degrees(s.sun_elevation), 1), 'graus')
if os.environ.get('SOL'): # força,altura em graus,cor: último sol da tarde, no mesmo rumo do sol do site
    f, al, cor = os.environ['SOL'].split(','); s = bpy.data.lights.new('sol', 'SUN'); s.energy = float(f); s.angle = math.radians(1.2); s.color = tuple((int(cor[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)); o = bpy.data.objects.new('sol', s); c.collection.objects.link(o); a, h = c['sol'], math.radians(float(al)); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((math.cos(a) * math.cos(h), math.sin(a) * math.cos(h), math.sin(h))).to_track_quat('Z', 'Y')
if os.environ.get('BRANCO'): c.view_settings.use_white_balance = True; c.view_settings.white_balance_temperature = float(os.environ['BRANCO'])
for l in [l for l in bpy.data.lights if l.type == 'AREA']: l.energy *= float(os.environ.get('LUZ', 1))
for m in bpy.data.materials: # reflexo do vidro: fraco de dentro para fora, forte na fachada
    if m.use_nodes and 'reflexo' in m.node_tree.nodes: m.node_tree.nodes['reflexo'].outputs[0].default_value = float(os.environ.get('VIDRO', 1))
c.view_settings.exposure = float(os.environ.get('EXPO', 0)); cam = c.camera
if 'POS' in os.environ: x, y, z = map(float, os.environ['POS'].split(',')); ru, inc = map(float, os.environ.get('ROT', '0,0').split(',')); cam.matrix_world = Matrix.Translation((x, -z, y)) @ Euler((math.radians(90 + inc), 0, math.radians(-ru)), 'XYZ').to_matrix().to_4x4()
if 'SHIFT' in os.environ: cam.data.shift_y = float(os.environ['SHIFT'])
if 'FOV' in os.environ: cam.data.angle = math.radians(float(os.environ['FOV']))
if os.environ.get('PANO'): cam.data.type = 'PANO'; cam.data.panorama_type = 'EQUIRECTANGULAR'
if os.environ.get('CORTE'): x0, x1, y0, y1 = map(float, os.environ['CORTE'].split(',')); r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, y0, y1
if os.environ.get('MASCARA'): # branco onde se vê água, preto no resto: no site, a água ao vivo aparece por esse recorte
    def chapa(nome, v): m = bpy.data.materials.new(nome); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (v, v, v, 1); t.links.new(e.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); return m
    br, pr = chapa('branco', 1), chapa('preto', 0); bg.inputs[1].default_value = 0; c.cycles.use_denoising = False; c.cycles.max_bounces = 0; c.view_settings.view_transform = 'Standard'; c.view_settings.look = 'None'; c.view_settings.exposure = 0; c.view_settings.use_white_balance = False
    for me in bpy.data.meshes:
        for i, m in enumerate(me.materials):
            if m and not m.name.startswith(('vidro', 'casa_vidro')) and 'vidro' not in m.name and 'folha' not in m.name: me.materials[i] = br if m.name.startswith('agua_piscina') else pr if not m.get('furado') else m
if os.environ.get('BRUMA'): # começo,alcance em metros,cor: o ar clareia o que está longe; o céu fica de fora, porque já tem a bruma dele
    de, al, cor = os.environ['BRUMA'].split(','); c.view_layers[0].use_pass_z = True; g = bpy.data.node_groups.new('bruma', 'CompositorNodeTree'); c.compositing_node_group = g; c.render.compositor_device = 'CPU'; g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); rl = g.nodes.new('CompositorNodeRLayers')
    def ct(op, a, b=0): m = g.nodes.new('ShaderNodeMath'); m.operation = op; [g.links.new(x, m.inputs[k]) if hasattr(x, 'node') else setattr(m.inputs[k], 'default_value', x) for k, x in enumerate((a, b))]; return m.outputs[0]
    z = rl.outputs['Depth']; f = ct('MULTIPLY', ct('SUBTRACT', 1, ct('EXPONENT', ct('DIVIDE', ct('MAXIMUM', ct('SUBTRACT', z, float(de)), 0), -float(al)))), ct('LESS_THAN', z, 1e6))
    m = g.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; g.links.new(f, m.inputs[0]); g.links.new(rl.outputs['Image'], m.inputs[6]); m.inputs[7].default_value = tuple((int(cor[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,); g.links.new(m.outputs[2], g.nodes.new('NodeGroupOutput').inputs[0])
r.threads_mode = 'FIXED' if os.environ.get('NUCLEOS') else 'AUTO'
if os.environ.get('NUCLEOS'): r.threads = int(os.environ['NUCLEOS'])
r.image_settings.file_format = 'OPEN_EXR' if saida.endswith('.exr') else 'PNG'; r.filepath = saida; bpy.ops.render.render(write_still=True)
