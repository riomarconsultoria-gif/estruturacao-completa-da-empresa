// Casas ilustrativas: volumes montados em etapas, quatro linguagens para o comprador comparar no lote. Não são projetos; recuos são hipótese (5 m de frente, 2 m nas laterais).
// Sistema local: x = lateral, −z = para dentro do lote, y = altura (m). z = 0 é a testada.
import * as THREE from 'three';

function textura(w, h, pintar, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
export function juntar(lista) { // une geometrias indexadas com position/normal/uv
  const g = new THREE.BufferGeometry(), idx = []; let base = 0; const at = { position: [], normal: [], uv: [] };
  for (const q of lista) { for (const k in at) at[k].push(...q.attributes[k].array); if (q.index) for (const i of q.index.array) idx.push(i + base); else for (let i = 0; i < q.attributes.position.count; i++) idx.push(i + base); base += q.attributes.position.count; }
  for (const k in at) g.setAttribute(k, new THREE.Float32BufferAttribute(at[k], k === 'uv' ? 2 : 3)); g.setIndex(idx); return g;
}
/** Sombra de contato: faixa escura que some em `d` metros ao redor de cada peça apoiada. Uma malha só. */
export function contato(forca) {
  const pos = [], uv = [], idx = [], c = document.createElement('canvas'); c.width = 64; c.height = 1; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { const k = Math.round(255 * (1 - i / 63) ** 2.2); g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(i, 0, 1, 1); }
  const mat = new THREE.MeshBasicMaterial({ color: '#17100a', alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: forca, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
  return { mat, /** base: polígono convexo [x, z]; cheio: escurece também embaixo (móvel com pés) */
    pe(base, y, d, cheio) { const k = base.length, i0 = pos.length / 3, sx = base.reduce((s, p) => s + p[0], 0) / k, sz = base.reduce((s, p) => s + p[1], 0) / k, normal = (i) => { const p = base[i], q = base[(i + 1) % k], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, m = [(q[1] - p[1]) / l, (p[0] - q[0]) / l], s = Math.sign(m[0] * (p[0] - sx) + m[1] * (p[1] - sz)) || 1; return [m[0] * s, m[1] * s]; };
      base.forEach((p, i) => { const a = normal((i + k - 1) % k), b = normal(i), e = d / Math.max(.4, 1 + a[0] * b[0] + a[1] * b[1]); pos.push(p[0], y, p[1], p[0] + (a[0] + b[0]) * e, y, p[1] + (a[1] + b[1]) * e); uv.push(.01, .5, .99, .5); });
      const tri = (...v) => idx.push(...v.map((a) => i0 + a));
      for (let i = 0; i < k; i++) { const j = (i + 1) % k; tri(i * 2, j * 2, i * 2 + 1); tri(j * 2, j * 2 + 1, i * 2 + 1); if (cheio && i > 0 && i < k - 1) tri(0, (i + 1) * 2, i * 2); } },
    malha() { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); const o = new THREE.Mesh(q, mat); o.renderOrder = -1; return o; } };
}
let n = 11; const al = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const madeira = (rx, ry, claro = 0) => textura(512, 256, (g, w, h) => { for (let y = 0; y < 8; y++) { const l = 36 + claro + al() * (claro ? 7 : 12); g.fillStyle = `hsl(${24 + claro / 4 + al() * 6} ${42 - claro * .25}% ${l}%)`; g.fillRect(0, y * 32, w, 32); g.fillStyle = `rgba(30,14,4,${claro ? .3 : .55})`; g.fillRect(0, y * 32, w, 2);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(40,18,6,${al() * .14})`; g.fillRect(al() * w, y * 32 + al() * 30, 60 + al() * 200, 1); } } }, rx, ry);
const pedra = (rx, ry) => textura(512, 512, (g, w, h) => { g.fillStyle = '#6f675d'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -al() * 80; x < w;) { const c = 40 + al() * 110, l = 40 + al() * 20; g.fillStyle = `hsl(32 12% ${l}%)`; g.fillRect(x + 1, y * 32 + 1, c - 3, 29); x += c; } }, rx, ry);

export const tabuas = () => textura(512, 512, (g, w, h) => { for (let y = 0; y < 8; y++) { const l = 60 + al() * 6; g.fillStyle = `hsl(34 6% ${l}%)`; g.fillRect(0, y * 64, w, 64); g.fillStyle = 'rgba(40,34,28,.32)'; g.fillRect(0, y * 64, w, 2);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${al() < .5 ? '60,52,44' : '240,236,228'},${al() * .1})`; g.fillRect(al() * w, y * 64 + al() * 60, 40 + al() * 160, 1 + al() * 2); } } }, 1 / 1.6, 1 / 1.6); // concreto com marca de fôrma
const placas = () => textura(512, 512, (g, w) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(39 17% ${75 + al() * 4}%)`; g.fillRect(x * 128, y * 128, 128, 128); for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(${al() < .5 ? '120,104,84' : '255,252,244'},${.02 + al() * .05})`; g.beginPath(); g.ellipse(x * 128 + 20 + al() * 88, y * 128 + 20 + al() * 88, 8 + al() * 26, 4 + al() * 12, al() * 3, 0, 7); g.fill(); } }
  g.fillStyle = 'rgba(96,84,70,.5)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 2, w); g.fillRect(0, i * 128, w, 2); } }, 1 / 3.6, 1 / 3.6); // porcelanato de 90 cm na varanda
const telha = () => textura(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${16 + al() * 8} 18% ${24 + al() * 9}%)`; g.fillRect(x * 32 + (y % 2 ? 16 : 0), y * 32, 32, 32); if (y % 2 && x === 7) g.fillRect(-16, y * 32, 32, 32); } g.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < 8; y++) g.fillRect(0, y * 32, w, 4); }, 1 / 2.4, 1 / 2.4);
const vazado = (cor, w, h, pintar, p) => { const t = textura(w, h, (g) => { g.fillStyle = cor; pintar(g, w, h); }, 1 / p, 1 / p); return t; };
const cobogo = () => vazado('#e6dccb', 128, 128, (g, w) => { g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(64, 64, 47, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillRect(56, 0, 16, w); g.fillRect(0, 56, w, 16); }, .4);
const ripas = () => vazado('#8a5836', 256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${23 + al() * 5} 42% ${36 + al() * 9}%)`; g.fillRect(i * 32 + 6, 0, 17, h); } }, 1.2);

const agua = () => textura(256, 256, (g, w) => { // fundo de azulejo com a rede de luz do sol na água (2,1 m por repetição)
  const p = Array.from({ length: 44 }, () => [al() * w, al() * w]), im = g.createImageData(w, w), volta = (d) => Math.min(d, w - d);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9; for (const [u, v] of p) { const d = Math.hypot(volta(Math.abs(x - u)), volta(Math.abs(y - v))); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const k = Math.max(0, 1 - (b - a) / 11) ** 2.4 * 15, i = (y * w + x) * 4; im.data.set([44 + k, 158 + k, 172 + k * .8, 255], i); }
  g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 16 + .5, 0); g.lineTo(i * 16 + .5, w); g.moveTo(0, i * 16 + .5); g.lineTo(w, i * 16 + .5); g.stroke(); } }, 1 / 2.1, 1 / 2.1);
const ondas = () => { const N = 128, k = [[1, 2, .9], [3, -1, .5], [-2, 3, .45], [5, 4, .2], [-4, 6, .16]], t = textura(N, N, (g) => { const im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, b = 0; k.forEach(([u, v, h], i) => { const c = Math.cos((u * x + v * y) / N * 6.2832 + i * 1.7) * h; a += c * u; b += c * v; }); im.data.set([128 + a * 16, 128 + b * 16, 255, 255], (y * N + x) * 4); } g.putImageData(im, 0, 0); }, 1 / 3, 1 / 3); t.colorSpace = THREE.NoColorSpace; return t; };
const forro = () => textura(128, 128, (g, w) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, w); const r = g.createRadialGradient(64, 64, 2, 64, 64, 34); r.addColorStop(0, '#fff'); r.addColorStop(.1, '#fff'); r.addColorStop(.12, '#a8a8a8'); r.addColorStop(1, 'rgba(122,122,122,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, 1 / 2.6, 1 / 2.6); // teto claro com luminárias embutidas a cada 2,6 m
const clarao = () => textura(8, 128, (g, w, h) => { const v = g.createLinearGradient(0, 0, 0, h); [[0, '#fff0d8'], [.05, '#e0bb88'], [.14, '#8a6a47'], [.55, '#4a3826'], [1, '#1d150e']].forEach((p) => v.addColorStop(...p)); g.fillStyle = v; g.fillRect(0, 0, w, h); }, 1, 1); // janela acesa: teto claro em cima, quarto na penumbra embaixo
const tapete = ([claro, escuro]) => textura(256, 256, (g, w) => { g.fillStyle = claro; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 2) { g.fillStyle = `rgba(${y % 4 ? '120,100,78' : '255,250,240'},.16)`; g.fillRect(0, y, w, 1); } g.strokeStyle = escuro; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, w - 20); }, 1, 1);
const ARTE = [ // um quadro por modelo
  (g, w, h) => { for (const [c, x, y, r] of [['#b8623c', 96, 104, 52], ['#2f4a3f', 168, 132, 44], ['#d9a45b', 150, 62, 26]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.lineTo(x + r, h); g.lineTo(x - r, h); g.fill(); } },
  (g, w, h) => { for (const [x, y, t] of [[78, 176, -.12], [132, 184, .05], [186, 174, .2]]) { g.save(); g.translate(x, y); g.rotate(t); g.strokeStyle = '#4f5d43'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -136); g.stroke(); for (let i = 0; i < 9; i++) { g.fillStyle = ['#5f7050', '#8a9777', '#3f4d36'][i % 3]; g.save(); g.translate(0, -18 - i * 14); g.rotate(i % 2 ? .7 : -.7); g.beginPath(); g.ellipse(i % 2 ? 20 : -20, 0, 21 - i, 8, 0, 0, 7); g.fill(); g.restore(); } g.restore(); } },
  (g, w, h) => { g.fillStyle = '#e3a765'; g.beginPath(); g.arc(178, 62, 24, 0, 7); g.fill(); for (const [c, y, a, f] of [['#b7a48a', 104, 16, .5], ['#8d7a5d', 128, 20, 2.1], ['#5c5a42', 152, 14, 4]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * .022 + f) * a); g.lineTo(w, h); g.fill(); } },
  (g, w, h) => { g.strokeStyle = '#23201d'; g.lineCap = 'round'; for (const [l, x0, y0, x1, y1, x2, y2] of [[22, 40, 150, 90, 10, 150, 96], [13, 96, 160, 170, 150, 206, 40], [6, 150, 36, 190, 100, 226, 150]]) { g.lineWidth = l; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); } g.fillStyle = '#a5492b'; g.beginPath(); g.arc(196, 132, 15, 0, 7); g.fill(); }];
