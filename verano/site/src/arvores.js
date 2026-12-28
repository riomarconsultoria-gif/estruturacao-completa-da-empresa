// Árvores: um jacarandá escaneado ("Jacaranda Tree", Poly Haven, CC0) serve às verdes e aos ipês; muda a cor e o porte. Arquivos feitos por verano/render/arvore.py e fronde.py.
// De perto: tronco, galhos e folhas fotografadas com recorte. De longe: a mesma árvore vista de 64 direções, uma chapa por árvore, com claro e escuro calculados na hora.
import * as THREE from 'three';

const ALTO = 6.2, LADO = 8, bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer; // altura (m) da árvore com escala 1
let dados = null;
export async function carregarArvore(leve) {
  const pega = async (k) => { const r = await fetch(`assets/arvore/${k}`); if (!r.ok) throw new Error(`Árvore: ${k} ${r.status}`); return r; }, im = (k, lado) => pega(k).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(lado && { resizeWidth: lado, resizeHeight: lado, resizeQuality: 'high' }) }));
  const [d, vistas, rumos, fronde] = await Promise.all([pega('jacaranda.json').then((r) => r.json()), im('vistas.webp', leve && 1024), im('rumos.webp', leve && 512), im('fronde.webp')]);
  const tex = (i, cor) => { const t = new THREE.Texture(i); t.flipY = false; t.anisotropy = 4; if (cor) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  dados = { ...d, vistas: tex(vistas), rumos: tex(rumos), fronde: tex(fronde, true), px: vistas.width / LADO };
}
let sem = 7; const al = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
/** Folhagem de perto: cada maço é uma folha dobrada em V. */
function copa() {
  const f = new Int16Array(bytes(dados.folhas)), n = f.length / 11, pos = [], nor = [], uv = [], cor = [], idx = [], C = new THREE.Vector3(...dados.copa), [c, e, h, w, p, fora, nn] = Array.from({ length: 7 }, () => new THREE.Vector3());
  for (let i = 0; i < n; i++) { const o = i * 11, v = (k, q) => q.set(f[o + k], f[o + k + 1], f[o + k + 2]).divideScalar(20000), L = f[o + 9] / 20000, W = f[o + 10] / 20000; v(0, c); v(3, e).normalize(); v(6, h).normalize(); w.crossVectors(h, e); fora.copy(c).sub(C); const longe = Math.min(1, Math.hypot(fora.x / .5, fora.y / .4, fora.z / .5)); fora.normalize(); if (h.dot(fora) < 0) h.negate();
    nn.copy(fora).multiplyScalar(.9).add(h).normalize(); const t = (.42 + .5 * longe + .1 * fora.y) * (.72 + al() * .5), matiz = al() - .5, meia = i % 2 * .5, b = pos.length / 3;
    for (const a of [0, 1]) for (const s of [-1, 0, 1]) { p.copy(c).addScaledVector(e, (a - .5) * L).addScaledVector(w, s * W * .5).addScaledVector(h, -Math.abs(s) * W * .16 - a * a * L * .12); pos.push(p.x * ALTO, p.y * ALTO, p.z * ALTO); nor.push(nn.x, nn.y, nn.z); uv.push(a, meia + (s + 1) / 4); cor.push(t * (1 + matiz * .34), t, t * (1 - matiz * .5)); }
    idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
  const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(idx); return g;
}
function madeira() { // casca em escala real nos três eixos: cada face usa o plano de que está mais de frente, com o sulco ao longo do galho
  const { pos, nor, idx } = dados.pau, P = new Int16Array(bytes(pos)), N = new Int8Array(bytes(nor)), I = new Uint16Array(bytes(idx)), p = new Float32Array(I.length * 3), n = new Float32Array(I.length * 3), uv = new Float32Array(I.length * 2);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let f = 0; f < I.length; f += 3) { for (let k = f; k < f + 3; k++) for (let e = 0; e < 3; e++) { p[k * 3 + e] = P[I[k] * 3 + e] / 20000 * ALTO; n[k * 3 + e] = N[I[k] * 3 + e] / 127; }
    A.fromArray(p, f * 3); B.fromArray(p, f * 3 + 3).sub(A); C.fromArray(p, f * 3 + 6).sub(A); const q = B.cross(C).toArray().map(Math.abs), [u, v] = q[1] > q[0] && q[1] > q[2] ? (q[0] < q[2] ? [2, 0] : [0, 2]) : q[0] > q[2] ? [2, 1] : [0, 1]; for (let k = f; k < f + 3; k++) { uv[k * 2] = p[k * 3 + u]; uv[k * 2 + 1] = p[k * 3 + v]; } }
  const g = new THREE.BufferGeometry(); for (const [k, a, t] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, t)); return g; }

