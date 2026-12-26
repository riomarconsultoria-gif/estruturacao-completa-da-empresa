// node vitrine.js <pasta> pc|cel <cena…>: abre cada cena pelo endereço (#q3-l13-chale-sala-tarde) e fotografa como o visitante vê
const {chromium,devices}=require('playwright'),[,,dir,tam,...cenas]=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let mal=0;
const c=await b.newContext({...(tam=='cel'?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1366,height:768}}),reducedMotion:'reduce'});
for(const h of cenas){const p=await c.newPage();p.setDefaultTimeout(50000);const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&er.push(m.text().slice(0,300)));
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.goto(`http://localhost:${process.env.PORTA||8124}/#${h}`);await p.waitForFunction(()=>{const s=window.verano?.vivo?.();return s&&s.pronto&&!s.voando&&document.querySelector('#carregando').hidden});await p.waitForTimeout(3500);
const fim=await p.evaluate(()=>location.hash.slice(1));if(er.length||fim!==h){mal++;console.log('RUIM',h,fim,er)}await p.screenshot({path:`${dir}/${tam}-${h}.png`});await p.close()}
console.log(tam,cenas.length,'cenas',mal,'ruins');await b.close();process.exit(mal?1:0)})().catch(e=>{console.error(String(e).slice(0,600));process.exit(1)})
