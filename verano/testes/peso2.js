// conta chamadas e triangulos por quadro direto no WebGL (independe da placa de video)
const {chromium,devices}=require('playwright');const n=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext(n=='pc'?{viewport:{width:1040,height:620}}:{...devices['iPhone 13'],viewport:{width:240,height:480},deviceScaleFactor:1}),p=await c.newPage();p.setDefaultTimeout(80000);
await p.addInitScript(()=>{const W=WebGL2RenderingContext.prototype;window.P={c:0,t:0,tex:0,fr:[]};const tri=(m,k)=>m===4?k/3:0;
const w=(f,g)=>{const o=W[f];W[f]=function(...a){g(...a);return o.apply(this,a)}};
w('drawElements',(m,k)=>{P.c++;P.t+=tri(m,k)});w('drawArrays',(m,s,k)=>{P.c++;P.t+=tri(m,k)});w('drawElementsInstanced',(m,k,t,o,i)=>{P.c++;P.t+=tri(m,k)*i});w('drawArraysInstanced',(m,s,k,i)=>{P.c++;P.t+=tri(m,k)*i});
w('texStorage2D',(t,l,f,x,y)=>{P.tex+=x*y*4*(l>1?1.33:1)});
const r=requestAnimationFrame;window.requestAnimationFrame=f=>r(t=>{const a=P.c,q=P.t;f(t);if(P.c>a)P.fr.push([P.c-a,Math.round(P.t-q)])})});
await p.route('**/three.module.js',r=>r.fulfill({path:'three.js',contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());
await p.goto('http://localhost:'+(process.env.PORTA||8124)+'/');await p.waitForTimeout(600);await p.evaluate(()=>document.querySelector('g.lote[data-id="Q3-L12"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));
await p.waitForFunction(()=>!document.querySelector('#tela-vivo').hidden&&document.querySelector('#carregando').hidden);
const calmo=()=>p.waitForFunction(()=>{const s=verano.vivo();return s&&!s.voando&&s.pronto});
for(const k of ['chao','geral','casa','clube']){if(k=='clube'){await p.click('[data-modo=geral]');await p.waitForTimeout(500);await calmo();await p.locator('.v-rot.lugar',{hasText:'Social Club'}).click()}else if(k=='casa')await p.click('#vivo-casa');else await p.click(`[data-modo=${k}]`);await p.waitForTimeout(500);await calmo();await p.waitForTimeout(600);console.log(n,k,await p.evaluate(()=>{const f=P.fr.slice(-3);P.fr=[];return 'chamadas/triangulos por quadro '+JSON.stringify(f)+' texturas MB '+(P.tex/1e6).toFixed(0)}))}
await b.close()})().catch(e=>{console.error(e.message);process.exit(1)})
