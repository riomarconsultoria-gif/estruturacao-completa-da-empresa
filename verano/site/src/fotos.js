// Materiais fotografados do 3D ao vivo (Poly Haven, CC0) e carro ("CarConcept", Khronos glTF Sample Assets, CC-BY 4.0; reduzido, sem marca).
// Ficam na memória antes de a cena ser montada. Se algum não carregar, entra o material desenhado de antes.
import * as THREE from 'three';

const PASTA = 'assets/material/', IMG = {}, CARRO = {}, FEITAS = {};
const NOMES = ['madeira', 'deck', 'assoalho', 'pedra', 'reboco', 'concreto', 'porcelanato', 'asfalto', 'grama', 'linho', 'casca'], RAMOS = ['ramo']; // RAMOS: folhas fotografadas com transparência, sem relevo
const pega = async (nome) => { const r = await fetch(PASTA + nome); if (!r.ok) throw new Error(`${nome}: ${r.status}`); return r; };
export async function carregarFotos() {
  const uma = (k) => pega(`${k}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })).then((i) => { IMG[k] = i; }), um = (k, f) => pega(f).then((r) => r.json()).then((t) => { CARRO[k] = abrirCarro(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer); });
  const feitos = await Promise.allSettled([...NOMES.flatMap((k) => [uma(k), uma(`${k}-relevo`)]), ...RAMOS.map(uma), ...NOMES.map((k) => uma(`${k}-face`)), luzDaCasa('sobrado'), um('perto', 'carro.json'), um('longe', 'carro-longe.json')]);
  feitos.forEach((f) => f.status === 'rejected' && console.warn('Material não carregou:', f.reason));
}
function textura(k, metros, cor) { return (FEITAS[`${k}|${metros}`] ??= (() => { const t = new THREE.Texture(IMG[k]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / metros); t.anisotropy = 8; if (cor) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; })()); }
/** Cor e relevo da foto, em escala real: `metros` é o lado da imagem no mundo (as UV vêm em metros). Devolve null se a foto não carregou. */
export const foto = (k, metros, relevo = 1) => (IMG[k] && IMG[`${k}-relevo`] ? { map: textura(k, metros, true), normalMap: textura(`${k}-relevo`, metros), normalScale: new THREE.Vector2(relevo, relevo), ...(IMG[`${k}-face`] && { roughnessMap: textura(`${k}-face`, metros), aoMap: textura(`${k}-face`, metros) }) } : null);
/** A imagem de rugosidade tem média .75: `r` é a rugosidade média que se quer. */ export const aspero = (f, r) => (f?.roughnessMap ? r / .75 : r);

// Luz do céu calculada fora do aparelho para cada casa (verano/render/luz.py): dois pixels por ponto de uma grade de 36 x 16 x 52, ou o dobro em cada lado, conforme a largura da imagem.
const LUZES = {}, volume = (b, g, f) => { const t = new THREE.Data3DTexture(b, ...g); t.format = f; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** Campo aberto: vale até a da casa chegar. */ export const ceuAberto = [volume(new Uint8Array([128, 128, 128, 128]), [1, 1, 1], THREE.RGBAFormat), volume(new Uint8Array([128, 128]), [1, 1, 1], THREE.RGFormat)];
/** [luz e direção, tom] da casa; promessa. */
export const luzDaCasa = (casa) => (LUZES[casa] ??= fetch(`assets/luz/${casa}.webp`).then((r) => { if (!r.ok) throw new Error(`luz ${casa}: ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then((i) => {
  const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data, GRADE = [36, 16, 52].map((l) => l * i.width / 312), n = GRADE[0] * GRADE[1] * GRADE[2], a = new Uint8Array(n * 4), t = new Uint8Array(n * 2);
  for (let k = 0; k < n; k++) { const p = k * 8; a.set([d[p], d[p + 1], d[p + 2], d[p + 4]], k * 4); t.set([d[p + 5], d[p + 6]], k * 2); } return [volume(a, GRADE, THREE.RGBAFormat), volume(t, GRADE, THREE.RGFormat)]; }).catch((e) => { console.warn('Luz da casa não carregou; fica a do campo aberto:', e); LUZES[casa] = null; return ceuAberto; }));

function abrirCarro(b) { // cabeçalho com [material, vértices, índices]; depois posição (décimos de milímetro), normal e índices
  const n = new DataView(b).getUint32(0, true), partes = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  return partes.map(([m, v, i]) => { const pos = Float32Array.from(new Int16Array(b, o, v * 3), (x) => x / 10000); o += v * 6; const nor = Float32Array.from(new Int8Array(b, o, v * 3), (x) => x / 127); o += v * 3 + (v * 3) % 2; const idx = new Uint16Array(b, o, i); o += i * 2;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v * 2), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return [g, m]; });
}
/** Relevo que se desloca de verdade quando a pessoa anda (paralaxe): até 9 m, desce o olhar pela altura guardada no azul da imagem de rugosidade. `fundo` e `metros` em metros. */
export const comFundo = (fundo, metros) => (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', `vec2 uvP; vec2 uvDe() { return vMapUv; }
#define vMapUv uvP
#define vNormalMapUv uvP
#define vRoughnessMapUv uvP
#define vAoMapUv uvP
void main() { uvP = uvDe(); float some = ${(fundo / metros).toFixed(5)} * smoothstep(9., 5., length(vViewPosition));
  { vec2 dU = fwidth(uvP); float nv = max(log2(max(dU.x, dU.y) * 512.), 0.); vec3 vT = normalize(vViewPosition) * getTangentFrame(-vViewPosition, normalize(vNormal), uvP);
    if (some > 0. && abs(vT.z) > .05) { vec2 passo = -vT.xy / max(abs(vT.z), .3) * some / 8.; float ca = 0., an = 0., d = 1. - textureLod(roughnessMap, uvP, nv).b; for (int i = 0; i < 8 && ca < d; i++) { an = d - ca; uvP += passo; ca += .125; d = 1. - textureLod(roughnessMap, uvP, nv).b; } uvP -= passo * clamp((ca - d) / max(ca - d + an, .001), 0., 1.); } }`); };
/** Só a imagem, para compor com um desenho ou ler num shader. */
export const imagem = (k) => IMG[k] ?? null, soCor = (k) => (IMG[k] ? textura(k, 1, true) : null);
/** Peças do carro: [geometria, material], com a frente em −x e as rodas em y = 0. */
export const carroDeFoto = (longe) => CARRO[longe ? 'longe' : 'perto']?.map(([g, m]) => [g.clone(), m]);