const labareda = () => textura(256, 128, (g, w, h) => { for (let i = 0; i < 9; i++) { const x = w * (.14 + .72 * i / 8), a = h * (.45 + .5 * Math.sin(Math.PI * (i + .5) / 9) * (.7 + (i * 7 % 4) * .1)), l = 15 + (i * 5 % 3) * 3; for (const [e, c] of [[1, '255,96,24'], [.68, '255,164,60'], [.4, '255,232,170']]) { const d = g.createLinearGradient(0, h, 0, h - a * e); d.addColorStop(0, `rgba(${c},.95)`); d.addColorStop(1, `rgba(${c},0)`); g.fillStyle = d; g.beginPath(); g.moveTo(x + (i % 2 ? 6 : -6) * e, h - a * e); g.bezierCurveTo(x + l * e * .3, h - a * e * .6, x + l * e, h - a * e * .35, x + l * e * .7, h); g.lineTo(x - l * e * .7, h); g.bezierCurveTo(x - l * e, h - a * e * .35, x - l * e * .3, h - a * e * .6, x + (i % 2 ? 6 : -6) * e, h - a * e); g.fill(); } } }, 1, 1);
const quadro = (k) => textura(256, 192, (g, w, h) => { g.fillStyle = '#ebe2d2'; g.fillRect(0, 0, w, h); ARTE[k](g, w, h); g.strokeStyle = '#2a2521'; g.lineWidth = 7; g.strokeRect(0, 0, w, h); }, 1, 1);
const ESTILO = { // cores de dentro e do carro, por modelo
  sobrado: { sofa: '#d8cfbf', almofada: '#a8623f', tapete: ['#cbbfa9', '#8d7358'], arte: 0, armario: '#e6e0d5', carro: '#a9aeb0' },
  terrea: { sofa: '#99a08c', almofada: '#dccda8', tapete: ['#dad4c7', '#6d7362'], arte: 1, armario: '#59624f', carro: '#e6e3dc' },
  chale: { sofa: '#a9713f', almofada: '#eadfcb', tapete: ['#e6dcc9', '#a2845e'], arte: 2, armario: '#d9cdb8', carro: '#46544a' },
  concreto: { sofa: '#77716a', almofada: '#9a4c2a', tapete: ['#9b958c', '#3a3733'], arte: 3, armario: '#3a3937', carro: '#34383c' } };
/** Vidro: de frente quase some; de lado espelha a rua (Fresnel). A imagem refletida é posta por vivo.js em userData.espelho. */
export const vidro = (de = .1) => { const m = new THREE.MeshStandardMaterial({ color: '#f2f6f5', roughness: .03, metalness: 1, transparent: true, opacity: de, depthWrite: false }); m.userData.espelho = true;
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = opacity + (.92 - opacity) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.2);\n#include <opaque_fragment>'); }; return m; };
export const penumbra = (c = 120) => { const t = new THREE.DataTexture(new Uint8Array([c, c, c, 255]), 1, 1); t.needsUpdate = true; return t; }; // dentro de casa chega menos luz do céu
/** Bloco de móvel em metros; z cresce para dentro do lote. r arredonda as quinas (almofadas). */
const cubo = (x0, x1, y0, y1, z0, z1, r = 0) => { const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = r ? new THREE.BoxGeometry(1, 1, 1, 3, 3, 3) : new THREE.BoxGeometry(w, h, d);
  if (r) { const p = g.attributes.position, nn = g.attributes.normal, s = Math.sign, m = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); m.set(a - s(a) / 6, b - s(b) / 6, c - s(c) / 6).normalize(); p.setXYZ(i, s(a) * (w / 2 - r) + m.x * r, s(b) * (h / 2 - r) + m.y * r, s(c) * (d / 2 - r) + m.z * r); nn.setXYZ(i, m.x, m.y, m.z); } }
  return g.translate((x0 + x1) / 2, (y0 + y1) / 2, -(z0 + z1) / 2); };

const METRO = new Set(['piso', 'mad', 'deck', 'agua', 'forro', 'assoalho', 'pedra', 'conc', 'telha', 'cobogo', 'ripado', 'madE', 'corten']); // texturas em escala real; as outras esticam na peça

// ---------- os modelos ----------
const sobrado = { jantar: [5.5, 15.6, 304, -7, 289], fundo: [22, 29], sala: [1.2, 8.8, 27, -5, 46], area: [7.8, 5, 29], traco: [[-7.5, 7.5, .02, .3, 5, 22], [-7.8, 7.8, .3, 3.5, 5.4, 19.5], [-7.8, 4.5, 3.5, 6.9, 5, 15.2]], quente: [[3, 2.5, 10.5], [-3, 5.8, 9.5], [-4.4, 2.6, 8]], montar({ caixa, moita, sala, fundos, vidraca, vao, jantar, comodo, porta, poltrona, cozinha, estorva, cortina, varanda, gourmet, tv, movel, rolo }) {
  caixa(-7.5, 7.5, 0, .3, 5, 22, 'piso', .5);
  // térreo
  caixa(-7.5, -7.2, .3, 3.2, 6, 14, 'pedra', 1.1); caixa(-7.2, -1.6, .3, 3.2, 12.2, 12.4, 'mad', 1.4);
  caixa(-1.6, -1.25, .3, 3.2, 6.6, 17, 'pedra', 1.2);
  caixa(2.3, 7.2, .3, 3.2, 14.2, 14.4, 'int', 1.6); caixa(3, 6.6, .3, 3.14, 14.4, 14.44, 'mad', 1.8); caixa(-1.25, 7.16, .3, .31, 8.25, 16.95, 'assoalho', 1.6, 'abre'); comodo(-1, 6.9, 8.5, 14); comodo(-1, 2.1, 13.9, 14.8); comodo(-1, 6.9, 14.6, 16.85); caixa(-7.5, -1.6, .3, 3.2, 16.8, 17, 'branco', 1.6); caixa(-7.5, -7.3, .3, 3.2, 14, 17, 'branco', 1.6);
  caixa(-1.25, .1, .3, 3.2, 8.1, 8.25, 'int', 1.8); porta(.1, 1.5, 3.05, 8.05, 8.2, 2.2, 1);
  // laje entre pisos e volume superior em balanço
  caixa(-7.8, 7.8, 3.2, 3.5, 5.4, 19.5, 'branco', 2.3, 'desce', .9);
  caixa(-7.8, -7.5, 3.5, 6.6, 5, 15, 'branco', 2.9); caixa(4.2, 4.5, 3.5, 6.6, 5, 15, 'branco', 2.9); caixa(-7.5, 4.2, 3.5, 6.6, 14.8, 15, 'int', 3);
  caixa(-7.5, 4.2, 3.5, 3.56, 5.1, 14.8, 'mad', 3); caixa(-1.7, -1.55, 3.56, 6.6, 6.6, 14.8, 'int', 3.1);
  caixa(-7.8, 4.5, 6.6, 6.9, 5, 15.2, 'branco', 3.6, 'desce', .9);
  // cobertura: platibanda, brita, placas solares e terraço com jardim sobre a sala
  caixa(-7.5, 4.2, 6.9, 6.93, 5.3, 14.9, 'brita', 4.2, 'abre'); for (const [a, b, c, d] of [[-7.8, 4.5, 5, 5.25], [-7.8, 4.5, 14.95, 15.2], [-7.8, -7.55, 5.2, 15], [4.25, 4.5, 5.2, 15]]) caixa(a, b, 6.9, 7.2, c, d, 'branco', 4);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const p = caixa(-6.4 + i * 1.75, -4.75 + i * 1.75, 7.05, 7.1, 8.4 + j * 2.6, 10.8 + j * 2.6, 'solar', 4.9 + i * .1, 'abre', .5); p.rotation.x = -.1; }
  caixa(4.7, 7.5, 3.5, 3.55, 5.7, 19.2, 'deck', 4.1, 'abre'); caixa(-7.5, 4.6, 3.5, 3.54, 15.3, 19.2, 'brita', 4.1, 'abre');
  // vidros e esquadrias
  caixa(1.5, 7.2, .3, 3.2, 8.1, 8.14, 'vidro', 3.9, 'abre'); caixa(7.16, 7.2, .3, 3.2, 8.1, 14.2, 'vidro', 3.9, 'abre'); caixa(-7.5, 4.2, 3.56, 6.6, 6.5, 6.54, 'vidro', 4, 'abre');
  for (const x of [1.5, 3.4, 5.3, 7.14]) caixa(x, x + .06, .3, 3.2, 8.06, 8.16, 'preto', 3.8);
  for (const x of [-7.5, -4.5, -1.65, 1.3, 4.14]) caixa(x, x + .06, 3.56, 6.6, 6.48, 6.58, 'preto', 3.9);
  caixa(-7.5, 4.2, 3.56, 4.55, 5.12, 5.15, 'vidro', 4.2, 'abre'); caixa(-7.5, 4.2, 4.55, 4.6, 5.1, 5.17, 'preto', 4.2, 'abre'); // guarda-corpo
  for (let i = 0; i < 19; i++) caixa(-1.5 + i * .3, -1.42 + i * .3, 3.56, 6.6, 5.25, 5.4, 'mad', 4.3 + i * .035, 'desce', .5); // brises
  // interior: só o bastante para dar vida atrás do vidro
  caixa(-7.2, 7.4, 3.14, 3.2, 5.8, 16.95, 'forro', 3.4, 'abre'); caixa(-7.4, 4.1, 6.54, 6.6, 6.62, 14.6, 'madE', 4, 'abre'); for (const [x, z] of [[-6.6, 8.2], [-3, 8.2], [-6.6, 11.4], [-3, 11.4], [-.4, 8.2], [1.4, 8.2], [3.2, 8.2], [-.4, 11.4], [3.2, 11.4]]) caixa(x, x + .22, 6.52, 6.54, z, z + .22, 'luz', 4.2, 'abre'); for (const [x, z, y] of [[-5.15, 8.6, 5.5], [-4.6, 9.1, 5.75], [-4.75, 8.3, 5.95]]) { movel(x, z, 'luz', 4.5, [rolo(0, 0, y, y + .22, .16, .1)], 0); movel(x, z, 'preto', 4.5, [rolo(0, 0, y + .22, 6.54, .008)], 0); } caixa(-7.5, -1.7, 3.56, 6.54, 14.74, 14.8, 'mad', 3.4); caixa(-5.9, -3.9, 5.05, 6.2, 14.68, 14.74, 'quadro2', 4.6); sala(4.7, 11); cortina(-1.2, 16.82, 3.12); cortina(6.5, 16.82, 3.12);
  caixa(3.2, 5, 1.45, 2.7, 14.14, 14.2, 'quadro', 4.6);
  for (const x of [-7.4, -2.85, 2.9]) for (let i = 0; i < 9; i++) caixa(x + i * .13, x + .1 + i * .13, 3.56, 6.5, 6.75 + (i % 2) * .06, 6.82 + (i % 2) * .06, 'tecido', 4.2, 'desce', .5); // cortinas
  caixa(-6.2, -3.6, 3.56, 4.1, 10.6, 13, 'tecido', 4.5); caixa(-6.4, -3.4, 3.56, 5, 13, 13.12, 'mad', 4.5);
  // fundos e laterais: sala de jantar aberta para a piscina, janelas dos quartos e terraço com guarda-corpo
  vidraca(-1.25, 7.2, .3, 3.2, 17, 3.7, 5, 1); caixa(7.16, 7.2, .3, 3.2, 14.4, 17, 'vidro', 3.9, 'abre'); jantar(2.75, 15.75); cozinha(4.75, 7.1, 14.44); caixa(-1.4, 4.1, 3.56, 6.3, 14.2, 14.78, 'mad', 3.6); for (let i = 1; i < 6; i++) caixa(-1.4 + i * .917, -1.385 + i * .917, 3.62, 6.25, 14.18, 14.2, 'preto', 3.8); vao(-6.6, -2.6, .5, 2.9, 17, 17.05); vao(-7.55, -7.5, 1.9, 2.8, 14.6, 16.4);
  vao(4.5, 4.55, 3.56, 6, 7.4, 10.6); caixa(-7.8, 4.5, 3.5, 6.6, 15, 15.05, 'branco', 3); vao(-6.8, -2.6, 3.7, 6.2, 15.05, 15.1); vao(0, 3, 4.4, 6.2, 15.05, 15.1); vao(-7.85, -7.8, 4.6, 5.9, 7.4, 8.8); vao(-7.85, -7.8, 4.6, 5.9, 11, 12.8);
  for (const [a, b, c, d] of [[7.44, 7.48, 5.72, 19.2], [4.5, 7.48, 5.72, 5.76], [4.7, 7.48, 19.16, 19.2]]) { caixa(a, b, 3.55, 4.55, c, d, 'vidro', 4.3, 'abre'); caixa(a, b, 4.55, 4.6, c, d, 'preto', 4.3, 'abre'); }
  varanda(-4.5, 17.35); fundos(22, 29, [-7.3, 7.1], 19.1);
  for (let i = 0; i < 6; i++) moita(2.7 + i * .85, 5.9 + (i % 2) * .5, .55, .55 + al() * .5, 5 + i * .07);
  for (let i = 0; i < 4; i++) moita(7, 7 + i * 3.4, .5, .9, 5.2 + i * .06, 3.55);
} };

