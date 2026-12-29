// Vistas em foto: quando a câmera para num destes pontos, a cena 3D "revela" uma imagem 360° renderizada fora do aparelho, da mesma posição. Quando ela anda, a foto continua colada nas paredes e nos móveis até a do próximo ponto entrar.
// Com a foto na tela o aparelho desenha só ela e a água, que continua ao vivo. Imagens feitas por verano/render (monta.py e fotografa.py).
import * as THREE from 'three';

const PASTA = 'assets/vistas/', LOTE = 'Q3-L11', RUA = [['rua', -20.8095, 1.65, 49.1786], ['rua-pe', -20.8095, 1.65, 52.1786]];
/** De onde se vê o condomínio inteiro (m): tela deitada e em pé. O ponto é fixo para a foto encaixar; quem se ajusta à tela é a lente. */
export const MIRANTE = [[0, 79.916, 173.8815], [-276.242, 291.863, 0]];
const INTEIRA = [0, 0, 1, 1], VISTAS = { // casa: arquivo, posição da câmera (m); "-pe" é a do celular em pé, quando a câmera fica em outro ponto
  sobrado: [...RUA, ['sala', -19.6095, 1.95, 31.7786], ['jantar', -19.7095, 1.95, 26.4786], ['suite', -22.8895, 5.21, 26.1786], ['suite-pe', -23.4095, 5.21, 31.3786], ['quintal', -14.5095, 1.95, 11.9786]],
  terrea: [...RUA, ['sala', -18.7095, 1.95, 32.2786], ['jantar', -18.9095, 1.95, 22.5786], ['suite', -22.8595, 1.96, 27.6286], ['suite-pe', -24.1095, 1.96, 23.4786], ['quintal', -14.5095, 1.95, 12.9786]],
  chale: [...RUA, ['sala', -20.3095, 1.95, 33.2786], ['jantar', -19.8095, 1.96, 26.5786], ['suite', -20.6095, 4.85, 26.9286], ['quintal', -14.5095, 1.95, 13.9786]],
  concreto: [...RUA, ['sala', -20.1095, 1.95, 30.9786], ['jantar', -19.8095, 1.96, 26.5786], ['suite', -22.3895, 5.25, 27.3786], ['suite-pe', -22.7595, 5.25, 31.3786], ['quintal', -14.5095, 1.95, 12.9786]],
  lazer: [['portaria', -97.2619, 1.65, 71.6119], ['clube', -96.5381, 1.65, -2.669], ['padel', -88.9833, 1.65, -71.069], ['poliesportiva', -100.3381, 1.65, -10.3595], ['salao', -103.9571, 1.77, 25.1976], ['areia', -86.0429, 1.65, -29.8118], ['fogo', -94.0048, 1.65, 3.3024], ['quadras', -103.4143, 1.65, -39.2214], ['playground', -102.9619, 1.65, -1.1309]],
  alto: [['alto', ...MIRANTE[0], [.32222, .18889, .35556, .4]], ['alto-pe', ...MIRANTE[1], [.61667, .05556, .26667, .34444]]] }; // do alto a foto é só o pedaço do 360° que a tela alcança: começo e tamanho, de 0 a 1
/** Pastas com as fotos já calculadas; o resto fica no 3D. */ const PRONTAS = ['sobrado', 'terrea', 'chale', 'concreto', 'lazer', 'alto'];
/** Pasta das fotos que valem agora, ou nada. De dia e sem vizinhas; na casa, só neste lote, com pintura clara e sem medidas. Em portaria e clube, 'perto' avisa que há casa de pé à vista: ela não está na foto. */
export function pastaDe(e, perto) {
  if (e.tarde || e.dia || e.habitada || e.voando || !e.pronto || e.modo === 'aereo') return null;
  const k = e.modo === 'geral' ? !e.casa && 'alto' : e.lugarId ? !perto && 'lazer' : e.lote === LOTE && e.casa && !e.familia && e.pintura === 'clara' && !e.medidas && e.modelo;
  return PRONTAS.includes(k) ? k : null;
}

