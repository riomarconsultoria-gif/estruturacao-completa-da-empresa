import json,urllib.request,urllib.parse,time,math
UA={'User-Agent':'geo-check/1.0'};A=(-20.4445,-54.5485)
g=lambda u:json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=25))
L=['Governadoria, Parque dos Poderes','Bioparque Pantanal','Parque das Nações Indígenas','Parque Estadual do Prosa','Shopping Campo Grande','Shopping Bosque dos Ipês','Aeroporto Internacional de Campo Grande','Praça Ary Coelho','Universidade Católica Dom Bosco','Rua Hélio Yoshiaki Ikeziri']
for n in L:
    try:
        r=g('https://nominatim.openstreetmap.org/search?format=json&limit=1&viewbox=-54.75,-20.35,-54.45,-20.60&bounded=1&q='+urllib.parse.quote(n));time.sleep(1.1)
        if not r: print(n,'nao achado');continue
        a,o=float(r[0]['lat']),float(r[0]['lon']);d=math.hypot((a-A[0])*110.7,(o-A[1])*111.32*math.cos(math.radians(a)))
        q=g(f'https://router.project-osrm.org/route/v1/driving/{A[1]},{A[0]};{o},{a}?overview=false')['routes'][0]
        print(f"{n} | {r[0]['display_name'][:80]} | reta {d:.1f} km | rua {q['distance']/1000:.1f} km {q['duration']/60:.0f} min")
    except Exception as e: print(n,e)