const terrea = { jantar: [2, 14.9, 31, -5], fundo: [21, 29.6], sala: [2.1, 8.3, 27, -4, 47], area: [8, 4, 29.6], traco: [[-7.5, 7.5, .02, .3, 5, 21], [-8, 1.1, .3, 3.3, 4, 21], [.6, 8, .3, 4.75, 4.4, 21.4]], quente: [[4.2, 3.4, 10], [-.4, 2.6, 7.4], [-4.6, 2.6, 8]], montar({ caixa, painel, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta, poltrona, cozinha, estorva, cortina, varanda, gourmet, tv, movel, rolo }) {
  caixa(-7.5, 7.5, 0, .3, 5, 21, 'piso', .5);
  // ala baixa: garagem e entrada sob uma laje comprida, forrada de madeira
  caixa(-7.5, -7.2, .3, 2.94, 5.2, 20.8, 'pedra', 1.1); caixa(-7.2, -1.6, .3, 2.94, 12, 12.2, 'mad', 1.4); caixa(-1.6, -1.3, .3, 2.94, 6.2, 20.8, 'pedra', 1.2);
  caixa(-1.3, 1.1, .3, 2.94, 9, 9.15, 'int', 1.6); caixa(-.3, 1, .3, 2.9, 8.9, 9.02, 'mad', 2.2); caixa(.88, .93, .9, 2.3, 8.83, 8.9, 'preto', 2.6);
  caixa(-7.9, 1.05, 2.94, 3, 4.1, 20.9, 'mad', 2.1, 'desce'); caixa(-8, 1.1, 3, 3.32, 4, 21, 'branco', 2.3, 'desce', .9); caixa(-7.6, .6, 3.32, 3.36, 4.4, 20.6, 'brita', 3.4, 'abre');
  for (const x of [-5.6, -3.2, -.4]) caixa(x, x + .5, 2.925, 2.94, 6.6, 7.1, 'luz', 3.2, 'abre');
  // ala alta: sala com pé-direito maior, vidro inteiro e cobogó
  caixa(1.1, 1.38, .3, 4.36, 5.2, 20.8, 'branco', 1.3); caixa(7.22, 7.5, .3, 4.36, 5.2, 20.8, 'branco', 1.3); caixa(3.2, 7.22, .3, 4.36, 14.6, 14.8, 'int', 1.6); caixa(3.6, 6.8, .3, 4.3, 14.8, 14.84, 'mad', 1.8); caixa(1.38, 1.4, .3, 4.36, 7.45, 17.55, 'int', 1.6); caixa(7.2, 7.22, .3, 4.36, 7.45, 17.55, 'int', 1.6); caixa(3.35, 7.1, .3, 3.3, 14.56, 14.6, 'mad', 2); for (const y of [.75, 1.3, 1.85, 2.4, 2.95]) caixa(3.35, 7.1, y, y + .035, 14.26, 14.58, 'mad', 2.4); for (const x of [3.35, 4.6, 5.85, 7.07]) caixa(x, x + .035, .3, 3.3, 14.26, 14.58, 'mad', 2.2);
  for (const [x, y, w, h, m] of [[3.5, .785, .5, .3, 'sofa'], [4.15, 1.335, .22, .34, 'almofada'], [3.6, 1.885, .3, .25, 'preto'], [4.75, .785, .7, .22, 'piso'], [5.05, 1.335, .5, .38, 'quadro'], [4.8, 1.885, .16, .36, 'almofada'], [5.3, 1.885, .4, .2, 'sofa'], [4.85, 2.435, .6, .24, 'preto'], [6, .785, .5, .34, 'almofada'], [6.35, 1.335, .5, .24, 'sofa'], [6.05, 1.885, .22, .36, 'piso'], [6.3, 2.435, .45, .28, 'sofa'], [3.75, 2.435, .4, .3, 'piso']]) caixa(x, x + w, y, y + h, 14.32, 14.5, m, 4.6); caixa(3.4, 7.05, 3.25, 3.28, 14.3, 14.54, 'luz', 4.6); caixa(1.38, 7.22, .3, .31, 7.45, 17.55, 'assoalho', 1.6, 'abre'); comodo(1.6, 7, 7.7, 14.4); comodo(1.6, 3, 14.3, 15.1); comodo(1.6, 7, 15, 17.4);
  caixa(.7, 7.9, 4.36, 4.42, 4.5, 21.3, 'mad', 2.9, 'desce'); caixa(.6, 8, 4.42, 4.78, 4.4, 21.4, 'branco', 3.1, 'desce', .9); caixa(1.1, 7.5, 4.78, 4.82, 4.9, 20.9, 'brita', 4, 'abre');
  caixa(1.38, 7.22, .3, 4.36, 7.4, 7.44, 'vidro', 3.6, 'abre'); for (const x of [1.38, 2.83, 4.28, 5.73, 7.16]) caixa(x, x + .06, .3, 4.36, 7.36, 7.47, 'preto', 3.5); caixa(1.38, 7.22, 3, 3.06, 7.36, 7.47, 'preto', 3.6, 'abre');
  painel(5.05, 7.22, .3, 4.36, 5.7, 'cobogo', 3.9); caixa(4.97, 5.05, .3, 4.36, 5.62, 5.8, 'branco', 3.7);
  caixa(1.5, 7.1, 4.3, 4.36, 8, 17.5, 'forro', 3.4, 'abre'); sala(4.9, 10.4, true); cortina(1.45, 17.42, 4.26); cortina(6.5, 17.42, 4.26); cortina(1.45, 7.55, 4.26); caixa(1.4, 1.43, 1.2, 2.5, 10.2, 11.9, 'quadro', 4.6);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) caixa(1.7 + i * 1.4, 3 + i * 1.4, 4.92, 4.97, 9 + j * 2.6, 11.4 + j * 2.6, 'solar', 4.7 + i * .1, 'abre', .5).rotation.x = -.1;
  // espelho d'água junto do caminho e jardim
  caixa(2.2, 6.9, 0, .28, 2.5, 4.2, 'pedra', 4.4); caixa(2.32, 6.78, .28, .3, 2.62, 4.08, 'agua', 4.9, 'abre', 1);
  arvoreta(5.9, 5, 3.1, 4.8); for (let i = 0; i < 5; i++) moita(2.3 + i * .55, 4.75, .42, .5 + al() * .3, 5 + i * .07);
  vidraca(1.38, 7.22, .3, 4.36, 17.6, 3.7, 4, 0); caixa(1.38, 7.22, 3, 3.06, 17.56, 17.68, 'preto', 3.8, 'abre'); vidraca(-1.3, 1.1, .3, 2.94, 17.6, 3.7, 2); vidraca(-7.2, -1.6, .3, 2.94, 17.6, 3.7, 4); jantar(4.4, 19.6, 4.2); cozinha(3.6, 7.1, 14.84, { fundo: 'pedra', topo: 2.75, ilha: [3.9, 6.6, 16.2] });
  vao(7.5, 7.55, .6, 3.8, 9.5, 10.3); vao(7.5, 7.55, .6, 3.8, 11.3, 12.1); vao(7.5, 7.55, .5, 3, 15.2, 17.2); vao(-7.55, -7.5, 1.8, 2.5, 13.6, 16.6);
  tv(12.2, 17.6, 2.94); varanda(-3.9, 18); gourmet(18.3, 20.5, 2.94); fundos(21, 29.6, [], 0);
} };

