// Vistas paradas em foto: quando a câmera para num destes pontos, a cena 3D "revela" uma imagem 360° renderizada fora do aparelho, da mesma posição.
// Com a foto na tela o aparelho desenha só ela e a água, que continua ao vivo. Imagens feitas por verano/render (monta.py e fotografa.py).
import * as THREE from 'three';

const PASTA = 'assets/vistas/', LOTE = 'Q3-L11', MODELO = 'sobrado';
const VISTAS = [ // arquivo, posição da câmera (m)
  ['rua', -20.8095, 1.65, 49.1786], ['rua-pe', -20.8095, 1.65, 52.1786], ['sala', -19.6095, 1.95, 31.7786], ['jantar', -19.7095, 1.95, 26.4786],
  ['suite', -22.8895, 5.21, 26.1786], ['suite-pe', -23.4095, 5.21, 31.3786], ['quintal', -14.5095, 1.95, 11.9786]];
/** Só vale para a casa que está na foto: este lote, este modelo, de dia, pintura clara, sem vizinhas e sem medidas. */
export const servePara = (e) => e.lote === LOTE && e.modelo === MODELO && e.casa && e.pronto && !e.familia && e.pintura === 'clara' && !e.tarde && !e.dia && !e.habitada && !e.medidas && !e.voando && e.modo === 'chao';

export function criarRevelar(cena, luzes, leve) {
  const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
  const u = { foto: { value: nada }, alfa: { value: 0 } }, esfera = new THREE.SphereGeometry(1, 48, 24), arquivos = {};
  // fundo: a foto inteira atrás da água ao vivo. frente: a foto por cima de tudo, com um recorte (transparência do arquivo) onde aparece água
  const pele = (frente) => { const o = new THREE.Mesh(esfera, new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: frente, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform sampler2D foto; uniform float alfa; void main() { vec3 n = normalize(v); vec4 c = textureLod(foto, vec2(.5 + atan(n.x, -n.z) / 6.2831853, .5 + asin(clamp(n.y, -1., 1.)) / 3.14159265), 0.); gl_FragColor = vec4(c.rgb, ${frente ? 'alfa * c.a' : '1.'}); }` }));
    o.frustumCulled = false; o.renderOrder = frente ? 1000 : -1000; o.visible = false; o.layers.enable(1); cena.add(o); return o; };
  const fundo = pele(false), frente = pele(true); luzes.forEach((l) => l.layers.enable(1));
  let atual = null, texto = null, parada = 0, calada = false;
  const baixar = (k) => (arquivos[k] ??= fetch(`${PASTA}${k}.webp`).then((r) => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return r.blob(); }).catch((e) => { console.warn('Vista em foto não carregou; fica o 3D:', e); return null; }));
  async function abrir(k, limite) {
    const b = await baixar(k); if (!b || atual !== k) return; const i = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', ...(limite && { resizeWidth: limite, resizeHeight: limite / 2, resizeQuality: 'high' }) }); if (atual !== k) return i.close();
    const t = new THREE.Texture(i); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; t.onUpdate = () => i.close(); texto?.dispose(); texto = t; u.foto.value = t; pronta = k;
  }
  let pronta = null;
  return {
    /** Vale a foto agora? */ get cheia() { return u.alfa.value >= 1; }, get aberta() { return u.alfa.value > .4; },
    /** Sem foto enquanto a cena é retratada em outra hora ou com outra casa. */
    calar(sim) { calada = sim; if (sim) { u.alfa.value = 0; frente.visible = fundo.visible = false; } },
    /** Baixa as fotos deste lote sem pressa, para a primeira parada já revelar. */
    preparar(emPe) { (async () => { for (const [k] of VISTAS) if (k.endsWith('-pe') ? emPe : !(emPe && (k === 'rua' || k === 'suite'))) await baixar(k); })(); },
    quadro(dt, pos, vale, R, seco) {
      const v = vale && !calada && VISTAS.find(([, x, y, z]) => Math.abs(pos.x - x) < .03 && Math.abs(pos.y - y) < .03 && Math.abs(pos.z - z) < .03)?.[0]; parada = v ? parada + dt : 0;
      if (v && parada > .15 && atual !== v) { atual = v; const m = Math.min(R.capabilities.maxTextureSize, leve ? 4096 : 1e9); abrir(v, m < 5120 ? m : 0).catch((e) => console.warn('Vista em foto não abriu; fica o 3D:', e)); }
      const mostra = v && pronta === v; u.alfa.value = seco ? +!!mostra : Math.min(1, Math.max(0, u.alfa.value + (mostra ? dt / .9 : -dt / .3)));
      frente.visible = u.alfa.value > 0; fundo.visible = u.alfa.value >= 1; fundo.position.copy(pos); frente.position.copy(pos);
      if (!v && u.alfa.value === 0 && atual) { atual = pronta = null; texto?.dispose(); texto = null; u.foto.value = nada; } // solta a memória
    } };
}