// De cada ponto de foto fica guardado até onde a vista alcança em toda a volta (mapa de fundura, seis faces num quadro só). É feito com a foto cheia na tela, quando o aparelho está à toa.
const FACE = (leve) => (leve ? 384 : 640), PERTO = .1, LONGE = 900, LADOS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
const suave = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Foto colada na geometria (projective texture mapping): 've' diz se o ponto era visível de onde a foto foi tirada; 'cola' traz a cor da foto naquele ponto e quanto ela vale. */
export const COLA = `
  vec4 daFoto(sampler2D foto, vec4 faixa, vec3 r) { r = normalize(r); vec2 t = (vec2(.5 + atan(r.x, -r.z) / 6.2831853, .5 + asin(clamp(r.y, -1., 1.)) / 3.14159265) - faixa.xy) / faixa.zw; return textureLod(foto, faixa.z < 1. ? clamp(t, .0005, .9995) : t, 0.); }
  float ve(sampler2D mapa, vec3 r, float folga) { vec3 a = abs(r); vec2 q; float f, k; if (a.x >= a.y && a.x >= a.z) { f = a.x; k = r.x > 0. ? 0. : 1.; q = vec2(r.z * sign(r.x), r.y); } else if (a.z >= a.y) { f = a.z; k = r.z > 0. ? 2. : 3.; q = vec2(-r.x * sign(r.z), r.y); } else { f = a.y; k = r.y > 0. ? 4. : 5.; q = vec2(-r.x * sign(r.y), -r.z); }
    vec2 t = vec2(textureSize(mapa, 0)), px = 1. / t; float s = 0., lado = t.y * .5; for (int i = 0; i < 4; i++) { vec2 c = clamp(q / f * .5 + .5 + (vec2(i & 1, i >> 1) - .5) / lado, .6 / lado, 1. - .6 / lado); float z = textureLod(mapa, (vec2(mod(k, 3.), floor(k / 3.)) + c) / vec2(3., 2.), 0.).r; s += step(f, ${(PERTO * LONGE).toFixed(1)} / (${LONGE}. - z * ${(LONGE - PERTO).toFixed(1)}) * (1.015 + folga) + .04); } return s * .25; }
  vec4 cola(sampler2D foto, vec4 faixa, sampler2D mapa, vec3 centro, float anda, vec3 W, vec3 N, vec3 olhar, bool ceu) { if (anda < .5) return daFoto(foto, faixa, olhar); vec3 r = ceu ? olhar * ${LONGE * .9}. : W - centro; vec4 f = daFoto(foto, faixa, r); if (ceu) { f.a *= ve(mapa, r, 0.); return f; }
    float raso = abs(dot(N, normalize(r))); f.a *= ve(mapa, r, .004 / max(raso, .04)) * smoothstep(.12, .4, raso / max(abs(dot(N, olhar)), .02)); return f; } // de raspão a foto não tem ponto que chegue: ali vale o 3D`;

