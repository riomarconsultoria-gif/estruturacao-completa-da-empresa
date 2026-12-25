import json,urllib.request
q={"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":[-54.5476,-20.4434]},"datetime":"2025-08-01T00:00:00Z/2026-12-25T00:00:00Z","query":{"eo:cloud_cover":{"lt":8}},"limit":100,"sortby":[{"field":"properties.datetime","direction":"desc"}]}
r=json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search',json.dumps(q).encode(),{'Content-Type':'application/json'}),timeout=40))
f=r['features'];print(len(f),[x['properties']['datetime'][:10] for x in f][:40]);json.dump([(x['properties']['datetime'][:10],x['assets']['visual']['href'],x['assets']['red']['href'],x['assets']['nir']['href']) for x in f],open('s2.json','w'))
