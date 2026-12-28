// A câmera do 3D ao vivo. A cena é desenhada em luz linear, sem corte de brilho, e só depois vira imagem: sombra nos encontros, brilho em volta do que é claro,
// raios de sol, borrão de movimento nos voos e a mesma revelação das fotos (AgX, contraste médio-alto). A foto 360° da vista parada entra nesta mesma passada.
import * as THREE from 'three';
import { COLA } from './revelar.js';

// Vale para tudo o que é revelado, inclusive a comparação e a foto para guardar.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * max( color * toneMappingExposure, 0. );
  color = mat3( .856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859 ) * color;
  color = ( log2( max( color, 1e-10 ) ) + 12.47393 ) / 16.5; color = clamp( ( color - .606 ) * 1.2 + .606, 0., 1. );
  color = mat3( 1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405 ) * agxDefaultContrastApprox( color );
  return clamp( LINEAR_REC2020_TO_LINEAR_SRGB * pow( max( color, 0. ), vec3( 2.2 ) ), 0., 1. ); }`);

const LUGAR = 'uniform sampler2D fundura; uniform mat4 inv; vec3 em(vec2 q) { vec4 v = inv * vec4(vec3(q, textureLod(fundura, q, 0.).r) * 2. - 1., 1.); return v.xyz / v.w; }';
const PONTILHADO = 'float pontilhado(vec2 q) { return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }';

export function criarImagem(R, leve) {
  const tela = new THREE.Scene(), olho = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; tela.add(quad);
  const alvo = (o) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const luz = alvo({ depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) }), [cantoA, cantoB] = [0, 1].map(() => alvo({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })), [claroA, claroB, largoA, largoB, raioA] = [0, 1, 2, 3, 4].map(() => alvo());
  const v = (value) => ({ value }), inv = v(new THREE.Matrix4()), fundura = v(luz.depthTexture), cor = v(luz.texture), exposicao = v(1), px = v(new THREE.Vector2()), sol = v(new THREE.Vector3()), nada = new THREE.Texture();
  const passe = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped, fragmentShader: `varying vec2 p; ${fragmentShader}`, vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }' });
  // Oclusão: 16 giros por bloco de 4 x 4 pontos, que é o tamanho do alisa; assim o pontilhado some por inteiro. Em cada ponto, quanto do que está em volta tapa a luz. Metade da resolução; o raio cresce com a distância, para valer também do alto.
  const N = leve ? 6 : 9, canto = passe(`${LUGAR} ${PONTILHADO} uniform vec2 px, tela; 
    vec3 ex(vec2 q) { return em((floor(q / px) + .5) * px); } // no centro do ponto: no meio de dois, o arredondamento vira listra
    void main() { vec2 o = (floor(p / px - .25) + .5) * px; vec3 P = em(o); if (textureLod(fundura, o, 0.).r >= 1.) { gl_FragColor = vec4(1., 1e4, 0., 1.); return; }
      vec3 a = em(o + vec2(px.x, 0.)) - P, b = P - em(o - vec2(px.x, 0.)), c = em(o + vec2(0., px.y)) - P, d = P - em(o - vec2(0., px.y)), N0 = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
      float r = clamp(-P.z * .07, .32, 5.), alcance = min(r * tela.y / -P.z, .16), g = float((int(gl_FragCoord.x) % 4 * 4 + int(gl_FragCoord.y) % 4) * 7 % 16) * .3927, s = 0.; vec2 v = vec2(cos(g), sin(g)); const mat2 VIRA = mat2(${Math.cos(31.4 / N).toFixed(5)}, ${Math.sin(31.4 / N).toFixed(5)}, ${(-Math.sin(31.4 / N)).toFixed(5)}, ${Math.cos(31.4 / N).toFixed(5)});
      for (int i = 0; i < ${N}; i++) { v = VIRA * v; vec3 q = ex(o + v * vec2(tela.x, 1.) * (float(i) + .5) / ${N}. * alcance) - P; float qq = dot(q, q), f = max(r * r - qq, 0.); s += f * f * f * max((dot(q, N0) + P.z * .002) / (qq + .01 * r * r), 0.); }
      gl_FragColor = vec4(max(0., 1. - s * 2.2 / (r * r * r * r * r * ${N}.)), -P.z, 0., 1.); }`, { fundura, inv, px, tela: v(new THREE.Vector2()) });
  const alisa = passe(`uniform sampler2D t; void main() { ivec2 aqui = ivec2(gl_FragCoord.xy), fim = textureSize(t, 0) - 1; vec2 c = texelFetch(t, aqui, 0).rg; float s = 0., w = 0.; for (int i = -1; i < 3; i++) for (int j = -1; j < 3; j++) { vec2 q = texelFetch(t, clamp(aqui + ivec2(i, j), ivec2(0), fim), 0).rg; float k = max(0., 1. - abs(q.y - c.y) / (.04 * c.y + .02)) + 1e-4; s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`, { t: v(null) });
  const claro = passe(`uniform sampler2D cor; uniform vec2 px; uniform float exposicao; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = min(texture2D(cor, p + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb * exposicao, 24.); c += q / (1. + max(q.r, max(q.g, q.b)) * .2); } c *= .25; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.9, 2.6, m), 1.); }`, { cor, px, exposicao });
  const borra = passe(`uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, p).rgb * .227; c += (texture2D(t, p + d * 1.385).rgb + texture2D(t, p - d * 1.385).rgb) * .316; c += (texture2D(t, p + d * 3.231).rgb + texture2D(t, p - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`, { t: v(null), d: v(new THREE.Vector2()) });
  // Luz no ar: do ponto até o sol na tela, quanto do caminho é céu aberto.
  const raio = passe(`uniform sampler2D fundura; uniform vec3 sol; ${PONTILHADO} void main() { vec2 d = (sol.xy - p) / 20.; float k = pontilhado(gl_FragCoord.xy), s = 0.; for (int i = 0; i < 20; i++) { vec2 q = p + d * (float(i) + k); s += step(1., textureLod(fundura, q, 0.).r) * step(0., q.y) * step(q.y, 1.) * (1. - float(i) / 26.); } gl_FragColor = vec4(vec3(s / 12.5), 1.); }`, { fundura, sol });
  const revela = passe(`uniform sampler2D cor, canto, perto, largo, raios, foto, foto2; uniform highp sampler2D mapa, mapa2; uniform vec3 centro, centro2; uniform vec4 faixa, faixa2; uniform float anda, anda2, alfa2; uniform vec2 px; uniform vec3 sol, corSol; uniform mat4 mundo, era; uniform float exposicao, alfa, so, simples, mexe, grao; ${LUGAR} ${PONTILHADO} ${COLA}
    void main() { float d = textureLod(fundura, p, 0.).r; vec4 longe = inv * vec4(p * 2. - 1., 1., 1.); vec3 olhar = normalize(mat3(mundo) * longe.xyz), c = texture2D(cor, p).rgb;
      if (mexe > 0.) { vec4 w = inv * vec4(vec3(p, d) * 2. - 1., 1.), a = era * mundo * vec4(w.xyz / w.w, 1.); vec2 passo = clamp((p - (a.xy / a.w * .5 + .5)) * mexe, -.025, .025); if (dot(passo, passo) > 1e-7) { float k = pontilhado(gl_FragCoord.xy) - .5; c = vec3(0.); for (int i = 0; i < 8; i++) c += texture2D(cor, p + passo * ((float(i) + .5 + k) / 8. - .5)).rgb; c *= .125; } }
      if (simples < .5) { float z = -em(p).z, s = 0., w = 0.; ivec2 base = ivec2(floor(gl_FragCoord.xy * .5 - .5)), fim = textureSize(canto, 0) - 1; for (int i = 0; i < 4; i++) { vec2 q = texelFetch(canto, clamp(base + ivec2(i & 1, i >> 1), ivec2(0), fim), 0).rg; float k = 1. / (.02 + abs(q.y - z) / z); s += q.x * k; w += k; }
        float claridade = dot(c, vec3(.3, .59, .11)) * exposicao; c *= mix(vec3(1.), pow(vec3(s / w), vec3(.92, 1., 1.05)), (1. - .45 * smoothstep(.5, 2.5, claridade)) * step(d, .999999));
        c += (texture2D(perto, p).rgb * .1 + texture2D(largo, p).rgb * .12) / exposicao; float r = sol.z * texture2D(raios, p).r; vec2 ate = (sol.xy - p) * vec2(px.y / px.x, 1.); c += corSol * r * (.16 + .5 * exp(-dot(ate, ate) * 5.)); }
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      if (alfa + alfa2 > 0.) { vec3 P = em(p), W = (mundo * vec4(P, 1.)).xyz, N = vec3(0., 1., 0.); bool ceu = d >= 1.; if (anda + anda2 > 0. && !ceu) { vec3 a = em(p + vec2(px.x, 0.)) - P, b = P - em(p - vec2(px.x, 0.)), e = em(p + vec2(0., px.y)) - P, g = P - em(p - vec2(0., px.y)); N = mat3(mundo) * normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(e.z) < abs(g.z) ? e : g)); } // a foto de onde a câmera saiu e, por cima, a de onde ela chega
        if (alfa > 0.) { vec4 f = cola(foto, faixa, mapa, centro, anda, W, N, olhar, ceu); gl_FragColor.rgb = mix(gl_FragColor.rgb, f.rgb, so > .5 && ceu ? 1. : alfa * f.a); }
        if (alfa2 > 0.) { vec4 f = cola(foto2, faixa2, mapa2, centro2, anda2, W, N, olhar, ceu); gl_FragColor.rgb = mix(gl_FragColor.rgb, f.rgb, alfa2 * f.a); } }
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + grao, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016 * (1. - max(alfa, alfa2) * .6); }`,
  { cor, canto: v(cantoB.texture), perto: v(claroA.texture), largo: v(largoA.texture), raios: v(raioA.texture), foto: v(nada), foto2: v(nada), mapa: v(nada), mapa2: v(nada), centro: v(null), centro2: v(null), faixa: v(null), faixa2: v(null), anda: v(0), anda2: v(0), alfa2: v(0), fundura, inv, px, sol, corSol: v(new THREE.Color()), mundo: v(new THREE.Matrix4()), era: v(new THREE.Matrix4()), exposicao, alfa: v(0), so: v(0), simples: v(0), mexe: v(0), grao: v(0) }, true);
  const fazer = (m, t, us) => { for (const k in us) if (us[k].isVector2) m.uniforms[k].value.copy(us[k]); else m.uniforms[k].value = us[k]; quad.material = m; R.setRenderTarget(t); R.render(tela, olho); };
  const u = revela.uniforms, passado = new THREE.Matrix4(), agora = new THREE.Matrix4(), S = new THREE.Vector3(), D = new THREE.Vector2(), tam = new THREE.Vector2(); let n = 0;
  return {
    alvo: luz, /** Sem os efeitos: para o aparelho que não acompanha. */ simples: false,
    /** cheia: a foto cobre a tela e só a água é desenhada. voa: borrão de movimento. dirSol, corSol, raios: luz no ar (0 a 1). */
    pintar(cena, cam, { cheia, foto, voa, dirSol, corSol, raios = 0, vivo = true }) {
      R.getDrawingBufferSize(tam); const { x: w, y: h } = tam, meia = (k) => [Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))];
      if (luz.width !== w || luz.height !== h) { luz.setSize(w, h); for (const t of [cantoA, cantoB]) t.setSize(...meia(2)); for (const t of [claroA, claroB]) t.setSize(...meia(4)); for (const t of [largoA, largoB]) t.setSize(...meia(16)); raioA.setSize(...meia(6)); px.value.set(1 / w, 1 / h); }
      R.setRenderTarget(luz); R.render(cena, cam); const seco = cheia || this.simples;
      inv.value.copy(cam.projectionMatrixInverse); u.mundo.value.copy(cam.matrixWorld); agora.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.era.value.copy(passado); u.mexe.value = voa && n && !seco ? .6 : 0; passado.copy(agora); exposicao.value = R.toneMappingExposure;
      S.copy(cam.position).addScaledVector(dirSol, 500).applyMatrix4(agora); cam.getWorldDirection(sol.value); const frente = sol.value.dot(dirSol); sol.value.set(S.x * .5 + .5, S.y * .5 + .5, frente > .15 ? raios * Math.min(1, (frente - .15) * 2) : 0); u.corSol.value.copy(corSol);
      if (!seco) { canto.uniforms.tela.value.set(h / w, cam.projectionMatrix.elements[5] * .5);
        fazer(canto, cantoA); fazer(alisa, cantoB, { t: cantoA.texture });
        fazer(claro, claroB); fazer(borra, claroA, { t: claroB.texture, d: D.set(1 / claroA.width, 0) }); fazer(borra, claroB, { t: claroA.texture, d: D.set(0, 1 / claroA.height) }); fazer(borra, claroA, { t: claroB.texture, d: D.set(1 / claroA.width, 0) });
        fazer(borra, largoB, { t: claroA.texture, d: D.set(1.5 / largoA.width, 0) }); fazer(borra, largoA, { t: largoB.texture, d: D.set(0, 1.5 / largoA.height) }); fazer(borra, largoB, { t: largoA.texture, d: D.set(2.5 / largoA.width, 0) }); fazer(borra, largoA, { t: largoB.texture, d: D.set(0, 2.5 / largoA.height) });
        if (sol.value.z > .01) fazer(raio, raioA); else sol.value.z = 0; }
      for (const k in foto) u[k].value = foto[k].value; u.so.value = +!!cheia; u.simples.value = +seco; n++; u.grao.value = vivo ? n % 61 : 0;
      fazer(revela, null);
    } };
}
