// Tira do site os triângulos e a cor média de cada peça das quatro casas, para luz.py calcular a luz do céu dentro e em volta delas.
// node luz.js <pasta de saída> [endereço do site] ; grava <casa>.tri (float32: 9 posições + 3 cores + 1 transparência por triângulo)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'); const [, , saida, site = 'http://localhost:8124'] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => { console.error(e.message); process.exit(1); });
  await p.route(/three\.module(\.min)?\.js/, (r) => r.fulfill({ path: path.join(__dirname, '../testes/three.js'), contentType: 'text/javascript' })); await p.goto(site); 
  for (const casa of ['sobrado', 'terrea', 'chale', 'concreto']) {
    const b64 = await p.evaluate(async (casa) => {
      const THREE = await import('three'), F = await import('./src/fotos.js'), { criarCasa } = await import('./src/casa.js'); await (window.__f ??= F.carregarFotos());
      const c = criarCasa(casa, 19, 4, 34, true), out = [], v = new THREE.Vector3(), g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), medias = new Map(); g.canvas.width = g.canvas.height = 1; c.avancar(99); c.grupo.updateMatrixWorld(true);
      const media = (m) => medias.get(m) ?? (() => { const k = [m.color?.r ?? .5, m.color?.g ?? .5, m.color?.b ?? .5]; if (m.map?.image) { g.clearRect(0, 0, 1, 1); g.drawImage(m.map.image, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data, q = new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace); k[0] *= q.r; k[1] *= q.g; k[2] *= q.b; } medias.set(m, k); return k; })();
      c.grupo.traverse((o) => { if (!o.isMesh || !o.geometry) return; const ge = o.geometry, pos = ge.attributes.position, ix = ge.index, n = ix ? ix.count : pos.count, mats = [o.material].flat(), gr = ge.groups.length && mats.length > 1 ? ge.groups : [{ start: 0, count: n, materialIndex: 0 }];
        for (const { start, count, materialIndex } of gr) { const m = mats[materialIndex]; if (!m || m.blending === THREE.AdditiveBlending || m.isMeshBasicMaterial || m.vertexColors || (m.alphaTest && m.color?.getHexString() === '739d4d')) continue; const k = media(m), t = m.transparent ? .88 : m.alphaTest ? .5 : 0;
          for (let i = start; i < start + count; i += 3) { for (let j = 0; j < 3; j++) { v.fromBufferAttribute(pos, ix ? ix.getX(i + j) : i + j).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z); } out.push(...k, t); } } });
      const u = new Uint8Array(new Float32Array(out).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, casa);
    fs.writeFileSync(`${saida}/${casa}.tri`, Buffer.from(b64, 'base64')); console.log(casa, Buffer.from(b64, 'base64').length / 52, 'triângulos');
  }
  await b.close();
})();
