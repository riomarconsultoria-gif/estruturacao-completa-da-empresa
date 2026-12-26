// node mapa.js pc|cel : foto do mapa de lotes
const {chromium,devices}=require('playwright'),n=process.argv[2]??'pc';(async()=>{const b=await chromium.launch(),c=await b.newContext(n=='cel'?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1280,height:720}}),p=await c.newPage();
await p.route('**/fonts.g*/**',r=>r.abort());await p.goto('http://localhost:'+(process.env.PORTA||8124)+'/#mapa');await p.waitForTimeout(1500);if(await p.isVisible('#capa-lotes'))await p.click('#capa-lotes');await p.waitForTimeout(1500);await p.screenshot({path:`x-mapa-${n}.png`});await b.close()})()
