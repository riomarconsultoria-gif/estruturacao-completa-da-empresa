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
const telha = () => textura(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${16 + al() * 8} 18% ${24 + al() * 9}%)`; g.fillRect(x * 32 + (y % 2 ? 16 : 0), y * 32, 32, 32); if (y % 2 && x === 7) g.fillRect(-16, y * 32, 32, 32); } g.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < 8; y++) g.fillRect(0, y * 32, w, 4); }, 1 / 2.4, 1 / 2.4);
const vazado = (cor, w, h, pintar, p) => { const t = textura(w, h, (g) => { g.fillStyle = cor; pintar(g, w, h); }, 1 / p, 1 / p); return t; };
const cobogo = () => vazado('#e6dccb', 128, 128, (g, w) => { g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(64, 64, 47, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillRect(56, 0, 16, w); g.fillRect(0, 56, w, 16); }, .4);
const ripas = () => vazado('#8a5836', 256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${23 + al() * 5} 42% ${36 + al() * 9}%)`; g.fillRect(i * 32 + 6, 0, 17, h); } }, 1.2);

const agua = () => textura(256, 256, (g, w) => { // fundo de azulejo com a rede de luz do sol na água (2,1 m por repetição)
  const p = Array.from({ length: 44 }, () => [al() * w, al() * w]), im = g.createImageData(w, w), volta = (d) => Math.min(d, w - d);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9; for (const [u, v] of p) { const d = Math.hypot(volta(Math.abs(x - u)), volta(Math.abs(y - v))); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const k = Math.max(0, 1 - (b - a) / 11) ** 2.4 * 15, i = (y * w + x) * 4; im.data.set([44 + k, 158 + k, 172 + k * .8, 255], i); }
  g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 16 + .5, 0); g.lineTo(i * 16 + .5, w); g.moveTo(0, i * 16 + .5); g.lineTo(w, i * 16 + .5); g.stroke(); } }, 1 / 2.1, 1 / 2.1);
const ondas = () => { const N = 128, k = [[1, 2, .9], [3, -1, .5], [-2, 3, .45], [5, 4, .2], [-4, 6, .16]], t = textura(N, N, (g) => { const im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, b = 0; k.forEach(([u, v, h], i) => { const c = Math.cos((u * x + v * y) / N * 6.2832 + i * 1.7) * h; a += c * u; b += c * v; }); im.data.set([128 + a * 16, 128 + b * 16, 255, 255], (y * N + x) * 4); } g.putImageData(im, 0, 0); }, 1 / 3, 1 / 3); t.colorSpace = THREE.NoColorSpace; return t; };
const forro = () => textura(128, 128, (g, w) => { g.fillStyle = '#6b6b6b'; g.fillRect(0, 0, w, w); const r = g.createRadialGradient(64, 64, 4, 64, 64, 40); r.addColorStop(0, '#fff'); r.addColorStop(.14, '#fff'); r.addColorStop(.16, '#a8a8a8'); r.addColorStop(1, 'rgba(107,107,107,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, 1 / 1.5, 1 / 1.5); // teto claro com luminárias embutidas a cada 1,5 m
const clarao = () => textura(8, 128, (g, w, h) => { const v = g.createLinearGradient(0, 0, 0, h); [[0, '#fff0d8'], [.05, '#e0bb88'], [.14, '#8a6a47'], [.55, '#4a3826'], [1, '#1d150e']].forEach((p) => v.addColorStop(...p)); g.fillStyle = v; g.fillRect(0, 0, w, h); }, 1, 1); // janela acesa: teto claro em cima, quarto na penumbra embaixo
const tapete = () => textura(256, 256, (g, w) => { g.fillStyle = '#cbbfa9'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 2) { g.fillStyle = `rgba(${y % 4 ? '120,100,78' : '255,250,240'},.16)`; g.fillRect(0, y, w, 1); } g.strokeStyle = '#8d7358'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, w - 20); }, 1, 1);
const quadro = () => textura(256, 192, (g, w, h) => { g.fillStyle = '#e8dcc7'; g.fillRect(0, 0, w, h); for (const [c, x, y, r] of [['#b8623c', 96, 104, 52], ['#2f4a3f', 168, 132, 44], ['#d9a45b', 150, 62, 26]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.lineTo(x + r, h); g.lineTo(x - r, h); g.fill(); } }, 1, 1);
/** Vidro: de frente quase some; de lado espelha a rua (Fresnel). A imagem refletida é posta por vivo.js em userData.espelho. */
export const vidro = (de = .1) => { const m = new THREE.MeshStandardMaterial({ color: '#f2f6f5', roughness: .03, metalness: 1, transparent: true, opacity: de, depthWrite: false }); m.userData.espelho = true;
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = opacity + (.92 - opacity) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.2);\n#include <opaque_fragment>'); }; return m; };
export const penumbra = (c = 120) => { const t = new THREE.DataTexture(new Uint8Array([c, c, c, 255]), 1, 1); t.needsUpdate = true; return t; }; // dentro de casa chega menos luz do céu
/** Bloco de móvel em metros; z cresce para dentro do lote. r arredonda as quinas (almofadas). */
const cubo = (x0, x1, y0, y1, z0, z1, r = 0) => { const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = r ? new THREE.BoxGeometry(1, 1, 1, 3, 3, 3) : new THREE.BoxGeometry(w, h, d);
  if (r) { const p = g.attributes.position, nn = g.attributes.normal, s = Math.sign, m = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); m.set(a - s(a) / 6, b - s(b) / 6, c - s(c) / 6).normalize(); p.setXYZ(i, s(a) * (w / 2 - r) + m.x * r, s(b) * (h / 2 - r) + m.y * r, s(c) * (d / 2 - r) + m.z * r); nn.setXYZ(i, m.x, m.y, m.z); } }
  return g.translate((x0 + x1) / 2, (y0 + y1) / 2, -(z0 + z1) / 2); };

const METRO = new Set(['mad', 'deck', 'agua', 'forro', 'assoalho', 'pedra', 'conc', 'telha', 'cobogo', 'ripado', 'madE', 'corten']); // texturas em escala real; as outras esticam na peça

