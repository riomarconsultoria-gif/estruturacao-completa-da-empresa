// Ruas internas: asfalto rebaixado, sarjeta, meio-fio, calçada de blocos, canteiros e postes.
// Traçado das guias e largura das calçadas: medidos na implantação (px do mapa). Materiais: pasta 03-referencias da RIOMAR.
// Posição de postes, canteiros e árvores de rua é ilustrativa: a implantação não traz esses pontos.
import * as THREE from 'three';
import { CONFIG as C } from './config.js';
import { esticar } from './casa.js';
import { foto, imagem } from './fotos.js';

const M = C.mapa, K = C.escalaMapa, X = (px) => (px - M.largura / 2) * K, Z = (py) => (py - M.altura / 2) * K;
export const ASFALTO = -.12; // o asfalto fica 12 cm abaixo da calçada; o resto do terreno continua em y = 0
const PI = Math.PI;

// ---------- traçado: cada nó tem o ponto na guia [x, y] e o ponto no fim da calçada [x, y] ----------
const arco = (cx, cy, r0, r1, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * PI / 180, c = Math.cos(a), s = Math.sin(a); return [cx + r0 * c, cy + r0 * s, cx + r1 * c, cy + r1 * s]; });
const canto = arco(467, 465, 50, 50, 180, 270).map(([x, y]) => { const c = (x - 467) / 50, s = (y - 465) / 50, t = Math.min(84 / Math.max(1e-6, -c), 79 / Math.max(1e-6, -s)); return [x, y, 467 + c * t, 465 + s * t]; }); // a calçada do clube fecha em quina
const INTERNA = [[417, 1190, 383, 1190], ...canto, ...arco(1993, 365, 50, 21, 90, 0), ...arco(1993, 287.6, 50, 21, 0, -80.6), ...arco(2016.5, 145, 94.5, 123.5, 99.4, 360, 40), [2111, 1345, 2140, 1345], [2111, 1380, 2140, 1407], [2076, 1380, 2076, 1407], [560, 1380, 560, 1407], ...arco(540, 1431, 52, 30, -90, -180), [488, 1510, 510, 1510]];
const [x0, x1, y0, y1] = [488, 2042, 483, 1309], [i0, i1, j0, j1] = [517, 2011, 514, 1278];
const reto = { 180: [560, y0, 560, j0], 270: [x1, 560, i1, 560], 0: [1970, y1, 1970, j1], 90: [x0, 1232, i0, 1232] }, antes = { 180: [x0, 560, i0, 560], 270: [1970, y0, 1970, j0], 0: [x1, 1232, i1, 1232], 90: [560, y1, 560, j1] }; // nós retos antes e depois de cada curva: o bloco só gira dentro da esquina
const ILHA = [[i0, j0, x0, y0, 1, 1, 180], [i1, j0, x1, y0, -1, 1, 270], [i1, j1, x1, y1, -1, -1, 0], [i0, j1, x0, y1, 1, -1, 90]].flatMap(([i, j, x, y, sx, sy, a]) => { const f = arco(x + sx * 50, y + sy * 50, 50, 0, a, a + 90), d = arco(i + sx * 30, j + sy * 30, 30, 0, a, a + 90); return [antes[a], ...f.map((p, k) => [p[0], p[1], d[k][0], d[k][1]]), reto[a]]; });
ILHA.push(ILHA[0]);
const RIODOCE = [...arco(556, 1510, 68, 46, 180, 90), [2578, 1578, 2578, 1556]], PORTARIA = [[300, 1582, 300, 1560], [409, 1582, 409, 1560], ...arco(409, 1574, 8, -14, 90, 0, 4), [417, 1345, 383, 1345]];
const ENTRADA = [[7, 1582, 7, 1560], [102, 1582, 102, 1560], [300, 1582, 300, 1560]]; // calçada da Rio Doce: rebaixa na chegada dos carros
const VAO = [[417, 1345, 383, 1345], [417, 1190, 383, 1190]]; // praça da portaria: guia rebaixada
const VAGAS = [[582, 766], [975, 1100]]; // vagas do clube: carros cruzam a calçada