const vec = (a) => `vec3(${a.map((v) => (v * ALTO).toFixed(4)).join()})`;
function chapa(mat, sombra) { // a chapa olha para quem vê (ou para o sol, na sombra); cada ponto dela procura, entre as 64 vistas, a direção mais próxima
  mat.customProgramCacheKey = () => `chapa${+sombra}`; mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { vistas: { value: dados.vistas }, rumos: { value: dados.rumos } }); const R = (dados.raio * ALTO).toFixed(4);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; flat varying vec3 vE, vX, vZ;').replace('#include <begin_vertex>', `mat4 mi = modelMatrix * instanceMatrix, volta = inverse(mi), olho = inverse(viewMatrix); vec3 cM = (mi * vec4(${vec(dados.meio)}, 1.)).xyz, E = projectionMatrix[2][3] < -.5 ? olho[3].xyz : cM + olho[2].xyz * 400., zz = normalize(E - cM), rr = normalize(cross(vec3(0., 1., .0001), zz)), uu = cross(zz, rr);
      vec3 transformed = (volta * vec4(cM + (rr * position.x + uu * position.y) * max(length(mi[0].xyz), length(mi[1].xyz)) * ${R} * 2.12, 1.)).xyz; vP = (transformed - ${vec(dados.meio)}) / ${R}; vE = ((volta * vec4(E, 1.)).xyz - ${vec(dados.meio)}) / ${R}; vX = normalize(mi[0].xyz); vZ = normalize(mi[2].xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; flat varying vec3 vE, vX, vZ; uniform sampler2D vistas, rumos; float sorte(vec2 q) { return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }`)
      .replace('#include <map_fragment>', `vec3 oct = vec3(vE.x, max(vE.y, 0.), vE.z); oct /= abs(oct.x) + oct.y + abs(oct.z); vec2 cel = clamp(floor((vec2(oct.x + oct.z, oct.x - oct.z) * .5 + .5) * ${LADO - 1}. + .5 + (vec2(sorte(gl_FragCoord.xy), sorte(gl_FragCoord.yx + 31.)) - .5) * .02), 0., ${LADO - 1}.), qc = cel / ${LADO - 1}. * 2. - 1.;
        vec3 f = vec3((qc.x + qc.y) * .5, 0., (qc.x - qc.y) * .5); f.y = max(1. - abs(f.x) - abs(f.z), 0.); f = normalize(f); vec3 lado = f.y > .999 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), f)), d = vP - vE, h = vE - d * dot(vE, f) / dot(d, f); vec2 q = vec2(dot(h, lado), dot(h, cross(f, lado))), uvV = (cel + q * .5 + .5) / ${LADO}.;
        float nivel = clamp(log2(length(fwidth(vP)) * ${(dados.px * .36).toFixed(1)}), 0., 4.); vec4 t = textureLod(vistas, uvV, nivel); diffuseColor.a = max(abs(q.x), abs(q.y)) > 1. ? 0. : t.a * (1. + nivel * .22); 
        ${sombra ? '' : 'diffuseColor.rgb *= vColor;'} diffuseColor.rgb = mix(diffuseColor.rgb * pow(t.r / .26, 1.15) * .43, vec3(.2, .16, .125) * t.r / .34, smoothstep(.4, .8, t.b));`)
      .replace('#include <color_fragment>', '') // a cor da copa não tinge o tronco
      .replace('#include <normal_fragment_begin>', `vec3 rumo = textureLod(rumos, uvV, max(nivel - 1., 0.)).rgb * 2. - 1.; vec3 normal = normalize((viewMatrix * vec4(vX * rumo.x + vec3(0., rumo.z, 0.) - vZ * rumo.y, 0.)).xyz), nonPerturbedNormal = normal;`); if (!sombra) folhaViva(s); }; return mat;
}
/** Folha: sem brilho de plástico, e o sol que bate por trás atravessa. */
export function folhaViva(s) { s.fragmentShader = s.fragmentShader.replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', 'vec3 totalSpecular = vec3( 0.0 );')
  .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  { float atras = saturate(dot(normalize(vViewPosition), -directLight.direction)), vaza = saturate(-dot(normal, directLight.direction)) * .5 + .12; reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.15, 1.1, .5) * RECIPROCAL_PI * vaza * (.55 + 1.6 * pow(atras, 4.)); }
  #endif`); }

