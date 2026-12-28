// Entorno real do terreno: ruas, mata e casas vizinhas, na posição achada por satélite. Entra depois que a cena abre; se faltar, fica o chão liso.
// Fontes abertas: CBERS-4A/INPE (13/09/2025), Copernicus Sentinel-2 (02/04/2026) e OpenStreetMap. Alturas e tipo das árvores são aproximados.
import * as THREE from 'three';
import { chapas, corDaCopa } from './arvores.js';

const CASCA = new THREE.Color('#bdb5a8'), BARRO = new THREE.Color('#94583f'), VAZIO = '#5b6640';
function casas(lista) { // paredes e telhado de quatro águas nas casas pequenas; laje nos prédios grandes
  const pos = [], cor = [], c = new THREE.Color(), face = (k, ...ps) => { for (const p of ps) { pos.push(...p); cor.push(k.r, k.g, k.b); } };
  for (const [xy, h, hex] of lista) {
    let n = xy.length / 2, P = Array.from({ length: n }, (_, i) => [xy[i * 2], xy[i * 2 + 1]]), area = 0; P.forEach((a, i) => { const b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }); if (area < 0) P.reverse(); area = Math.abs(area / 2);
    if (n !== 4 && area < 450) { let l = [0, 1, 0]; P.forEach((a, i) => { const b = P[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > l[2]) l = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, d]; }); // casa de planta recortada: telhado de quatro águas sobre o retângulo dela
      const s = P.map((p) => p[0] * l[0] + p[1] * l[1]), t = P.map((p) => p[1] * l[0] - p[0] * l[1]), [a, b, d, e] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)]; P = [[a, d], [b, d], [b, e], [a, e]].map(([s, t]) => [s * l[0] - t * l[1], s * l[1] + t * l[0]]); n = 4; }
    const pequena = n === 4 && area < 700; c.set(`#${hex}`).multiplyScalar(pequena ? .7 : .6); if (pequena) c.lerp(BARRO, .72).multiplyScalar(.78); const teto = c.clone(), cx = P.reduce((s, p) => s + p[0], 0) / n, cz = P.reduce((s, p) => s + p[1], 0) / n;
    P.forEach((a, i) => { const b = P[(i + 1) % n]; face(CASCA, [a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [a[0], 0, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]]); });
    if (pequena) { // cumeeira ao longo do lado maior
      const d = (i, j) => Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d(0, 1) < d(1, 2)) P.push(P.shift());
      const L = d(0, 1), w = d(1, 2), k = Math.min(.5, w / 2 / L), m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], e = m(P[0], P[3], .5), f = m(P[1], P[2], .5), y = h + w * .2;
      const [E, F] = [m(e, f, k), m(e, f, 1 - k)].map((q) => [q[0], y, q[1]]), [A, B, C, D] = P.map((q) => [cx + (q[0] - cx) * 1.06, h, cz + (q[1] - cz) * 1.06]);
      face(teto, A, F, B, A, E, F, B, F, C, C, E, D, C, F, E, D, E, A);
    } else for (const t of THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(...p)), [])) face(teto, ...[t[0], t[2], t[1]].map((i) => [P[i][0], h, P[i][1]]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.computeVertexNormals(); return g;
}

/** arvores: as da cena (arvores.js); recebe as que ficam junto da divisa, para também serem vistas de perto. */
export async function montarEntorno(cena, arvores, leve, RUIDO, base = 'assets/entorno/') {
  const [r, im] = await Promise.all([fetch(`${base}entorno.json`), fetch(`${base}chao.webp`)]); if (!r.ok || !im.ok) throw new Error(`Entorno: ${r.status} ${im.status}`);
  const d = await r.json(), foto = await createImageBitmap(await im.blob(), { imageOrientation: 'flipY' }), tex = new THREE.Texture(foto), [mx, mz] = d.meio, grupo = new THREE.Group();
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  mat.onBeforeCompile = (s) => { s.uniforms.vazio = { value: new THREE.Color(VAZIO) }; // a borda da foto some no tom do horizonte
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 vazio; ${RUIDO}`).replace('#include <map_fragment>', '#include <map_fragment>\nvec2 bo=abs(vMapUv-.5)*2.; vec2 me=vMapUv*vec2(1440.,1200.); float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)), ve=smoothstep(-.012,.02,diffuseColor.g-diffuseColor.r);\ndiffuseColor.rgb=mix(mix(vec3(lu),diffuseColor.rgb,.55)*1.05+.02,vec3(.2,.232,.096)*(.72+lu*2.6),ve*.8); float mo=smoothstep(.42,.7,ru(me*.5)*.5+ru(me*1.3)*.5), ma=ru(me*.03)*.6+ru(me*.11)*.4; diffuseColor.rgb*=(.86+ma*.28)*mix(1.06,.8,mo*(.35+ve*.65));\nfloat capim=ru(me*.9)*.45+ru(me*.21)*.35+ru(me*3.7)*.2; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.128,.166,.06)*(.62+capim*.85),.42+ve*.3); diffuseColor.rgb=mix(diffuseColor.rgb,vazio,smoothstep(.45,.9,max(bo.x,bo.y))); float gr=ru(me*2.6)*.5+ru(me*.8)*.3+ru(me*.23)*.2; diffuseColor.rgb*=mix(1.,.6+gr*.85,1.-smoothstep(60.,260.,length(vViewPosition)));'); };
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(mx * 2, mz * 2, 24, 20).rotateX(-Math.PI / 2), mat); chao.position.y = -.1; chao.receiveShadow = true; grupo.add(chao);

  let sem = 11; const al = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  const a = d.arvores, juntas = [], longe = [];
  for (let i = 0; i < a.length; i += 3) { const o = [a[i], a[i + 1], a[i + 2]], dist = Math.hypot(Math.max(0, Math.abs(o[0]) - 117), Math.max(0, Math.abs(o[1]) - 76)); (dist < (leve ? 14 : 34) ? juntas : longe).push(o); }
  // árvores nos quintais das casas vizinhas e capim alto no campo aberto, fora das ruas da foto: tiram a cara de maquete lisa
  for (const [xy] of d.casas) for (let i = 0; i < xy.length; i += 2) { const cx = xy.reduce((s, v, j) => s + (j % 2 ? 0 : v), 0) / (xy.length / 2), cz = xy.reduce((s, v, j) => s + (j % 2 ? v : 0), 0) / (xy.length / 2), k = 1 + (2.5 + al() * 3) / Math.max(4, Math.hypot(xy[i] - cx, xy[i + 1] - cz)); if (al() < .6) longe.push([cx + (xy[i] - cx) * k, cz + (xy[i + 1] - cz) * k, 2.2 + al() * 1.6]); }
  const mapa = Object.assign(document.createElement('canvas'), { width: 288, height: 240 }).getContext('2d', { willReadFrequently: true }); mapa.drawImage(foto, 0, 0, 288, 240); const px = mapa.getImageData(0, 0, 288, 240).data, verde = (x, z) => { const i = (Math.floor((mz - z) / (2 * mz) * 239) * 288 + Math.floor((x + mx) / (2 * mx) * 287)) * 4; return px[i + 1] - px[i] > 1; };
  const touceiras = longe.length; for (let i = leve ? 1500 : 4200; i--;) { const x = (al() + al() - 1) * 330, z = (al() + al() - 1) * 270; if ((Math.abs(x) > 121 || z < -80 || z > 92) && verde(x, z)) longe.push([x, z, 0]); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), pe = (x, z) => q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, al() * 6.3) && p.set(x, 0, z);
  if (arvores) { const por = (malha, i, cor) => { malha.setMatrixAt(i, m.compose(p, q, s)); malha.setColorAt(i, cor); };
    const muitas = chapas(longe.length); longe.forEach(([x, z, t], i) => { pe(x, z); if (i >= touceiras) { const k = .14 + al() ** 2 * .26; p.y = -2.2 * k; s.setScalar(k); return por(muitas, i, corDaCopa('verde', al() * 1.6, 1 + al())); } const k = THREE.MathUtils.clamp(t / 3.3, .66, 1.75) * (.85 + al() * .35); p.y = -(.5 + al() * 1.2) * k; s.set(k, k, k); por(muitas, i, corDaCopa('verde', al() * .8 - .3, al())); }); grupo.add(muitas);
    const moitas = chapas(juntas.length); juntas.forEach(([x, z], i) => { const k = .3 + al() * .2, a = al() * 6.3, d = 2 + al() * 2; pe(x + Math.cos(a) * d, z + Math.sin(a) * d); if (Math.abs(p.x) < 119 && Math.abs(p.z) < 78) p.set(x, 0, z); p.y = -1.9 * k; s.set(k * 1.3, k, k * 1.3); por(moitas, i, corDaCopa('verde', al() * .6, al())); }); grupo.add(moitas); // mato baixo entre os troncos
    arvores.mais(juntas.map(([x, z, t]) => { const k = THREE.MathUtils.clamp(t / 4.1, .6, 1.3); pe(x, z); return { x, z, tipo: 'longe', cor: corDaCopa('verde', al(), al()), m: new THREE.Matrix4().compose(p, q, s.set(k, k * (.95 + al() * .35), k)) }; })); }
  const telha = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }); // fiadas de telha e manchas do tempo, para os telhados não parecerem papelão
  telha.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=position; vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM, vN; ${RUIDO}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat te=step(.4,abs(vN.y))*step(abs(vN.y),.995), fi=vM.y*7., la=fwidth(fi); diffuseColor.rgb*=mix(1.,.72+.34*ru(vM.xz*.7)+.16*ru(vM.xz*5.),te)*(1.-te*.34*smoothstep(.62,.95,fract(fi))*(1.-smoothstep(.25,.6,la)));'); };
  const pred = new THREE.Mesh(casas(d.casas), telha); pred.castShadow = pred.receiveShadow = true; grupo.add(pred);
  for (const o of grupo.children) o.frustumCulled = false; grupo.position.y = -.15; cena.add(grupo); return { vazio: VAZIO, hora: (noite, azul = 0) => { mat.color.setRGB(1 - noite * .5, 1 - noite * .42, 1 - noite * .1).multiplyScalar(1 - azul * .5); pred.material.color.setRGB(1 - noite * .4, 1 - noite * .38, 1 - noite * .2).multiplyScalar(1 - azul * .5); } }; // ao entardecer o sol já não chega à vizinhança: ela esfria e o condomínio fica em destaque
}
