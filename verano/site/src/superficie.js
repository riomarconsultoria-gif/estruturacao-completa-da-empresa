// O que todo material de verdade tem e o desenho não tinha: mancha, desgaste e brilho desigual (ruído calculado em metros do mundo, sem imagem e sem emenda),
// poeira junto ao chão e sombra do sol que abre com a distância. Altera os trechos comuns do Three.js, por isso vem antes de qualquer material.
import * as THREE from 'three';
const K = THREE.ShaderChunk;

// Cada amostra da sombra mistura os quatro pontos vizinhos do mapa: sem isso, a borda fica granulada.
K.shadowmap_pars_fragment = K.shadowmap_pars_fragment.replace('float getShadow(', `const vec2 DISCO[8] = vec2[8](vec2(0.2500, 0.0000), vec2(-0.3193, 0.2925), vec2(0.0489, -0.5569), vec2(0.4024, 0.5249), vec2(-0.7385, -0.1306), vec2(0.6996, -0.4450), vec2(-0.2340, 0.8705), vec2(-0.4463, -0.8593));
float sombraLisa(sampler2D m, vec2 q, vec2 ponto, float z) { vec2 f = fract(q), b = (floor(q) + .5) * ponto; vec4 s = step(vec4(z), vec4(unpackRGBAToDepth(textureLod(m, b, 0.)), unpackRGBAToDepth(textureLod(m, b + vec2(ponto.x, 0.), 0.)), unpackRGBAToDepth(textureLod(m, b + vec2(0., ponto.y), 0.)), unpackRGBAToDepth(textureLod(m, b + ponto, 0.)))); return mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y); }
float getShadow(`);
K.roughnessmap_pars_fragment += `
float acaso(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float nuvem(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + 1.), f.x), f.y); }`;
K.metalnessmap_fragment += `
#if !defined( USE_ALPHATEST ) && !defined( FLAT_SHADED ) && !defined( SEM_RUIDO )
{ vec3 pl = (vec4(-vViewPosition, 0.) * viewMatrix).xyz + cameraPosition, nl = abs((vec4(vNormal, 0.) * viewMatrix).xyz); vec2 q = nl.y > .6 ? pl.xz : nl.x > nl.z ? pl.zy : pl.xy, dq = fwidth(q); float la = max(dq.x, dq.y), medio = 1. - smoothstep(.06, .4, la), fino = 1. - smoothstep(.004, .02, la);
  float g = nuvem(q * .8) - .5, m = medio > 0. ? (nuvem(q * 6.3) - .5) * medio : 0., f = fino > 0. ? (nuvem(q * 71.) - .5) * fino : 0., opaco = smoothstep(.2, .5, roughnessFactor) * (1. - metalnessFactor);
  roughnessFactor = clamp(roughnessFactor * (1. + g * .3 + m * .3 + f * .25), .03, 1.); diffuseColor.rgb *= 1. + opaco * (g * .06 + m * .045 + f * .08);
  if (pl.y < .5) { float pe = opaco * step(nl.y, .6) * (1. - smoothstep(-.05, .3, pl.y + (nuvem(vec2(q.x * 2.3, 3.)) - .5) * .2)); diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .66, .55), pe * .5); } }
#endif`;

/** Metros cobertos pela câmera da sombra entre o plano de perto e o de longe. */ export const FUNDO_SOMBRA = 400;
{ // procura o que tapa o sol, mede a que distância está e abre a borda na mesma proporção. shadowRadius = pontos do mapa de sombra por metro
  const a = K.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = K.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a); if (a < 0 || b < 0) throw new Error('Sombra: trecho do Three.js mudou.');
  K.shadowmap_pars_fragment = K.shadowmap_pars_fragment.slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 ponto = 1. / shadowMapSize; float giro = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, alcance = clamp(.22 * shadowRadius, 1.5, 7.), folga = 1.4 / (shadowRadius * ${FUNDO_SOMBRA}.), n = 0., longe = 0.; vec2 e = vec2(cos(giro), sin(giro)); mat2 vira = mat2(e.x, e.y, -e.y, e.x);
      for (int i = 0; i < 4; i++) { vec2 v = vira * DISCO[i] * 1.4142 * alcance; float d = unpackRGBAToDepth(textureLod(shadowMap, shadowCoord.xy + v * ponto, 0.)), perto = step(d, shadowCoord.z - alcance * .7 * folga); n += perto; longe += perto * (shadowCoord.z - d); }
      if (n > 3.5 && longe * 100. > alcance / shadowRadius * 5.) shadow = 0.; else if (n > 0.) { float abre = clamp(longe / n * ${FUNDO_SOMBRA}. * .02 * shadowRadius, .9, 5.); vec2 meio = shadowCoord.xy * shadowMapSize - .5; float z = shadowCoord.z - abre * .7 * folga; vira *= abre; shadow = 0.; for (int i = 0; i < 8; i++) shadow += sombraLisa(shadowMap, meio + vira * DISCO[i], ponto, z); shadow *= .125; } else shadow = sombraLisa(shadowMap, shadowCoord.xy * shadowMapSize - .5, ponto, shadowCoord.z - folga); // nada em volta, mas o próprio ponto pode estar na sombra de uma peça fina
    ` + K.shadowmap_pars_fragment.slice(b); }

/** Sombra das nuvens andando pelo terreno: [quanto andou em x, em z, força]. Um só para todos os materiais: não é copiado porque não é um vetor do Three.js. */
export const nuvens = new Float32Array(3);
for (const k of ['standard', 'physical', 'lambert']) THREE.ShaderLib[k].uniforms.nuvens = { value: nuvens };
K.lights_pars_begin += `
uniform vec3 nuvens; float acasoN(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float manchaN(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(acasoN(i), acasoN(i + vec2(1, 0)), f.x), mix(acasoN(i + vec2(0, 1)), acasoN(i + 1.), f.x), f.y); }
float sobNuvem(vec3 vista) { if (nuvens.z <= 0.) return 1.; vec2 q = ((vec4(vista, 0.) * viewMatrix).xz + cameraPosition.xz + nuvens.xy) / 170.; float n = manchaN(q) * .56 + manchaN(q * 2.3 + 7.) * .28 + manchaN(q * 5.9 + 3.) * .16; return 1. - nuvens.z * smoothstep(.53, .62, n); }`;
K.lights_fragment_begin = K.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', '$& directLight.color *= sobNuvem( geometryPosition );');
// Perspectiva aérea: com a distância o ar tira primeiro o azul do que se vê e devolve o azul do céu; só depois vem a névoa do horizonte.
K.fog_fragment = K.fog_fragment.replace('gl_FragColor.rgb = mix(', 'vec3 passa = exp( - max( vFogDepth - 230., 0. ) * vec3( .0002, .0004, .0007 ) ); gl_FragColor.rgb = gl_FragColor.rgb * passa + fogColor * vec3( .7, .8, .92 ) * ( 1. - passa );\n\tgl_FragColor.rgb = mix(');
if (!K.lights_fragment_begin.includes('sobNuvem') || !K.fog_fragment.includes('passa')) throw new Error('Nuvens e ar: trecho do Three.js mudou.');
// Um ponto sem valor (conta inválida num canto de peça) contamina o brilho e os reflexos em volta e vira mancha preta: sai apagado, sozinho.
K.opaque_fragment += '\nif ( any( isnan( gl_FragColor ) ) ) gl_FragColor = vec4( 0., 0., 0., 1. ); gl_FragColor.rgb = min( gl_FragColor.rgb, 6e4 );';