// ---------- os modelos ----------
const sobrado = { fundo: [22, 29], sala: [1.2, 8.8, 13, -4], area: [7.8, 5, 29], traco: [[-7.5, 7.5, .02, .3, 5, 22], [-7.8, 7.8, .3, 3.5, 5.4, 19.5], [-7.8, 4.5, 3.5, 6.9, 5, 15.2]], quente: [[3, 2.5, 10.5], [-3, 5.8, 9.5], [-4.4, 2.6, 8]], montar({ caixa, moita, sala, fundos, vidraca, vao, jantar, comodo, porta }) {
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
  caixa(-7.2, 7.4, 3.14, 3.2, 5.8, 16.95, 'forro', 3.4, 'abre'); caixa(-7.4, 4.1, 6.54, 6.6, 6.7, 14.6, 'forro', 4, 'abre'); sala(4.7, 11);
  caixa(3.2, 5, 1.45, 2.7, 14.14, 14.2, 'quadro', 4.6);
  for (const x of [-7.4, -4.4, -2.3, 3.5]) for (let i = 0; i < 5; i++) caixa(x + i * .13, x + .1 + i * .13, 3.56, 6.5, 6.75 + (i % 2) * .06, 6.82 + (i % 2) * .06, 'tecido', 4.2, 'desce', .5); // cortinas
  caixa(-6.2, -3.6, 3.56, 4.1, 10.6, 13, 'tecido', 4.5); caixa(-6.4, -3.4, 3.56, 5, 13, 13.12, 'mad', 4.5);
  // fundos e laterais: sala de jantar aberta para a piscina, janelas dos quartos e terraço com guarda-corpo
  vidraca(-1.25, 7.2, .3, 3.2, 17, 3.7, 5, 1); caixa(7.16, 7.2, .3, 3.2, 14.4, 17, 'vidro', 3.9, 'abre'); jantar(3, 15.7); vao(-6.6, -2.6, .5, 2.9, 17, 17.05); vao(-7.55, -7.5, 1.9, 2.8, 14.6, 16.4);
  vao(4.5, 4.55, 3.56, 6, 7.4, 10.6); caixa(-7.8, 4.5, 3.5, 6.6, 15, 15.05, 'branco', 3); vao(-6.8, -2.6, 3.7, 6.2, 15.05, 15.1); vao(0, 3, 4.4, 6.2, 15.05, 15.1); vao(-7.85, -7.8, 4.6, 5.9, 7.4, 8.8); vao(-7.85, -7.8, 4.6, 5.9, 11, 12.8);
  for (const [a, b, c, d] of [[7.44, 7.48, 5.72, 19.2], [4.5, 7.48, 5.72, 5.76], [4.7, 7.48, 19.16, 19.2]]) { caixa(a, b, 3.55, 4.55, c, d, 'vidro', 4.3, 'abre'); caixa(a, b, 4.55, 4.6, c, d, 'preto', 4.3, 'abre'); }
  fundos(22, 29, [-7.3, 7.1], 19.1);
  for (let i = 0; i < 6; i++) moita(2.7 + i * .85, 5.9 + (i % 2) * .5, .55, .55 + al() * .5, 5 + i * .07);
  for (let i = 0; i < 4; i++) moita(7, 7 + i * 3.4, .5, .9, 5.2 + i * .06, 3.55);
} };

const terrea = { fundo: [21, 29.6], sala: [2.1, 8.3, 12, -2], area: [8, 4, 29.6], traco: [[-7.5, 7.5, .02, .3, 5, 21], [-8, 1.1, .3, 3.3, 4, 21], [.6, 8, .3, 4.75, 4.4, 21.4]], quente: [[4.2, 3.4, 10], [-.4, 2.6, 7.4], [-4.6, 2.6, 8]], montar({ caixa, painel, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta }) {
  caixa(-7.5, 7.5, 0, .3, 5, 21, 'piso', .5);
  // ala baixa: garagem e entrada sob uma laje comprida, forrada de madeira
  caixa(-7.5, -7.2, .3, 2.94, 5.2, 20.8, 'pedra', 1.1); caixa(-7.2, -1.6, .3, 2.94, 12, 12.2, 'mad', 1.4); caixa(-1.6, -1.3, .3, 2.94, 6.2, 20.8, 'pedra', 1.2);
  caixa(-1.3, 1.1, .3, 2.94, 9, 9.15, 'int', 1.6); caixa(-.3, 1, .3, 2.9, 8.9, 9.02, 'mad', 2.2); caixa(.88, .93, .9, 2.3, 8.83, 8.9, 'preto', 2.6);
  caixa(-7.9, 1.05, 2.94, 3, 4.1, 20.9, 'mad', 2.1, 'desce'); caixa(-8, 1.1, 3, 3.32, 4, 21, 'branco', 2.3, 'desce', .9); caixa(-7.6, .6, 3.32, 3.36, 4.4, 20.6, 'brita', 3.4, 'abre');
  for (const x of [-5.6, -3.2, -.4]) caixa(x, x + .5, 2.925, 2.94, 6.6, 7.1, 'luz', 3.2, 'abre');
  // ala alta: sala com pé-direito maior, vidro inteiro e cobogó
  caixa(1.1, 1.38, .3, 4.36, 5.2, 20.8, 'branco', 1.3); caixa(7.22, 7.5, .3, 4.36, 5.2, 20.8, 'branco', 1.3); caixa(3.2, 7.22, .3, 4.36, 14.6, 14.8, 'int', 1.6); caixa(3.6, 6.8, .3, 4.3, 14.8, 14.84, 'mad', 1.8); caixa(1.38, 1.4, .3, 4.36, 7.45, 17.55, 'int', 1.6); caixa(7.2, 7.22, .3, 4.36, 7.45, 17.55, 'int', 1.6); caixa(3.9, 5.7, 1.45, 2.7, 14.54, 14.6, 'quadro', 4.6); caixa(1.38, 7.22, .3, .31, 7.45, 17.55, 'assoalho', 1.6, 'abre'); comodo(1.6, 7, 7.7, 14.4); comodo(1.6, 3, 14.3, 15.1); comodo(1.6, 7, 15, 17.4);
  caixa(.7, 7.9, 4.36, 4.42, 4.5, 21.3, 'mad', 2.9, 'desce'); caixa(.6, 8, 4.42, 4.78, 4.4, 21.4, 'branco', 3.1, 'desce', .9); caixa(1.1, 7.5, 4.78, 4.82, 4.9, 20.9, 'brita', 4, 'abre');
  caixa(1.38, 7.22, .3, 4.36, 7.4, 7.44, 'vidro', 3.6, 'abre'); for (const x of [1.38, 2.83, 4.28, 5.73, 7.16]) caixa(x, x + .06, .3, 4.36, 7.36, 7.47, 'preto', 3.5); caixa(1.38, 7.22, 3, 3.06, 7.36, 7.47, 'preto', 3.6, 'abre');
  painel(5.05, 7.22, .3, 4.36, 5.7, 'cobogo', 3.9); caixa(4.97, 5.05, .3, 4.36, 5.62, 5.8, 'branco', 3.7);
  caixa(1.5, 7.1, 4.3, 4.36, 8, 17.5, 'forro', 3.4, 'abre'); sala(4.9, 10.4);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) caixa(1.7 + i * 1.4, 3 + i * 1.4, 4.92, 4.97, 9 + j * 2.6, 11.4 + j * 2.6, 'solar', 4.7 + i * .1, 'abre', .5).rotation.x = -.1;
  // espelho d'água junto do caminho e jardim
  caixa(2.2, 6.9, 0, .28, 2.5, 4.2, 'pedra', 4.4); caixa(2.32, 6.78, .28, .3, 2.62, 4.08, 'agua', 4.9, 'abre', 1);
  arvoreta(5.9, 5, 3.1, 4.8); for (let i = 0; i < 5; i++) moita(2.3 + i * .55, 4.75, .42, .5 + al() * .3, 5 + i * .07);
  vidraca(1.38, 7.22, .3, 4.36, 17.6, 3.7, 4, 0); caixa(1.38, 7.22, 3, 3.06, 17.56, 17.68, 'preto', 3.8, 'abre'); vidraca(-1.3, 1.1, .3, 2.94, 17.6, 3.7, 2); vidraca(-7.2, -1.6, .3, 2.94, 17.6, 3.7, 4); jantar(4.8, 16.2, 4.3);
  vao(7.5, 7.55, .6, 3.8, 9.5, 10.3); vao(7.5, 7.55, .6, 3.8, 11.3, 12.1); vao(7.5, 7.55, .5, 3, 15.2, 17.2); vao(-7.55, -7.5, 1.8, 2.5, 13.6, 16.6);
  fundos(21, 29.6, [], 0);
} };