/** Cores médias da copa, em luz linear. */
const COPA = { verde: [.17, .3, .055], amarelo: [1.3, .82, .045], ipe: [.62, .34, .85] };
export const corDaCopa = (tipo, a, b) => new THREE.Color().setRGB(...(COPA[tipo] ?? COPA.verde).map((v, i) => v * (.84 + a * .32) * (i === 0 ? .9 + b * .25 : 1)));
const VAGAS = 500; // árvores que ainda chegam com a vizinhança
/** itens: [{ x, z, m, cor, tipo }]. macio: vento e luz dos dois lados. distribuir(cam, some, ja): escolhe quem é visto de perto, com preferência para quem está à frente; some(item) tira a que não pode aparecer. */
export function criarArvores(cena, itens, { leve, macio, casca }) {
  if (!dados) return null; const K = leve ? 2 : 4, folhas = new THREE.InstancedMesh(copa(), macio(new THREE.MeshStandardMaterial({ map: dados.fronde, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9, vertexColors: true })), K), paus = new THREE.InstancedMesh(madeira(), casca, K), longe = chapas(itens.length + VAGAS);
  for (const m of [folhas, paus, longe]) { m.castShadow = true; m.frustumCulled = false; m.count = 0; cena.add(m); } folhas.receiveShadow = paus.receiveShadow = true; folhas.setColorAt(0, new THREE.Color());
  let em = null, fora = null, floridas = []; let vista = null; const rumo = new THREE.Vector3(), antes = new THREE.Vector3();
  const distribuir = (cam, some, ja) => { const olho = cam.position; fora = some ?? fora; cam.getWorldDirection(rumo); if (!ja && em && em.distanceToSquared(olho) < 4 && antes.dot(rumo) > .93) return; em = olho.clone(); antes.copy(rumo); vista = cam; let p = 0, l = 0;
    const d = itens.map((o) => [Math.hypot(o.x - olho.x, o.z - olho.z, Math.max(0, olho.y - 6) * 2), o]).filter(([, o]) => !fora?.(o)), perto = new Set(d.filter(([q]) => q < 26).map(([q, o]) => [q * (q < 4 || (o.x - olho.x) * rumo.x + (o.z - olho.z) * rumo.z > q * .45 ? 1 : 3), o]).sort((a, b) => a[0] - b[0]).slice(0, K).map(([, o]) => o)); d.sort((a, b) => a[0] - b[0]);
    for (const [, o] of d) if (perto.has(o)) { folhas.setMatrixAt(p, o.m); folhas.setColorAt(p, o.cor); paus.setMatrixAt(p++, o.m); } else { longe.setMatrixAt(l, o.m); longe.setColorAt(l++, o.cor); }
    floridas = d.filter(([q, o]) => q < 24 && (o.tipo === 'amarelo' || o.tipo === 'ipe')).slice(0, 2).map(([, o]) => o); folhas.count = paus.count = p; longe.count = l; for (const m of [folhas, paus, longe]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  return { malhas: [folhas, paus, longe], /** as duas floridas mais próximas */ floridas: () => floridas, distribuir, mais(novos) { itens.push(...novos.slice(0, VAGAS)); if (vista) distribuir(vista, null, true); } };
}
let unica = null; /** Chapas de árvore vista de longe: o mesmo material para o condomínio e a vizinhança. */
export function chapas(n) { unica ??= chapa(new THREE.MeshStandardMaterial({ alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .95 }), false);
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), unica, n); m.setColorAt(0, new THREE.Color()); m.customDepthMaterial = chapa(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: .4, side: THREE.DoubleSide }), true); return m; }