const chale = { jantar: [5.3, 15.4, 303, -7, 289], fundo: [20, 29.4], sala: [.5, 7.3, 28, -3, 47], area: [8.1, 3.6, 29.4], traco: [[-7.5, 7.5, .02, .3, 5.4, 20], [-7.5, -1.7, .3, 3, 6.4, 18], [-.7, 7.5, .3, 5.3, 5.6, 19]], quente: [[3.4, 2.4, 10], [3.4, 5.6, 9.5], [-4.6, 2.6, 8.4]], montar({ caixa, agua2, empena, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta, poltrona, cozinha, estorva, cortina, varanda, gourmet, tv, movel, rolo }) {
  caixa(-7.5, 7.5, 0, .3, 5.4, 20, 'piso', .5);
  // garagem
  caixa(-7.5, -7.22, .3, 3, 6.4, 18, 'branco', 1.1); caixa(-1.98, -1.7, .3, 3, 6.4, 18, 'branco', 1.2); caixa(-7.22, -1.98, .3, 3, 12, 12.2, 'mad', 1.4);
  empena([[-7.5, 3], [-1.7, 3], [-4.6, 4.72]], 6.4, 6.6, 'madE', 2); caixa(-7.22, -1.98, 2.94, 3, 6.6, 12, 'mad', 2, 'desce'); caixa(-4.9, -4.3, 2.925, 2.94, 8, 8.6, 'luz', 3.2, 'abre');
  agua2(-4.6, 3.4, 4.86, .593, 5.7, 18.6, 2.5);
  // entrada entre os dois telhados
  caixa(-1.7, -.7, .3, 2.95, 8, 8.15, 'int', 1.6); caixa(-1.95, -.45, 2.95, 3.12, 5.6, 17, 'preto', 2.4, 'desce');
  // corpo principal: dois andares, empena toda de vidro
  caixa(-.7, -.42, .3, 5.3, 5.6, 19, 'branco', 1.3); caixa(7.22, 7.5, .3, 5.3, 5.6, 19, 'branco', 1.3); caixa(1.9, 7.22, .3, 2.95, 14, 14.2, 'int', 1.7); caixa(-.42, 7.22, 2.95, 5.3, 14, 14.2, 'int', 1.7); caixa(2.6, 6.4, .3, 2.9, 14.2, 14.24, 'mad', 1.8); caixa(-.42, -.4, .3, 2.92, 6.7, 16.35, 'int', 1.7); caixa(7.2, 7.22, .3, 2.92, 6.7, 16.35, 'int', 1.7); caixa(3.4, 5.2, 1.35, 2.6, 13.94, 14, 'quadro', 4.6); caixa(-.42, 7.22, .3, .31, 6.7, 16.35, 'assoalho', 1.6, 'abre'); comodo(-.2, 7, 6.9, 13.8); comodo(-.2, 1.7, 13.7, 14.5); comodo(-.2, 7, 14.4, 16.2); empena([[-.42, 5.3], [7.22, 5.3], [3.4, 7.62]], 14, 14.2, 'int', 2.2);
  caixa(-.42, 7.22, 2.95, 3.2, 10.3, 14, 'branco', 2.1, 'desce'); caixa(-.35, 7.15, 2.92, 2.95, 10.36, 16.3, 'forro', 3.4, 'abre'); caixa(-.42, 7.22, 2.93, 3.21, 10.24, 10.3, 'mad', 2.4, 'desce');
  for (const x of [-.42, 7.2]) caixa(x, x + .02, 2.92, 5.3, 6.7, 14, 'int', 1.9); caixa(-.4, 7.2, 3.2, 4.15, 10.32, 10.35, 'vidroF', 3.6, 'abre'); caixa(-.4, 7.2, 4.15, 4.2, 10.3, 10.37, 'preto', 3.6, 'abre'); // mezanino sobre metade da sala: a frente fica aberta até o telhado
  caixa(6.72, 7.2, .3, 2.92, 10.7, 12.7, 'pedra', 2); caixa(6.68, 6.74, .62, 1.36, 11.1, 12.3, 'preto', 2.4); movel(6.64, 11.7, 'chama', 4.6, [new THREE.PlaneGeometry(1.05, .56).rotateY(-Math.PI / 2).translate(0, .62, 0)]); movel(6.62, 11.7, 'tom', 4.4, [-.04, .05].map((a) => new THREE.CylinderGeometry(.05, .055, .8, 8).rotateX(Math.PI / 2 + a * 3).translate(a, .38, 0))); caixa(6.6, 7.2, .3, .42, 10.6, 12.8, 'preto', 2.2); estorva(6.9, 11.7, -.45, .4, -1.2, 1.2);
  porta(.1, 1.5, 2.9, 6.5, 6.62, 2.6, .9);
  caixa(1.56, 7.22, .3, 2.95, 6.6, 6.64, 'vidro', 3.7, 'abre'); caixa(-.42, 7.22, 3.2, 5.3, 6.6, 6.64, 'vidro', 3.8, 'abre'); empena([[-.42, 5.3], [7.22, 5.3], [3.4, 7.62]], 6.6, 6.64, 'vidro', 3.9);
  for (const [x, y] of [[-.42, 5.3], [1.5, 6.4], [3.37, 7.55], [5.24, 6.4], [7.16, 5.3]]) caixa(x, x + .07, x < 1 ? 2.95 : .3, y, 6.55, 6.68, 'preto', 3.5); for (const y of [2.95, 5.27]) caixa(-.42, 7.22, y, y + (y < 3 ? .25 : .07), 6.55, 6.68, y < 3 ? 'madE' : 'preto', 3.6, 'abre');
  caixa(-.35, 7.15, 3.95, 4, 6.5, 6.56, 'preto', 4, 'abre'); agua2(3.4, 4.65, 7.82, .607, 5, 19.6, 2.9);
  caixa(7.5, 8.05, 0, 8.5, 11, 12.5, 'pedra', 1.8); caixa(7.42, 8.13, 8.5, 8.62, 10.92, 12.58, 'preto', 2.8, 'desce');
  sala(4.1, 10.2); cortina(-.36, 16.22, 2.9); cortina(6.5, 16.22, 2.9); poltrona(6.2, 8.75, 2.5); caixa(2, 4.8, 3.2, 3.75, 11.2, 13.4, 'tecido', 4.5); caixa(1.8, 5, 3.2, 4.5, 13.4, 13.52, 'mad', 4.5);
  // varanda da frente
  caixa(2.2, 7.4, .02, .28, 3.7, 5.4, 'deck', 4.2, 'abre'); for (const x of [3.1, 5.4]) { caixa(x, x + .75, .28, .62, 4.2, 4.95, 'tecido', 4.9); caixa(x, x + .75, .62, 1.05, 4.83, 4.95, 'tecido', 4.9); } caixa(4.4, 4.85, .28, .7, 4.4, 4.85, 'mad', 5);
  arvoreta(-1.2, 4.4, 2.7, 4.8); for (let i = 0; i < 7; i++) moita(2.3 + i * .8, 3.25, .42, .45 + al() * .35, 5 + i * .06); for (let i = 0; i < 3; i++) moita(-1.6 + i * .5, 5.2, .4, .5, 5 + i * .06);
  // fundos: a mesma empena de vidro voltada para a piscina
  caixa(-.42, 7.22, 2.95, 3.2, 14.2, 16.6, 'branco', 2.1, 'desce'); vidraca(-.42, 7.22, .3, 2.95, 16.4, 3.7, 4, 0); vidraca(-.42, 7.22, 3.2, 5.3, 16.4, 3.8, 4); empena([[-.42, 5.3], [7.22, 5.3], [3.4, 7.62]], 16.4, 16.44, 'vidro', 3.9); caixa(3.37, 3.44, 5.3, 7.55, 16.36, 16.48, 'preto', 3.9); caixa(-.42, 7.22, 5.27, 5.34, 16.36, 16.48, 'preto', 3.9, 'abre');
  caixa(-7.22, -1.98, 2.94, 3, 12.2, 17.8, 'mad', 2, 'desce'); empena([[-7.5, 3], [-1.7, 3], [-4.6, 4.72]], 17.6, 17.8, 'madE', 2); vidraca(-7.22, -1.98, .3, 2.94, 16.4, 3.7, 3); vidraca(-1.7, -.7, .3, 2.95, 16.4, 3.7, 1); jantar(2.95, 15.3, 2.92); cozinha(4.75, 7.1, 14.24, { fundo: 'pedra', topo: 2.5 });
  vao(7.5, 7.55, .9, 2.6, 7.6, 10); vao(7.5, 7.55, 3.9, 5, 7.6, 10); vao(7.5, 7.55, .9, 2.6, 13.5, 15.8); vao(7.5, 7.55, 3.9, 5, 13.5, 15.8); vao(-7.55, -7.5, 1.4, 2.5, 13.2, 15.6);
  tv(12.2, 16.4, 2.94); varanda(-3.9, 16.75); fundos(20, 29.4, [], 0);
} };