const chale = { fundo: [20, 29.4], sala: [.7, 7.5, 12, -2], area: [8.1, 3.6, 29.4], traco: [[-7.5, 7.5, .02, .3, 5.4, 20], [-7.5, -1.7, .3, 3, 6.4, 18], [-.7, 7.5, .3, 5.3, 5.6, 19]], quente: [[3.4, 2.4, 10], [3.4, 5.6, 9.5], [-4.6, 2.6, 8.4]], montar({ caixa, agua2, empena, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta }) {
  caixa(-7.5, 7.5, 0, .3, 5.4, 20, 'piso', .5);
  // garagem
  caixa(-7.5, -7.22, .3, 3, 6.4, 18, 'branco', 1.1); caixa(-1.98, -1.7, .3, 3, 6.4, 18, 'branco', 1.2); caixa(-7.22, -1.98, .3, 3, 12, 12.2, 'mad', 1.4);
  empena([[-7.5, 3], [-1.7, 3], [-4.6, 4.72]], 6.4, 6.6, 'madE', 2); caixa(-7.22, -1.98, 2.94, 3, 6.6, 12, 'mad', 2, 'desce'); caixa(-4.9, -4.3, 2.925, 2.94, 8, 8.6, 'luz', 3.2, 'abre');
  agua2(-4.6, 3.4, 4.86, .593, 5.7, 18.6, 2.5);
  // entrada entre os dois telhados
  caixa(-1.7, -.7, .3, 2.95, 8, 8.15, 'int', 1.6); caixa(-1.95, -.45, 2.95, 3.12, 5.6, 17, 'preto', 2.4, 'desce');
  // corpo principal: dois andares, empena toda de vidro
  caixa(-.7, -.42, .3, 5.3, 5.6, 19, 'branco', 1.3); caixa(7.22, 7.5, .3, 5.3, 5.6, 19, 'branco', 1.3); caixa(1.9, 7.22, .3, 2.95, 14, 14.2, 'int', 1.7); caixa(-.42, 7.22, 2.95, 5.3, 14, 14.2, 'int', 1.7); caixa(2.6, 6.4, .3, 2.9, 14.2, 14.24, 'mad', 1.8); caixa(-.42, -.4, .3, 2.92, 6.7, 16.35, 'int', 1.7); caixa(7.2, 7.22, .3, 2.92, 6.7, 16.35, 'int', 1.7); caixa(3.4, 5.2, 1.35, 2.6, 13.94, 14, 'quadro', 4.6); caixa(-.42, 7.22, .3, .31, 6.7, 16.35, 'assoalho', 1.6, 'abre'); comodo(-.2, 7, 6.9, 13.8); comodo(-.2, 1.7, 13.7, 14.5); comodo(-.2, 7, 14.4, 16.2); empena([[-.42, 5.3], [7.22, 5.3], [3.4, 7.62]], 14, 14.2, 'int', 2.2);
  caixa(-.42, 7.22, 2.95, 3.2, 6.72, 14, 'branco', 2.1, 'desce'); caixa(-.35, 7.15, 2.92, 2.95, 7, 16.3, 'forro', 3.4, 'abre');
  porta(.1, 1.5, 2.9, 6.5, 6.62, 2.6, .9);
  caixa(1.56, 7.22, .3, 2.95, 6.6, 6.64, 'vidro', 3.7, 'abre'); caixa(-.42, 7.22, 3.2, 5.3, 6.6, 6.64, 'vidro', 3.8, 'abre'); empena([[-.42, 5.3], [7.22, 5.3], [3.4, 7.62]], 6.6, 6.64, 'vidro', 3.9);
  for (const [x, y] of [[-.42, 5.3], [1.5, 6.4], [3.37, 7.55], [5.24, 6.4], [7.16, 5.3]]) caixa(x, x + .07, x < 1 ? 2.95 : .3, y, 6.55, 6.68, 'preto', 3.5); for (const y of [2.95, 5.27]) caixa(-.42, 7.22, y, y + (y < 3 ? .25 : .07), 6.55, 6.68, y < 3 ? 'madE' : 'preto', 3.6, 'abre');
  caixa(-.35, 7.15, 3.95, 4, 6.5, 6.56, 'preto', 4, 'abre'); agua2(3.4, 4.65, 7.82, .607, 5, 19.6, 2.9);
  caixa(7.5, 8.05, 0, 8.5, 11, 12.5, 'pedra', 1.8); caixa(7.42, 8.13, 8.5, 8.62, 10.92, 12.58, 'preto', 2.8, 'desce');
  sala(4.3, 10); caixa(1.6, 4.4, 3.2, 3.75, 10.4, 12.6, 'tecido', 4.5); caixa(1.4, 4.6, 3.2, 4.5, 12.6, 12.72, 'mad', 4.5);
  // varanda da frente
  caixa(2.2, 7.4, .02, .28, 3.7, 5.4, 'deck', 4.2, 'abre'); for (const x of [3.1, 5.4]) { caixa(x, x + .75, .28, .62, 4.2, 4.95, 'tecido', 4.9); caixa(x, x + .75, .62, 1.05, 4.83, 4.95, 'tecido', 4.9); } caixa(4.4, 4.85, .28, .7, 4.4, 4.85, 'mad', 5);
  arvoreta(-1.2, 4.4, 2.7, 4.8); for (let i = 0; i < 7; i++) moita(2.3 + i * .8, 3.25, .42, .45 + al() * .35, 5 + i * .06); for (let i = 0; i < 3; i++) moita(-1.6 + i * .5, 5.2, .4, .5, 5 + i * .06);
  // fundos: a mesma empena de vidro voltada para a piscina
  caixa(-.42, 7.22, 2.95, 3.2, 14.2, 16.6, 'branco', 2.1, 'desce'); vidraca(-.42, 7.22, .3, 2.95, 16.4, 3.7, 4, 0); vidraca(-.42, 7.22, 3.2, 5.3, 16.4, 3.8, 4); empena([[-.42, 5.3], [7.22, 5.3], [3.4, 7.62]], 16.4, 16.44, 'vidro', 3.9); caixa(3.37, 3.44, 5.3, 7.55, 16.36, 16.48, 'preto', 3.9); caixa(-.42, 7.22, 5.27, 5.34, 16.36, 16.48, 'preto', 3.9, 'abre');
  caixa(-7.22, -1.98, 2.94, 3, 12.2, 17.8, 'mad', 2, 'desce'); empena([[-7.5, 3], [-1.7, 3], [-4.6, 4.72]], 17.6, 17.8, 'madE', 2); vidraca(-7.22, -1.98, .3, 2.94, 16.4, 3.7, 3); vidraca(-1.7, -.7, .3, 2.95, 16.4, 3.7, 1); jantar(4.4, 15.3, 2.92);
  vao(7.5, 7.55, .9, 2.6, 7.6, 10); vao(7.5, 7.55, 3.9, 5, 7.6, 10); vao(7.5, 7.55, .9, 2.6, 13.5, 15.8); vao(7.5, 7.55, 3.9, 5, 13.5, 15.8); vao(-7.55, -7.5, 1.4, 2.5, 13.2, 15.6);
  fundos(20, 29.4, [], 0);
} };

