// node viz.js [cel]  | peso de cada casa vizinha e do quadro com a rua habitada
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());await p.goto('http://localhost:'+(process.env.PORTA||8124)+'/');
console.log(JSON.stringify(await p.evaluate(async()=>{const T=await import('three'),{criarCasa}=await import('./src/casa.js'),f=()=>new T.CanvasTexture(document.createElement('canvas')),r={};
for(const viz of [false,true])for(const m of ['sobrado','terrea','chale','concreto']){const t0=performance.now(),c=criarCasa(m,20,2.7,34,true,viz);let t=0,n=0;c.grupo.traverse(o=>{if(o.isMesh){n+=Array.isArray(o.material)?6:1;t+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}});r[m+(viz?' vizinha':'')]=[Math.round(t),n,Math.round(performance.now()-t0)+'ms'];c.descartar()}return r})));
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