const concreto = { jantar: [5.7, 15.3, 302, -7, 288], fundo: [21, 29.2], sala: [.7, 9.6, 27, -5, 46], area: [7.9, 4.2, 29.2], traco: [[-7.5, 7.5, .02, .3, 6, 21], [-7.9, 7.9, 3.2, 6.9, 4.2, 17.5]], quente: [[4, 2.5, 10.5], [-3, 5.6, 8.5], [-4.4, 2.6, 8], [4.5, 5.6, 8.5]], montar({ caixa, painel, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta, poltrona, cozinha, estorva, cortina, varanda, gourmet, tv, movel, rolo }) {
  caixa(-7.5, 7.5, 0, .3, 5.6, 21, 'piso', .5);
  // térreo recuado
  caixa(-7.5, -7.2, .3, 3.2, 6, 17, 'pedra', 1.1); painel(-7.2, -1.6, .3, 3.2, 12, 'ripado', 1.5); caixa(-7.2, -1.6, .3, 3.2, 12.3, 12.4, 'preto', 1.4); caixa(-1.6, -1.36, .02, 3.2, 3.4, 17, 'corten', 1.2);
  caixa(-1.36, -.1, .3, 3.2, 9, 9.15, 'int', 1.6); caixa(1.4, 1.5, .3, 3.2, 9, 9.15, 'int', 1.6); caixa(-.1, 1.4, 3.1, 3.2, 9, 9.15, 'int', 1.6); porta(-.1, 1.4, 3.1, 8.9, 9.02, 2.2, .9);
  caixa(2, 7.2, .3, 3.2, 14, 14.2, 'int', 1.6); caixa(2.6, 6.6, .3, 3.14, 14.2, 14.24, 'mad', 1.8); caixa(2.05, 7.15, .3, 3.17, 13.95, 14, 'madE', 1.8); caixa(2.05, 7.15, .34, .37, 13.92, 13.95, 'luz', 4.6); caixa(3.3, 5.5, 1.3, 2.8, 13.9, 13.95, 'quadro', 4.6); caixa(-1.36, 7.2, .3, .31, 9.15, 15.95, 'assoalho', 1.6, 'abre'); comodo(-1.1, 7, 9.4, 13.8); comodo(-1.1, 1.8, 13.7, 14.5); comodo(-1.1, 7, 14.4, 15.85); caixa(7.2, 7.5, .3, 3.2, 8.6, 17, 'conc', 1.5); caixa(1.5, 7.2, .3, 3.2, 8.6, 8.64, 'vidro', 3.7, 'abre'); for (const x of [1.5, 3.4, 5.3, 7.14]) caixa(x, x + .06, .3, 3.2, 8.55, 8.68, 'preto', 3.6);
  caixa(-7.1, 7.1, 3.17, 3.2, 6, 15.95, 'forro', 3.4, 'abre'); for (const z of [4.9, 11]) caixa(7.1, 7.24, .3, 3.2, z, z + .14, 'preto', 1.9); sala(4.75, 11.3, true); cortina(-1.25, 15.82, 3.15); cortina(6.5, 15.82, 3.15); poltrona(6.35, 9.85, 2.5);
  // caixa de concreto em balanço
  caixa(-7.9, 7.9, 3.2, 3.55, 4.2, 17.5, 'conc', 2.2, 'desce', .9); caixa(-7.9, -7.55, 3.55, 6.55, 4.2, 17.5, 'conc', 2.8); caixa(7.55, 7.9, 3.55, 6.55, 4.2, 17.5, 'conc', 2.8); caixa(-7.9, 7.9, 6.55, 6.95, 4.2, 17.5, 'conc', 3.5, 'desce', .9);
  caixa(-2.7, .6, 3.55, 6.55, 4.35, 4.62, 'conc', 3); caixa(-7.55, 7.55, 3.55, 6.55, 13.6, 13.8, 'int', 2.9); caixa(-1.2, -1, 3.55, 6.55, 5.7, 13.6, 'int', 3); caixa(-7.55, 7.55, 3.55, 3.6, 4.7, 13.6, 'mad', 2.9);
  caixa(-7.55, 7.55, 3.6, 6.55, 5.6, 5.64, 'vidro', 3.9, 'abre'); for (const x of [-7.55, -5.1, -2.75, .6, 2.9, 5.2, 7.49]) caixa(x, x + .06, 3.6, 6.55, 5.56, 5.68, 'preto', 3.8);
  painel(-7.55, -5, 3.55, 6.55, 4.62, 'ripado', 4.2); painel(4.9, 7.55, 3.55, 6.55, 4.62, 'ripado', 4.4); caixa(-5, -2.7, 3.55, 4.6, 4.5, 4.53, 'vidro', 4.3, 'abre'); caixa(.6, 4.9, 3.55, 4.6, 4.5, 4.53, 'vidro', 4.3, 'abre'); caixa(-5, -2.7, 4.6, 4.65, 4.48, 4.55, 'preto', 4.3, 'abre'); caixa(.6, 4.9, 4.6, 4.65, 4.48, 4.55, 'preto', 4.3, 'abre');
  caixa(-7.5, 7.5, 6.49, 6.55, 5.7, 13.6, 'madE', 4, 'abre'); for (const x of [-6.8, -4, -1.9, 1.2, 3.2, 5.2]) for (const z of [7.4, 10.8]) caixa(x, x + .22, 6.47, 6.49, z, z + .22, 'luz', 4.2, 'abre'); for (const [x, z, y] of [[-4.1, 7.6, 5.55], [-3.6, 8.1, 5.8], [2.5, 8, 5.7], [3.3, 8, 5.7], [4.1, 8, 5.7]]) { movel(x, z, 'luz', 4.5, [rolo(0, 0, y, y + .2, .17, .1)], 0); movel(x, z, 'preto', 4.5, [rolo(0, 0, y + .2, 6.49, .008)], 0); } caixa(-7.5, -1.2, 3.6, 6.49, 13.54, 13.6, 'mad', 3.2); caixa(-5.6, -3.6, 5, 6.1, 13.48, 13.54, 'quadro2', 4.6); caixa(1.8, 4.6, 4.9, 6.1, 13.54, 13.6, 'quadro', 4.6); caixa(-6.4, -3.6, 3.6, 4.15, 9.6, 12, 'tecido', 4.5); caixa(-6.6, -3.4, 3.6, 5.1, 12, 12.12, 'mad', 4.5); caixa(2.4, 5.2, 3.6, 4.15, 9.6, 12, 'tecido', 4.5); for (const x of [-2.3, .8]) for (let i = 0; i < 5; i++) caixa(x + i * .13, x + .1 + i * .13, 3.6, 6.5, 5.85, 5.92, 'tecido', 4.3, 'desce', .5);
  // cobertura com jardim e solar
  caixa(-7.5, 7.5, 6.95, 6.98, 4.6, 17.1, 'brita', 4.2, 'abre'); for (let i = 0; i < 5; i++) caixa(-6 + i * 1.75, -4.35 + i * 1.75, 7.1, 7.15, 10, 12.4, 'solar', 4.9 + i * .1, 'abre', .5).rotation.x = -.1; for (let i = 0; i < 6; i++) moita(1.4 + i * 1.05, 5, .5, .55, 5 + i * .05, 6.9);
  // jardim da frente
  for (let i = 0; i < 7; i++) moita(2.5 + i * .75, 6.6 + (i % 2) * .5, .5, .55 + al() * .5, 5 + i * .07); for (let i = 0; i < 4; i++) moita(2.6 + i * .5, 3.5 + (i % 2) * .4, .4, .4, 5 + i * .07);
  vidraca(-1.36, 7.2, .3, 3.2, 16, 3.7, 5, 1); vidraca(-7.2, -1.6, .3, 3.2, 16, 3.7, 3); jantar(3.05, 15.2); cozinha(4.95, 7.1, 14.24, { fundo: 'conc' }); caixa(-7.5, 7.5, 3.55, 6.5, 13.8, 13.83, 'branco', 3.2); for (const x of [-5.6, .1, 5.3]) caixa(x, x + .95, 3.6, 5.8, 13.83, 13.87, 'mad', 3.6); caixa(-3.6, -1.9, 4.6, 5.85, 13.83, 13.88, 'quadro2', 4.6); caixa(2.2, 4.4, 3.6, 4.35, 13.83, 14.25, 'mad', 4.6); for (const x of [-7.4, -2.6, 3.9, 6.8]) for (let i = 0; i < 4; i++) caixa(x + i * .13, x + .1 + i * .13, 3.6, 6.5, 15.35 + (i % 2) * .06, 15.42 + (i % 2) * .06, 'tecido', 4.3, 'desce', .5); vidraca(-7.55, 7.55, 3.55, 6.55, 15.6, 3.9, 7); caixa(-7.55, 7.55, 3.55, 4.55, 17.3, 17.33, 'vidro', 4.3, 'abre'); caixa(-7.55, 7.55, 4.55, 4.6, 17.28, 17.35, 'preto', 4.3, 'abre');
  vao(7.5, 7.55, .9, 2.6, 10, 12.8); vao(-7.55, -7.5, 1.9, 2.7, 13.4, 15.6); for (const x of [-7.95, 7.9]) { vao(x, x + .05, 4.4, 5.9, 7, 9.4); vao(x, x + .05, 4.4, 5.9, 11.2, 12.8); }
  tv(12.4, 16, 3.2); varanda(-3.9, 16.5); gourmet(16.15, 17.45, 3.2); fundos(21, 29.2, [-7.3, 7.1], 17.1);
} };
/** SUV genérico, moldado por seções ao longo do comprimento (frente em -x). Devolve [geometria, material]. */
export function carro() {
  const curva = (pts) => (x) => { let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++; const [[a, p], [b, q]] = [pts[i - 1], pts[i]], t = Math.min(1, Math.max(0, (x - a) / (b - a))); return p + (q - p) * t * t * (3 - 2 * t); };
  const capo = curva([[-2.2, .7], [-2.08, .88], [-1.85, .97], [-1, 1.07], [1.5, 1.13], [2.1, 1.08], [2.2, .8]]), meia = curva([[-2.2, .66], [-2.1, .79], [-1.85, .88], [-1.2, .92], [1.4, .92], [1.95, .87], [2.2, .72]]), teto = curva([[-1.05, 1.06], [-.25, 1.52], [.3, 1.62], [1.1, 1.6], [1.7, 1.5], [2.05, 1.1]]);
  const casco = (xs, secao, filtro) => { const pos = [], idx = [], s = xs.map(secao), k = s[0].length; s.forEach((l, i) => l.forEach(([y, z]) => pos.push(xs[i], y, z))); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j; if (!filtro || filtro((xs[i] + xs[i + 1]) / 2, j, k)) idx.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g; };
  const passo = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), espelhado = (m) => [...m.map(([y, z]) => [y, -z]), ...m.slice(0, -1).reverse()];
  const corpo = (x) => { const w = meia(x), t = capo(x); return espelhado([[.3, w * .8], [.34, w * .95], [.5, w], [.74, w * .99], [t - .1, w * .95], [t - .03, w * .88], [t, w * .74], [t + .015, 0]]); }, cabine = (x) => { const w = meia(x) * .87, b = capo(x) - .02, t = Math.max(b + .01, teto(x)); return espelhado([[b, w], [b + (t - b) * .8, w * .84], [t - .02, w * .76], [t, w * .6], [t + .012, 0]]); };
  const xt = passo(-1.05, 2.05, 22), lateral = (x, j, k) => j < 1 || j > k - 3 || x < -.3 || x > 1.72;
  const roda = (r0, r1, y, z) => [-1.38, 1.36].flatMap((x) => [-1, 1].map((l) => new THREE.CylinderGeometry(r0, r1, y, 24).rotateX(Math.PI / 2).translate(x, .35, l * z)));
  const frente = (x, y0, y1, z0, z1) => [-1, 1].map((l) => cubo(x - .03, x + .03, y0, y1, Math.min(l * z0, l * z1), Math.max(l * z0, l * z1), .02));
  return [[juntar([casco([-2.2, -2.16, ...passo(-2.1, 2.1, 26), 2.16, 2.2], corpo), casco([-2.2, -2.199], (x) => corpo(x).map(([y, z]) => (x === -2.2 ? [.5, 0] : [y, z]))), casco([2.199, 2.2], (x) => corpo(x).map(([y, z]) => (x === 2.2 ? [.5, 0] : [y, z])))]), 'lata'], [casco(xt, cabine, (x, j, k) => !lateral(x, j, k)), 'lata'],
    [juntar([casco(xt, cabine, lateral), cubo(-2.23, -2.1, .42, .62, -.5, .5, .03), cubo(2.1, 2.23, .4, .52, -.6, .6, .03), ...roda(.415, .415, .06, .895), ...roda(.34, .34, .22, .82), ...[-1, 1].map((l) => cubo(-.72, -.55, 1.08, 1.2, l > 0 ? .9 : -1.06, l > 0 ? 1.06 : -.9, .03))]), 'preto'], [juntar(roda(.215, .235, .235, .82)), 'aro'], [juntar(frente(-2.13, .76, .84, .42, .74)), 'luz'], [juntar(frente(2.13, .86, .95, .42, .76)), 'lanterna']];
}
const MODELOS = { sobrado, terrea, chale, concreto }; // os botões ficam no index.html (data-modelo)