// largo da portaria: contorno do piso e faixas de pedestre, medidos na planta e redesenhados nítidos
const LARGO = [[7, 1283], [163, 1283], [180, 1263], [200, 1242], [227, 1225], [260, 1213], [283, 1211], [417, 1211], [417, 1318], [37, 1318], [37, 1336], [7, 1336]];
// lado de fora: pista de chegada com a ilha do letreiro, e os passeios em volta das jardineiras
const CANTEIRO = [...Array.from({ length: 9 }, (_, i) => [207 - 17 * Math.cos(i / 8 * PI), 1512 - 17 * Math.sin(i / 8 * PI)]), [224, 1577], [167, 1577], [181, 1541], [190, 1532]];
const CHEGADA = [[37, 1318], [383, 1318], [383, 1384], [295, 1384], [295, 1570], [300, 1577], [100, 1577], [133, 1539], [133, 1384], [37, 1384]];
const R4 = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], PASSEIOS = [[R4(32, 1386, 50, 1541)], [R4(50, 1386, 133, 1414)], [R4(90, 1414, 133, 1541)], [R4(7, 1516, 32, 1541)], [R4(50, 1516, 90, 1541)], [[[383, 1318], [417, 1318], [417, 1540], [295, 1540], [295, 1384], [383, 1384]], R4(310, 1432, 382, 1516)], [[...CANTEIRO.slice(0, 9), [224, 1531], [190, 1531]], null, .016]];
const FAIXAS = [...Array.from({ length: 10 }, (_, i) => [345, 1212.3 + i * 11.07, 409, 1219.5 + i * 11.07, .016]), ...Array.from({ length: 6 }, (_, i) => [421 + i * 11.1, 1498.3, 427.9 + i * 11.1, 1536, ASFALTO + .008]), ...[133.7, 144.8, 155.9, 167, 178, 226.7, 237.8, 248.9, 260, 271, 282].map((x) => [x, 1501.7, x + 6.8, 1538.7, .016])];

const pol = (l) => l.map(([x, y]) => new THREE.Vector2(X(x), -Z(y)));
/** Terreno acima do asfalto: tudo em volta das ruas e a quadra do meio. */
export function terreno() {
  const volta = new THREE.Shape(pol([[0, 0], [M.largura, 0], ...[...RIODOCE].reverse(), ...[...INTERNA].reverse(), ...[...VAO].reverse(), ...[...PORTARIA].reverse(), [7, 1582], [0, 1582]])), ilha = new THREE.Shape(pol(ILHA));
  const g = new THREE.ShapeGeometry([volta, ilha]).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (M.largura * K) + .5, .5 - p.getZ(i) / (M.altura * K)); return g;
}
/** Pinta a calçada na imagem do chão: serve à vista distante e impede que nasça grama nela. */
export function pintar(g) {
  g.fillStyle = '#a69f94'; for (const l of [INTERNA, ILHA]) { g.beginPath(); l.forEach(([x, y]) => g.lineTo(x, y)); [...l].reverse().forEach(([, , x, y]) => g.lineTo(x, y)); g.fill(); }
}

// ---------- malhas ----------
function varrer(nos, perfil, tile) { // perfil: [distância para dentro da calçada (m), y]; distância null = fim da calçada
  const pos = [], uv = [], idx = [], k = perfil.length, cotas = [0]; for (let i = 1; i < k; i++) cotas.push(cotas[i - 1] + (perfil[i][0] === null ? 0 : Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1])));
  const P = nos.map(([a, b, c, d]) => [X(a), Z(b), X(c), Z(d)]), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) + Math.hypot(P[i][2] - P[i - 1][2], P[i][3] - P[i - 1][3])) / 2);
  P.forEach(([a, b, c, d], i) => { const L = Math.hypot(c - a, d - b), W = Math.min(L, Math.max(Math.abs(c - a), Math.abs(d - b)));
    const q = i === 0 || i === P.length - 1 ? null : quina(P, i), n = q ? [(c - a) / W, (d - b) / W] : [(c - a) / L, (d - b) / L]; // na quina, a faixa abre na diagonal
    perfil.forEach(([e, y], j) => { const m = e === null; pos.push(m ? c : a + n[0] * e, y, m ? d : b + n[1] * e); uv.push(S[i] / tile[0], (m ? L : cotas[j]) / tile[1]); }); });
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j; idx.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; let alto = 0; for (let i = 0; i < nn.count; i++) alto += nn.getY(i); if (alto < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } return g;
}
const quina = (P, i) => { const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), b = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]); return Math.abs(Math.sin(a - b)) > .9; };
const A = ASFALTO, SARJETA = [[-.42, A + .004], [-.01, A + .014]], GUIA = [[-.01, A + .01], [.022, -.014], [.05, .016], [.16, .016]], RAMPA = [[-.4, A + .004], [-.04, .008], [.16, .016]], PISO = [[.155, .011], [null, .011]];

