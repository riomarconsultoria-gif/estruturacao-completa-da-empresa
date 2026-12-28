// Materiais fotografados do 3D ao vivo (Poly Haven, CC0) e carro ("CarConcept", Khronos glTF Sample Assets, CC-BY 4.0; reduzido, sem marca).
// Ficam na memória antes de a cena ser montada. Se algum não carregar, entra o material desenhado de antes.
import * as THREE from 'three';

const PASTA = 'assets/material/', IMG = {}, CARRO = {}, FEITAS = {};
const NOMES = ['madeira', 'deck', 'assoalho', 'pedra', 'reboco', 'concreto', 'porcelanato', 'asfalto', 'grama', 'linho', 'casca'], RAMOS = ['galho', 'ramo']; // RAMOS: folhas fotografadas com transparência, sem relevo
const pega = async (nome) => { const r = await fetch(PASTA + nome); if (!r.ok) throw new Error(`${nome}: ${r.status}`); return r; };
export async function carregarFotos() {
  const uma = (k) => pega(`${k}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })).then((i) => { IMG[k] = i; }), um = (k, f) => pega(f).then((r) => r.json()).then((t) => { CARRO[k] = abrirCarro(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer); });
  const feitos = await Promise.allSettled([...NOMES.flatMap((k) => [uma(k), uma(`${k}-relevo`)]), ...RAMOS.map(uma), um('perto', 'carro.json'), um('longe', 'carro-longe.json')]);
  feitos.forEach((f) => f.status === 'rejected' && console.warn('Material não carregou:', f.reason));
}
function textura(k, metros, cor) { return (FEITAS[`${k}|${metros}`] ??= (() => { const t = new THREE.Texture(IMG[k]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / metros); t.anisotropy = 8; if (cor) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; })()); }
/** Cor e relevo da foto, em escala real: `metros` é o lado da imagem no mundo (as UV vêm em metros). Devolve null se a foto não carregou. */
export const foto = (k, metros, relevo = 1) => (IMG[k] && IMG[`${k}-relevo`] ? { map: textura(k, metros, true), normalMap: textura(`${k}-relevo`, metros), normalScale: new THREE.Vector2(relevo, relevo) } : null);

function abrirCarro(b) { // cabeçalho com [material, vértices, índices]; depois posição (décimos de milímetro), normal e índices
  const n = new DataView(b).getUint32(0, true), partes = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  return partes.map(([m, v, i]) => { const pos = Float32Array.from(new Int16Array(b, o, v * 3), (x) => x / 10000); o += v * 6; const nor = Float32Array.from(new Int8Array(b, o, v * 3), (x) => x / 127); o += v * 3 + (v * 3) % 2; const idx = new Uint16Array(b, o, i); o += i * 2;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v * 2), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return [g, m]; });
}
/** Só a imagem, para compor com um desenho ou ler num shader. */
export const imagem = (k) => IMG[k] ?? null, soCor = (k) => (IMG[k] ? textura(k, 1, true) : null);
/** Peças do carro: [geometria, material], com a frente em −x e as rodas em y = 0. */
export const carroDeFoto = (longe) => CARRO[longe ? 'longe' : 'perto']?.map(([g, m]) => [g.clone(), m]);