const concreto = { fundo: [21, 29.2], sala: [.7, 9.6, 14, -4], area: [7.9, 4.2, 29.2], traco: [[-7.5, 7.5, .02, .3, 6, 21], [-7.9, 7.9, 3.2, 6.9, 4.2, 17.5]], quente: [[4, 2.5, 10.5], [-3, 5.6, 8.5], [-4.4, 2.6, 8], [4.5, 5.6, 8.5]], montar({ caixa, painel, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta }) {
  caixa(-7.5, 7.5, 0, .3, 5.6, 21, 'piso', .5);
  // térreo recuado
  caixa(-7.5, -7.2, .3, 3.2, 6, 17, 'pedra', 1.1); painel(-7.2, -1.6, .3, 3.2, 12, 'ripado', 1.5); caixa(-7.2, -1.6, .3, 3.2, 12.3, 12.4, 'preto', 1.4); caixa(-1.6, -1.36, .02, 3.2, 3.4, 17, 'corten', 1.2);
  caixa(-1.36, -.1, .3, 3.2, 9, 9.15, 'int', 1.6); caixa(1.4, 1.5, .3, 3.2, 9, 9.15, 'int', 1.6); caixa(-.1, 1.4, 3.1, 3.2, 9, 9.15, 'int', 1.6); porta(-.1, 1.4, 3.1, 8.9, 9.02, 2.2, .9);
  caixa(2, 7.2, .3, 3.2, 14, 14.2, 'int', 1.6); caixa(2.6, 6.6, .3, 3.14, 14.2, 14.24, 'mad', 1.8); caixa(3.4, 5.2, 1.45, 2.7, 13.94, 14, 'quadro', 4.6); caixa(-1.36, 7.2, .3, .31, 9.15, 15.95, 'assoalho', 1.6, 'abre'); comodo(-1.1, 7, 9.4, 13.8); comodo(-1.1, 1.8, 13.7, 14.5); comodo(-1.1, 7, 14.4, 15.85); caixa(7.2, 7.5, .3, 3.2, 8.6, 17, 'conc', 1.5); caixa(1.5, 7.2, .3, 3.2, 8.6, 8.64, 'vidro', 3.7, 'abre'); for (const x of [1.5, 3.4, 5.3, 7.14]) caixa(x, x + .06, .3, 3.2, 8.55, 8.68, 'preto', 3.6);
  caixa(-7.1, 7.1, 3.17, 3.2, 6, 15.95, 'forro', 3.4, 'abre'); for (const z of [4.9, 11]) caixa(7.1, 7.24, .3, 3.2, z, z + .14, 'preto', 1.9); sala(4.75, 11.3);
  // caixa de concreto em balanço
  caixa(-7.9, 7.9, 3.2, 3.55, 4.2, 17.5, 'conc', 2.2, 'desce', .9); caixa(-7.9, -7.55, 3.55, 6.55, 4.2, 17.5, 'conc', 2.8); caixa(7.55, 7.9, 3.55, 6.55, 4.2, 17.5, 'conc', 2.8); caixa(-7.9, 7.9, 6.55, 6.95, 4.2, 17.5, 'conc', 3.5, 'desce', .9);
  caixa(-2.7, .6, 3.55, 6.55, 4.35, 4.62, 'conc', 3); caixa(-7.55, 7.55, 3.55, 6.55, 13.6, 13.8, 'int', 2.9); caixa(-1.2, -1, 3.55, 6.55, 5.7, 13.6, 'int', 3); caixa(-7.55, 7.55, 3.55, 3.6, 4.7, 13.6, 'mad', 2.9);
  caixa(-7.55, 7.55, 3.6, 6.55, 5.6, 5.64, 'vidro', 3.9, 'abre'); for (const x of [-7.55, -5.1, -2.75, .6, 2.9, 5.2, 7.49]) caixa(x, x + .06, 3.6, 6.55, 5.56, 5.68, 'preto', 3.8);
  painel(-7.55, -5, 3.55, 6.55, 4.62, 'ripado', 4.2); painel(4.9, 7.55, 3.55, 6.55, 4.62, 'ripado', 4.4); caixa(-5, -2.7, 3.55, 4.6, 4.5, 4.53, 'vidro', 4.3, 'abre'); caixa(.6, 4.9, 3.55, 4.6, 4.5, 4.53, 'vidro', 4.3, 'abre'); caixa(-5, -2.7, 4.6, 4.65, 4.48, 4.55, 'preto', 4.3, 'abre'); caixa(.6, 4.9, 4.6, 4.65, 4.48, 4.55, 'preto', 4.3, 'abre');
  caixa(-7.4, 7.4, 6.49, 6.55, 6, 13.4, 'forro', 4, 'abre'); caixa(-6.4, -3.6, 3.6, 4.15, 9.6, 12, 'tecido', 4.5); caixa(-6.6, -3.4, 3.6, 5.1, 12, 12.12, 'mad', 4.5); caixa(2.4, 5.2, 3.6, 4.15, 9.6, 12, 'tecido', 4.5); for (const x of [-2.3, .8]) for (let i = 0; i < 5; i++) caixa(x + i * .13, x + .1 + i * .13, 3.6, 6.5, 5.85, 5.92, 'tecido', 4.3, 'desce', .5);
  // cobertura com jardim e solar
  caixa(-7.5, 7.5, 6.95, 6.98, 4.6, 17.1, 'brita', 4.2, 'abre'); for (let i = 0; i < 5; i++) caixa(-6 + i * 1.75, -4.35 + i * 1.75, 7.1, 7.15, 10, 12.4, 'solar', 4.9 + i * .1, 'abre', .5).rotation.x = -.1; for (let i = 0; i < 6; i++) moita(1.4 + i * 1.05, 5, .5, .55, 5 + i * .05, 6.9);
  // jardim da frente
  arvoreta(6.6, 2, 2.5, 4.8); for (let i = 0; i < 7; i++) moita(2.5 + i * .75, 6.6 + (i % 2) * .5, .5, .55 + al() * .5, 5 + i * .07); for (let i = 0; i < 4; i++) moita(2.6 + i * .5, 3.5 + (i % 2) * .4, .4, .4, 5 + i * .07);
  vidraca(-1.36, 7.2, .3, 3.2, 16, 3.7, 5, 1); vidraca(-7.2, -1.6, .3, 3.2, 16, 3.7, 3); jantar(4.2, 15.1); vidraca(-7.55, 7.55, 3.55, 6.55, 15.6, 3.9, 7); caixa(-7.55, 7.55, 3.55, 4.55, 17.3, 17.33, 'vidro', 4.3, 'abre'); caixa(-7.55, 7.55, 4.55, 4.6, 17.28, 17.35, 'preto', 4.3, 'abre');
  vao(7.5, 7.55, .9, 2.6, 10, 12.8); vao(-7.55, -7.5, 1.9, 2.7, 13.4, 15.6); for (const x of [-7.95, 7.9]) { vao(x, x + .05, 4.4, 5.9, 7, 9.4); vao(x, x + .05, 4.4, 5.9, 11.2, 12.8); }
  fundos(21, 29.2, [-7.3, 7.1], 17.1);
} };
const MODELOS = { sobrado, terrea, chale, concreto }; // os botões ficam no index.html (data-modelo)