let n = 5; const al = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
function tela(w, h, pintarTela) { const c = document.createElement('canvas'); c.width = w; c.height = h; pintarTela(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const cor = (t) => { t.colorSpace = THREE.SRGBColorSpace; return t; };
function grao(g, w, h, k, forca) { for (let i = 0; i < k; i++) { const c = al() < .5 ? 0 : 255; g.fillStyle = `rgba(${c},${c},${c},${al() * forca})`; g.fillRect(al() * w, al() * h, 1 + al() * 2, 1 + al() * 2); } }
/** Blocos em fiadas perpendiculares à guia, comprimentos variados e juntas desencontradas (referência 05). Peça de 2,4 m. */
function blocos(relevo) { n = 5; return tela(1024, 1024, (g, w, h) => { const u = w / 2.4; g.fillStyle = relevo ? '#000' : '#5d574f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) { const ini = -al() * .4 * u; for (let y = ini, fim = ini + h; y < fim - 1;) { let L = [.2, .4, .4, .3][Math.floor(al() * 4)] * u; if (fim - y - L < .16 * u) L = fim - y; const t = al(), r = [i * .2 * u + 2, y + 2, .2 * u - 4, L - 4], v = 150 + t * 26;
    g.fillStyle = relevo ? '#fff' : `rgb(${v + 6},${v - 2 + al() * 3},${v - 15 + al() * 5})`; for (const d of [0, h]) { g.beginPath(); g.roundRect(r[0], r[1] + d, r[2], r[3], 4); g.fill(); } y += L; } }
  if (!relevo) grao(g, w, h, 16000, .1); const f = imagem('concreto'); if (f && !relevo) { g.globalCompositeOperation = 'overlay'; g.globalAlpha = .5; g.drawImage(f, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } }); }
const concreto = () => tela(512, 256, (g, w, h) => { g.fillStyle = '#b9b1a4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = al() * w, y = al() * h, r = 20 + al() * 60, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, al() < .5 ? 'rgba(120,100,78,.1)' : 'rgba(240,235,225,.1)'); c.addColorStop(1, 'transparent'); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); } grao(g, w, h, 9000, .12); const f = imagem('concreto'); if (f) { g.globalAlpha = .7; g.drawImage(f, 0, 0, w, h); g.globalAlpha = 1; } g.fillStyle = 'rgba(52,44,36,.75)'; g.fillRect(0, 0, 4, h); });

function touceira(k) { // capim em arco, como nos canteiros das referências 03 e 07
  const pos = [], cores = [], idx = [], base = new THREE.Color('#3b5324'), ponta = new THREE.Color('#97a653'), c = new THREE.Color();
  for (let i = 0; i < k; i++) { const a = i * 2.4, abre = .14 + al() * .36, alt = .42 + al() * .34, w = .011 + al() * .008, dx = Math.cos(a), dz = Math.sin(a), b = pos.length / 3;
    for (let s = 0; s < 4; s++) { const t = s / 3, r = .03 + abre * t ** 1.8, y = alt * (t - .28 * t * t * (abre / .3)), l = w * (1 - t * .92); pos.push(dx * r - dz * l, y, dz * r + dx * l, dx * r + dz * l, y, dz * r - dx * l); c.copy(base).lerp(ponta, t); cores.push(c.r, c.g, c.b, c.r, c.g, c.b); }
    for (let s = 0; s < 3; s++) { const q = b + s * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g;
}

/** Onde ficam postes, canteiros e árvores de rua. Cada item: ponto na guia (m), rumo para a rua (rad) e lado. */
export function mobiliario(lotes) {
  const postes = [], canteiros = [], arvores = []; let i = 0;
  const canteiro = (x, z, rot, tipo) => { canteiros.push([x, z, rot]); arvores.push([x, z, tipo ?? (i++ % 2 ? 'verde' : 'amarelo')]); };
  const LADO = (l) => [-l.dir.z, l.dir.x], ponto = (l, u, v) => [l.frente.x + LADO(l)[0] * u + l.dir.x * v, l.frente.z + LADO(l)[1] * u + l.dir.z * v];
  for (const l of lotes) postes.push([...ponto(l, -8 * esticar(l.larg), .42 - l.calcada), l.rot]); // poste rente à divisa, ao lado da garagem
  for (const l of lotes) { // canteiro com árvore do outro lado, a pelo menos 5 m de qualquer poste para não esconder a lâmpada
    const folga = (u) => { const [x, z] = ponto(l, u, .74 - l.calcada); return Math.min(5, ...postes.map((p) => Math.hypot(p[0] - x, p[1] - z))); }, min = 1.9 * esticar(l.larg) + 1.7; let uC = Math.min(l.larg / 2 - 1.75, 7.2);
    for (let u = uC; u >= min; u -= .1) if (folga(u) > folga(uC) + 1e-6) uC = u;
    canteiro(...ponto(l, uC, .74 - l.calcada), l.rot); }
  for (const x of [744, 1164, 1584]) canteiro(X(x), Z(1380) + .74, PI); // junto ao muro, entre os lotes da frente
  for (const y of [690, 960]) canteiro(X(2042) - .74, Z(y), PI / 2);
  for (const y of [700, 950, 1190]) { postes.push([X(488) + .42, Z(y), -PI / 2]); canteiro(X(488) + .74, Z(y) - 5.4, -PI / 2); }
  for (const y of [540, 870, 1145]) postes.push([X(417) - .42, Z(y), PI / 2]); // calçada do clube, fora das vagas (referência 01: postes dos dois lados)
  postes.push([X(2016.5), Z(50.5) - .42, 0]); return { postes, canteiros, arvores };
}

const caixa = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const NADA = new THREE.Matrix4().makeScale(0, 0, 0);
/** juntar: une geometrias; macio: material de folhagem da cena. */
export function montarRua(cena, itens, { leve, juntar, macio }) {
  const fc = foto('concreto', 1); const conc = new THREE.MeshStandardMaterial({ map: cor(concreto()), ...(fc && { normalMap: fc.normalMap }), roughness: .92, side: THREE.DoubleSide, flatShading: true }), areia = new THREE.MeshStandardMaterial({ map: conc.map, color: '#dccfba', roughness: .95 }), piso = new THREE.MeshStandardMaterial({ map: cor(blocos()), bumpMap: blocos(true), bumpScale: 1.2, roughness: .9 });
  const por = (g, m, sombra) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = !!sombra; cena.add(o); return o; };
  const cortes = VAGAS.flat().reverse(), oeste = [INTERNA[0], ...cortes.map((y) => [417, y, 383, y]), canto[0]]; // de baixo para cima: guia, rampa, guia, rampa, guia
  for (let i = 0; i < oeste.length - 1; i++) { const t = oeste.slice(i, i + 2); por(varrer(t, i % 2 ? RAMPA : GUIA, [1, .5]), conc); if (!(i % 2)) por(varrer(t, SARJETA, [2, .5]), areia); }
  for (const l of [INTERNA.slice(1), ILHA, RIODOCE, PORTARIA, ENTRADA.slice(0, 2)]) { por(varrer(l, GUIA, [1, .5]), conc); por(varrer(l, SARJETA, [2, .5]), areia); }
  por(varrer(VAO, RAMPA, [1, .5]), conc); por(varrer(ENTRADA.slice(1), RAMPA, [1, .5]), conc);
  for (const l of [INTERNA, ILHA, [[417, 1540, 383, 1540], [417, 1345, 383, 1345]], [[494, 1539, 494, 1517], [2555, 1539, 2555, 1517]]]) por(varrer(l, PISO, [2.4, 2.4]), piso);

  for (const [a, b] of [[1345, 1318], [1211, 1190]]) por(varrer([[417, a, 383, a], [417, b, 383, b]], PISO, [2.4, 2.4]), piso);
  const chapado = (l, k, mat, y, furo) => { const f = new THREE.Shape(pol(l)); if (furo) f.holes.push(new THREE.Path(pol(furo))); const g = new THREE.ShapeGeometry(f).rotateX(-PI / 2).translate(0, y, 0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / k, uv.getY(i) / k); por(g, mat); };
  const escuro = piso.clone(); escuro.color.set('#bfc6d2'); chapado(LARGO, 1.4, escuro, .01); chapado(CHEGADA, 1.4, escuro, .01, CANTEIRO); for (const [l, furo, y = .008] of PASSEIOS) chapado(l, 2.4, piso, y, furo);
  por(juntar(FAIXAS.map(([a, b, c, d, y]) => new THREE.PlaneGeometry((c - a) * K, (d - b) * K).rotateX(-PI / 2).translate(X((a + c) / 2), y, Z((b + d) / 2)))), new THREE.MeshStandardMaterial({ color: '#e8e4db', roughness: .85 }));

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), Y = THREE.Object3D.DEFAULT_UP;
  const repetir = (g, mat, lista, sombra) => { const o = new THREE.InstancedMesh(g, mat, lista.length); lista.forEach((x, i) => o.setMatrixAt(i, x)); o.receiveShadow = true; o.castShadow = sombra; o.frustumCulled = false; cena.add(o); return o; };
  const em = ([x, z, r], y = 0) => new THREE.Matrix4().compose(p.set(x, y, z), q.setFromAxisAngle(Y, r), s.set(1, 1, 1));
  // canteiro: terra escura rente à guia
  const terra = new THREE.MeshStandardMaterial({ roughness: 1, map: cor(tela(384, 128, (g, w, h) => { g.fillStyle = '#2f2118'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.save(); g.translate(al() * w, al() * h); g.rotate(al() * 6); g.fillStyle = ['#6d4a32', '#4a3122', '#85603f', '#3a261a', '#5c4030', '#9a7550', '#5f6b34'][Math.floor(al() ** 1.3 * 7)]; g.fillRect(-4, -1.5, 5 + al() * 6, 2 + al() * 2.6); g.restore(); } })) }); // cobertura de casca de pinus
  repetir(new THREE.BoxGeometry(3.3, .05, 1.1), terra, itens.canteiros.map((c) => em(c, .012)), false);
  const tufos = []; for (const [x, z, r] of itens.canteiros) for (let i = 0; i < (leve ? 10 : 17); i++) { const u = (al() * 2 - 1) * 1.45, v = (al() * 2 - 1) * .36, e = .5 + al() ** 1.6 * .85; if (Math.hypot(u, v) < .3) continue;
    tufos.push(m.clone().compose(p.set(x + Math.cos(r) * u + Math.sin(r) * v, .03, z - Math.sin(r) * u + Math.cos(r) * v), q.setFromAxisAngle(Y, al() * 6), s.set(e, e, e))); }
  repetir(touceira(leve ? 26 : 48), macio(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 })), tufos, !leve);
  // poste (referência 06): haste quadrada grafite, base aparafusada, braço curto e luminária LED; z local + = rua
  const aco = new THREE.MeshStandardMaterial({ color: '#4b5056', roughness: .55, metalness: .15 }), led = new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: .4, emissive: '#ffd9a0', emissiveIntensity: 0 });
  const peca = juntar([caixa(.13, 5, .13, 0, 2.5, 0), caixa(.34, .025, .34, 0, .024, 0), caixa(.3, .12, .02, 0, .09, 0), caixa(.02, .12, .3, 0, .09, 0), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => caixa(.03, .05, .03, a * .13, .05, b * .13))), caixa(.06, .06, .62, 0, 4.9, .33, -.1), caixa(.27, .06, .56, 0, 4.98, .86, -.1)]);
  const postes = itens.postes.map((o) => em(o)), malhas = [repetir(peca, aco, postes, true), repetir(caixa(.2, .012, .44, 0, 4.944, .86, -.1), led, postes, false)];
  // luz do poste no chão: mancha quente que aparece no entardecer
  const halo = tela(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(.35, 'rgba(255,255,255,.5)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }), brilho = new THREE.MeshBasicMaterial({ map: halo, color: '#ffb566', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const pocas = repetir(new THREE.PlaneGeometry(8.4, 7).rotateX(-PI / 2).translate(0, .03, 1.1), brilho, postes, false); pocas.receiveShadow = false; malhas.push(pocas);
  return { podar(some) { postes.forEach((x, i) => { const f = some(itens.postes[i][0], itens.postes[i][1]); malhas.forEach((o) => o.setMatrixAt(i, f ? NADA : x)); }); malhas.forEach((o) => (o.instanceMatrix.needsUpdate = true)); }, hora: (noite, azul = 0) => { led.emissiveIntensity = noite * 5; brilho.opacity = noite * .55 + azul * .3; pocas.visible = noite > .02; } };
}
