const {chromium,devices}=require('playwright');const [,,n,parte='tudo']=process.argv;const A=require('assert');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({...(n=='pc'?{viewport:{width:900,height:560}}:{...devices['iPhone 13'],deviceScaleFactor:1}),reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(40000);const er=[];
p.on('pageerror',e=>er.push('ERR '+e.message));p.on('console',m=>['error','warning'].includes(m.type())&&!/KHR_parallel|GPU stall|ERR_FAILED/.test(m.text())&&er.push(m.text().slice(0,300)));
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.goto('http://localhost:'+(process.env.PORTA||8124)+'/');await p.click('#capa-lotes');await p.waitForTimeout(500);await p.waitForTimeout(600);await p.screenshot({path:`f-${n}-mapa.png`});
const livre=()=>p.waitForFunction(()=>document.querySelector('#carregando').hidden);const st=()=>p.evaluate(()=>verano.vivo());
const ok=(k,x)=>{A(x,k);console.log(n,'ok',k,((Date.now()-t0)/1000).toFixed(0)+'s')};
const t0=Date.now();let s;const mini=async id=>{if(n=='cel')await p.click('.mini-ampliar');if(n=='cel'){await p.waitForTimeout(400);await p.screenshot({path:`f-${n}-mini.png`});const t=await p.$eval('#mini .mini-lote path',e=>{const r=e.getBoundingClientRect();return[r.width|0,r.height|0]});console.log('toque no minimapa',t)}await p.evaluate(id=>[...document.querySelectorAll('.mini-lote')].find(g=>g.getAttribute('aria-label').includes(id)).querySelector('path').dispatchEvent(new MouseEvent('click',{bubbles:true})),id)};

const noPainel=async q=>{for(let i=0;i<4;i++){if(!(await p.isVisible('#painel-casa')))await p.click('#vivo-casa');if(await p.click(q,{timeout:n=='cel'?3000:20000}).then(()=>1,()=>0))return}throw Error('painel: '+q)},modelo=m=>noPainel(`[data-modelo=${m}]`); // no celular o painel se recolhe sozinho
const abre=async id=>{await p.evaluate(id=>{verano.mapa.selecionar(id);document.querySelector(`g.lote[data-id="${id}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}))},id);await p.waitForFunction(()=>!document.querySelector('#tela-vivo').hidden&&verano.vivo()?.lote);await livre()};
if(parte=='a2'){await abre('Q2-L06');await p.click('#vivo-casa');await p.click('[data-modelo=chale]')}
if(!['b','a2'].includes(parte)){// 1 mapa -> frente do lote
await p.click('g.lote[data-id="Q1-L05"] text.num',{force:true}).catch(()=>p.evaluate(()=>verano.mapa.selecionar('Q1-L05')));
await p.waitForFunction(()=>!document.querySelector('#tela-vivo').hidden&&verano.vivo()?.lote);await livre();s=await st();ok('mapa leva ao lote',s.lote=='Q1-L05'&&s.modo=='chao');
// 2 minimapa -> outro lote
await mini('lote 6, quadra 2');await p.waitForFunction(()=>verano.vivo().lote=='Q2-L06');ok('minimapa teletransporta',1);
// 3 casa sobe, fica ao trocar a vista e sai ao trocar de lote
await p.click('#vivo-casa');ok('casa',(await st()).casa);for(const m of ['terrea','chale','concreto','sobrado','chale']){await modelo(m);s=await st();A(s.casa&&s.modelo==m&&await p.$$eval('#vivo-modelos [aria-pressed=true]',(l,m)=>l.length==1&&l[0].dataset.modelo==m,m),m)}ok('troca os 4 modelos',1);await p.waitForTimeout(4200);ok('no celular a fileira de modelos sai da frente',await p.isVisible('#painel-casa')==(n!='cel'));await p.screenshot({path:`f-${n}-modelos.png`})}
if(!['b','a1'].includes(parte)){await p.click('[data-modo=aereo]');ok('casa segue do alto',(await st()).casa&&(await st()).modo=='aereo');await p.waitForTimeout(1500);await p.screenshot({path:`f-${n}-alto.png`});
for(const q of ['sala','quintal']){await p.click(`[data-modo=${q}]`);s=await st();A(s.recinto==q&&s.modo=='chao'&&await p.$eval('#vivo-medidas',e=>e.hidden),q)}await p.click('[data-modo=suite]');await p.waitForFunction(()=>!verano.vivo().voando);s=await st();A(s.recinto=='suite'&&s.suite,'suite');await modelo('terrea');s=await st();A(s.recinto=='suite'&&s.suite,'a terrea tambem tem suite');await modelo('sobrado');ok('suite nas casas',(await st()).recinto=='suite');await p.click('[data-modo=sala]');await modelo('terrea');ok('sala e quintal; trocar de modelo mantem a sala',(await st()).recinto=='sala');await modelo('chale');await noPainel('#vivo-tirar');s=await st();ok('tirar a casa volta para a rua',!s.casa&&!s.recinto&&await p.$eval('[data-modo=sala]',e=>e.hidden));await p.click('#vivo-casa');
if(n=='cel')await mini('lote 1, quadra 3');else await p.click('#vivo-prox');await p.waitForFunction(()=>verano.vivo().lote=='Q3-L01');s=await st();ok('a casa vai junto para o outro lote',s.lote=='Q3-L01'&&s.casa&&s.modelo=='chale');
await p.click('[data-modo=geral]');ok('mini some no geral',await p.$eval('#mini',e=>e.hidden));
}
if(parte=='b'){await p.evaluate(()=>verano.mapa.selecionar('Q3-L01'));await p.evaluate(()=>document.querySelector('g.lote[data-id="Q3-L01"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));await p.waitForFunction(()=>!document.querySelector('#tela-vivo').hidden&&verano.vivo()?.lote);await livre()}
if(!['a','a1','a2'].includes(parte)){// 4 volta: ficha do lote aberta; foto 360 com minimapa; dela para um lote
await p.click('#vivo-voltar');await p.waitForFunction(()=>document.querySelector('#tela-vivo').hidden);ok('volta com ficha',await p.$eval('#ficha-titulo',e=>e.offsetParent&&e.textContent)=='Lote 1');
await p.click('#cta-portaria');if(n=='cel'){await p.waitForFunction(()=>verano.vivo()?.lugarId=='portaria'&&!verano.vivo().voando);await p.click('#vivo-360');}await p.waitForFunction(()=>verano.atual()=='portaria');await livre();await p.waitForTimeout(800);ok('mini na foto 360',!(await p.$eval('#mini',e=>e.hidden)));await p.screenshot({path:`f-${n}-360.png`});
await mini('lote 9, quadra 3');await p.waitForFunction(()=>verano.vivo().lote=='Q3-L09'&&document.querySelector('#tela-tour').hidden);await livre();ok('foto 360 -> lote',1);
// 5 todos os lotes: camera na rua, olhando para o lote
const r=await p.evaluate(async()=>{const v=await import('./src/vivo.js'),o=[];for(const g of document.querySelectorAll('g.lote')){v.ir(g.dataset.id,'chao',0);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const q=v.vista(),l=v.loteDe(g.dataset.id),[x,y]=v.paraMapa(l.cx,l.cz),a=Math.atan2(x-q.x,q.y-y)*180/Math.PI;o.push([l.id,Math.round(((a-q.rumo+540)%360)-180),+l.larg.toFixed(1),l.testada])}return o});
ok('25 lotes de frente',r.length==25&&r.every(x=>Math.abs(x[1])<15));console.log('testada x desenho',r.filter(x=>Math.abs(x[2]-x[3])>.6).join(' | ')||'todas batem');
// 6 lazer e teclado
await p.keyboard.press('Escape');await p.waitForFunction(()=>document.querySelector('#tela-vivo').hidden);await p.evaluate(()=>verano.mapa.selecionar(null));
await p.click('#pino-lazer');await p.waitForFunction(()=>verano.atual()=='lz-festas');await livre();await p.waitForTimeout(500);await p.click('#tour-fotos');await p.waitForFunction(()=>!document.querySelector('#tela-amb').hidden);ok('fotos do lazer sem mini',await p.$eval('#mini',e=>e.hidden));
ok('entorno real na cena',await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/entorno/')).length===2));
ok('todos disponiveis e com posicao do sol',await p.evaluate(async()=>{const {CONFIG:C}=await import('./src/config.js');let n=0;for(const l of C.lotes){verano.mapa.selecionar(l.id);const t=document.querySelector('#ficha-dados').textContent;if(t.includes('Disponível')&&/Frente para o (sul|norte|oeste)/.test(t))n++}verano.mapa.selecionar(null);return n===25}));
}
ok('sem rolagem lateral',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));ok('sem erros '+er.join('|'),!er.length);await b.close()})().catch(e=>{console.error(n,String(e).slice(0,700));process.exit(1)})
