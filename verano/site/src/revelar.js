// Vistas paradas em foto: quando a câmera para num destes pontos, a cena 3D "revela" uma imagem 360° renderizada fora do aparelho, da mesma posição.
// Com a foto na tela o aparelho desenha só ela e a água, que continua ao vivo. Imagens feitas por verano/render (monta.py e fotografa.py).
import * as THREE from 'three';

const PASTA = 'assets/vistas/', LOTE = 'Q3-L11', RUA = [['rua', -20.8095, 1.65, 49.1786], ['rua-pe', -20.8095, 1.65, 52.1786]];
const VISTAS = { // casa: arquivo, posição da câmera (m); "-pe" é a do celular em pé, quando a câmera fica em outro ponto
  sobrado: [...RUA, ['sala', -19.6095, 1.95, 31.7786], ['jantar', -19.7095, 1.95, 26.4786], ['suite', -22.8895, 5.21, 26.1786], ['suite-pe', -23.4095, 5.21, 31.3786], ['quintal', -14.5095, 1.95, 11.9786]],
  terrea: [...RUA, ['sala', -18.7095, 1.95, 32.2786], ['jantar', -18.9095, 1.95, 22.5786], ['suite', -22.8595, 1.96, 27.6286], ['suite-pe', -24.1095, 1.96, 23.4786], ['quintal', -14.5095, 1.95, 12.9786]],
  chale: [...RUA, ['sala', -20.3095, 1.95, 33.2786], ['jantar', -19.8095, 1.96, 26.5786], ['suite', -20.6095, 4.85, 26.9286], ['quintal', -14.5095, 1.95, 13.9786]],
  concreto: [...RUA, ['sala', -20.1095, 1.95, 30.9786], ['jantar', -19.8095, 1.96, 26.5786], ['suite', -22.3895, 5.25, 27.3786], ['suite-pe', -22.7595, 5.25, 31.3786], ['quintal', -14.5095, 1.95, 12.9786]],
  lazer: [['portaria', -97.2619, 1.65, 71.6119], ['clube', -96.5381, 1.65, -2.669]] };
/** Pastas com as fotos já calculadas; o resto fica no 3D. */ const PRONTAS = ['sobrado'];
/** Pasta das fotos que valem agora, ou nada. De dia e sem vizinhas; na casa, só neste lote, com pintura clara e sem medidas. Em portaria e clube, 'perto' avisa que há casa de pé à vista: ela não está na foto. */
export function pastaDe(e, perto) {
  if (e.tarde || e.dia || e.habitada || e.voando || !e.pronto || e.modo !== 'chao') return null;
  const k = e.lugarId ? !perto && 'lazer' : e.lote === LOTE && e.casa && !e.familia && e.pintura === 'clara' && !e.medidas && e.modelo;
  return PRONTAS.includes(k) ? k : null;
}

export function criarRevelar(luzes, leve) {
  const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
  const u = { foto: { value: nada }, alfa: { value: 0 } }, arquivos = {}; luzes.forEach((l) => l.layers.enable(1)); // quem põe a foto na tela é imagem.js; a transparência do arquivo é o recorte onde a água continua ao vivo
  let atual = null, texto = null, parada = 0, calada = false;
  const baixar = (k) => (arquivos[k] ??= fetch(`${PASTA}${k}.webp`).then((r) => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return r.blob(); }).catch((e) => { console.warn('Vista em foto não carregou; fica o 3D:', e); return null; }));
  async function abrir(k, limite) {
    const b = await baixar(k); if (!b || atual !== k) return; const i = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', ...(limite && { resizeWidth: limite, resizeHeight: limite / 2, resizeQuality: 'high' }) }); if (atual !== k) return i.close();
    const t = new THREE.Texture(i); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; t.onUpdate = () => i.close(); texto?.dispose(); texto = t; u.foto.value = t; pronta = k;
  }
  let pronta = null;
  return { u,
    /** Vale a foto agora? */ get cheia() { return u.alfa.value >= 1; }, get aberta() { return u.alfa.value > .4; },
    /** Sem foto enquanto a cena é retratada em outra hora ou com outra casa. */
    calar(sim) { calada = sim; if (sim) u.alfa.value = 0; },
    /** Baixa as fotos desta casa sem pressa, para a primeira parada já revelar, e solta as da casa anterior. */
    preparar(casa, emPe) {
      for (const k in arquivos) if (!k.startsWith(casa + '/')) delete arquivos[k];
      if (!PRONTAS.includes(casa)) return;
      const l = VISTAS[casa].map(([k]) => k); (async () => { for (const k of l) if (k.endsWith('-pe') ? emPe : !(emPe && l.includes(k + '-pe'))) await baixar(`${casa}/${k}`); })();
    },
    /** casa: a pasta das fotos que valem agora (pastaDe), ou nada. */
    quadro(dt, pos, casa, R, seco) {
      const w = casa && !calada && VISTAS[casa].find(([, x, y, z]) => Math.abs(pos.x - x) < .03 && Math.abs(pos.y - y) < .03 && Math.abs(pos.z - z) < .03)?.[0], v = w && `${casa}/${w}`; parada = v ? parada + dt : 0;
      if (v && parada > .15 && atual !== v) { atual = v; const m = Math.min(R.capabilities.maxTextureSize, leve ? 4096 : 1e9); abrir(v, m < 5120 ? m : 0).catch((e) => console.warn('Vista em foto não abriu; fica o 3D:', e)); }
      const mostra = v && pronta === v; u.alfa.value = seco ? +!!mostra : Math.min(1, Math.max(0, u.alfa.value + (mostra ? dt / .9 : -dt / .3)));
      if (!v && u.alfa.value === 0 && atual) { atual = pronta = null; texto?.dispose(); texto = null; u.foto.value = nada; } // solta a memória
    } };
}
