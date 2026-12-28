// SO=1 fotografa só o último passo
// node w.js saida lote passos  | passos: casa:<modelo> , cor:clara|areia|terracota|grafite , pe:x,y,rumo,inclina[,altura] (px do mapa) , alto:<graus>,<dist> , ver:<botão do ponto de vista> , tarde , em:<m para a direita>,<m para dentro do lote>,<rumo>,<inclina>,<altura>
const {chromium,devices}=require('playwright'),fs=require('fs');const [,,out,lote,...passos]=process.argv,cel=out.startsWith('cel');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({...(cel?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:+(process.env.W||1040),height:+(process.env.H||585)}}),reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(60000);const er=[];
p.on('pageerror',e=>er.push(e.message));p.on('console',m=>['error','warning'].includes(m.type())&&!/KHR_parallel|GPU stall|ERR_FAILED/.test(m.text())&&er.push(m.text().slice(0,300)));
await p.route('**/three.module*.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.route('**/src/vivo.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync((process.env.DIR||'../site')+'/src/vivo.js','utf8')+'\nexport const _t={pe,orb,X,Z,rad,ir:()=>{},lote:()=>lote,sombra,irLugar,luz:()=>luz,R:()=>R};'}));
await p.goto('http://localhost:'+(process.env.PORTA||8124)+'/');await p.evaluate(i=>document.querySelector(`g.lote[data-id="${i}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true})),lote);
await p.waitForFunction(()=>!document.querySelector('#tela-vivo').hidden&&document.querySelector('#carregando').hidden);
if(process.env.LIMPO)await p.addStyleTag({content:'.vivo-base,.mini,.v-rotulos,.vivo-topo{visibility:hidden}'});
let i=0;for(const s of passos){const [k,v='']=s.split(':');
 if(k=='casa'){await p.evaluate(v=>{const c=document.querySelector('#vivo-casa');if(!verano.vivo().casa)c.click();document.querySelector(`[data-modelo=${v}]`).click()},v)}
 if(k=='cor')await p.evaluate(async v=>(await import('./src/vivo.js')).trocarCor(v),v);
 if(k=='tarde')await p.evaluate(()=>document.querySelector('#vivo-hora').click());
 if(k=='sol'){await p.evaluate(h=>{if(!verano.vivo().dia)document.querySelector('#vivo-dia').click();const [q,mes]=h.split(',');if(mes)document.querySelector(`#sol-epoca [data-mes="${mes}"]`).click();const e=document.querySelector('#sol-barra');e.value=q;e.dispatchEvent(new Event('input',{bubbles:true}))},v)} // sol:hora[,mes] (18.75 = hora azul; mes 6 = inverno)
 if(k=='alto')await p.evaluate(async v=>{const t=(await import('./src/vivo.js'))._t,[a,d,e=30]=v.split(',').map(Number);document.querySelector('[data-modo=aereo]').click();t.orb.az+=t.rad(a);t.orb.dist=d;t.orb.el=t.rad(e)},v);
 if(k=='pe')await p.evaluate(async v=>{const t=(await import('./src/vivo.js'))._t,[x,y,r,i,h=1.65]=v.split(',').map(Number);if(verano.vivo().modo!='chao')document.querySelector('[data-modo=chao]').click();t.pe.pos.set(t.X(x),h,t.Z(y));t.pe.yaw=-t.rad(r);t.pe.pitch=t.rad(i);t.sombra()},v);
 if(k=='rua'){await p.evaluate(()=>document.querySelector('#vivo-rua').click());await p.waitForTimeout(4000)}
 if(k=='lugar')await p.evaluate(async v=>{(await import('./src/vivo.js'))._t.irLugar(v)},v);
 if(k=='ver')await p.evaluate(v=>document.querySelector(`[data-modo=${v}]`).click(),v);
 // em:u,d,rumo,inclina,altura = metros a partir do meio da testada (u para a direita de quem olha o lote), rumo relativo à entrada
 if(k=='em')await p.evaluate(async v=>{const t=(await import('./src/vivo.js'))._t,l=t.lote(),[u,d,r=0,i=0,h=1.65]=v.split(',').map(Number);if(verano.vivo().modo!='chao')document.querySelector('[data-modo=chao]').click();t.pe.pos.copy(l.frente).addScaledVector(l.dir,d);t.pe.pos.x-=l.dir.z*u;t.pe.pos.z+=l.dir.x*u;t.pe.pos.y=h;t.pe.yaw=-t.rad(l.norte+r);t.pe.pitch=t.rad(i);t.sombra()},v);
 await p.evaluate(()=>document.activeElement?.blur());await p.waitForTimeout(k=='tarde'?3500:1500);await p.waitForFunction(()=>!verano.vivo().voando&&verano.vivo().pronto);if(!process.env.SO||s===passos.at(-1))await p.screenshot({path:`x-${out}-${i}.png`});i++}
console.log(out,JSON.stringify(er));await b.close()})().catch(e=>{console.error(out,String(e).slice(0,500));process.exit(1)})
