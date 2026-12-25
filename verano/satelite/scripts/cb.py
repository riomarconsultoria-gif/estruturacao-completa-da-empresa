import json,urllib.request
q={"collections":["CB4A-WPM-PCA-FUSED-1"],"bbox":[-54.5500,-20.4450,-54.5455,-20.4418],"limit":50}
r=json.load(urllib.request.urlopen(urllib.request.Request('https://data.inpe.br/bdc/stac/v1/search',json.dumps(q).encode(),{'Content-Type':'application/json'}),timeout=60))
for x in r['features']: print(x['id'],x['properties']['datetime'][:10],x['properties'].get('eo:cloud_cover'),{k:v['href'] for k,v in x['assets'].items() if 'tif' in v['href'].lower()})
q['collections']=['CB4A-WPM-L4-DN-1']
r=json.load(urllib.request.urlopen(urllib.request.Request('https://data.inpe.br/bdc/stac/v1/search',json.dumps(q).encode(),{'Content-Type':'application/json'}),timeout=60))
for x in r['features'][:14]: print('L4',x['id'],x['properties']['datetime'][:10],x['properties'].get('eo:cloud_cover'),list(x['assets'])[:9])
