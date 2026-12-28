// Cerca viva: miolo com textura de folhas miúdas e raminhos por cima, virados para fora. Serve à casa do lote e à rua habitada.
import * as THREE from 'three';
import { soCor } from './fotos.js';
let sem = 5; const al = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
const folhinha = (g, x, y, giro, r, t) => { g.save(); g.translate(x, y); g.rotate(giro); g.fillStyle = `rgb(${t},${t},${t * .94})`; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(-r * .1, -r * .8, r, 0); g.quadraticCurveTo(-r * .1, r * .8, -r, 0); g.fill(); g.strokeStyle = `rgba(30,34,20,.28)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r * .85, 0); g.stroke(); g.restore(); };
const pinta = (lado, faz) => { const c = document.createElement('canvas'); c.width = c.height = lado; faz(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let tMiolo = null, tRamo = null;
/** Parede de folhas em tons de cinza (a cor vem do material), sem emenda: 1,3 m por repetição. */
const miolo = () => (tMiolo ??= (() => { const t = pinta(512, (g) => { g.fillStyle = '#3c3c38'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const f = i / 2600, x = al() * 512, y = al() * 512, a = al() * 7, r = 9 + al() * 6, q = 70 + f * 130 + al() * 45; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) if (x + dx > -20 && x + dx < 532 && y + dy > -20 && y + dy < 532) folhinha(g, x + dx, y + dy, a, r, q); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
/** Raminho solto: folhas espalhadas sem desenho de roseta, borda desfiada. */
export const raminho = () => (tRamo ??= soCor('ramo') ?? pinta(256, (g) => { for (let i = 0; i < 62; i++) { const f = i / 62, d = 104 * Math.sqrt(al()) * (1 - f * .25), a = al() * 7; folhinha(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (al() - .5) * 2.4, 14 + al() * 7, 105 + f * 95 + al() * 45); } }));
const VERDE = { color: '#6b9140', vertexColors: true, roughness: .9, emissive: '#6f7a34', emissiveIntensity: 0 };
export const matMiolo = () => new THREE.MeshStandardMaterial({ ...VERDE, map: miolo() });
export const matRamo = () => new THREE.MeshStandardMaterial({ ...VERDE, map: raminho(), alphaTest: .45, side: THREE.DoubleSide });
/** trechos: [x0, z0, x1, z1, nx, nz], com (nx, nz) apontando para o lado visto de perto. Devolve [miolo, raminhos]. */
export function cercaViva(trechos, { dentro = 34, fora = 9, lado = .34, alto = 1.75, meia = .27 } = {}) {
  const novo = () => ({ pos: [], nor: [], uv: [], cor: [], idx: [] }), M = novo(), R = novo(), P = new THREE.Vector3(), N = new THREE.Vector3(), V = new THREE.Vector3(), q = new THREE.Quaternion(), giro = new THREE.Quaternion(), Zf = new THREE.Vector3(0, 0, 1);
  const quad = (o, pts, n, uvs, tons) => { const k = o.pos.length / 3; pts.forEach((p, i) => { o.pos.push(...p); o.nor.push(...n); o.uv.push(...uvs[i]); o.cor.push(...tons[i]); }); o.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const solto = (x, z, meu) => !trechos.some((t) => { if (t === meu) return false; const [a, b, c, d] = t, l = (c - a) ** 2 + (d - b) ** 2, k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); return Math.hypot(a + (c - a) * k - x, b + (d - b) * k - z) < 1; }); // ponta que não encosta em outra cerca
  for (const trecho of trechos) { const [x0, z0, x1, z1, nx, nz] = trecho;
    const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, fase = al() * 9, em = (s, y, f) => [x0 + tx * s + nx * f, y, z0 + tz * s + nz * f];
    const pontas = [solto(x0, z0, trecho), solto(x1, z1, trecho)], bola = (d) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, d)) ** 2)), fim = (s) => Math.min(pontas[0] ? bola(s / .9) : 1, pontas[1] ? bola((L - s) / .9) : 1); // pontas podadas em curva
    const topo = (s) => (alto + Math.sin(s * 1.7 + fase) * .06 + Math.sin(s * 4.3 + fase) * .04) * (.42 + .58 * fim(s)), gordo = (s) => meia * (.3 + .7 * fim(s)), passos = [...new Set([0, .1, .28, .55, .9, ...Array.from({ length: Math.ceil(L / 1.2) }, (_, i) => .9 + i * 1.2), L - .9, L - .55, L - .28, L - .1, L])].filter((s) => s >= 0 && s <= L).sort((a, b) => a - b);
    const k = passos.length - 1, E = .62, C = 1.12, mancha = (s, y) => 1 + .15 * Math.sin(s * .9 + fase * 2) * Math.sin(s * 2.3 + y * 1.7 + fase) + .07 * Math.sin(s * 5.3 - y * 3.1 + fase) /* touceiras mais claras e mais fechadas: sem isso a repetição da folhagem aparece */, tom = (y, s) => { const t = (E + (C - E) * y / alto) * mancha(s, y); return [t, t, t * .92]; }, gira = tx * nz - tz * nx > 0; // sentido dos triângulos
    const face = (pts, n, uvs, tons, inv) => (inv ? quad(M, [...pts].reverse(), n, [...uvs].reverse(), [...tons].reverse()) : quad(M, pts, n, uvs, tons));
    for (let i = 0; i < k; i++) { const a = passos[i], b = passos[i + 1], ma = gordo(a), mb = gordo(b), ta = topo(a) - .06, tb = topo(b) - .06, uvs = [[a / 1.3, 0], [b / 1.3, 0], [b / 1.3, tb / 1.3], [a / 1.3, ta / 1.3]], tons = [tom(0, a), tom(0, b), tom(tb, b), tom(ta, a)];
      for (const l of [1, -1]) face([em(a, 0, ma * l), em(b, 0, mb * l), em(b, tb, mb * l), em(a, ta, ma * l)], [nx * l, 0, nz * l], uvs, tons, gira === (l < 0));
      face([em(a, ta, ma), em(b, tb, mb), em(b, tb, -mb), em(a, ta, -ma)], [0, 1, 0], [[a / 1.3, 0], [b / 1.3, 0], [b / 1.3, meia * 1.54], [a / 1.3, meia * 1.54]], [tom(ta, a), tom(tb, b), tom(tb, b), tom(ta, a)], !gira); }
    for (const [s, l] of [[0, -1], [L, 1]]) { const t = topo(s) - .06, m = gordo(s); face([em(s, 0, m), em(s, 0, -m), em(s, t, -m), em(s, t, m)], [tx * l, 0, tz * l], [[0, 0], [meia * 1.54, 0], [meia * 1.54, t / 1.3], [0, t / 1.3]], [tom(0, s), tom(0, s), tom(t, s), tom(t, s)], gira === (l < 0)); }
    const solta = (n, ponto, nn) => { for (let i = Math.round(n); i--;) { const [s, y, f] = ponto(); P.set(...em(s, y, f)).addScaledVector(N.set(...nn), al() * .09); N.x += (al() - .5) * 1.1; N.y += (al() - .3) * .9; N.z += (al() - .5) * 1.1; N.normalize(); q.setFromUnitVectors(Zf, N).multiply(giro.setFromAxisAngle(Zf, al() * 6.3));
      const t = (E + (C - E) * y / alto) * mancha(s, y) * (.76 + al() * .5), seco = 1 + (al() - .4) * .3, m = lado * (.28 + al() * .4), base = R.pos.length / 3; N.multiplyScalar(.6).add(V.set(nn[0] * .5, nn[1] * .5 + .3, nn[2] * .5)).normalize();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.set(a * m, b * m, 0).applyQuaternion(q).add(P); R.pos.push(V.x, Math.max(.02, V.y), V.z); R.nor.push(N.x, N.y, N.z); R.uv.push((a + 1) / 2, (b + 1) / 2); R.cor.push(t * seco, t, t * .9); } R.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); } };
    const alt = (s) => topo(s) * (.04 + .96 * al()); let s = 0;
    solta(L * alto * dentro, () => [s = al() * L, alt(s), gordo(s)], [nx, 0, nz]); solta(L * alto * fora, () => [s = al() * L, alt(s), -gordo(s)], [-nx, 0, -nz]); solta(L * meia * 2 * (dentro + fora) * .6, () => [s = al() * L, topo(s) - .04, (al() * 2 - 1) * gordo(s)], [0, 1, 0]);
    for (const [u, l] of [[0, -1], [L, 1]]) solta(meia * 2 * alto * dentro, () => [u, alt(u), (al() * 2 - 1) * gordo(u)], [tx * l, 0, tz * l]);
  }
  return [M, R].map((o) => { const g = new THREE.BufferGeometry(); for (const [n, v, k] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2], ['color', o.cor, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); g.setIndex(o.idx); return g; });
}
