// node olhar.js <saida> <lote> <modelo> <sala|jantar|quintal> <u,d,rumo,inclina> …: experimenta posições de câmera sem mexer no código. TARDE=1 = entardecer, CEL=1 = celular
const {chromium,devices}=require('playwright'),fs=require('fs'),[,,out,lote,modelo,qual,...pos]=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({...(process.env.CEL?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1000,height:562}}),reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(50000);p.on('pageerror',e=>console.log(e.message));
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.route('**/src/vivo.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('../site/src/vivo.js','utf8')+'\nexport const _o=()=>casa.olhares;'}));
await p.goto(`http://localhost:${process.env.PORTA||8124}/#${lote}-${modelo}${process.env.TARDE?'-tarde':''}`);await p.waitForFunction(()=>{const s=window.verano?.vivo?.();return s&&s.pronto&&s.casa&&!s.voando});
await p.addStyleTag({content:'.mini,.v-rotulos,.vivo-topo{visibility:hidden}'});let i=0;
for(const v of pos){await p.evaluate(async([q,v])=>{const o=(await import('./src/vivo.js'))._o(),[u,...r]=v.split(',').map(Number);o[q]=[u,...r];document.querySelector('[data-modo=chao]').click();document.querySelector(`[data-modo=${q}]`).click();document.activeElement?.blur()},[qual,v]);await p.waitForTimeout(1500);await p.waitForFunction(()=>!verano.vivo().voando&&verano.vivo().pronto);await p.screenshot({path:`x-${out}-${i++}.png`})}
await b.close()})().catch(e=>{console.error(String(e).slice(0,500));process.exit(1)})
