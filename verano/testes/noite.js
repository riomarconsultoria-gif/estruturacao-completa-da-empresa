// node noite.js <saida> <lote> <casa> <modo> <horas…>: passeio do sol parado em cada hora
const {chromium}=require('playwright'),[,,out,lote,casa,modo,...hs]=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1100,height:620}}),er=[];p.setDefaultTimeout(60000);
p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&er.push(m.text().slice(0,300)));await p.emulateMedia({reducedMotion:'reduce'});
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.goto(`http://localhost:${process.env.PORTA||8124}/#${lote}-${casa}${modo=='chao'?'':'-'+modo}`);await p.waitForFunction(()=>{const s=window.verano?.vivo?.();return s&&s.pronto&&!s.voando&&s.casa});
await p.click('#vivo-mais');await p.click('#vivo-dia');const lim=await p.$eval('#sol-barra',e=>[e.min,e.max]);if(process.env.LIMPO)await p.addStyleTag({content:'.vivo-base,.mini,.v-rotulos,.vivo-topo{visibility:hidden}'});
for(const h of hs){await p.$eval('#sol-barra',(e,h)=>{e.value=h;e.dispatchEvent(new Event('input',{bubbles:true}))},h);await p.waitForTimeout(1800);await p.screenshot({path:`x-${out}-${h}.png`});console.log(h,await p.$eval('#sol-hora',e=>e.textContent))}
console.log(lim.join(' a '),JSON.stringify(er));await b.close()})().catch(e=>{console.error(String(e).slice(0,500));process.exit(1)})
