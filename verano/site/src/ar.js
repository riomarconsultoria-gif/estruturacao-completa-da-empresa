// O que flutua no ar: poeira que só aparece dentro do facho de sol e pétalas caindo dos ipês mais próximos. Tudo é calculado na placa de vídeo, num desenho só.
import * as THREE from 'three';

export function criarAr(cena, leve) {
  const PO = leve ? 90 : 260, n = PO + (leve ? 24 : 64), semente = new Float32Array(n * 3), tipo = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) semente[i * 3 + k] = ((i + 1) * [.7548777, .5698403, .8191725][k]) % 1; tipo[i] = i < PO ? 0 : 1 + i % 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(semente, 3)); g.setAttribute('tipo', new THREE.BufferAttribute(tipo, 1)); const v = (value) => ({ value });
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: v(0), olho: v(new THREE.Vector3()), sol: v(new THREE.Vector3()), corSol: v(new THREE.Color()), sombra: v(null), matS: v(new THREE.Matrix4()), px: v(1), ipes: v([new THREE.Vector4(), new THREE.Vector4()]), cores: v([new THREE.Color(), new THREE.Color()]) },
    vertexShader: `attribute float tipo; uniform float t, px; uniform vec3 olho, sol, corSol, cores[2]; uniform vec4 ipes[2]; uniform sampler2D sombra; uniform mat4 matS; varying vec4 cor; varying float giro; varying float petala;
      #include <packing>
      void main() { vec3 s = position, w; float tam; petala = step(.5, tipo); giro = t * (1. + s.x * 2.) + s.y * 40.;
        if (tipo < .5) { vec3 L = vec3(7., 3.6, 7.); w = olho + (fract(s + vec3(sin(t * .07 + s.y * 40.) * .04 + t * .004, -t * .005, cos(t * .06 + s.x * 40.) * .04) - olho / L) - .5) * L; tam = .0028 + s.z * .003; }
        else { vec4 T = tipo < 1.5 ? ipes[0] : ipes[1]; float q = fract(s.y + t * (.03 + s.x * .02)), r = sqrt(s.z) * 3.4, a = s.x * 47.; w = T.xyz + vec3(cos(a) * r, 4.4 * (1. - q) + .06, sin(a) * r) + vec3(sin(t * 1.3 + s.x * 30.), 0., cos(t * 1.1 + s.z * 30.)) * .22; tam = .05 * T.w; }
        vec4 p = matS * vec4(w, 1.); vec2 f = abs(p.xy - .5); float claro = max(f.x, f.y) > .5 ? 1. : step(p.z - .0012, unpackRGBAToDepth(textureLod(sombra, p.xy, 0.))), rumo = max(dot(normalize(w - olho), sol), 0.), d = distance(w, olho);
        cor = tipo < .5 ? vec4(corSol * claro * (.012 + .3 * pow(rumo, 5.)) * smoothstep(.3, .9, d) * smoothstep(3.5, 2.4, d), 0.) : vec4((tipo < 1.5 ? cores[0] : cores[1]) * (corSol * claro * .22 + .22), 1.);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_PointSize = tam * px / gl_Position.w; if (petala < .5) { cor.rgb *= min(1., gl_PointSize * gl_PointSize / 2.6); gl_PointSize = max(gl_PointSize, 1.6); } if (tam <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec4 cor; varying float giro; varying float petala; void main() { vec2 q = gl_PointCoord - .5; q = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * q; if (petala > .5) { q.y *= 1.7 + abs(sin(giro * 1.7)) * 2.; if (length(q) > .5) discard; gl_FragColor = cor; } else gl_FragColor = cor * smoothstep(.5, .1, length(q)); }` });
  const o = new THREE.Points(g, m), u = m.uniforms, tam = new THREE.Vector2(); o.frustumCulled = false; o.renderOrder = 5; cena.add(o);
  /** ipes: até duas árvores floridas por perto [{ x, z, cor }]. */
  return (R, cam, luz, sol, t, ipes, sim) => { o.visible = !!sim && !!luz.shadow.map && cam.position.y < 14; if (!o.visible) return; u.t.value = t; u.olho.value.copy(cam.position); u.sol.value.copy(sol); u.corSol.value.copy(luz.color).multiplyScalar(luz.intensity); u.sombra.value = luz.shadow.map.texture; u.matS.value.copy(luz.shadow.matrix); u.px.value = R.getDrawingBufferSize(tam).y * cam.projectionMatrix.elements[5] * .5;
    for (let i = 0; i < 2; i++) { const a = ipes[i]; u.ipes.value[i].set(a?.x ?? 0, 0, a?.z ?? 0, a ? 1 : 0); if (a) u.cores.value[i].copy(a.cor); } };
}