/** Quanto a casa de 15 m estica para caber no lote. */
export const esticar = (largLote) => Math.min(1.3, Math.max(.92, (largLote - 4) / 15));
/** calcada: largura da calçada (m), para a rampa da garagem chegar até a guia. */
export function criarCasa(id, largLote, calcada, folha, parado) {
  const modelo = MODELOS[id], grupo = new THREE.Group(), esc = esticar(largLote), S = (o) => new THREE.MeshStandardMaterial(o); n = 11;
  const FAZ = {
    branco: () => S({ color: '#f3efe7', roughness: .82 }), concreto: () => S({ color: '#b9b3a9', roughness: .9 }), piso: () => S({ color: '#cfc8bb', roughness: .75 }),
    mad: () => S({ map: madeira(.4, .7), roughness: .6 }), madE: () => S({ map: madeira(.4, .7), roughness: .65 }), deck: () => S({ map: madeira(.4, .9), roughness: .7 }), assoalho: () => S({ map: madeira(.35, .8, 24), roughness: .7, aoMap: penumbra(150) }), forro: () => S({ color: '#f7f2ea', roughness: .9, emissive: '#ffe3c2', emissiveMap: forro(), emissiveIntensity: .9, aoMap: penumbra(210) }),
    sofa: () => S({ color: '#d8cfbf', roughness: 1, aoMap: penumbra(150) }), almofada: () => S({ color: '#a8623f', roughness: 1, aoMap: penumbra(150) }), tapete: () => S({ map: tapete(), roughness: 1, aoMap: penumbra() }), quadro: () => S({ map: quadro(), roughness: .9, aoMap: penumbra() }), vidroF: () => vidro(.06), pedra: () => S({ map: pedra(1 / 2.4, 1 / 2.4), roughness: .95 }),
    conc: () => S({ map: tabuas(), roughness: .92 }), telha: () => S({ map: telha(), roughness: .85 }), corten: () => S({ color: '#8d4a2b', roughness: .85, metalness: .25 }),
    cobogo: () => S({ map: cobogo(), alphaTest: .5, side: THREE.DoubleSide, roughness: .9 }), ripado: () => S({ map: ripas(), alphaTest: .5, side: THREE.DoubleSide, roughness: .7 }),
    preto: () => S({ color: '#26221f', roughness: .45, metalness: .5 }), vidro: () => vidro(.13),
    agua: () => { const m = agua(); return S({ map: m, normalMap: ondas(), normalScale: new THREE.Vector2(.35, .35), roughness: .05, emissive: '#2f9fae', emissiveMap: m, emissiveIntensity: .25 }); }, azul: () => S({ color: '#7cc4c9', roughness: .5 }),
    janela: () => S({ color: '#8d9fa6', roughness: .12, metalness: .35, emissive: '#fff', emissiveMap: clarao(), emissiveIntensity: 0 }), luz: () => S({ color: '#fff3dc', emissive: '#ffc98a', emissiveIntensity: .9 }), int: () => S({ color: '#e9dcc6', roughness: .9, emissive: '#ffb469', emissiveIntensity: .16 }), tecido: () => S({ color: '#d9d0c1', roughness: 1 }), brita: () => S({ color: '#a39c8f', roughness: 1 }), solar: () => S({ color: '#16202e', roughness: .18, metalness: .7 }), tom: () => S({ color: '#8a5f42', roughness: .9 }),
    verde: () => S({ map: folha(), alphaTest: .45, side: THREE.DoubleSide, roughness: .9, color: '#5f8440' }) }, feitos = {}, mat = new Proxy(feitos, { get: (o, k) => (o[k] ??= FAZ[k]()) });
  const partes = [], guardar = (o, m, t, dur, modo) => { o.castShadow = !m.startsWith('vidro') && m !== 'agua'; o.receiveShadow = !m.startsWith('vidro'); grupo.add(o); partes.push({ o, t, dur, modo, y: o.position.y }); return o; };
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
  const moita = (x, z, r, h, t, y0 = .05) => { const geo = [], g = new THREE.PlaneGeometry(.55, .55), k = Math.round(60 * r * r + 40), pos = [], nor = [], uv = [], idx = [], m = new THREE.Matrix4(), vv = new THREE.Vector3();
    for (let i = 0; i < k; i++) { const d = new THREE.Vector3(al() - .5, al() * .8, al() - .5).normalize(), p = new THREE.Vector3(d.x * r, d.y * h, d.z * r).multiplyScalar(.6 + al() * .4); m.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(al() * 6, al() * 6, al() * 6)), new THREE.Vector3(1, 1, 1));
      for (let j = 0; j < 4; j++) { vv.fromBufferAttribute(g.attributes.position, j).applyMatrix4(m); pos.push(vv.x, vv.y, vv.z); nor.push(d.x, d.y + .4, d.z); uv.push(g.attributes.uv.getX(j), g.attributes.uv.getY(j)); } idx.push(...[0, 2, 1, 2, 3, 1].map((q) => q + i * 4)); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(idx); g.dispose();
    const o = new THREE.Mesh(b, mat.verde); o.position.set(x * esc, y0, -z); o.castShadow = o.receiveShadow = true; grupo.add(o); partes.push({ o, t, dur: .7, modo: 'cresce', y: .05 }); };
  const portas = [], porta = (x0, x1, y1, z0, z1, t, alca) => { const w = (x1 - x0) * esc, h = y1 - .3, d = z1 - z0, g = new THREE.Group(), f = cubo(0, w, 0, h, -d / 2, d / 2), uv = f.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < 8 ? d : w), uv.getY(i) * (i < 8 || i > 15 ? h : d));
    for (const [q, m] of [[f, 'mad'], [cubo(w - .13, w - .08, alca - .3, alca + 1.1, -d / 2 - .07, -d / 2), 'preto']]) { const o = new THREE.Mesh(q, mat[m]); o.castShadow = o.receiveShadow = true; g.add(o); } g.position.set(x0 * esc, .3, -(z0 + z1) / 2); portas.push([g, w]); guardar(g, 'mad', t, .8, 'sobe'); }; // abre para dentro quando alguém chega perto
  const arvoreta = (x, z, h, t) => { caixa(x - .05, x + .05, 0, h, z - .05, z + .05, 'tom', t); moita(x, z, 1.4, 1.15, t + .4, h - .1); };
  const anda = [], para = [], comodo = (u0, u1, d0, d1) => anda.push([u0 * esc, u1 * esc, d0, d1]), estorva = (x, z, u0, u1, d0, d1) => para.push([x * esc + u0, x * esc + u1, z + d0, z + d1]); // por onde se caminha dentro de casa e no quintal
  const movel = (x, z, m, t, pecas, y0 = .3) => { const o = new THREE.Mesh(juntar(pecas), mat[m]); { o.geometry.computeBoundingBox(); const { min: a, max: b } = o.geometry.boundingBox; if (a.y < .12 && b.y > .1) pe(x * esc + a.x + .06, x * esc + b.x - .06, z - b.z + .06, z - a.z - .06, y0 + .02, .22, true); } pecas.forEach((g) => g.dispose()); o.position.set(x * esc, y0, -z); return guardar(o, m, t, .6, 'cresce'); };
  const rolo = (x, z, y0, y1, r0, r1 = r0, k = 14) => new THREE.CylinderGeometry(r1, r0, y1 - y0, k).translate(x, (y0 + y1) / 2, -z);
  const sala = (x, z) => { const tres = [-.86, 0, .86]; estorva(x, z, -2.25, 2, .9, 2.1); estorva(x, z, -.75, .75, -.75, .2);
    movel(x, z, 'tapete', 4.4, [cubo(-1.9, 1.9, 0, .015, -1.3, 1.5)]);
    movel(x, z, 'sofa', 4.4, [cubo(-1.5, 1.5, .03, .4, 1, 1.95, .05), cubo(-1.52, -1.27, .03, .64, .98, 1.97, .06), cubo(1.27, 1.52, .03, .64, .98, 1.97, .06), ...tres.flatMap((i) => [cubo(i * .98 - .42, i * .98 + .42, .36, .55, .96, 1.72, .07), cubo(i * .98 - .42, i * .98 + .42, .5, .92, 1.6, 1.9, .09)])]);
    movel(x, z, 'almofada', 4.5, [cubo(-1.18, -.76, .56, .92, 1.42, 1.58, .07), cubo(.8, 1.2, .56, .9, 1.44, 1.6, .07)]);
    movel(x, z, 'mad', 4.5, [cubo(-.65, .65, .3, .35, -.65, .1), cubo(-.3, -.02, .35, .38, -.45, -.25)]); movel(x, z, 'preto', 4.5, [...[-.58, .55].flatMap((a) => [cubo(a, a + .03, 0, .3, -.6, -.57), cubo(a, a + .03, 0, .3, .02, .05)]), rolo(1.8, 1.7, 0, .03, .14), rolo(1.8, 1.7, 0, 1.5, .012)]);
    movel(x, z, 'almofada', 4.6, [rolo(-1.95, 1.6, 0, .42, .15, .21)]); moita(x - 1.95 / esc, z + 1.6, .38, .75, 4.8, .8);
    movel(x, z, 'luz', 4.6, [rolo(1.8, 1.7, 1.42, 1.68, .19, .13), rolo(.25, -.25, .35, .45, .04)]); };
  const vidraca = (x0, x1, y0, y1, z, t, k, porta = -1) => { const xs = (i) => x0 + (x1 - x0 - .06) * i / k, folhas = porta < 0 ? [[0, k]] : [[0, porta], [porta + 1, k]]; // porta: folha de correr aberta, recolhida atrás da vizinha
    for (const [a, b] of folhas) if (b > a) caixa(xs(a), xs(b) + (b === k ? .06 : 0), y0, y1, z, z + .04, 'vidroF', t + .1, 'abre'); for (let i = 0; i <= k; i++) caixa(xs(i), xs(i) + .06, y0, y1, z - .04, z + .08, 'preto', t);
    if (porta >= 0) { const a = xs(porta + 1); caixa(a, xs(porta + 2), y0, y1, z - .12, z - .08, 'vidroF', t + .1, 'abre'); caixa(a + .06, a + .11, y0, y1, z - .13, z - .07, 'preto', t); comodo(xs(porta) + .3, a - .25, z - 1, z + 1); } };
  const vao = (x0, x1, y0, y1, z0, z1, t = 3.7) => { const lado = x1 - x0 < z1 - z0, a = lado ? .02 : -.07, b = lado ? -.07 : .02; caixa(x0, x1, y0, y1, z0, z1, 'preto', t, 'abre'); caixa(x0 - a, x1 + a, y0 + .07, y1 - .07, z0 - b, z1 + b, 'janela', t + .1, 'abre'); if (!lado && x1 - x0 > 2) caixa((x0 + x1) / 2 - .03, (x0 + x1) / 2 + .03, y0, y1, z0, z1 + .04, 'preto', t, 'abre'); }; // janela aplicada na parede
  const jantar = (x, z, teto = 3.14) => { const lugares = [-.74, 0, .74].flatMap((i) => [[i, -1], [i, 1]]); estorva(x, z, -1.25, 1.25, -1.05, 1.05);
    movel(x, z, 'mad', 4.5, [cubo(-1.1, 1.1, .7, .75, -.45, .45)]); movel(x, z, 'sofa', 4.6, lugares.flatMap(([i, s]) => [cubo(i - .23, i + .23, .4, .48, s * .7 - .22, s * .7 + .22, .035), cubo(i - .23, i + .23, .5, .84, s * .92 - .035, s * .92 + .035, .03)]));
    movel(x, z, 'preto', 4.5, [cubo(-.55, .55, 0, .7, -.05, .05), ...lugares.flatMap(([i, s]) => [-.19, .17].flatMap((a) => [-.19, .17].map((b) => cubo(i + a, i + a + .02, 0, .42, s * .7 + b, s * .7 + b + .02)))), ...[-.6, 0, .6].flatMap((i) => [rolo(i, 0, 1.6, 1.8, .15, .05), rolo(i, 0, 1.8, teto - .3, .006, .006, 5)])]);
    movel(x, z, 'luz', 4.7, [-.6, 0, .6].map((i) => rolo(i, 0, 1.585, 1.6, .12))); movel(x, z, 'almofada', 4.7, [rolo(0, 0, .75, .82, .1, .17)]); };
  const fundos = (z0, z1, colunas, zc) => { const p = z0 + 1.6; // deck, piscina, espreguiçadeiras e cerca viva
    caixa(-7.2, 7.2, .02, .3, z0, z1, 'deck', 4.3, 'abre'); caixa(-4.2, 5.2, .3, .34, p, p + 4, 'azul', 4.8, 'abre'); caixa(-4, 5, .3, .36, p + .2, p + 3.8, 'agua', 5.1, 'abre', 1);
    for (const x of [-6.25, -4.95]) { movel(x, p + .4, 'mad', 5.2, [cubo(-.35, .35, .2, .26, 0, 1.9), ...[-.33, .27].flatMap((a) => [.1, 1.7].map((b) => cubo(a, a + .06, 0, .2, b, b + .06)))]); movel(x, p + .4, 'tecido', 5.2, [cubo(-.33, .33, .26, .37, .02, 1.2, .05), cubo(-.33, .33, 0, .1, 0, .78, .045).rotateX(.75).translate(0, .3, -1.16), cubo(-.24, .24, .1, .2, .5, .74, .045).rotateX(.75).translate(0, .3, -1.16)]); }
    movel(-5.6, p + 2.6, 'preto', 5.3, [rolo(0, 0, 0, 2.55, .025), rolo(0, 0, 0, .06, .28)]); movel(-5.6, p + 2.6, 'tecido', 5.4, [new THREE.ConeGeometry(1.45, .42, 8).translate(0, 2.45, 0)]); // guarda-sol
    comodo(-7, 7, z0 - 4.6, z1 - .25); para.push([-4.5 * esc, 5.5 * esc, p - .3, p + 4.3], [-6.7 * esc, -4.5 * esc, p + .2, p + 2.9]);
    for (const x of colunas) caixa(x, x + .18, .3, 3.2, zc, zc + .2, 'preto', 2.2);
    for (let i = 0; i < 7; i++) { moita(8.1, 9 + i * 2.1, .5, 1, 5.1 + i * .05); moita(-8.1, 7 + i * 2.1, .5, 1, 5.1 + i * .05); } for (let i = 0; i < 9; i++) moita(-7 + i * 1.75, z1 + .8, .8, 1.5, 5.3 + i * .05); };

  // acesso: rampa na guia, piso da garagem e passos até a porta
  { const s = new THREE.Shape([new THREE.Vector2(0, -.12), new THREE.Vector2(.52, -.12), new THREE.Vector2(.52, .022), new THREE.Vector2(.46, .022)]), o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 5 * esc, bevelEnabled: false }).rotateY(Math.PI / 2), mat.concreto); o.position.set(-7.2 * esc, 0, calcada + .46); guardar(o, 'concreto', .7, .8, 'abre'); }
  caixa(-7.2, -2.2, .01, .15, 0, 6, 'concreto', .7, 'abre'); for (let i = 0; i < 5; i++) caixa(-.1, 1.9, .01, .17, .25 + i * .98, 1.02 + i * .98, 'piso', .9 + i * .07, 'abre', .5);
  modelo.montar({ caixa, painel, empena, agua2, moita, arvoreta, sala, fundos, vidraca, vao, jantar, comodo, porta });
  const [qz0, qz1] = modelo.fundo; pe(-7.5 * esc, 7.5 * esc, modelo.traco[0][4], qz1, .03, .9); pe(-5.25 * esc, -3.55 * esc, 6.75, 11.05, .316, .4, true); const sombraPe = pes.malha(); grupo.add(sombraPe);
  const olhares = { sala: modelo.sala, quintal: [6.3, qz0 + 6.6, 211, 1] }; // [lateral, para dentro, rumo a partir da entrada, inclinação]
  // carro em volume simples na garagem: referência de escala
  { const s = new THREE.Shape(); s.moveTo(-2.25, .3); s.lineTo(-2.25, .8); s.quadraticCurveTo(-2.2, .92, -1.3, .98); s.quadraticCurveTo(-.7, 1.46, .1, 1.47); s.quadraticCurveTo(1.2, 1.47, 1.75, 1.02); s.lineTo(2.2, .95); s.lineTo(2.25, .35); s.lineTo(-2.25, .3);
    const c = new THREE.Group(), corpo = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelSize: .08, bevelThickness: .1, bevelSegments: 3 }).translate(0, 0, -.8), new THREE.MeshStandardMaterial({ color: '#a9aeb0', metalness: .55, roughness: .3 })); corpo.castShadow = true; c.add(corpo);
    const lateral = new THREE.Shape([[-1.0, 1.02], [-.5, 1.36], [.15, 1.4], [1, 1.33], [1.45, 1.04]].map(([x, y]) => new THREE.Vector2(x, y))), curva = [.1, .25, .4, .55].map((k) => new THREE.Vector2((1 - k) ** 2 * -1.3 + 2 * k * (1 - k) * -.7 + k * k * .1 - .07, (1 - k) ** 2 * .98 + 2 * k * (1 - k) * 1.46 + k * k * 1.47 + .085)), frente = new THREE.Shape([...curva, new THREE.Vector2(curva[3].x, 1.05)]);
    for (const [f, l] of [[lateral, 1.84], [frente, 1.4]]) c.add(new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2), mat.preto));
    for (const z of [-.6, .6]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.05, .1, .34), mat.luz); f.position.set(-2.33, .74, z); c.add(f); }
    for (const x of [-1.4, 1.4]) for (const z of [-.82, .82]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .22, 20).rotateX(Math.PI / 2), mat.preto); r.position.set(x, .33, z); c.add(r); }
    c.position.set(-4.4 * esc, .3, -8.9); c.rotation.y = Math.PI / 2; grupo.add(c); partes.push({ o: c, t: 5.3, dur: .7, modo: 'cresce', y: .3 }); }


  // traço do projeto: linhas douradas antes da obra
  const tracoM = new THREE.LineBasicMaterial({ color: '#ffe2a6', transparent: true }), traco = new THREE.Group();
  for (const [x0, x1, y0, y1, z0, z1] of modelo.traco) { const g = new THREE.BoxGeometry((x1 - x0) * esc, y1 - y0, z1 - z0), l = new THREE.LineSegments(new THREE.EdgesGeometry(g), tracoM); g.dispose(); l.position.set((x0 + x1) / 2 * esc, (y0 + y1) / 2, -(z0 + z1) / 2); traco.add(l); }
  grupo.add(traco);
  const quente = modelo.quente.map(([x, y, z]) => { const p = new THREE.PointLight('#ffc07a', 0, 14, 1.6); p.position.set(x * esc, y, -z); grupo.add(p); return p; });

  const FIM = Math.max(...partes.map((p) => p.t + p.dur)); let t = 0, fim = false;
  const por = () => { for (const p of partes) { const k = Math.min(1, Math.max(0, (t - p.t) / p.dur)), e = 1 - (1 - k) ** 3; p.o.visible = k > 0; if (!p.o.visible) continue;
      if (p.modo === 'sobe') p.o.scale.y = Math.max(.001, e); else if (p.modo === 'desce') p.o.position.y = p.y + (1 - e) * 5; else if (p.modo === 'abre') p.o.scale.x = Math.max(.001, e); else p.o.scale.setScalar(Math.max(.001, e)); }
    pes.mat.opacity = .5 * Math.min(1, Math.max(0, t - 4.8)); sombraPe.visible = t > 4.8; traco.scale.y = Math.max(.001, Math.min(1, t / .8)); tracoM.opacity = Math.max(0, Math.min(1, t * 2) * (1 - Math.max(0, t - 4) / 1.5)); traco.visible = tracoM.opacity > 0; };
  const compactar = () => { // casa pronta: uma malha por material, em vez de centenas de peças
    const lotes = new Map(); for (const { o } of partes) if (o.isMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow + o.receiveShadow; lotes.set(k, [...(lotes.get(k) ?? []), o]); }
    for (const l of lotes.values()) { const o = new THREE.Mesh(juntar(l.map((m) => { m.updateMatrix(); return m.geometry.applyMatrix4(m.matrix); })), l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = l[0].receiveShadow; l.forEach((m) => { m.geometry.dispose(); grupo.remove(m); }); grupo.add(o); } partes.length = 0; };
  if (parado) { t = FIM; fim = true; } por(); if (fim) compactar();
  const aqui = new THREE.Vector3(), [meia, v0, v1] = modelo.area; return { grupo, alto: Math.max(...modelo.traco.map((q) => q[3])), area: { meia: meia * esc, v0, v1 }, olhares: Object.fromEntries(Object.entries(olhares).map(([k, [u, ...r]]) => [k, [u * esc, ...r]])),
    pisavel: (u, d) => { const em = ([a, b, c, e]) => u > a && u < b && d > c && d < e; return anda.some(em) && !para.some(em); }, quadro(dt, olho) { grupo.worldToLocal(aqui.copy(olho)); for (const [g, w] of portas) { const perto = Math.abs(aqui.x - g.position.x - w / 2) < 2.2 && Math.abs(aqui.z - g.position.z) < 4.5; g.rotation.y += ((perto ? 1.45 : 0) - g.rotation.y) * Math.min(1, dt * 5); } mat.agua.normalMap.offset.x += dt * .035; mat.agua.normalMap.offset.y += dt * .02; }, pronta: () => fim, avancar(dt) { t += dt; if (t >= FIM) { t = FIM; fim = true; } por(); if (fim) compactar(); },
    luzes(k) { mat.luz.emissiveIntensity = .9 + k * 1.7; mat.forro.emissiveIntensity = .9 + k * .1; mat.int.emissiveIntensity = .16 + k * .62; mat.agua.emissiveIntensity = .22 + k * .4; mat.janela.emissiveIntensity = k * 1.1; quente.forEach((p) => (p.intensity = 5 + k * 24)); },
    descartar() { grupo.traverse((o) => o.geometry?.dispose()); for (const m of Object.values(feitos)) { for (const k of ['map', 'aoMap', 'normalMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); } tracoM.dispose(); pes.mat.alphaMap.dispose(); pes.mat.dispose(); } };
}
