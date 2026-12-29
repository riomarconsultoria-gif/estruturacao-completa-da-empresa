# python baixa.py <pasta ph/> : baixa da Poly Haven (CC0) as texturas, plantas e ceus usados nos renders
import json,sys,os,urllib.request,concurrent.futures as cf
b=sys.argv[1].rstrip('/')+'/'
def pega(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=120).read()
def salva(u,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(pega(u))
def tex(n,res='2k'):
    d=json.loads(pega('https://api.polyhaven.com/files/'+n)); r=[]
    for k,chaves in {'cor':['Diffuse','diff_png','Color'],'nor':['nor_gl'],'rug':['Rough'],'alt':['Displacement'],'ao':['AO']}.items():
        for c in chaves:
            if c in d:
                v=d[c].get(res) or d[c][sorted(d[c])[0]]; f=v.get('jpg') or v.get('png'); salva(f['url'],b+f'tex/{n}/{k}.'+f['url'].split('.')[-1]); r.append(k); break
    return n,r
def mod(n,res='1k'):
    d=json.loads(pega('https://api.polyhaven.com/files/'+n)); v=(d['blend'].get(res) or d['blend'][sorted(d['blend'])[0]])['blend']; salva(v['url'],b+f'mod/{n}/{n}.blend')
    for rel,f in v.get('include',{}).items(): 
        assert '..' not in rel and not rel.startswith('/'); salva(f['url'],b+f'mod/{n}/'+rel)
    return n,round(sum(os.path.getsize(os.path.join(r,x)) for r,_,fs in os.walk(b+f'mod/{n}') for x in fs)/1e6,1)
def hdr(n,res='4k'):
    d=json.loads(pega('https://api.polyhaven.com/files/'+n)); u=d['hdri'][res]['hdr']['url']; salva(u,b+f'hdr/{n}.hdr'); return n,res
T='red_laterite_soil_stones asphalt_02 oak_veneer_05 walnut_veneer_02 bark_brown_02 castle_wall_slates clean_asphalt concrete_wall_008 laminate_floor_02 large_floor_tiles_02 leafy_grass oak_wood_planks painted_plaster_wall plank_flooring_04 rough_linen wool_boucle'.split()
M='island_tree_01 island_tree_02 grass_medium_01 calathea_orbifolia_01 fern_02 shrub_04 jacaranda_tree tree_small_02 grass_bermuda_01 searsia_lucida pachira_aquatica_01'.split()
H='evening_road_01_puresky kloppenheim_06_puresky kloofendal_48d_partly_cloudy_puresky'.split()
J=[(tex,x) for x in T]+[(mod,x) for x in M]+[(hdr,x) for x in H]
with cf.ThreadPoolExecutor(8) as e:
    fs={e.submit(f,x):x for f,x in J}
    for q in cf.as_completed(fs):
        try: print(*q.result())
        except Exception as x: print('FALHA',fs[q],repr(x)[:120])
