// Entorno real do terreno: ruas, mata e casas vizinhas, na posição achada por satélite. Entra depois que a cena abre; se faltar, fica o chão liso.
// Fontes abertas: CBERS-4A/INPE (13/09/2025), Copernicus Sentinel-2 (02/04/2026) e OpenStreetMap. Alturas e tipo das árvores são aproximados.
import * as THREE from 'three';

const CASCA = new THREE.Color('#bdb5a8'), BARRO = new THREE.Color('#94583f'), VAZIO = '#5b6640';
// Mata vista de longe: a árvore da cena é fotografada uma vez, de lado, a 45° e de cima, e cada árvore distante vira um cartão virado para a câmera.
const QUADROS = [6, 28, 50, 82], LADO = 256, MEIO = 3.4, CENTRO = 3.1;
function fotografar(R, perto) {
  const rt = new THREE.WebGLRenderTarget(LADO * QUADROS.length, LADO, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
  const c = new THREE.Scene(), sol = new THREE.DirectionalLight('#fff3d8', 3.1), cam = new THREE.OrthographicCamera(-MEIO, MEIO, MEIO, -MEIO, .1, 60);
  sol.position.set(-5, 8, 4); c.add(sol, new THREE.HemisphereLight('#dfeaf2', '#4a4a2c', 1.1), new THREE.Mesh(perto.copa, perto.folha), new THREE.Mesh(perto.tronco, perto.casca));
  const cor = R.getClearColor(new THREE.Color()), alfa = R.getClearAlpha(), auto = R.shadowMap.enabled; R.shadowMap.enabled = false; R.setClearColor('#2b3a17', 0); rt.scissorTest = true;
  QUADROS.forEach((g, i) => { const e = THREE.MathUtils.degToRad(g); cam.position.set(0, CENTRO + Math.sin(e) * 30, Math.cos(e) * 30); cam.lookAt(0, CENTRO, 0);
    rt.viewport.set(i * LADO, 0, LADO, LADO); rt.scissor.set(i * LADO, 0, LADO, LADO); R.setRenderTarget(rt); R.clear(); R.render(c, cam); });
  R.setRenderTarget(null); R.setClearColor(cor, alfa); R.shadowMap.enabled = auto; return rt.texture;
}
const cartao = (foto) => new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), foto: { value: foto }, hora: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: `varying vec2 u; varying vec3 k; varying float q;
    #include <fog_pars_vertex>
    void main(){ vec3 b=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float s=length(instanceMatrix[0].xyz); vec3 c=b+vec3(0.,${CENTRO.toFixed(1)}*s,0.), d=normalize(cameraPosition-c);
      float el=degrees(asin(d.y)); q=el<17.?0.:el<39.?1.:el<66.?2.:3.; vec3 r=normalize(cross(vec3(0.,1.,.0001),d)), cima=cross(d,r);
      u=uv; k=instanceColor; if(instanceMatrix[0].x<0.) u.x=1.-u.x;
      vec4 mvPosition=viewMatrix*vec4(c+(r*position.x+cima*position.y)*${(MEIO * 2).toFixed(1)}*s,1.); gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `varying vec2 u; varying vec3 k; varying float q; uniform sampler2D foto; uniform vec3 hora;
    #include <fog_pars_fragment>
    void main(){ vec4 t=texture2D(foto,vec2((clamp(u.x,.01,.99)+q)/${QUADROS.length}.,u.y)); if(t.a<.42) discard; gl_FragColor=vec4(t.rgb/max(t.a,.5)*k*hora,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` });
function casas(lista) { // paredes e telhado de quatro águas nas casas pequenas; laje nos prédios grandes
  const pos = [], cor = [], c = new THREE.Color(), face = (k, ...ps) => { for (const p of ps) { pos.push(...p); cor.push(k.r, k.g, k.b); } };
  for (const [xy, h, hex] of lista) {
    let n = xy.length / 2, P = Array.from({ length: n }, (_, i) => [xy[i * 2], xy[i * 2 + 1]]), area = 0; P.forEach((a, i) => { const b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }); if (area < 0) P.reverse();
    c.set(`#${hex}`).multiplyScalar(.82); if (n === 4 && Math.abs(area) < 1400) c.lerp(BARRO, .5); const teto = c.clone(), cx = P.reduce((s, p) => s + p[0], 0) / n, cz = P.reduce((s, p) => s + p[1], 0) / n;
    P.forEach((a, i) => { const b = P[(i + 1) % n]; face(CASCA, [a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [a[0], 0, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]]); });
    if (n === 4 && Math.abs(area) < 1400) { // cumeeira ao longo do lado maior
      const d = (i, j) => Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d(0, 1) < d(1, 2)) P.push(P.shift());
      const L = d(0, 1), w = d(1, 2), k = Math.min(.5, w / 2 / L), m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], e = m(P[0], P[3], .5), f = m(P[1], P[2], .5), y = h + w * .2;
      const [E, F] = [m(e, f, k), m(e, f, 1 - k)].map((q) => [q[0], y, q[1]]), [A, B, C, D] = P.map((q) => [cx + (q[0] - cx) * 1.06, h, cz + (q[1] - cz) * 1.06]);
      face(teto, A, F, B, A, E, F, B, F, C, C, E, D, C, F, E, D, E, A);
    } else for (const t of THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(...p)), [])) face(teto, ...[t[0], t[2], t[1]].map((i) => [P[i][0], h, P[i][1]]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.computeVertexNormals(); return g;
}

/** perto: { copa, folha, tronco, casca } da própria cena, para as árvores junto da divisa. */
export async function montarEntorno(R, cena, perto, leve, RUIDO, base = 'assets/entorno/') {
  const [r, im] = await Promise.all([fetch(`${base}entorno.json`), fetch(`${base}chao.webp`)]); if (!r.ok || !im.ok) throw new Error(`Entorno: ${r.status} ${im.status}`);
  const d = await r.json(), tex = new THREE.Texture(await createImageBitmap(await im.blob(), { imageOrientation: 'flipY' })), [mx, mz] = d.meio, grupo = new THREE.Group();
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  mat.onBeforeCompile = (s) => { s.uniforms.vazio = { value: new THREE.Color(VAZIO) }; // a borda da foto some no tom do horizonte
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 vazio; ${RUIDO}`).replace('#include <map_fragment>', '#include <map_fragment>\nvec2 bo=abs(vMapUv-.5)*2.; vec2 me=vMapUv*vec2(1440.,1200.); float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)), ve=smoothstep(-.012,.02,diffuseColor.g-diffuseColor.r);\ndiffuseColor.rgb=mix(mix(vec3(lu),diffuseColor.rgb,.55)*1.05+.02,vec3(.2,.232,.096)*(.72+lu*2.6),ve*.8); float mo=smoothstep(.42,.7,ru(me*.5)*.5+ru(me*1.3)*.5), ma=ru(me*.03)*.6+ru(me*.11)*.4; diffuseColor.rgb*=(.86+ma*.28)*mix(1.06,.8,mo*(.35+ve*.65));\ndiffuseColor.rgb=mix(diffuseColor.rgb,vazio,smoothstep(.5,.97,max(bo.x,bo.y))); float gr=ru(me*2.6)*.5+ru(me*.8)*.3+ru(me*.23)*.2; diffuseColor.rgb*=mix(1.,.6+gr*.85,1.-smoothstep(60.,260.,length(vViewPosition)));'); };
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(mx * 2, mz * 2, 24, 20).rotateX(-Math.PI / 2), mat); chao.position.y = -.1; chao.receiveShadow = true; grupo.add(chao);

  let sem = 11; const al = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  const a = d.arvores, juntas = [], longe = [];
  for (let i = 0; i < a.length; i += 3) { const o = [a[i], a[i + 1], a[i + 2]], dist = Math.hypot(Math.max(0, Math.abs(o[0]) - 117), Math.max(0, Math.abs(o[1]) - 76)); (dist < (leve ? 14 : 34) ? juntas : longe).push(o); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), pe = (x, z) => q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, al() * 6.3) && p.set(x, 0, z);
  const mata = cartao(fotografar(R, perto)), muitas = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mata, longe.length);
  longe.forEach(([x, z, t], i) => { const e = THREE.MathUtils.clamp(t / 2.9, .75, 2) * (.85 + al() * .35), v = .72 + al() * .4; muitas.setMatrixAt(i, m.makeScale(al() < .5 ? -e : e, e, e).setPosition(x, -al() * 1.1 * e, z)); muitas.setColorAt(i, c.setRGB(v * (.86 + al() * .22), v, v * .92)); });
  grupo.add(muitas);
  const vivas = [new THREE.InstancedMesh(perto.copa, perto.folha, juntas.length), new THREE.InstancedMesh(perto.tronco, perto.casca, juntas.length)];
  juntas.forEach(([x, z, t], i) => { const e = THREE.MathUtils.clamp(t / 3.6, .7, 1.5); pe(x, z); m.compose(p, q, s.set(e, e * (.95 + al() * .35), e)); vivas.forEach((v) => v.setMatrixAt(i, m)); });
  for (const v of vivas) { v.castShadow = true; grupo.add(v); }
  const moitas = new THREE.InstancedMesh(perto.copa, perto.folha, juntas.length); // mato baixo entre os troncos
  juntas.forEach(([x, z], i) => { const e = .34 + al() * .22, a = al() * 6.3, d = 2 + al() * 2; pe(x + Math.cos(a) * d, z + Math.sin(a) * d); if (Math.abs(p.x) < 119 && Math.abs(p.z) < 78) p.set(x, 0, z); p.y = -1.6 * e; m.compose(p, q, s.set(e * 1.3, e, e * 1.3)); moitas.setMatrixAt(i, m); }); grupo.add(moitas);
  const pred = new THREE.Mesh(casas(d.casas), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide })); pred.castShadow = pred.receiveShadow = true; grupo.add(pred);
  for (const o of grupo.children) o.frustumCulled = false; grupo.position.y = -.15; cena.add(grupo); return { vazio: VAZIO, hora: (noite, azul = 0) => { mata.uniforms.hora.value.setRGB(1 - noite * .26, 1 - noite * .36, 1 - noite * .34).multiplyScalar(1 - azul * .8); mat.color.setRGB(1 - noite * .52, 1 - noite * .4, 1 + noite * .1); pred.material.color.setRGB(1 - noite * .4, 1 - noite * .38, 1 - noite * .1); } }; // ao entardecer o sol já não chega à vizinhança: ela esfria e o condomínio fica em destaque
}