export function criarRevelar(luzes, leve) {
  const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true; const v = (value) => ({ value });
  const u = { foto: v(nada), alfa: v(0), mapa: v(nada), centro: v(new THREE.Vector3()), anda: v(0), faixa: v(new THREE.Vector4(...INTEIRA)), foto2: v(nada), alfa2: v(0), mapa2: v(nada), centro2: v(new THREE.Vector3()), anda2: v(0), faixa2: v(new THREE.Vector4(...INTEIRA)) }; // 1: a foto de onde a câmera saiu; 2: a de onde ela chega. Quem põe na tela é imagem.js; a transparência do arquivo é o recorte onde a água continua ao vivo
  luzes.forEach((l) => l.layers.enable(1)); const arquivos = {}, mapas = {}, espia = new THREE.PerspectiveCamera(90, 1, PERTO, LONGE); espia.matrixAutoUpdate = false;
  let A = { k: null, t: null }, B = { k: null, t: null }, parada = 0, calada = false, noPonto = false;
  const baixar = (k) => (arquivos[k] ??= fetch(`${PASTA}${k}.webp`).then((r) => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return r.blob(); }).catch((e) => { console.warn('Vista em foto não carregou; fica o 3D:', e); return null; }));
  const soltar = (s) => { s.k = null; s.t?.dispose(); s.t = null; };
  async function abrir(s, k, limite) {
    soltar(s); s.k = k; const b = await baixar(k); if (!b || s.k !== k) return; const i = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', ...(limite && !k.startsWith('alto/') && { resizeWidth: limite, resizeHeight: limite / 2, resizeQuality: 'high' }) }); if (s.k !== k) return i.close();
    const t = new THREE.Texture(i); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; t.onUpdate = () => i.close(); s.t = t;
  }
  const ponto = (k) => { const [casa, n] = k.split('/'), [, x, y, z] = VISTAS[casa].find(([a]) => a === n); return new THREE.Vector3(x, y, z); };
  const usar = (s, n) => { u['foto' + n].value = s.t ?? nada; u['mapa' + n].value = mapas[s.k]?.n === 6 ? mapas[s.k].alvo.depthTexture : nada; if (s.k) { u['centro' + n].value.copy(ponto(s.k)); const [casa, nome] = s.k.split('/'); u['faixa' + n].value.set(...(VISTAS[casa].find(([a]) => a === nome)[4] ?? INTEIRA)); } };
  return { u,
    /** A foto cobre a tela inteira? */ get cheia() { return noPonto && u.alfa.value >= 1; }, get aberta() { return noPonto && Math.max(u.alfa.value, u.alfa2.value) > .4; },
    /** Sem foto enquanto a cena é retratada em outra hora ou com outra casa. */
    calar(sim) { calada = sim; if (sim) u.alfa.value = u.alfa2.value = 0; },
    /** Baixa as fotos desta casa sem pressa, para a primeira parada já revelar, e solta as da casa anterior. */
    preparar(casa, emPe) {
      for (const k in arquivos) if (!k.startsWith(casa + '/')) delete arquivos[k]; for (const k in mapas) { mapas[k].alvo.depthTexture.dispose(); mapas[k].alvo.dispose(); delete mapas[k]; } // a casa mudou: o que a vista alcança também
      if (!PRONTAS.includes(casa)) return;
      const l = VISTAS[casa].map(([k]) => k); (async () => { for (const k of l) if (k.endsWith('-pe') ? emPe : !(emPe && l.includes(k + '-pe'))) await baixar(`${casa}/${k}`); })();
    },
    /** Com a foto cheia na tela: guarda a fundura vista de um ponto, uma face por chamada. Devolve se ainda falta algo. */
    mapear(R, cena, casa) {
      if (casa === 'alto') return false; // do alto a foto só vale parada: arrastou, volta o 3D
      const falta = [A.k?.split('/')[1], ...VISTAS[casa].map(([k]) => k)].map((n) => `${casa}/${n}`).find((k) => arquivos[k] && (mapas[k]?.n ?? 0) < 6); if (!falta) return false;
      const L = FACE(leve), m = (mapas[falta] ??= { n: 0, alvo: new THREE.WebGLRenderTarget(L * 3, L * 2, { depthTexture: new THREE.DepthTexture(L * 3, L * 2), generateMipmaps: false }) }), i = m.n++, f = new THREE.Vector3(...LADOS[i]), cima = new THREE.Vector3(0, i < 4 ? 1 : 0, i < 4 ? 0 : -1);
      espia.matrix.makeBasis(f.clone().cross(cima), cima, f.clone().negate()).setPosition(ponto(falta)); espia.updateMatrixWorld(true); m.alvo.viewport.set(i % 3 * L, (i / 3 | 0) * L, L, L); m.alvo.scissor.copy(m.alvo.viewport); m.alvo.scissorTest = true; const era = R.getRenderTarget(); R.setRenderTarget(m.alvo); R.render(cena, espia); R.setRenderTarget(era); if (m.n === 6) usar(A, ''); return true;
    },
    /** casa: a pasta das fotos que valem agora (pastaDe), ou nada. destino: para onde a câmera está voando. */
    quadro(dt, pos, casa, R, seco, destino) {
      const em = (p) => casa && !calada && p && VISTAS[casa].find(([, x, y, z]) => Math.abs(p.x - x) < .03 && Math.abs(p.y - y) < .03 && Math.abs(p.z - z) < .03)?.[0], w = em(pos), aqui = w && `${casa}/${w}`, d = !w && !seco && em(destino), vai = aqui || (d && `${casa}/${d}`), M = Math.min(R.capabilities.maxTextureSize, leve ? 4096 : 1e9); noPonto = !!w; parada = w ? parada + dt : 0;
      if (vai && A.k !== vai && B.k !== vai && (d || parada > .15)) abrir(B, vai, M < 5120 ? M : 0).catch((e) => console.warn('Vista em foto não abriu; fica o 3D:', e));
      const a = u.alfa, b = u.alfa2, tem = (s) => mapas[s.k]?.n === 6; // sem o mapa de fundura a foto só vale no próprio ponto
      if (aqui && A.k === aqui) { a.value = seco ? 1 : Math.min(1, a.value + dt / .9); b.value = Math.max(0, b.value - dt / .3); }
      else {
        a.value = casa && !calada && A.t && tem(A) && a.value > 0 && !seco ? Math.min(a.value, 1 - suave(pos.distanceTo(ponto(A.k)), 8, 18)) : Math.max(0, seco ? 0 : a.value - dt / .3);
        if (aqui && B.k === aqui && B.t) b.value = seco ? 1 : Math.min(1, b.value + dt / .9); else if (d && B.k === vai && B.t && tem(B)) { const P = ponto(B.k), total = A.k ? ponto(A.k).distanceTo(P) : 6; b.value = Math.max(b.value, suave(1 - pos.distanceTo(P) / Math.max(total, 1), .3, .95)); } else b.value = Math.max(0, b.value - dt / .3);
        if (aqui && B.k === aqui && b.value >= 1) { soltar(A); [A, B] = [B, A]; a.value = 1; b.value = 0; }
      }
      if (!vai && b.value === 0 && B.k) soltar(B); if (!vai && a.value === 0 && A.k) soltar(A); // solta a memória
      usar(A, ''); usar(B, '2'); u.anda.value = +(A.k !== aqui); u.anda2.value = +(B.k !== aqui);
    } };
}
