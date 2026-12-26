// quadros do voo com movimento ligado: node voo.js <de> <para> [modelo]
const {chromium}=require('playwright');const [,,de='chao',para='sala',mod='sobrado']=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:480,height:270}});p.setDefaultTimeout(60000);const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&er.push(m.text().slice(0,200)));
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.goto('http://localhost:'+(process.env.PORTA||8124)+`/#q3-l13-${mod}`);await p.waitForFunction(()=>{const s=verano.vivo();return s?.casa&&s.pronto&&!s.voando});await p.addStyleTag({content:'.vivo-base,.mini,.vivo-topo,.v-rotulos{visibility:hidden}'});
const ir=q=>p.evaluate(q=>document.querySelector(`[data-modo=${q}]`).click(),q);if(de!='chao'){await ir(de);await p.waitForFunction(()=>!verano.vivo().voando)}
await ir(para);for(let i=0;i<9;i++){await p.screenshot({path:`x-voo-${para}-${i}.png`});await p.waitForTimeout(60)}console.log(de,para,JSON.stringify(er));await b.close()})().catch(e=>{console.error(String(e).slice(0,400));process.exit(1)})
