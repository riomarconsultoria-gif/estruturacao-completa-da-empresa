import xml.etree.ElementTree as E,collections,urllib.request
u='https://api.openstreetmap.org/api/0.6/map?bbox=-54.5565,-20.4505,-54.5385,-20.4365'
open('osm2.xml','wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'geo-check/1.0'}),timeout=50).read())
r=E.parse('osm2.xml').getroot();n=collections.Counter()
for w in r.findall('way'):
    t={x.get('k'):x.get('v') for x in w.findall('tag')}
    if 'highway' in t: n[(t.get('name','-'),t['highway'],t.get('surface','?'))]+=1
for k,v in sorted(n.items()): 
    if k[0]!='-':print(k,v)
print({k:v for k,v in n.items() if k[0]=='-'})