/** Quanto a casa de 15 m estica para caber no lote. */
export const esticar = (largLote) => Math.min(1.3, Math.max(.92, (largLote - 4) / 15));
const COMUNS = {}, SO_DENTRO = new Set(['forro', 'assoalho', 'tecido', 'quadro', 'quadro2', 'chama', 'luz', 'armario', 'sofa', 'almofada', 'tapete']);
/** Janelas e água das casas vizinhas ao entardecer. */
export const luzesVizinhas = (k) => { if (COMUNS.janela) COMUNS.janela.emissiveIntensity = k * 1.25; if (COMUNS.agua) COMUNS.agua.emissiveIntensity = .22 + k * .4; };
/** calcada: largura da calçada (m), para a rampa da garagem chegar até a guia. vizinha: só o lado de fora, com janelas espelhadas e materiais divididos. */
export function criarCasa(id, largLote, calcada, folha, parado, vizinha) {
  const modelo = MODELOS[id], est = ESTILO[id], grupo = new THREE.Group(), esc = esticar(largLote), S = (o) => new THREE.MeshStandardMaterial(o); n = 11;
  const FAZ = {
    branco: () => S({ color: '#f3efe7', roughness: .82 }), concreto: () => S({ color: '#b9b3a9', roughness: .9 }), piso: () => S({ map: placas(), roughness: .6 }), passo: () => S({ color: '#cfc8bb', roughness: .75 }),
    mad: () => S({ map: madeira(.4, .7), roughness: .6 }), madE: () => S({ map: madeira(.4, .7), roughness: .65 }), deck: () => S({ map: madeira(.4, .9), roughness: .7 }), assoalho: () => S({ map: madeira(.35, .8, 24), roughness: .7, aoMap: penumbra(150) }), forro: () => S({ color: '#f7f2ea', roughness: .9, emissive: '#ffe3c2', emissiveMap: forro(), emissiveIntensity: .9, aoMap: penumbra(210) }),
    armario: () => S({ color: est.armario, roughness: .55, aoMap: penumbra(190) }), sofa: () => S({ color: est.sofa, roughness: 1, aoMap: penumbra(150) }), almofada: () => S({ color: est.almofada, roughness: 1, aoMap: penumbra(150) }), tapete: () => S({ map: tapete(est.tapete), roughness: 1, aoMap: penumbra() }), quadro: () => S({ map: quadro(est.arte), roughness: .9, aoMap: penumbra() }), quadro2: () => S({ map: quadro((est.arte + 1) % 4), roughness: .9, aoMap: penumbra() }), brasa: () => S({ color: '#4a1808', emissive: '#ff4d14', emissiveIntensity: .8, roughness: 1 }), chama: () => { const m = labareda(); return S({ map: m, emissive: '#fff', emissiveMap: m, emissiveIntensity: 1.1, transparent: true, depthWrite: false, side: THREE.DoubleSide }); }, vidroF: () => vidro(.06), pedra: () => S({ map: pedra(1 / 2.4, 1 / 2.4), roughness: .95 }),
    conc: () => S({ map: tabuas(), roughness: .92 }), telha: () => S({ map: telha(), roughness: .85 }), corten: () => S({ color: '#8d4a2b', roughness: .85, metalness: .25 }),
    cobogo: () => S({ map: cobogo(), alphaTest: .5, side: THREE.DoubleSide, roughness: .9 }), ripado: () => S({ map: ripas(), alphaTest: .5, side: THREE.DoubleSide, roughness: .7 }),
    preto: () => S({ color: '#26221f', roughness: .45, metalness: .5 }), vidro: () => vidro(.13),
    agua: () => { const m = agua(); return S({ map: m, normalMap: ondas(), normalScale: new THREE.Vector2(.35, .35), roughness: .05, emissive: '#2f9fae', emissiveMap: m, emissiveIntensity: .25 }); }, azul: () => S({ color: '#7cc4c9', roughness: .5 }),
    janela: () => S({ color: '#8d9fa6', roughness: .12, metalness: .35, emissive: vizinha ? '#ffcb8c' : '#fff', emissiveMap: clarao(), emissiveIntensity: 0 }), luz: () => S({ color: '#fff3dc', emissive: '#ffc98a', emissiveIntensity: .9 }), int: () => S({ color: '#e9dcc6', roughness: .9, emissive: '#ffb469', emissiveIntensity: .16 }), tecido: () => S({ color: '#d9d0c1', roughness: 1 }), brita: () => S({ color: '#a39c8f', roughness: 1 }), solar: () => S({ color: '#16202e', roughness: .18, metalness: .7 }), tom: () => S({ color: '#8a5f42', roughness: .9 }),
    ['lata' + id]: () => S({ color: est.carro, metalness: .5, roughness: .28 }), aro: () => S({ color: '#b9bcbd', metalness: .75, roughness: .3 }), lanterna: () => S({ color: '#8e1f1a', roughness: .3, emissive: '#ff2a1a', emissiveIntensity: .15 }),
    verde: () => S({ map: folha(), alphaTest: .45, side: THREE.DoubleSide, roughness: .9, color: '#5f8440' }) }, feitos = vizinha ? COMUNS : {}, mat = new Proxy(feitos, { get: (o, k) => { if (vizinha && (k === 'vidro' || k === 'vidroF')) k = 'janela'; return (o[k] ??= FAZ[k]()); } });
  const partes = [], guardar = (o, m, t, dur, modo) => { if (vizinha && SO_DENTRO.has(m)) { o.geometry.dispose(); return o; } o.castShadow = !m.startsWith('vidro') && m !== 'agua'; o.receiveShadow = !m.startsWith('vidro'); grupo.add(o); partes.push({ o, t, dur, modo, y: o.position.y }); return o; };
  const pes = contato(.5), pe = (x0, x1, z0, z1, y, d, cheio) => pes.pe([[x0, -z0], [x1, -z0], [x1, -z1], [x0, -z1]], y, d, cheio);
  // [x0,x1] na largura de 15 m (esticada para o lote), [y0,y1], [z0,z1] para dentro; t = início (s); modo: sobe | desce | abre
  const caixa = (x0, x1, y0, y1, z0, z1, m, t, modo = 'sobe', dur = .8) => {
    const a = x0 * esc, b = x1 * esc, w = b - a, h = y1 - y0, d = z1 - z0, g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
    if (METRO.has(m)) { const uv = g.attributes.uv; [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([p, q], f) => { for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * p, uv.getY(i) * q); }); }
    if (y0 === .3 && h > 1.5 && !m.startsWith('vidro')) pe(a, b, z0, z1, .315, m === 'preto' ? .12 : .5);
    const o = new THREE.Mesh(g, mat[m]); o.position.set((a + b) / 2, y0, -(z0 + z1) / 2); return guardar(o, m, t, dur, modo); };
  const painel = (x0, x1, y0, y1, z, m, t) => { const w = (x1 - x0) * esc, h = y1 - y0, g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); const o = new THREE.Mesh(g, mat[m]); o.position.set((x0 + x1) / 2 * esc, y0, -z); return guardar(o, m, t, .8, 'sobe'); }; // cobogó e ripado: recorte na textura
  const empena = (pts, z0, z1, m, t) => { const y0 = Math.min(...pts.map((p) => p[1])), s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * esc, y - y0))), o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }), mat[m]); o.position.set(0, y0, -z1); return guardar(o, m, t, .8, 'sobe'); };
  const agua2 = (xc, meia, alto, queda, z0, z1, t) => { for (const l of [-1, 1]) { const w = meia * esc, h = meia * queda, L = Math.hypot(w, h), g = new THREE.BoxGeometry(L, .2, z1 - z0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const f = i >> 2, [p, q] = f < 2 ? [z1 - z0, .2] : f < 4 ? [z1 - z0, L] : [L, .2], [u, v] = f === 2 || f === 3 ? [uv.getY(i), uv.getX(i)] : [uv.getX(i), uv.getY(i)]; uv.setXY(i, u * p, v * q); }
    const o = new THREE.Mesh(g, [mat.branco, mat.branco, mat.telha, mat.mad, mat.branco, mat.branco]); o.position.set(xc * esc + l * w / 2, alto - h / 2, -(z0 + z1) / 2); o.rotation.z = -l * Math.atan2(h, w); guardar(o, 'telha', t, .9, 'desce'); } };
  const moita = (x, z, r, h, t, y0 = .05) => { const geo = [], g = new THREE.PlaneGeometry(vizinha ? .95 : .55, vizinha ? .95 : .55), k = Math.round((60 * r * r + 40) * (vizinha ? .22 : 1)), pos = [], nor = [], uv = [], idx = [], m = new THREE.Matrix4(), vv = new THREE.Vector3();
    for (let i = 0; i < k; i++) { const d = new THREE.Vector3(al() - .5, al() * .8, al() - .5).normalize(), p = new THREE.Vector3(d.x * r, d.y * h, d.z * r).multiplyScalar(.6 + al() * .4); m.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(al() * 6, al() * 6, al() * 6)), new THREE.Vector3(1, 1, 1));
      for (let j = 0; j < 4; j++) { vv.fromBufferAttribute(g.attributes.position, j).applyMatrix4(m); pos.push(vv.x, vv.y, vv.z); nor.push(d.x, d.y + .4, d.z); uv.push(g.attributes.uv.getX(j), g.attributes.uv.getY(j)); } idx.push(...[0, 2, 1, 2, 3, 1].map((q) => q + i * 4)); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(idx); g.dispose();
    const o = new THREE.Mesh(b, mat.verde); o.position.set(x * esc, y0, -z); o.castShadow = o.receiveShadow = true; grupo.add(o); partes.push({ o, t, dur: .7, modo: 'cresce', y: .05 }); };
  const portas = [], porta = (x0, x1, y1, z0, z1, t, alca) => { const w = (x1 - x0) * esc, h = y1 - .3, d = z1 - z0, g = new THREE.Group(), f = cubo(0, w, 0, h, -d / 2, d / 2), uv = f.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < 8 ? d : w), uv.getY(i) * (i < 8 || i > 15 ? h : d));
    for (const [q, m] of [[f, 'mad'], [cubo(w - .13, w - .08, alca - .3, alca + 1.1, -d / 2 - .07, -d / 2), 'preto']]) { const o = new THREE.Mesh(q, mat[m]); o.castShadow = o.receiveShadow = true; g.add(o); } g.position.set(x0 * esc, .3, -(z0 + z1) / 2); portas.push([g, w]); guardar(g, 'mad', t, .8, 'sobe'); }; // abre para dentro quando alguém chega perto
  const arvoreta = (x, z, h, t) => { caixa(x - .05, x + .05, 0, h, z - .05, z + .05, 'tom', t); moita(x, z, 1.4, 1.15, t + .4, h - .1); };
  const anda = [], para = [], comodo = (u0, u1, d0, d1) => anda.push([u0 * esc, u1 * esc, d0, d1]), estorva = (x, z, u0, u1, d0, d1) => para.push([x * esc + u0, x * esc + u1, z + d0, z + d1]); // por onde se caminha dentro de casa e no quintal
  const movel = (x, z, m, t, pecas, y0 = .3) => { if (vizinha) return pecas.forEach((g) => g.dispose()); const o = new THREE.Mesh(juntar(pecas), mat[m]); { o.geometry.computeBoundingBox(); const { min: a, max: b } = o.geometry.boundingBox; if (a.y < .12 && b.y > .1) pe(x * esc + a.x + .06, x * esc + b.x - .06, z - b.z + .06, z - a.z - .06, y0 + .02, .22, true); } pecas.forEach((g) => g.dispose()); o.position.set(x * esc, y0, -z); return guardar(o, m, t, .6, 'cresce'); };
  const rolo = (x, z, y0, y1, r0, r1 = r0, k = 14) => new THREE.CylinderGeometry(r1, r0, y1 - y0, k).translate(x, (y0 + y1) / 2, -z);
  const sala = (x, z, chaise) => { const tres = [-.86, 0, .86]; estorva(x, z, -2.25, 2, .9, 2.1); estorva(x, z, -.75, .75, -.75, .2);
    movel(x, z, 'tapete', 4.4, [cubo(-1.9, 1.9, 0, .015, -1.3, 1.5)]);
    movel(x, z, 'sofa', 4.4, [cubo(-1.5, 1.5, .03, .4, 1, 1.95, .05), cubo(-1.52, -1.27, .03, .64, .98, 1.97, .06), cubo(1.27, 1.52, .03, .64, .98, 1.97, .06), ...tres.flatMap((i) => [cubo(i * .98 - .42, i * .98 + .42, .36, .55, .96, 1.72, .07), cubo(i * .98 - .42, i * .98 + .42, .5, .92, 1.6, 1.9, .09)])]);
    if (chaise) { estorva(x, z, .5, 1.6, -.5, 1); movel(x, z, 'sofa', 4.4, [cubo(.58, 1.5, .03, .4, -.4, 1.02, .05), cubo(.62, 1.46, .36, .55, -.36, .98, .07)]); }
    movel(x, z, 'almofada', 4.5, [cubo(-1.18, -.76, .56, .92, 1.42, 1.58, .07), cubo(.8, 1.2, .56, .9, 1.44, 1.6, .07)]);
    movel(x, z, 'mad', 4.5, [cubo(-.65, .65, .3, .35, -.65, .1), cubo(-.3, -.02, .35, .38, -.45, -.25)]); movel(x, z, 'preto', 4.5, [...[-.58, .55].flatMap((a) => [cubo(a, a + .03, 0, .3, -.6, -.57), cubo(a, a + .03, 0, .3, .02, .05)]), rolo(1.8, 1.7, 0, .03, .14), rolo(1.8, 1.7, 0, 1.5, .012)]);
    movel(x, z, 'almofada', 4.6, [rolo(-1.95, 1.6, 0, .42, .15, .21)]); moita(x - 1.95 / esc, z + 1.6, .38, .75, 4.8, .8);
    movel(x, z, 'luz', 4.6, [rolo(1.8, 1.7, 1.42, 1.68, .19, .13), rolo(.25, -.25, .35, .45, .04)]); };
  const cortina = (x, z, y1) => { for (let i = 0; i < 6; i++) caixa(x + i * .11, x + .135 + i * .11, .34, y1, z + (i % 2) * .05, z + .06 + (i % 2) * .05, 'tecido', 4.4, 'desce', .5); };
  const poltrona = (x, z, giro) => { estorva(x, z, -.5, .5, -.5, .5); movel(x, z, 'sofa', 4.6, [cubo(-.36, .36, .2, .42, -.34, .34, .06), cubo(-.36, .36, .34, .86, .26, .42, .06), cubo(-.44, -.34, .2, .6, -.32, .4, .045), cubo(.34, .44, .2, .6, -.32, .4, .045)].map((g) => g.rotateY(giro))); movel(x, z, 'mad', 4.6, [-.34, .3].flatMap((a) => [-.3, .3].map((b) => cubo(a, a + .04, 0, .22, b, b + .04))).map((g) => g.rotateY(giro))); };
  /** Estar da varanda, de frente para a piscina: sofá de madeira, mesa baixa, poltrona e vaso. */
  const varanda = (x, z) => { estorva(x, z, -1.35, 1.35, -.1, 1.05); estorva(x, z, -.5, .5, 1.3, 2.1);
    movel(x, z, 'mad', 5, [cubo(-1.2, 1.2, .1, .2, 0, .88), ...[-1.24, 1.16].map((a) => cubo(a, a + .08, 0, .56, 0, .9)), cubo(-1.2, 1.2, .2, .6, 0, .06), rolo(0, 1.7, .27, .33, .46, .46, 24)]);
    movel(x, z, 'tecido', 5.05, [-1.14, .01].flatMap((a) => [cubo(a, a + 1.13, .2, .4, .1, .86, .06), cubo(a + .02, a + 1.11, .38, .8, .07, .27, .08)])); movel(x, z, 'almofada', 5.1, [cubo(-1.08, -.64, .4, .78, .24, .4, .07), cubo(.7, 1.1, .4, .76, .24, .4, .07), rolo(-1.75, .45, 0, .5, .2, .27)]); movel(x, z, 'preto', 5.05, [rolo(0, 1.7, 0, .27, .05), rolo(0, 1.7, 0, .02, .26)]); movel(x, z, 'luz', 5.1, [rolo(.12, 1.62, .33, .45, .05)]);
    moita(x - 1.75 / esc, z + .45, .42, .85, 5.1, .78); poltrona(x + 1.95 / esc, z + 1.35, 1.9); };
  /** Churrasqueira e bancada de pedra encostadas na parede lateral da varanda. */
  const gourmet = (z0, z1, teto) => { const m = (z0 + z1) / 2, x = -7.2; caixa(x, x + .7, .3, 1.18, z0, z1, 'pedra', 4.6); caixa(x, x + .75, 1.18, 1.23, z0 - .03, z1 + .03, 'preto', 4.8); caixa(x + .1, x + .62, 1.23, 1.27, m - .42, m + .42, 'brasa', 5); for (let i = 0; i < 7; i++) caixa(x + .08, x + .64, 1.3, 1.32, m - .4 + i * .13, m - .38 + i * .13, 'preto', 5); caixa(x, x + .66, 2.02, 2.34, m - .5, m + .5, 'preto', 4.9, 'desce'); caixa(x + .1, x + .45, 2.34, teto, m - .18, m + .18, 'preto', 4.8, 'desce'); };
  /** Sala de TV atrás do vidro da ala da garagem: era um vão vazio visto da piscina. */
  const tv = (zp, zv, teto) => { caixa(-7.2, -1.65, .3, teto, zp, zp + .03, 'int', 1.6); caixa(-6.2, -2.6, .3, teto, zp + .03, zp + .07, 'madE', 1.8); caixa(-7.2, -1.65, .3, .31, zp, zv - .1, 'assoalho', 1.6, 'abre'); caixa(-7.2, -1.65, teto - .03, teto - .005, zp, zv - .1, 'forro', 3.4, 'abre'); caixa(-5.6, -3.2, .34, .62, zp + .07, zp + .42, 'armario', 4.4); caixa(-5.25, -3.55, 1, 1.96, zp + .07, zp + .11, 'preto', 4.5); sala(-4.4, zp + 1.5); };
  const cozinha = (xa, xb, z, { fundo = 'branco', topo = 2.6, ilha } = {}) => { const t = xb - .8; // bancada, armários e torre na parede; ilha com banquetas quando cabe
    caixa(xa, t, .3, 1.16, z, z + .58, 'armario', 2.2); caixa(xa - .03, t, 1.16, 1.2, z, z + .62, 'branco', 2.4); caixa(xa, t, 1.2, 1.86, z, z + .02, fundo, 2.4); caixa(xa, t, 1.86, topo, z, z + .36, 'armario', 2.6, 'desce'); caixa(xa + .04, t - .04, 1.845, 1.86, z + .06, z + .3, 'luz', 3); caixa(t, xb, .3, topo, z, z + .66, 'preto', 2.2); caixa(t + .06, t + .09, 1, 1.9, z + .66, z + .69, 'aro', 2.6);
    caixa(xa + .25, xa + .95, 1.2, 1.212, z + .1, z + .5, 'preto', 3); movel(xa + .3 + (xb - xa) * .3, z + .3, 'almofada', 4.7, [rolo(0, 0, 0, .2, .05, .07), rolo(.18, .05, 0, .13, .06, .05)], 1.2); para.push([xa * esc - .1, xb * esc + .1, z, z + .8]);
    if (ilha) { const [a, b, p] = ilha, k = 4; caixa(a, b, .3, 1.17, p, p + .55, 'armario', 2.3); caixa(a - .05, b + .05, 1.17, 1.22, p - .04, p + .82, 'branco', 2.5); para.push([a * esc - .2, b * esc + .2, p - .15, p + 1.15]);
      for (let i = 0; i < k; i++) { const x = a + (b - a) * (i + .5) / k; movel(x, p + .98, 'mad', 4.6, [rolo(0, 0, .64, .69, .17, .17, 16)]); movel(x, p + .98, 'preto', 4.6, [0, 1, 2, 3].map((q) => rolo(Math.cos(q * 1.57 + .8) * .14, Math.sin(q * 1.57 + .8) * .14, 0, .64, .012, .012, 5)).concat(rolo(0, 0, .22, .235, .15, .15, 16))); }
      movel((a + b) / 2, p + .3, 'preto', 4.6, [-.7, 0, .7].flatMap((i) => [rolo(i, 0, 1.75, 1.95, .13, .05), rolo(i, 0, 1.95, topo + .1, .006, .006, 5)])); movel((a + b) / 2, p + .3, 'luz', 4.7, [-.7, 0, .7].map((i) => rolo(i, 0, 1.735, 1.75, .11))); } };
  const vidraca = (x0, x1, y0, y1, z, t, k, porta = -1) => { if (vizinha) porta = -1; const xs = (i) => x0 + (x1 - x0 - .06) * i / k, folhas = porta < 0 ? [[0, k]] : [[0, porta], [porta + 1, k]]; // porta: folha de correr aberta, recolhida atrás da vizinha
    for (const [a, b] of folhas) if (b > a) caixa(xs(a), xs(b) + (b === k ? .06 : 0), y0, y1, z, z + .04, 'vidroF', t + .1, 'abre'); for (let i = 0; i <= k; i++) caixa(xs(i), xs(i) + .06, y0, y1, z - .04, z + .08, 'preto', t);
    if (porta >= 0) { const a = xs(porta + 1); caixa(a, xs(porta + 2), y0, y1, z - .12, z - .08, 'vidroF', t + .1, 'abre'); caixa(a + .06, a + .11, y0, y1, z - .13, z - .07, 'preto', t); comodo(xs(porta) + .3, a - .25, z - 1, z + 1); } };
  const vao = (x0, x1, y0, y1, z0, z1, t = 3.7) => { const lado = x1 - x0 < z1 - z0, a = lado ? .02 : -.07, b = lado ? -.07 : .02; caixa(x0, x1, y0, y1, z0, z1, 'preto', t, 'abre'); caixa(x0 - a, x1 + a, y0 + .07, y1 - .07, z0 - b, z1 + b, 'janela', t + .1, 'abre'); if (!lado && x1 - x0 > 2) caixa((x0 + x1) / 2 - .03, (x0 + x1) / 2 + .03, y0, y1, z0, z1 + .04, 'preto', t, 'abre'); }; // janela aplicada na parede
  const jantar = (x, z, teto = 3.14) => { const lugares = [-.74, 0, .74].flatMap((i) => [[i, -1], [i, 1]]); estorva(x, z, -1.25, 1.25, -1.05, 1.05);
    movel(x, z, 'mad', 4.5, [cubo(-1.1, 1.1, .7, .75, -.45, .45)]); movel(x, z, 'sofa', 4.6, lugares.flatMap(([i, s]) => [cubo(i - .23, i + .23, .4, .48, s * .7 - .22, s * .7 + .22, .035), cubo(i - .23, i + .23, .5, .84, s * .92 - .035, s * .92 + .035, .03)]));
    movel(x, z, 'preto', 4.5, [cubo(-.55, .55, 0, .7, -.05, .05), ...lugares.flatMap(([i, s]) => [-.19, .17].flatMap((a) => [-.19, .17].map((b) => cubo(i + a, i + a + .02, 0, .42, s * .7 + b, s * .7 + b + .02)))), ...[-.6, 0, .6].flatMap((i) => [rolo(i, 0, 1.6, 1.8, .15, .05), rolo(i, 0, 1.8, teto - .3, .006, .006, 5)])]);
    movel(x, z, 'luz', 4.7, [-.6, 0, .6].map((i) => rolo(i, 0, 1.585, 1.6, .12))); movel(x, z, 'almofada', 4.7, [rolo(0, 0, .75, .82, .1, .17)]); movel(x, z, 'branco', 4.7, lugares.flatMap(([i, s]) => [rolo(i, s * .27, .752, .768, .09, .135, 20), rolo(i + .2, s * .14, .75, .86, .025, .035, 10)])); }; // mesa posta
  const fundos = (z0, z1, colunas, zc) => { const p = z0 + 1.6; // deck, piscina, espreguiçadeiras e cerca viva
    caixa(-7.2, 7.2, .02, .3, z0, z1, 'deck', 4.3, 'abre'); caixa(-4.2, 5.2, .3, .34, p, p + 4, 'azul', 4.8, 'abre'); caixa(-4, 5, .3, .36, p + .2, p + 3.8, 'agua', 5.1, 'abre', 1);
    for (const x of [-6.25, -4.95]) { movel(x, p + .4, 'mad', 5.2, [cubo(-.35, .35, .2, .26, 0, 1.9), ...[-.33, .27].flatMap((a) => [.1, 1.7].map((b) => cubo(a, a + .06, 0, .2, b, b + .06)))]); movel(x, p + .4, 'tecido', 5.2, [cubo(-.33, .33, .26, .37, .02, 1.2, .05), cubo(-.33, .33, 0, .1, 0, .78, .045).rotateX(.75).translate(0, .3, -1.16), cubo(-.24, .24, .1, .2, .5, .74, .045).rotateX(.75).translate(0, .3, -1.16)]); }
    movel(-5.6, p + 2.6, 'preto', 5.3, [rolo(0, 0, 0, 2.55, .025), rolo(0, 0, 0, .06, .28)]); movel(-5.6, p + 2.6, 'tecido', 5.4, [new THREE.ConeGeometry(1.45, .42, 8).translate(0, 2.45, 0)]); // guarda-sol
    comodo(-7, 7, z0 - 4.6, z1 - .25); para.push([-4.5 * esc, 5.5 * esc, p - .3, p + 4.3], [-6.7 * esc, -4.5 * esc, p + .2, p + 2.9]);
    for (const x of colunas) caixa(x, x + .18, .3, 3.2, zc, zc + .2, 'preto', 2.2);
    for (let i = 0; i < 7; i++) { moita(8.1, 9 + i * 2.1, .5, 1, 5.1 + i * .05); moita(-8.1, 7 + i * 2.1, .5, 1, 5.1 + i * .05); } for (let i = 0; i < 9; i++) moita(-7 + i * 1.75, z1 + .8, .8, 1.5, 5.3 + i * .05); };

  // acesso: rampa na guia, piso da garagem e passos até a porta
  { const s = new THREE.Shape([new THREE.Vector2(0, -.12), new THREE.Vector2(.52, -.12), new THREE.Vector2(.52, .022), new THREE.Vector2(.46, .022)]), o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 5 * esc, bevelEnabled: false }).rotateY(Math.PI / 2), mat.concreto); o.position.set(-7.2 * esc, 0, calcada + .46); guardar(o, 'concreto', .7, .8, 'abre'); }
  caixa(-7.2, -2.2, .01, .15, 0, 6, 'concreto', .7, 'abre'); for (let i = 0; i < 5; i++) caixa(-.1, 1.9, .01, .17, .25 + i * .98, 1.02 + i * .98, 'passo', .9 + i * .07, 'abre', .5);
  modelo.montar({ caixa, painel, empena, agua2, moita, arvoreta, sala, poltrona, cozinha, estorva, fundos, vidraca, vao, jantar, comodo, porta, cortina, varanda, gourmet, tv, movel, rolo });
  const [qz0, qz1] = modelo.fundo; pe(-7.5 * esc, 7.5 * esc, modelo.traco[0][4], qz1, .03, .9); pe(-5.25 * esc, -3.55 * esc, 6.75, 11.05, .316, .4, true); const sombraPe = pes.malha(); if (!vizinha) grupo.add(sombraPe);
  const olhares = { sala: modelo.sala, jantar: modelo.jantar, quintal: [6.3, qz0 + 6.6, 211, 1] }; // [lateral, para dentro, rumo a partir da entrada, inclinação, rumo com a tela em pé]
  { const c = new THREE.Group(); for (const [g, m] of carro()) { const o = new THREE.Mesh(g, mat[m === 'lata' ? m + id : m]); o.castShadow = true; c.add(o); }
    c.position.set(-4.4 * esc, .3, -8.9); c.rotation.y = Math.PI / 2; grupo.add(c); partes.push({ o: c, t: 5.3, dur: .7, modo: 'cresce', y: .3 }); }

  // traço do projeto: linhas douradas antes da obra
  const tracoM = new THREE.LineBasicMaterial({ color: '#ffe2a6', transparent: true }), traco = new THREE.Group();
  for (const [x0, x1, y0, y1, z0, z1] of modelo.traco) { const g = new THREE.BoxGeometry((x1 - x0) * esc, y1 - y0, z1 - z0), l = new THREE.LineSegments(new THREE.EdgesGeometry(g), tracoM); g.dispose(); l.position.set((x0 + x1) / 2 * esc, (y0 + y1) / 2, -(z0 + z1) / 2); traco.add(l); }
  if (!vizinha) grupo.add(traco);
  const quente = (vizinha ? [] : modelo.quente).map(([x, y, z]) => { const p = new THREE.PointLight('#ffc07a', 0, 14, 1.6); p.position.set(x * esc, y, -z); grupo.add(p); return p; });

  const FIM = Math.max(...partes.map((p) => p.t + p.dur)); let t = 0, fim = false;
  const por = () => { for (const p of partes) { const k = Math.min(1, Math.max(0, (t - p.t) / p.dur)), e = 1 - (1 - k) ** 3; p.o.visible = k > 0; if (!p.o.visible) continue;
      if (p.modo === 'sobe') p.o.scale.y = Math.max(.001, e); else if (p.modo === 'desce') p.o.position.y = p.y + (1 - e) * 5; else if (p.modo === 'abre') p.o.scale.x = Math.max(.001, e); else p.o.scale.setScalar(Math.max(.001, e)); }
    pes.mat.opacity = .5 * Math.min(1, Math.max(0, t - 4.8)); sombraPe.visible = t > 4.8; traco.scale.y = Math.max(.001, Math.min(1, t / .8)); tracoM.opacity = Math.max(0, Math.min(1, t * 2) * (1 - Math.max(0, t - 4) / 1.5)); traco.visible = tracoM.opacity > 0; };
  const compactar = () => { // casa pronta: uma malha por material, em vez de centenas de peças
    const lotes = new Map(); for (const { o } of partes) if (o.isMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow + o.receiveShadow; lotes.set(k, [...(lotes.get(k) ?? []), o]); }
    for (const l of lotes.values()) { const o = new THREE.Mesh(juntar(l.map((m) => { m.updateMatrix(); return m.geometry.applyMatrix4(m.matrix); })), l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = l[0].receiveShadow; l.forEach((m) => { m.geometry.dispose(); grupo.remove(m); }); grupo.add(o); } partes.length = 0; };
  if (parado || vizinha) { t = FIM; fim = true; } por(); if (fim && !vizinha) compactar();
  if (vizinha) { // tudo numa malha por material, inclusive carro e porta
    grupo.updateMatrixWorld(true); const lotes = new Map(), velhas = []; grupo.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; velhas.push(o); lotes.set(o.material, [...(lotes.get(o.material) ?? []), o.geometry.applyMatrix4(o.matrixWorld)]); });
    for (const o of velhas) o.parent.remove(o); for (const [m, l] of lotes) { const o = new THREE.Mesh(juntar(l), m); o.castShadow = m !== COMUNS.agua; o.receiveShadow = true; l.forEach((g) => g.dispose()); grupo.add(o); } }
  const aqui = new THREE.Vector3(), [meia, v0, v1] = modelo.area; return { grupo, alto: Math.max(...modelo.traco.map((q) => q[3])), area: { meia: meia * esc, v0, v1 }, olhares: Object.fromEntries(Object.entries(olhares).map(([k, [u, ...r]]) => [k, [u * esc, ...r]])),
    pisavel: (u, d) => { const em = ([a, b, c, e]) => u > a && u < b && d > c && d < e; return anda.some(em) && !para.some(em); }, quadro(dt, olho) { grupo.worldToLocal(aqui.copy(olho)); for (const [g, w] of portas) { const perto = Math.abs(aqui.x - g.position.x - w / 2) < 2.2 && Math.abs(aqui.z - g.position.z) < 4.5; g.rotation.y += ((perto ? 1.45 : 0) - g.rotation.y) * Math.min(1, dt * 5); } mat.agua.normalMap.offset.x += dt * .035; mat.agua.normalMap.offset.y += dt * .02; }, pronta: () => fim, avancar(dt) { t += dt; if (t >= FIM) { t = FIM; fim = true; } por(); if (fim) compactar(); },
    luzes(k) { mat.luz.emissiveIntensity = .9 + k * 1.7; mat.forro.emissiveIntensity = .9 + k * .1; mat.int.emissiveIntensity = .16 + k * .62; mat.agua.emissiveIntensity = .22 + k * .4; mat.janela.emissiveIntensity = k * 1.1; quente.forEach((p) => (p.intensity = 5 + k * 24)); },
    descartar() { grupo.traverse((o) => o.geometry?.dispose()); if (vizinha) return; for (const m of Object.values(feitos)) { for (const k of ['map', 'aoMap', 'normalMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); } tracoM.dispose(); pes.mat.alphaMap.dispose(); pes.mat.dispose(); } };
}
