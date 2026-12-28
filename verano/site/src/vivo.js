// Condomínio em 3D, na escala da implantação: vista aérea, chegada à frente de qualquer lote, medidas e casa ilustrativa que sobe no lote.
// Unidade: metro. x cresce para o leste e z para o sul do mapa; o chão é a própria imagem da setorização. Terreno plano até haver topografia.
import * as THREE from 'three';
import { CONFIG as C } from './config.js';
import { camera as cameraDoLote, caminho } from './percurso.js';
import { carro, criarCasa, esticar, luzesVizinhas, juntar } from './casa.js';
import { cercaViva, matMiolo, matRamo } from './cerca.js';
import { montarEntorno } from './entorno.js';
import { ASFALTO, mobiliario, montarRua, pintar, terreno } from './rua.js';
import { montarPredios } from './predios.js';
import { carregarFotos, foto, soCor } from './fotos.js';
import { criarRevelar, servePara } from './revelar.js';
import { FACE, FUNDOS, GERAL, LAZER, hora, sol } from './sol.js';

const M = C.mapa, K = C.escalaMapa, rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const X = (px) => (px - M.largura / 2) * K, Z = (py) => (py - M.altura / 2) * K;
export const paraMapa = (x, z) => [x / K + M.largura / 2, z / K + M.altura / 2];
const leve = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OLHO = 1.65, PISO = .3; // olhos de quem visita; piso da casa acima da calçada

// Árvores e palmeiras: posições lidas na imagem da setorização (px do mapa). [x, y, tipo]
const ARV = [[420, 72], [540, 26], [588, 68], [717, 53], [821, 94], [1048, 224], [898, 275], [1468, 46], [1677, 55], [1770, 106], [1840, 179],
  [2419, 191], [2470, 220], [2479, 316], [2462, 362], [2510, 355], [2520, 400], [2317, 432], [2199, 481], [2389, 583], [2522, 600], [2460, 632], [2213, 667], [2506, 728],
  [2272, 830], [2347, 836], [2419, 850], [2218, 866], [2250, 1006], [2411, 1032], [2549, 976], [2476, 1178], [2393, 1217],
  [538, 577], [1010, 682], [1035, 824], [1237, 670], [1522, 648], [1614, 577], [1638, 650], [1002, 942], [926, 1002], [1118, 1067], [1207, 1018], [1333, 979], [1194, 1236], [886, 1247], [682, 1205], [1449, 1150], [1845, 1052], [1873, 1233],
  [232, 730], [300, 735], [80, 805], [134, 1236], [230, 1020], [880, 1469], [1430, 1475], [2210, 1478], [2420, 1455],
  [22, 50, 'ipe'], [22, 303, 'ipe'], [22, 460, 'ipe'], [22, 568, 'ipe'], [22, 715, 'ipe'], [282, 888, 'ipe'], [232, 940, 'ipe'], [311, 955, 'ipe'],
  [560, 1555, 'palma'], [612, 1555, 'palma'], [730, 1555, 'palma'], [800, 1553, 'palma'], [840, 1555, 'palma'], [1384, 1500, 'palma'], [1762, 1545, 'palma'], [2072, 1502, 'palma'], [2478, 1550, 'palma'],
  [165, 1213, 'leque'], [221, 1173, 'leque'], [296, 1169, 'leque']]; // palmeiras azuladas da ilha em frente ao clube

const lotes = C.lotes.map((l) => {
  const xs = l.poly.map((p) => p[0]), ys = l.poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [X(Math.min(...xs)), X(Math.max(...xs)), Z(Math.min(...ys)), Z(Math.max(...ys))];
  const { norte } = cameraDoLote(l), a = rad(norte), lado = norte === 90;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, larg = lado ? z1 - z0 : x1 - x0, fundo = lado ? x1 - x0 : z1 - z0;
  const dir = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)); // da rua para dentro do lote
  return { ...l, x0, x1, z0, z1, cx, cz, larg, fundo, norte, dir, rot: -a, calcada: (l.quadra === 3 ? 31 : l.quadra === 1 ? 30 : 29) * K, // da testada à guia
    frente: new THREE.Vector3(cx, 0, cz).addScaledVector(dir, -fundo / 2) };
});
export const loteDe = (id) => lotes.find((l) => l.id === id);

let R, cena, cam, host, luz, hemi, ceu, chao, fora, perto, entorno, grama, selo, alto = null, escala, casa = null, rotulos, medidas = [], numeros = [], nomes = [], quadras = [];
let rodando = false, quadro = 0, tAnt = 0, pixels, avisar = () => {}, cv = null, dirCeu;
let obra = 0, deriva = 0, derivaV = 0; /** Giro lento da câmera parada, em graus por segundo. */ export const derivar = (g) => { deriva = parado ? 0 : g; };
let revelar = null, lote = null, modelo = 'sobrado', rua, predios, modo = 'geral', medidasSim = null, noite = 0, azul = 0, noiteAlvo = 0, girar = false;
const orb = { alvo: new THREE.Vector3(), dist: 150, az: 0, el: 1 }, pe = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
const comMedidas = () => medidasSim ?? !casa; // no lote vazio aparecem; com a casa de pé, só se a pessoa pedir
const giro = new THREE.Euler();
let voo = null; // { de, para, t, dur }
let lugar = null, viagem = null; // lugar: área comum visitada a pé; viagem: chegada de carro pela portaria até o lote
const LUGARES = [{ id: 'portaria', nome: 'Portaria', px: [214, 1366], de: [214, 1621], rumo: 0, inclina: 3 }, { id: 'clube', nome: 'Social Club', px: [118, 990], de: [222, 800], rumo: 203, inclina: 5 }, { id: 'quadras', nome: 'Quadra de tênis', placa: 'Quadras', px: [200, 330], de: [146, 396], rumo: 352, inclina: 3 }, { id: 'salao', nome: 'Espaço Festas', de: [140, 1108], rumo: 330, emPe: 346, inclina: -4, piso: .12, fov: 68 },
  { id: 'fogo', nome: 'Lounge fire pit', de: [250, 866], rumo: 26, inclina: -3 }, { id: 'playground', nome: 'Playground', de: [151, 817], rumo: 323, inclina: -4 }, { id: 'poliesportiva', nome: 'Quadra poliesportiva', de: [180, 715], rumo: 342, inclina: 2 }, { id: 'padel', nome: 'Quadra de padel', de: [305.5, 44], rumo: 180, inclina: 2 }, { id: 'areia', nome: 'Quadra de areia', de: [338, 500], rumo: 344, inclina: 1 }];
const PASSAGENS = [{ em: 'clube', para: 'salao', nome: 'Entrar no salão', px: [179, 1040] }];

// ---------- materiais e geometria ----------
const RUIDO = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const CORES = { // [de dia, no entardecer, depois do pôr do sol]
  zen: ['#3f7fc0', '#3a62a0', '#0c1838'], med: ['#8fb4d7', '#d3aa92', '#2b3f78'], hor: ['#dfe9ee', '#ffb263', '#a5768a'], sol: ['#fff3d8', '#ff9a50', '#5a3c4c'], nuvem: ['#ffffff', '#ffc48a', '#6d6a92'], base: ['#aebccb', '#8f7488', '#232a50'] }; // base: o lado de sombra das nuvens
const BAIXO = { zen: '#6b94b9', med: '#b3c6d2', hor: '#f3e4cd' }; // céu do sol baixo de dia: mais calmo, como nas perspectivas
const cor = (k) => new THREE.Color(CORES[k][0]).lerp(new THREE.Color(CORES[k][1]), noite).lerp(new THREE.Color(CORES[k][2]), azul);
const srgb = (c) => { const v = {}; c.getRGB(v, THREE.SRGBColorSpace); return new THREE.Vector3(v.r, v.g, v.b); };

const vento = { value: 0 }; // segundos; parado para quem pede menos movimento
function fazerCeu() {
  const nada = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), vec = () => ({ value: new THREE.Vector3() }); nada.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zen: vec(), med: vec(), hor: vec(), sol: vec(), nuvem: vec(), base: vec(), d: { value: new THREE.Vector3(0, 1, 0) }, linear: { value: 0 }, mata: { value: 0 }, abre: { value: 1 }, desce: { value: 0 }, foto: { value: nada }, t: vento },
    vertexShader: 'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // nuvens: em cima da imagem, quanto há de nuvem; embaixo, o claro-escuro dela. A cor vem da hora. linear = luz do ambiente; mata = o que os vidros refletem
    fragmentShader: `varying vec3 v; uniform vec3 zen,med,hor,sol,nuvem,base,d; uniform float linear,mata,abre,desce,t; uniform sampler2D foto; ${RUIDO}
      void main(){ vec3 n=normalize(v); float ny=linear>.5?n.y:n.y+desce, y=min(max(ny,0.)*(linear>.5?1.:abre),1.), h=pow(y,linear>.5?.55:.55+(abre-1.)*.15), s=max(dot(n,normalize(d)),0.), az=atan(n.z,n.x)/6.28318; vec3 c=h<.5?mix(hor,med,h*2.):mix(med,zen,h*2.-1.);
      vec2 q=vec2(az+.18+t*.00012,clamp(asin(y)/1.5708,.004,.996)*.5); float a=texture2D(foto,q+vec2(0.,.5)).r, l=texture2D(foto,q).r;
      c+=sol*pow(s,24.)*.16; c=mix(c,mix(mix(base,hor,.35*(1.-h)),nuvem,smoothstep(.05,.85,l))+sol*pow(s,10.)*.12,a*.94); c+=sol*pow(s,900.)*.9*(1.-a*.8);
      if(ny<0.) c=hor; if(linear>.5){ c=pow(c,vec3(2.2)); c=mix(vec3(dot(c,vec3(.33))),c,mata>.5?.8:.34)*1.35; c=mix(vec3(.3,.288,.262),c,smoothstep(-.16,.12,n.y)); c+=sol*pow(s,300.)*12.;
        if(mata>.5){ float al=.035+.12*ru(vec2(az*60.,3.))+.05*ru(vec2(az*210.,7.)); vec3 ar=mix(vec3(.045,.07,.028),hor*hor*.55,.16); c=mix(c,ar*(.7+.9*ru(n.xz*40.+n.y*60.)),smoothstep(al+.012,al-.012,n.y)); c=mix(c,vec3(.17,.17,.13),smoothstep(-.03,-.09,n.y)); } } gl_FragColor=vec4(c,1.);}` });
  new THREE.TextureLoader().load('assets/ceu/nuvens.webp', (f) => { f.format = THREE.RedFormat; f.wrapS = THREE.RepeatWrapping; f.generateMipmaps = false; f.minFilter = THREE.LinearFilter; mat.uniforms.foto.value = f; refletir(); }, undefined, () => console.warn('Nuvens não carregaram; fica o céu limpo.'));
  return new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
}
let pm, amb, reflexo, barra = 0;
const medirBarra = () => { barra = Math.max(0, host.parentElement.querySelector('.vivo-base').offsetHeight - 44); }; // altura dos botões, sem o degradê
function pintarCeu() { // céu, névoa, luzes e reflexos seguem a mesma hora do dia
  const u = ceu.material.uniforms;
  for (const k in CORES) u[k].value.copy(srgb(cor(k).lerp(new THREE.Color(BAIXO[k] ?? CORES[k][0]), BAIXO[k] ? dourado() * .7 : 0))); u.d.value.copy(dirCeu);
  cena.fog.color.copy(cor('hor'));
  luz.color.copy(cor('sol')).lerp(new THREE.Color('#ffc987'), dourado() * .8).lerp(new THREE.Color('#8ea6e0'), azul); luz.intensity = (3.3 - noite * .5 + dourado() * .7) * (1 - azul * .93);
  cena.environmentIntensity = (.75 - noite * .15 - dourado() * .12) * (1 - azul * .2); expor(); // o sol baixo pinta de dourado e deixa as luzes da casa aparecerem
  if (pista) pista.emissiveIntensity = azul * .3; /* o asfalto devolve um pouco do céu, senão some no escuro */ casa?.luzes(noite, azul, acesa); luzesVizinhas(noite); sebes?.children.forEach((o) => (o.material.emissiveIntensity = azul * .16)); entorno?.hora(noite, azul); for (const [m, k] of flores) m.emissiveIntensity = k * (1 - azul * .95); rua?.hora(noite, azul); predios?.hora(noite, azul);
}
let pista = null;
const LUAR = new THREE.Color('#8fa4e6'); // do alto, na hora azul, a luz geral é a do céu
// Acabamento de foto: o verde muito aceso vira oliva, como nas perspectivas aprovadas. Vale para tudo o que é iluminado; o céu fica de fora.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/(vec3 ACESFilmicToneMapping[\s\S]*?)return saturate\( color \);/, `$1color = saturate( color ); float verde = max( 0., color.g - max( color.r, color.b ) ); color.r += verde * .3; color.g -= verde * .24; color.b += verde * .12; return color;`);
const dourado = () => clamp(1 - (Math.asin(clamp(dirCeu.y, -1, 1)) * 180 / Math.PI - 12) / 24, 0, 1) * (1 - noite); // sol baixo já esquenta a luz, antes do entardecer
let olho = 0; // 1 dentro da sala: a vista se acostuma às luzes acesas, senão a parede estoura no entardecer
const expor = () => { const sobe = clamp((cam.position.y - 6) / 24, 0, 1); hemi.intensity = (.55 + noite * .25) * (1 - azul * (.62 - sobe * 1.5)); hemi.color.set('#eae8e2').lerp(LUAR, azul * sobe * .8); R.toneMappingExposure = (.95 + noite * .03) * (1 - olho * noite * .24) * (1 + (lugar ? azul * .22 : 0)) * (1 + noite * .34 * Math.max(clamp((cam.position.y - 45) / 70, 0, 1), sobe * (1 - azul))) * (1 + azul * .4 * sobe); }; // do alto, no fim da tarde, abre um pouco: os lotes não podem escurecer
function refletir() { // reflexos do ambiente: refeitos só quando a hora ou o lote mudam
  const s = new THREE.Scene(), u = ceu.material.uniforms, c = new THREE.Mesh(ceu.geometry, ceu.material), tirar = (mata) => { u.mata.value = mata; return pm.fromScene(s, 0, 1, 1000); }; s.add(c); u.linear.value = 1;
  const novo = tirar(0), rua = tirar(1); u.linear.value = u.mata.value = 0; cena.environment = novo.texture; amb?.dispose(); amb = novo; reflexo?.dispose(); reflexo = rua; espelhar();
}

const espelhar = () => cena.traverse((o) => { for (const m of [o.material].flat()) if (m?.userData.espelho) m.envMap = reflexo.texture; }); // vidros: além do céu, refletem a linha das árvores
const macio = (mat, mais) => { // folha e grama: o verso recebe a mesma luz da frente; sem isso metade da copa sai preta
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', 'vec3 totalSpecular = vec3( 0.0 );'); mais?.(s); s.uniforms.vento = vento;
    s.vertexShader = 'uniform float vento;\n' + s.vertexShader.replace('#include <project_vertex>', `{ vec4 lugar = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nlugar = instanceMatrix * lugar;\n#endif\nlugar = modelMatrix * lugar; float h = max(position.y, 0.), a = .03 * h / (1. + .25 * h); transformed.xz += a * vec2(sin(vento * 1.5 + lugar.x * .45 + lugar.z * .3) + .5 * sin(vento * 3.3 + lugar.x * 1.9), sin(vento * 1.2 + lugar.z * .5) * .6); }\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#if defined(USE_MAP) && defined(USE_ALPHATEST)\ndiffuseColor.a*=1.+.32*max(0.,log2(.35/gl_FragCoord.w)); diffuseColor.a*=smoothstep(.04,.26,abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition))));\n#endif\n#include <alphatest_fragment>'); }; return mat; // de longe a textura encolhe e a copa sumia: compensa pela distância
};
const folha = () => { // galho com raminhos e folhas alternadas: a borda sai desfiada, não redonda
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), ac = (k) => { const s = Math.sin(k * 12.99) * 43758.5; return s - Math.floor(s); };
  const uma = (x, y, giro, t, r) => { g.save(); g.translate(x, y); g.rotate(giro); g.fillStyle = `rgb(${t},${t},${t * .94})`; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(-r * .1, -r * .66, r, 0); g.quadraticCurveTo(-r * .1, r * .66, -r, 0); g.fill(); g.strokeStyle = 'rgba(40,40,30,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r * .9, 0); g.stroke(); g.restore(); };
  for (let k = 0; k < 3; k++) for (let i = 0; i < 11; i++) { const a = i * .571 + k * .22 + ac(i + k * 20) * .3, L = [62, 96, 112][2 - k] * (.72 + ac(i * 3 + k) * .4); // três camadas: escuras embaixo, claras por cima
    for (let j = 1; j < 9; j++) { const d = 8 + L * j / 9, lado = j % 2 ? 1 : -1, curva = a + Math.sin(j * .5 + i) * .1; uma(128 + Math.cos(curva) * d + Math.sin(a) * lado * 6, 128 + Math.sin(curva) * d - Math.cos(a) * lado * 6, a + lado * (.75 + ac(j + i * 9) * .4), 118 + k * 42 + ac(i * 7 + j + k) * 34, 12 - j * .35 + ac(j * 5 + i) * 3); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const flor = () => { // florada do ipê: flores miúdas em cachos, sem miolo escuro
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 230; i++) { const cacho = i % 23, r = 96 * Math.sqrt((cacho + .5) / 23), s = 26 * Math.sqrt(al()), a = al() * 7, x = 128 + Math.cos(cacho * 2.4) * r + Math.cos(a) * s, y = 128 + Math.sin(cacho * 2.4) * r + Math.sin(a) * s, t = 178 + al() * 77, f = 3 + al() * 1.6;
    for (let k = 0; k < 5; k++) { const b = k * 1.257 + a, q = t - (k % 2) * 16; g.fillStyle = `rgb(${q},${q},${q})`; g.beginPath(); g.ellipse(x + Math.cos(b) * f, y + Math.sin(b) * f, f * 1.15, f * .85, b, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const cortica = () => { // casca: sulcos no sentido do tronco
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6e5746'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 520; i++) { const k = Math.sin(i * 12.99) * 43758.5, a = k - Math.floor(k), b = (i * .6180339) % 1; g.fillStyle = i % 3 ? `rgba(38,27,20,${.1 + a * .3})` : `rgba(168,146,124,${.08 + a * .22})`; g.fillRect(b * 128, ((i * 37) % 256) - 20, 1 + a * 3, 14 + a * 60); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
};
let sem = 7; const al = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; }; // aleatório com semente: a cena sai sempre igual
/** Árvore: galhos que saem do tronco até cada tufo de folhas, com vãos entre os tufos. Devolve [copa, tronco]. */
function arvore(n, { R = 1.9, base = 3.05, alto = 1.95, tufos = 21, cor = [1, 1, 1] } = {}) {
  const forca = new THREE.Vector3(.08, 2.15, -.05), centros = Array.from({ length: tufos }, (_, i) => { const f = (i + .5) / tufos, r = R * (.2 + .8 * Math.sqrt(f)) * (.86 + al() * .28), a = i * 2.4 + al() * .7; return new THREE.Vector3(Math.cos(a) * r, base + alto * (1 - f * .92) * (.72 + al() * .42), Math.sin(a) * r); });
  const l = [], tons = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), meio = new THREE.Vector3(0, base + alto * .2, 0);
  for (let i = 0; i < n; i++) { const k = i % tufos, c = centros[k], raio = .5 + ((k * 7) % 5) * .085, d = new THREE.Vector3(al() - .5, (al() - .42) * .8, al() - .5).normalize().multiplyScalar(raio * (.35 + .65 * Math.sqrt(al()))), p = c.clone().add(d);
    const g = new THREE.PlaneGeometry(.8, .8); g.applyMatrix4(m.compose(p, q.setFromEuler(e.set(al() * 6, al() * 6, al() * 6)), new THREE.Vector3(1, 1, 1).multiplyScalar(.7 + al() * .6)));
    const nn = d.clone().normalize().add(p.clone().sub(meio).normalize().multiplyScalar(.75)).normalize(); for (let j = 0; j < 4; j++) g.attributes.normal.setXYZ(j, nn.x, nn.y, nn.z); l.push(g); // luz por tufo: cada um tem seu lado claro e seu lado de sombra
    const alt = (p.y - base + .5) / (alto + .9), tom = (.5 + .34 * alt + .3 * d.y / raio + .16 * Math.min(1, d.length() / raio)) * (.84 + al() * .2) * (.88 + ((k * 5) % 7) * .035); for (let j = 0; j < 4; j++) tons.push(tom * cor[0], tom * cor[1], tom * cor[2]); }
  const o = juntar(l); o.setAttribute('color', new THREE.Float32BufferAttribute(tons, 3));
  const Y = new THREE.Vector3(0, 1, 0), cano = (a, b, ra, rb, s = 5) => { const d = b.clone().sub(a), L = d.length(); return new THREE.CylinderGeometry(rb, ra, L, s, 1, true).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())).translate(a.x, a.y, a.z); }, pau = [cano(new THREE.Vector3(0, -.05, 0), new THREE.Vector3(.01, .3, 0), .235, .165, 8), cano(new THREE.Vector3(.01, .28, 0), forca, .165, .125, 8)];
  for (let k = 0; k < 5; k++) { const seus = centros.filter((_, i) => i % 5 === k), no = seus.reduce((s, c) => s.add(c), new THREE.Vector3()).divideScalar(seus.length); no.x *= .8; no.z *= .8; no.y -= .55; const deu = forca.clone().lerp(no, .5); deu.y -= .1; pau.push(cano(forca.clone().add(new THREE.Vector3(0, -.12, 0)), deu, .1, .072, 6), cano(deu, no, .072, .05)); for (const c of seus) pau.push(cano(no, c, .036, .012, 4)); }
  return [o, juntar(pau)];
}
function palma() {
  const l = [];
  for (let i = 0; i < 13; i++) { const g = new THREE.PlaneGeometry(.5, 2.7, 2, 7).rotateX(-Math.PI / 2).translate(0, 0, 1.35), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const z = p.getZ(k); p.setY(k, z * (i % 2 ? .5 : .2) - z * z * .24 - Math.abs(p.getX(k)) * .5); p.setX(k, p.getX(k) * (1.1 - z / 2.8)); }
    g.computeVertexNormals(); l.push(g.rotateY(i * 2.4).translate(0, 5.4, 0)); }
  return juntar(l);
}
const pluma = () => { // folha de palmeira: talo e folíolos dos dois lados, apontando para a ponta
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'); g.lineCap = 'round';
  for (let i = 0; i < 34; i++) for (const f of [-1, 1]) { const y = 34 + i * 13.4 + (f > 0 ? 6 : 0), t = 170 + (i * 53) % 70; g.fillStyle = `rgb(${t},${t},${t * .92})`; g.beginPath(); g.moveTo(64, y - 4); g.quadraticCurveTo(64 + f * 34, y + 2, 64 + f * 63, y + 30); g.quadraticCurveTo(64 + f * 30, y + 14, 64, y + 5); g.fill(); }
  g.strokeStyle = '#c9c48f'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 505); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
function leque() { // palmeira azulada da planta: folhas em leque, pregueadas, com cabo
  const pos = [], N = 20, tri = (...p) => p.forEach((q) => pos.push(q.x, q.y, q.z)), base = new THREE.Vector3(0, 1.75, 0), m = new THREE.Matrix4(), v = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);
  for (let i = 0; i < 15; i++) { const giro = i * 2.4, sobe = 1.15 - i * .085, cabo = .75 + (i % 3) * .14, R = .92 + (i % 4) * .07; m.makeRotationFromEuler(new THREE.Euler(-sobe, giro, 0, 'YXZ')).setPosition(base);
    tri(v(-.028, 0, 0), v(.028, 0, 0), v(0, 0, cabo + .12)); // cabo; a folha abre na ponta dele e cai um pouco
    for (let k = 0; k < N; k++) { const a0 = (k / N - .5) * 5, a1 = ((k + 1) / N - .5) * 5, am = (a0 + a1) / 2, r = R * (.86 + .14 * Math.cos(am)), em = (a, d, y) => v(Math.sin(a) * d, y - d * d * .3, cabo + Math.cos(a) * d), o = em(0, 0, 0), e = em(a0, r * .62, 0), d = em(a1, r * .62, 0), c = em(am, r * .62, .055), p = em(am + .02, r, -.05); tri(o, e, c); tri(o, c, d); tri(e, p, c); tri(c, p, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setY(i, Math.abs(n.getY(i)) + .15); return g;
}
function florida(g) { // ipê-amarelo: flores com um pouco de folha, tufo a tufo
  const c = new THREE.Color(), l = []; for (let i = 0; i < g.attributes.position.count / 4; i++) { c.set(al() < .86 ? '#ffd21f' : '#e8a916').multiplyScalar(.88 + al() * .24); for (let k = 0; k < 4; k++) l.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(l, 3)); return g;
}
let plantas = []; // { malhas, itens: [{x, z, m}] }
function plantar(deRua) {
  const f = soCor('galho') ?? folha(), florada = soCor('galho') ?? flor(), casca = new THREE.MeshStandardMaterial({ ...(foto('casca', .5) ?? { map: cortica() }), roughness: 1 });
  const verde = macio(new THREE.MeshStandardMaterial({ map: f, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .85, vertexColors: true, color: '#a9c862' }));
  const [A, B, I, F] = [arvore(leve ? 420 : 800), arvore(leve ? 420 : 760, { R: 1.62, base: 2.9, alto: 2.7, tufos: 19, cor: [.84, .93, .82] }), arvore(leve ? 330 : 560, { R: 1.75, alto: 1.75, tufos: 18 }), arvore(leve ? 330 : 560, { R: 1.8, alto: 1.8, tufos: 18 })], paus = { ipe: I[1], amarelo: F[1], a: A[1], b: B[1] }; // oiti aberto, copa alta, ipê-roxo e ipê-amarelo
  const tipos = { ipe: [I[0], macio(new THREE.MeshStandardMaterial({ map: florada, emissive: '#3a2a4a', emissiveIntensity: .3, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .85, vertexColors: true, color: '#c4a2d6' }))],
    amarelo: [florida(F[0]), macio(new THREE.MeshStandardMaterial({ map: florada, emissive: '#5a3c00', emissiveIntensity: .35, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .85, vertexColors: true }))],
    palma: [palma(), macio(new THREE.MeshStandardMaterial({ map: pluma(), alphaTest: .4, side: THREE.DoubleSide, roughness: .7, color: '#7d9a4c' }))], leque: [leque(), macio(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .75, color: '#75857b' }))], a: [A[0], verde], b: [B[0], verde] };
  flores = [[tipos.ipe[1], .3], [tipos.amarelo[1], .35]];
  const longe = arvore(leve ? 150 : 260, { tufos: 15 }), trPalma = new THREE.CylinderGeometry(.11, .17, 5.4, 7).translate(0, 2.7, 0), trLeque = new THREE.CylinderGeometry(.12, .17, 1.8, 9).translate(0, .9, 0), grupos = { ipe: [], amarelo: [], palma: [], leque: [], a: [], b: [] };
  perto = { copa: longe[0], folha: verde, tronco: longe[1], casca };
  ARV.forEach(([x, y, t], i) => { const s = t === 'palma' || t === 'leque' ? 1 : t === 'ipe' ? .85 : .95 + al() * .35;
    grupos[t ?? (i % 2 ? 'a' : 'b')].push({ x: X(x), z: Z(y), m: new THREE.Matrix4().compose(new THREE.Vector3(X(x), 0, Z(y)), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, al() * 6), new THREE.Vector3(s, s * (.9 + al() * .25), s)) }); });
  deRua.forEach(([x, z, t], i) => { const s = .8 + al() * .16; grupos[t === 'amarelo' ? t : i % 4 ? 'a' : 'b'].push({ x, z, m: new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, al() * 6), new THREE.Vector3(s * 1.14, s * 1.08, s * 1.14)) }); }); // copa mais aberta, como nas referências
  for (const k in grupos) { const itens = grupos[k], malhas = [new THREE.InstancedMesh(tipos[k][0], tipos[k][1], itens.length), new THREE.InstancedMesh({ palma: trPalma, leque: trLeque, ...paus }[k], casca, itens.length)];
    for (const m of malhas) { itens.forEach((o, i) => m.setMatrixAt(i, o.m)); m.castShadow = true; m.frustumCulled = false; cena.add(m); } plantas.push({ malhas, itens }); }
}
// O que cabe aqui: casa, vagas, piscina e mesa riscadas no chão do lote vazio, em tamanho real.
let cabe = null; // { grupo, rot, area, sobra }
function riscar(sim) {
  if (cabe) { cena.remove(cabe.grupo); cabe.grupo.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); cabe.rot.forEach((o) => o.e.remove()); cabe = null; } if (!sim) return;
  const grupo = new THREE.Group(), rot = [], meia = 7.5 * esticar(lote.larg);
  const forma = (T, u0, u1, d0, d1, r) => { const s = new T(); r = Math.min(r, (u1 - u0) / 2, (d1 - d0) / 2); s.absarc(u1 - r, d0 + r, r, -Math.PI / 2, 0); s.absarc(u1 - r, d1 - r, r, 0, Math.PI / 2); s.absarc(u0 + r, d1 - r, r, Math.PI / 2, Math.PI); s.absarc(u0 + r, d0 + r, r, Math.PI, Math.PI * 1.5); s.closePath(); return s; };
  const chapa = (s, color, opacity, y) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })); o.position.y = y; o.renderOrder = 2; grupo.add(o); };
  const risco = (u0, u1, d0, d1, r, cheio, cor = '#fff4dc', t = .2) => { chapa(forma(THREE.Shape, u0, u1, d0, d1, r), cor, cheio, .07); const s = forma(THREE.Shape, u0, u1, d0, d1, r); s.holes.push(forma(THREE.Path, u0 + t, u1 - t, d0 + t, d1 - t, Math.max(.01, r - t))); chapa(s, '#fff4dc', .95, .09); };
  const nome = (texto, u, d, y = .4, alto = true) => rot.push(Object.assign(rotulo('med', texto, noLoteEm(u, d, y)), { alto })); // alto: do chão, o que está atrás da casa não leva nome
  const maquete = new THREE.MeshStandardMaterial({ color: '#efe8da', roughness: .8 }), peca = (g, x, d, giro = 0) => { const o = new THREE.Mesh(g, maquete); o.position.set(x, 0, -d); o.rotation.y = giro; o.castShadow = true; grupo.add(o); }; // em tom claro, como a pessoa em escala
  risco(-meia, meia, 6, 20, .1, .3); nome(`Casa: ${Math.round(meia * 28 / 10) * 10} m² no térreo`, 0, 11, 1.6, false);
  const volume = paredeDeLuz([[-meia, 6], [meia, 6], [meia, 20], [-meia, 20]].map(([u, d]) => new THREE.Vector3(u, 0, -d)), 3.2, 1.8); grupo.add(volume);
  { const fio = new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false }), e = .045, linha = (x0, x1, y0, y1, d0, d1) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + e, y1 - y0 + e, d1 - d0 + e), fio); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, -(d0 + d1) / 2); grupo.add(o); };
    { const f = new THREE.Mesh(new THREE.PlaneGeometry(meia * 2, 3.2), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide })); f.position.set(0, 1.6, -6); grupo.add(f); } // a frente, para dar corpo a quem olha da calçada
    for (const u of [-meia, meia]) { for (const d of [6, 20]) linha(u, u, 0, 3.2, d, d); linha(u, u, 3.2, 3.2, 6, 20); } for (const d of [6, 20]) linha(-meia, meia, 3.2, 3.2, d, d); } // arestas da casa
  for (const u of [-meia + .3, -meia + 3]) { risco(u, u + 2.5, .4, 5.6, .1, .2, '#fff4dc', .12); for (const [g] of carro(true)) peca(g, u + 1.25, 3, Math.PI / 2); } nome('2 carros', -meia + 2.9, 3, 2.1, false);
  risco(-4.6, 3.4, 22.6, 26.6, .12, .6, '#5cc3cf'); nome('Piscina: 8 × 4 m', -.6, 24.6, .3);
  const mu = Math.max(meia - 1.9, 5.1), cil = (r, y0, y1, x = 0, z = 0) => new THREE.CylinderGeometry(r, r, y1 - y0, 24).translate(x, (y0 + y1) / 2, z); peca(cil(.7, .7, .75), mu, 24.6); peca(cil(.06, 0, .7), mu, 24.6);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; peca(cil(.22, .4, .46), mu + Math.sin(a) * 1.05, 24.6 + Math.cos(a) * 1.05); peca(cil(.03, 0, .4), mu + Math.sin(a) * 1.05, 24.6 + Math.cos(a) * 1.05); } nome('Mesa para 6', mu, 24.6, 1.5);
  grupo.position.copy(lote.frente); grupo.rotation.y = lote.rot; cena.add(grupo); cabe = { grupo, rot, area: { meia, v0: .6, v1: 26.6 }, sobra: Math.round((lote.area - meia * 28 - 25 - 32) / 10) * 10 };
}
export function alternarCabe() { if (!lote || casa) return; riscar(!cabe); escala.position.copy(escala.userData[cabe ? 'cabe' : 'solo']); podar(); luz.shadow.needsUpdate = true; if (cabe) { ir(lote.id, 'aereo', 1.9); orb.el = rad(56); orb.az = -rad(lote.norte) + rad(14); orb.alvo.copy(noLoteEm(0, 14.5, 0)); voar(1.9); } avisar(); }
const NADA = new THREE.Matrix4().makeScale(0, 0, 0);
function podar() { // com a casa de pé, somem só as árvores que ficariam dentro da construção
  for (const g of plantas) { g.itens.forEach((o, i) => { const fora = (casa && lote && (dentroDaCasa(o.x, o.z, 2, 6) || tapa(o.x, o.z))) || (cabe && dentroDaCasa(o.x, o.z, 1.5)) || (habitada && naVizinha(o.x, o.z, 1.5, 3)); g.malhas.forEach((m) => m.setMatrixAt(i, fora ? NADA : o.m)); }); g.malhas.forEach((m) => (m.instanceMatrix.needsUpdate = true)); }
  rua?.podar((x, z) => casa && lote && tapa(x, z));
}
function tapa(x, z) { if (!retrato()) return false; const [u, d] = noLote(x, z); return d < -7 && d > -20 && Math.abs(u) < 7; } // celular em pé: a casa é vista de longe, e o que está na calçada de cá some
const noQuintal = (x, z) => { const [u, d] = noLote(x, z); return Math.abs(u) < lote.larg / 2 + .2 && d > 13.5 && d < lote.fundo + .2; }; // cercado: entra-se pelo botão Quintal
function noLote(x, z, l = lote) { const a = x - l.frente.x, b = z - l.frente.z; return [a * -l.dir.z + b * l.dir.x, a * l.dir.x + b * l.dir.z]; } // [lateral, profundidade]
function dentroDaCasa(x, z, folga = 0, frente = folga) { // frente: afasta também as árvores que tapariam a fachada
  const [u, v] = noLote(x, z), a = (casa ?? cabe).area; return Math.abs(u) < a.meia + folga && v > a.v0 - frente && v < a.v1 + folga; }

// Rua habitada: casas ilustrativas nos outros lotes, para imaginar o condomínio pronto. Quatro casas-molde copiadas para os 24 lotes; sobem em onda, da mais perto para a mais longe.
let sebes = null; // cercas vivas da rua habitada: uma por divisa, mesmo quando dois lotes dividem a mesma
function plantarSebes() {
  const linhas = new Map(), poe = (deitada, em, a, b, meio) => { const k = `${deitada}|${em.toFixed(1)}`, l = linhas.get(k) ?? { deitada, em, partes: [], lados: new Set() }; linhas.set(k, l); l.partes.push([Math.min(a, b), Math.max(a, b)]); l.lados.add(Math.sign(meio - em)); };
  for (const l of lotes) { const [ux, uz] = [-l.dir.z, l.dir.x], em = (u, d) => [l.frente.x + ux * u + l.dir.x * d, l.frente.z + uz * u + l.dir.z * d]; for (const [p, q] of [[em(-l.larg / 2, 15), em(-l.larg / 2, l.fundo)], [em(l.larg / 2, 15), em(l.larg / 2, l.fundo)], [em(-l.larg / 2, l.fundo), em(l.larg / 2, l.fundo)]]) Math.abs(p[1] - q[1]) < .01 ? poe(true, p[1], p[0], q[0], l.cz) : poe(false, p[0], p[1], q[1], l.cx); }
  const trechos = []; for (const { deitada, em, partes, lados } of linhas.values()) { const eixo = lados.size > 1 ? em : em + [...lados][0] * .4, n = [...lados][0]; partes.sort((a, b) => a[0] - b[0]); const juntas = []; for (const [a, b] of partes) { const u = juntas.at(-1); if (u && a <= u[1] + .1) u[1] = Math.max(u[1], b); else juntas.push([a, b]); } for (const [a, b] of juntas) trechos.push(deitada ? [a, eixo, b, eixo, 0, n] : [eixo, a, eixo, b, n, 0]); }
  sebes = new THREE.Group(); cercaViva(trechos, { dentro: leve ? 2.5 : 4, fora: leve ? 2.5 : 4, lado: .85, alto: 1.7 }).forEach((g, i) => { const o = new THREE.Mesh(g, i ? matRamo() : matMiolo()); o.castShadow = o.receiveShadow = true; sebes.add(o); }); cena.add(sebes);
}
let habitada = false, vila = null, onda = 9; const ESTILOS = ['sobrado', 'terrea', 'concreto', 'chale'], DURA = 1.1, ATRASO = .06, moradas = []; // moradas: { l, a (área ocupada), base (matriz), casa (molde), ordem }
const naVizinha = (x, z, folga, frente = folga) => moradas.some(({ l, a }) => { const [u, d] = noLote(x, z, l); return Math.abs(u) < a.meia + folga && d > a.v0 - frente && d < a.v1 + folga; });
export function alternarVizinhas() { habitada = !habitada; rotulos.classList.toggle('habitada', habitada); onda = parado ? 9 : 0; povoar(); avisar(); }
function povoar() { // o lote escolhido fica livre
  if (habitada && !vila) { vila = ESTILOS.map((id) => { const c = criarCasa(id, 19, 30 * K, 34, true, true); return { area: c.area, malhas: c.grupo.children.map((o) => { o.updateMatrix(); const m = new THREE.InstancedMesh(o.geometry, o.material, lotes.length); m.castShadow = o.castShadow; m.receiveShadow = true; m.frustumCulled = false; m.userData.peca = o.matrix.clone(); cena.add(m); return m; }) }; }); espelhar(); luzesVizinhas(noite); }
  const a = lote ?? { cx: 0, cz: 0 }, longe = (l) => Math.hypot(l.cx - a.cx, l.cz - a.cz); moradas.length = 0;
  if (habitada) lotes.filter((l) => l !== lote).sort((p, q) => longe(p) - longe(q)).forEach((l, ordem) => { const i = (+l.lote + l.quadra * 2 + (l.norte ? 1 : 0)) % 4, casa = vila[ESTILOS[i] === modelo && longe(l) < 34 ? (i + 2) % 4 : i], e = esticar(l.larg); // ao lado da sua, nunca o mesmo modelo
    moradas.push({ l, ordem, casa, a: { ...casa.area, meia: casa.area.meia * e }, base: new THREE.Matrix4().compose(l.frente, new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, l.rot), new THREE.Vector3(e, 1, 1)) }); });
  if (habitada && !sebes) plantarSebes(); if (sebes) sebes.visible = habitada; assentar(); podar(); if (lote) semear();
}
function assentar() { if (sebes) sebes.scale.y = Math.max(.001, 1 - (1 - clamp(onda / 1.6, 0, 1)) ** 3); const y = new THREE.Matrix4(), t = new THREE.Matrix4();
  for (const c of vila ?? []) { const l = moradas.filter((m) => m.casa === c); for (const m of c.malhas) { l.forEach((q, i) => { const k = clamp((onda - q.ordem * ATRASO) / DURA, 0, 1); m.setMatrixAt(i, t.copy(q.base).multiply(y.makeScale(1, Math.max(.001, 1 - (1 - k) ** 3), 1)).multiply(m.userData.peca)); }); m.count = l.length; m.instanceMatrix.needsUpdate = true; } }
  luz.shadow.needsUpdate = true; }

const verdeEm = (x, z) => { const [px, py] = paraMapa(x, z), i = (Math.round(py) * M.largura + Math.round(px)) * 4; if (px < 0 || py < 0 || px >= M.largura || py >= M.altura) return null;
  const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]]; return g > r * 1.0 && g > b * 1.6 ? [r, g, b] : null; };
const naRampa = (x, z) => { const [u, t] = noLote(x, z), [a, b] = casa.area.rampa; return u > a && u < b && t > -.3 && t < casa.area.v0 + 1; };
function semear() { // grama de verdade só em volta do lote visitado
  if (!grama) {
    const l = [0, 1, 2, 3].map((i) => { const f = new THREE.PlaneGeometry(.2, 1).translate(0, .5, 0), q = f.attributes.position; for (let k = 0; k < 4; k++) if (q.getY(k) > .5) q.setX(k, q.getX(k) * .15); // lâmina que afina na ponta, em altura 1: o tufo inteiro escala junto
      return f.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.2 + i * .1, i * 1.7, 0, 'YXZ'))).translate(Math.cos(i * 2) * .4, 0, Math.sin(i * 2) * .4); });
    const g = juntar(l), p = g.attributes.position; for (let i = 0; i < p.count; i++) { g.attributes.normal.setXYZ(i, 0, 1, 0); }
    const mat = macio(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor *= mix(.86, 1.22, position.y);'); });
    grama = new THREE.InstancedMesh(g, mat, leve ? 16000 : 60000); grama.receiveShadow = true; grama.frustumCulled = false; cena.add(grama);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), U = new THREE.Vector3(-lote.dir.z, 0, lote.dir.x); let n = 0;
  for (let i = 0; i < grama.instanceMatrix.count * 1.5 && n < grama.instanceMatrix.count; i++) {
    const v = .06 + 36 * al() ** 1.7; // da testada para dentro: antes dela é calçada
    p.copy(lote.frente).addScaledVector(U, (al() - .5) * (lote.larg + 26)).addScaledVector(lote.dir, v);
    const k = verdeEm(p.x, p.z); if (!k || (casa && (dentroDaCasa(p.x, p.z, -.2) || naRampa(p.x, p.z))) || (habitada && naVizinha(p.x, p.z, -.2))) continue;
    const h = .035 + al() * .055; m.compose(p, q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, al() * 6), s.set(h * 1.9, h, h * 1.9)); grama.setMatrixAt(n, m);
    const t = .9 + al() * .25; grama.setColorAt(n++, c.setRGB(k[0] / 255 * t * 1.02, k[1] / 255 * t, k[2] / 255 * t, THREE.SRGBColorSpace)); { const lu = c.r * .3 + c.g * .59 + c.b * .11, [f, ...ganho] = RELVA.map(Number); c.setRGB(...['r', 'g', 'b'].map((e, j) => (lu + (c[e] - lu) * f) * ganho[j])); grama.setColorAt(n - 1, c); }
  }
  grama.count = Math.min(n, tufosMax); grama.instanceMatrix.needsUpdate = true; grama.instanceColor.needsUpdate = true;
}

let muroSul;
/** Rua Alto do Veraneio: mureta clara da planta com o gradil preto do panorama do lote 12. */
function gradil(L) {
  const ferro = new THREE.MeshStandardMaterial({ color: '#1f1d1b', roughness: .6, metalness: .3 }), g = new THREE.Group(), barra = (y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(L, .05, .04), ferro); o.position.y = y; o.castShadow = true; g.add(o); };
  barra(.72); barra(2.36); const n = Math.floor(L / .13), hastes = new THREE.InstancedMesh(new THREE.BoxGeometry(.022, 1.94, .022), ferro, n), postes = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, 2, .07), ferro, Math.floor(L / 2.6) + 1), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) hastes.setMatrixAt(i, m.makeTranslation(-L / 2 + (i + .5) * .13, 1.53, 0)); for (let i = 0; i < postes.count; i++) postes.setMatrixAt(i, m.makeTranslation(-L / 2 + i * 2.6 + .05, 1.5, 0)); hastes.castShadow = postes.castShadow = true; g.add(hastes, postes); return g;
}
function muro() { // traçado da implantação; altura de 2,5 m ilustrativa
  const pintura = new THREE.MeshStandardMaterial({ color: '#d9d0c0', roughness: .9 }), topo = new THREE.MeshStandardMaterial({ color: '#efeae0', roughness: .8 }); muroSul = new THREE.Group(); cena.add(muroSul);
  for (const [a, b, c, d] of [[7, 3, 2555, 3], [2555, 3, 2555, 1407], [7, 3, 7, 1383], [545, 1407, 2555, 1407], [532, 1383, 545, 1407], [380.7, 3, 380.7, 508]]) { // o último separa as quadras do lote vizinho, como na planta e na perspectiva do padel
    const L = Math.hypot(c - a, d - b) * K + .2, g = new THREE.Group(), sul = b === 1407, h = sul ? .5 : 2.5, corpo = new THREE.Mesh(new THREE.BoxGeometry(L, h, .2), pintura), rufo = new THREE.Mesh(new THREE.BoxGeometry(L, .07, .3), topo);
    corpo.position.y = h / 2; rufo.position.y = h + .03; for (const o of [corpo, rufo]) { o.castShadow = o.receiveShadow = true; g.add(o); }
    g.position.set(X((a + c) / 2), 0, Z((b + d) / 2)); g.rotation.y = -Math.atan2(d - b, c - a); (sul ? muroSul : cena).add(g); if (sul) g.add(gradil(L));
  }
}
function limparCopas(g, c) { // a planta traz as árvores desenhadas no chão; com a árvore em 3D por cima, viravam manchas. Copia grama do lado
  const r = 42, d = r * 2, t = document.createElement('canvas'); t.width = t.height = d; const h = t.getContext('2d');
  for (const [x, y, tipo] of ARV) { if (tipo || x < 383) continue; let melhor = null, claro = -1;
    for (let i = 0; i < 12; i++) { const L = i < 8 ? 92 : 140, sx = Math.round(x + Math.cos(i * .785) * L - r), sy = Math.round(y + Math.sin(i * .785) * L - r); if (sx < 0 || sy < 0 || sx + d > c.width || sy + d > c.height) continue;
      const p = g.getImageData(sx, sy, d, d).data; let min = 999; for (let k = 0; k < p.length; k += 148) { const [a, b, z] = [p[k], p[k + 1], p[k + 2]]; min = Math.min(min, b > a && b > z * 1.6 ? a + b : 0); } if (min > claro) { claro = min; melhor = [sx, sy]; } }
    if (claro <= 0) continue; const m = h.createRadialGradient(r, r, r * .72, r, r, r); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); h.globalCompositeOperation = 'copy'; h.drawImage(c, ...melhor, d, d, 0, 0, d, d); h.globalCompositeOperation = 'destination-in'; h.fillStyle = m; h.fillRect(0, 0, d, d); g.drawImage(t, x - r, y - r); }
}
const RELVA = ['.84', '.66', '.82', '.74']; // quanto resta da cor e ganho de r, g, b (em luz linear)
function fazerChao(tex) {
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = R.capabilities.getMaxAnisotropy();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .95, alphaTest: .5 });
  const comGrao = (mat, mais = '') => { mat.customProgramCacheKey = () => mais; mat.onBeforeCompile = (s) => { // grão fino perto da câmera: a imagem do mapa sozinha fica borrada na altura dos olhos
    const fa = soCor('asfalto'), fg = soCor('grama'), tem = fa && fg; if (tem) { s.uniforms.fotoA = { value: fa }; s.uniforms.fotoG = { value: fg }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM; ${tem ? 'uniform sampler2D fotoA, fotoG; const float FOTO = 1.;' : 'const float FOTO = 0.;'} vec3 daFoto(float qual, vec2 p) { ${tem ? 'return qual < .5 ? texture2D(fotoA, p).rgb : texture2D(fotoG, p).rgb;' : 'return vec3(.22);'} } ${RUIDO}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n float dd=distance(vM,cameraPosition), pf=1.-smoothstep(12.,55.,dd);
      float gr=ru(vM.xz*38.)*.5+ru(vM.xz*11.)*.3+ru(vM.xz*2.3)*.2; diffuseColor.rgb*=mix(1.,.62+gr*.8,pf);${mais}`);
  }; return mat; };
  const relva = `{ vec3 c=diffuseColor.rgb; diffuseColor.rgb=mix(c, mix(vec3(dot(c,vec3(.3,.59,.11))), c, ${RELVA[0]})*vec3(${RELVA.slice(1)}), smoothstep(.03,.12,c.g-c.b)*smoothstep(-.03,.01,c.g-c.r)); float ve=smoothstep(.03,.12,c.g-c.b)*smoothstep(-.03,.01,c.g-c.r)*FOTO; vec3 fr=mix(daFoto(1.,vM.xz/1.9),daFoto(1.,vM.zx/5.3+.37),.35); diffuseColor.rgb=mix(diffuseColor.rgb,fr*(dot(diffuseColor.rgb,vec3(.3,.59,.11))/.2),ve*.7*(.25+.75*pf)); }`; // verde das perspectivas aprovadas: mais fechado que o da planta
  const cinza = `float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(mix(vec3(.142,.139,.135),mix(vec3(lu),diffuseColor.rgb,.12),smoothstep(.2,.4,lu))*mix(.62,1.,smoothstep(.3,.6,lu))*(.97+.06*ru(vM.xz*.2))*mix(1.,FOTO>.5?mix(daFoto(0.,vM.xz/1.7).g,daFoto(0.,vM.zx/4.1+.2).g,.4)*4.6:.8+.24*ru(vM.xz*150.)+.16*ru(vM.xz*62.),mix(.35,1.,pf)),diffuseColor.rgb,smoothstep(0.,2.5,vM.z-${Z(1572).toFixed(1)}));`; // asfalto grafite das referências, faixas pintadas claras; a Rio Doce fica no tom da planta: asfalto dela a confirmar
  const plano = new THREE.PlaneGeometry(M.largura * K, M.altura * K).rotateX(-Math.PI / 2), asfalto = new THREE.Mesh(plano, comGrao(new THREE.MeshStandardMaterial({ map: tex, roughness: .9, alphaTest: .5, emissive: '#3c3e46', emissiveIntensity: 0 }), cinza)); pista = asfalto.material; asfalto.position.y = ASFALTO;
  const placas = `{ float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)), sa=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
      float ma=smoothstep(.24,.36,lu)*(1.-smoothstep(.08,.16,sa))*step(vM.x,${X(383).toFixed(1)})*step(vM.z,${Z(1318).toFixed(1)}); vec2 pq=vM.xz/vec2(1.2,.6); pq.x+=.5*mod(floor(pq.y),2.); vec2 fr=.5-abs(fract(pq)-.5); float la=fwidth(vM.x)+fwidth(vM.z), ju=1.-smoothstep(.006,.016+la,min(fr.x*1.2,fr.y*.6));
      float se=step(vM.x,${X(383).toFixed(1)})*(1.-smoothstep(.16,.26,lu))*smoothstep(-.012,.004,diffuseColor.r-diffuseColor.g)*pf; vec3 sx=vec3(ru(vM.xz*27.),ru(vM.xz*27.+31.),ru(vM.xz*61.)); diffuseColor.rgb*=mix(1.,.5+sx.x*.75+sx.z*.45,se); diffuseColor.rgb+=se*step(.72,sx.y)*.05;
      diffuseColor.rgb*=1.-ma*pf*(ju*.38*(1.-smoothstep(.02,.12,la))+.1*(h2(floor(pq))-.5)); }`; // caminhos do clube: placas grandes de piso claro, como nas fotos
  chao = new THREE.Mesh(terreno(), comGrao(mat, relva + placas)); for (const o of [asfalto, chao]) { o.receiveShadow = true; cena.add(o); }
  { // a Rio Doce segue para os dois lados e se mistura ao terreno: a planta acaba no meio da rua
    const W = M.largura * K / 2, xs = [[-400, 0], [-230, 1], [-W, 1], [W, 1], [230, 1], [400, 0]], zs = [[Z(1564), 0], [Z(1577), 1], [Z(M.altura), 1], [Z(M.altura) + 7, 0]], pos = [], cor = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (i !== 2 || j === 2) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { const [x, p] = xs[i + a], [z, q] = zs[j + b]; pos.push(x, ASFALTO, z); cor.push(1, 1, 1, p * q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4)); g.computeVertexNormals();
    const terra = new THREE.Mesh(g, comGrao(new THREE.MeshStandardMaterial({ color: '#776c5a', roughness: .95, vertexColors: true, transparent: true, depthWrite: false }), 'diffuseColor.rgb*=.9+.2*ru(vM.xz*.4);')); terra.receiveShadow = true; cena.add(terra); }
  fora = new THREE.Mesh(new THREE.CircleGeometry(880, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8f9468', roughness: 1 })); fora.position.y = -1.5; cena.add(fora);
}
function fazerEscala() { // pessoa em tom claro, como em maquete: referência de tamanho, sem parecer projeto
  const tudo = new THREE.Group(), g = new THREE.Group(), [blusa, calca, pele, cabelo] = ['#efe8da', '#a99c86', '#d9bfa4', '#6d5b4a'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: .85 })), add = (geo, x = 0, y = 0, z = 0, cor = blusa) => { const m = new THREE.Mesh(geo, cor); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const torno = (pts, k = 18) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), k);
  const tronco = add(torno([[.001, .875], [.155, .875], [.162, .93], [.142, 1.08], [.172, 1.27], [.185, 1.37], [.135, 1.44], [.062, 1.475], [.058, 1.48]])); tronco.scale.set(1.12, 1, .64); add(torno([[.001, .74], [.1, .76], [.145, .84], [.15, .92]]), 0, 0, 0, calca).scale.set(1.12, 1, .66);
  add(new THREE.CylinderGeometry(.05, .056, .14, 14), 0, 1.52, 0, pele); add(new THREE.SphereGeometry(.1, 20, 16), 0, 1.645, .012, pele).scale.set(.84, 1.13, 1); add(new THREE.SphereGeometry(.104, 20, 12, 0, 6.3, 0, 1.75), 0, 1.658, -.006, cabelo).scale.set(.88, 1.1, 1.02); // rosto e cabelo
  for (const l of [-1, 1]) { const perna = add(torno([[.001, -.8], [.04, -.79], [.045, -.68], [.058, -.45], [.052, -.36], [.078, -.12], [.088, 0], [.1, .06]]), l * .085, .87, 0, calca); perna.rotation.x = l * .13; add(new THREE.CapsuleGeometry(.042, .15, 4, 10).rotateX(Math.PI / 2).scale(1, .8, 1), l * .085, .045, -l * .1 + .05, cabelo);
    const braco = add(torno([[.001, -.64], [.026, -.62], [.034, -.52], [.028, -.46], [.036, -.36], [.034, -.28], [.045, -.1], [.056, -.02], [.001, .04]], 12), l * .182, 1.385, 0); braco.rotation.set(-l * .16, 0, l * .07); add(new THREE.SphereGeometry(.036, 12, 10), l * .182 + l * .046, .76, l * .1, pele); }
  tudo.add(g, g.clone()); return tudo; // a segunda fica no fundo do lote: dá a medida da distância
}

// ---------- rótulos (HTML preso a pontos 3D) ----------
const v = new THREE.Vector3();
function rotulo(classe, texto, pos, acao) {
  const e = document.createElement(acao ? 'button' : 'span'); e.className = `v-rot ${classe}`; e.textContent = texto;
  if (acao) { e.type = 'button'; e.addEventListener('click', acao); e.addEventListener('pointerdown', (ev) => ev.stopPropagation()); }
  rotulos.append(e); return { e, pos };
}
function posicionar() {
  const w = host.clientWidth, h = host.clientHeight, aereo = modo !== 'chao' && !voo, livre = !voo && !viagem && !lugar, preso = (o, x, y) => { const m = (o.larg ??= o.e.offsetWidth) / 2 + 6; return [clamp(x, m, w - m), Math.min(y, h - barra - 18)]; };
  const por = (o, ver) => { v.copy(o.pos).project(cam); const ok = ver && v.z < 1 && Math.abs(v.x) < 1 && v.y > -1 && (1 - v.y) / 2 * h > 74; o.e.style.visibility = ok ? '' : 'hidden'; if (!ok) return; let p = [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; if (!o.id) p = preso(o, ...p); o.xy = p; o.e.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`; };
  const tapado = (o) => { if (!casa || modo !== 'aereo') return false; for (let t = 1, q = new THREE.Vector3(), d = cam.position.clone().sub(o.pos).normalize(); t < 60; t += 1.5) if ((q.copy(o.pos).addScaledVector(d, t)).y < casa.alto && dentroDaCasa(q.x, q.z, 0)) return true; return false; }; // número atrás da casa não aparece por cima dela
  for (const o of numeros) por(o, aereo && !(modo === 'aereo' && o.id === lote?.id) && !tapado(o));
  for (const o of quadras) por(o, modo === 'geral' && !voo);
  for (const o of nomes) por(o, !voo && !viagem && (o.em ? lugar?.id === o.em : modo === 'geral'));
  const postos = []; for (const o of cabe?.rot ?? []) { por(o, livre && modo !== 'geral' && (modo !== 'chao' || !o.alto)); if (o.e.style.visibility) continue; const m = o.larg / 2 + 3; let [x, y] = o.xy; while (postos.some(([a, b, c]) => Math.abs(a - x) < c + m && Math.abs(b - y) < 30)) y -= 4; postos.push([x, y, m]); o.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  for (const o of medidas) por(o, comMedidas() && livre && !recinto && modo !== 'geral' && !(o.chao && modo !== 'chao') && !(o.pessoa && casa) && !cabe && !(o.lado && casa && modo === 'chao'));
  const eu = medidas.find((o) => o.pessoa), perto = eu?.e.style.visibility === '' && medidas.find((o) => o !== eu && o.e.style.visibility === '' && Math.abs(o.xy[0] - eu.xy[0]) < (o.larg + eu.larg) / 2 && Math.abs(o.xy[1] - eu.xy[1]) < 30); if (perto) eu.e.style.transform = `translate(${eu.xy[0]}px,${perto.xy[1] - 32}px) translate(-50%,-50%)`; // etiqueta da pessoa nunca encosta na da medida
}
const nf = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

function paredeDeLuz(pts, alto, forca = 1) {
  const pos = [], uv = [];
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; for (const [p, y] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { pos.push(p.x, y * alto + .03, p.z); uv.push(0, y); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying float y; void main(){y=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying float y; void main(){ gl_FragColor=vec4(1.,.93,.74, pow(1.-y,3.)*${(.26 * forca).toFixed(3)} + step(y,${(.055 / alto).toFixed(4)})*.5${forca > 1 ? ' + step(.985,y)*.55 + .1' : ''});}` }));
}
function marcar() { // contorno luminoso, medidas e pessoa em escala no lote escolhido
  if (selo) { cena.remove(selo, alto); for (const o of [selo, ...alto.children]) { o.geometry.dispose(); o.material.dispose(); } } medidas.forEach((o) => o.e.remove()); medidas = [];
  selo = paredeDeLuz(lote.poly.map(([x, y]) => new THREE.Vector3(X(x), 0, Z(y))), 1.1);
  { const s = new THREE.Shape(lote.poly.map(([x, y]) => new THREE.Vector2(X(x), -Z(y)))), P = lote.poly.map(([x, y]) => new THREE.Vector2(X(x), Z(y))), pos = [], L = .16; // do alto a parede de luz some: véu claro e fita no chão
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], d = b.clone().sub(a).normalize().multiplyScalar(L), n = new THREE.Vector2(-d.y, d.x), q = [a.clone().sub(d).add(n), b.clone().add(d).add(n), b.clone().add(d).sub(n), a.clone().sub(d).sub(n)]; for (const k of [0, 1, 2, 0, 2, 3]) pos.push(q[k].x, .1, q[k].y); });
    const fita = new THREE.BufferGeometry(); fita.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const cor = (opacity) => new THREE.MeshBasicMaterial({ color: '#fff1cf', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    alto = new THREE.Group(); alto.add(new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, .08, 0), cor(.13)), new THREE.Mesh(fita, cor(.95))); alto.children.forEach((o) => (o.renderOrder = 1)); cena.add(alto); }
  cena.add(selo);
  const U = new THREE.Vector3(-lote.dir.z, 0, lote.dir.x), em = (u, d, y) => lote.frente.clone().addScaledVector(U, u).addScaledVector(lote.dir, d).setY(y);
  medidas.push(rotulo('med', `${nf(lote.testada)} m de frente`, em(0, -1, .35)));
  const fundo = lote.lateral != null ? nf(lote.lateral) : `≈ ${Math.round(lote.area / lote.testada)}`; // sem lateral informada: área dividida pela testada
  medidas.push(rotulo('med', `${fundo} m de lateral`, em(lote.larg / 2, lote.fundo / 2, 1.3))); medidas.at(-1).lado = true; // de frente, cobriria a fachada
  escala.position.copy(em(retrato() ? -2.3 : lote.larg * .24, 1.6, 0)); escala.userData = { solo: escala.position.clone(), cabe: em(1.3, 2.2, 0) }; if (cabe) escala.position.copy(escala.userData.cabe); escala.children[1].position.set(0, 0, 0).copy(new THREE.Vector3(retrato() ? 3.6 : -lote.larg * .3, 0, 4.6 - lote.fundo)); escala.rotation.y = lote.rot; escala.visible = comMedidas() && !casa;
  const p = rotulo('med pes', 'Pessoa de 1,75 m', escala.position.clone().setY(2.1)); p.pessoa = p.chao = true; medidas.push(p);
}

// ---------- câmera ----------
const poseOrb = (o = orb) => { const p = new THREE.Vector3(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(o.dist).add(o.alvo); return { pos: p, q: olhar(p, o.alvo), fov: 45 }; };
const olhar = (de, para) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(de, para, THREE.Object3D.DEFAULT_UP));
const retrato = () => host.clientWidth / host.clientHeight < 1;
const posePe = () => ({ pos: pe.pos.clone(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(pe.pitch, pe.yaw, 0, 'YXZ')), fov: retrato() ? 78 : DENTRO.has(recinto) ? casa.olhares[recinto][6] ?? 54 : lugar?.fov ?? 62 });
const poseAtual = () => (modo === 'chao' ? posePe() : poseOrb());
/** Dentro de casa, quem gira recua: a câmera contorna um ponto à frente dela, sempre do lado oposto ao olhar, e vê o cômodo em vez da parede. */
let pivo = null; const rumoPe = () => new THREE.Vector3(-Math.sin(pe.yaw), 0, -Math.cos(pe.yaw)), livreEm = (p, semMoveis) => casa.pisavel(...noLote(p.x, p.z), recinto === 'suite', semMoveis);
function firmar() { const d = rumoPe(); let r = 0; while (r < 2.4 && livreEm(pe.pos.clone().addScaledVector(d, r + .15), true)) r += .15; return { c: pe.pos.clone().addScaledVector(d, r), r }; }
function contornar(dt) { const d = rumoPe(); let vai = null; for (let r = 0; r <= pivo.r + .01; r += .15) { const p = pivo.c.clone().addScaledVector(d, -r); if (!livreEm(p, true)) break; if (livreEm(p)) vai = p; } if (vai) pe.pos.lerp(vai, parado ? 1 : 1 - Math.exp(-dt * 6)); }
function voar(dur) {
  pivo = null;
  const para = poseAtual(); avisar();
  if (parado || !dur) { voo = null; cam.position.copy(para.pos); cam.quaternion.copy(para.q); cam.fov = para.fov; return; }
  const de = { pos: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov }, d = Math.hypot(de.pos.x - para.pos.x, de.pos.z - para.pos.z);
  voo = { de, para, t: 0, dur, arco: Math.max(0, Math.min(38, d * .32) - Math.max(de.pos.y, para.pos.y) * .5) };
  const a = EA.setFromQuaternion(de.q).y, volta = (g) => Math.atan2(Math.sin(g), Math.cos(g)); voo.desvia = clamp(volta(Math.atan2(de.pos.x + para.pos.x, de.pos.z + para.pos.z) - a - volta(EB.setFromQuaternion(para.q).y - a) / 2), -.9, .9); // no meio do voo a câmera puxa para o centro do condomínio, não para o mato em volta
}
const nosFundos = () => recinto === 'jantar' || recinto === 'quintal', horario = () => (lugar ? LAZER.horas : modo === 'geral' || !lote ? GERAL.horas : nosFundos() ? FUNDOS[lote.norte] : FACE[lote.norte].horas);
const paraSol = (t) => { const { az, el } = sol(t), a = rad(az), e = rad(el); return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
let recinto = null; const DENTRO = new Set(['sala', 'jantar', 'suite']), pisoAqui = () => (recinto && casa.olhares[recinto][5]) ?? PISO; // com a casa de pé: 'sala' | 'jantar' | 'suite' (andar de cima) | 'quintal'
const noLoteEm = (u, d, y) => lote.frente.clone().addScaledVector(new THREE.Vector3(-lote.dir.z, 0, lote.dir.x), u).addScaledVector(lote.dir, d).setY(y); // metros a partir do meio da testada
let sombraEm = null; // a sombra nítida cobre 38 m em volta do lote; longe dele, acompanha a pessoa
function centroSombra() { if (modo === 'geral') return new THREE.Vector3(); const p = modo === 'chao' ? (viagem ? cam.position : pe.pos) : null; if (p && (!lote || Math.hypot(p.x - lote.cx, p.z - lote.cz) > 34)) return new THREE.Vector3(p.x, 0, p.z); return new THREE.Vector3(lote.cx, 0, lote.cz); }
let dia = null; // passeio do sol: do nascer ao pôr, na data real em que ele ilumina a fachada
const claridade = (m, d) => { let a = 12, b = 12; while (sol([m, d, a]).el > 4) a -= .1; while (sol([m, d, b]).el > -8) b += .1; return { m, d, a, b }; };
export function solDoDia() { if (dia) { pararDia(); sombra(); pintarCeu(); refletir(); return avisar(); } const c = claridade(...horario()[0]); dia = { ...c, h: c.a, t: 0, anda: true }; girar = false; clarear(); avisar(); }
function pararDia() { if (dia) { dia = null; noite = noiteAlvo; azul = 0; tom = -1; } }
let flores = []; // ipês: o brilho das flores some à noite
let tom = 0; // o ambiente refletido acompanha a hora em degraus
const clarear = () => { const { el } = sol([dia.m, dia.d, dia.h]), t = Math.round((clamp(1 - (el - 6) / 18, 0, 1) + clamp((2 - el) / 9, 0, 1)) * 5); noite = clamp(1 - (el - 6) / 18, 0, 1); azul = clamp((2 - el) / 9, 0, 1); sombra(); pintarCeu(); if (t !== tom) { tom = t; refletir(); } };
function passarDia(dt) { if (!dia.anda) return; dia.t = Math.min(1, dia.t + dt / 18); const antes = dia.h; dia.h = dia.a + (dia.b - dia.a) * (parado ? Math.floor(dia.t * 6) / 6 : dia.t); if (dia.t >= 1) { dia.anda = false; refletir(); } if (dia.h === antes) return;
  clarear(); if (Math.round(antes * 4) !== Math.round(dia.h * 4) || !dia.anda) avisar(); }
/** Régua do sol: hora (e, se vier, a estação) escolhidas pela pessoa. */
export function porSol(h, mes = dia?.m) { if (!dia) return; if (mes !== dia.m) dia = { ...dia, ...claridade(mes, 21) }; dia.anda = false; dia.h = clamp(h, dia.a, dia.b); dia.t = (dia.h - dia.a) / (dia.b - dia.a); clarear(); avisar(); }
function sombra() { // sol real do lugar, em data e hora nas quais ele bate na fachada do lote
  const [cedo, tarde] = horario(); if (dia) dirCeu.copy(paraSol([dia.m, dia.d, dia.h])); else dirCeu.copy(paraSol(cedo)).lerp(paraSol(tarde), noite).normalize();
  const c = centroSombra(), r = modo === 'geral' ? 140 : modo === 'aereo' ? 72 : 38; sombraEm = c;
  luz.target.position.copy(c); luz.position.copy(c).addScaledVector(v.copy(dirCeu).setY(Math.max(.07, dirCeu.y)), 160); Object.assign(luz.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); luz.shadow.camera.updateProjectionMatrix(); luz.shadow.normalBias = r > 100 ? .25 : .05; luz.shadow.needsUpdate = true;
}
let longe = 360;
function caber() { // afasta e centraliza até os quatro cantos ficarem entre o título e os botões
  medirBarra(); const c = cam.clone(), h = host.clientHeight, alto = retrato() ? 1 - 140 / h : h < 500 ? .5 : .3, baixo = 2 * barra / h - 1, cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * M.largura * K / 2, b * 1410 * K / 2 - 11]);
  for (; orb.dist < 700; orb.dist += 3) { const p = poseOrb(); c.position.copy(p.pos); c.quaternion.copy(p.q); c.fov = p.fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const q = cantos.map(([x, z]) => v.set(x, 0, z).project(c).toArray()), ys = q.map((p) => p[1]), sobra = (Math.max(...ys) + Math.min(...ys) - alto - baixo) / 2;
    if (Math.abs(sobra) < .03 && q.every(([x, y]) => Math.abs(x) < .95 && y < alto + .02 && y > baixo - .02)) break;
    const d = sobra * orb.dist * Math.tan(rad(p.fov / 2)) / Math.sin(orb.el); orb.alvo.x -= Math.sin(orb.az) * d; orb.alvo.z -= Math.cos(orb.az) * d; }
  longe = Math.max(360, orb.dist * 1.15);
}
function enquadrar() {
  if (modo === 'geral') { const r = retrato(); orb.alvo.set(0, 0, 0); orb.az = r ? -Math.PI / 2 : 0; orb.el = rad(r ? 50 : host.clientHeight < 500 ? 39 : 21); orb.dist = r ? 150 : 205; caber(); } // deitada, a vista mostra o céu
  else if (modo === 'aereo') { orb.alvo.set(lote.cx, 1, lote.cz); orb.dist = 52 * (retrato() ? 1.45 : 1); orb.az = -rad(lote.norte) + rad(casa ? 206 : 34); orb.el = rad(38); } // com a casa, abre pelos fundos: é onde se vê a piscina
  else if (lugar) { const r = retrato(); pe.pos.set(X(lugar.de[0]), OLHO + (lugar.piso ?? 0), Z(lugar.de[1])); pe.yaw = -rad((retrato() && lugar.emPe) || lugar.rumo); pe.pitch = rad(lugar.inclina - (r ? 7 : host.clientHeight < 500 ? 5 : 0)); } // de pé ou deitado, os botões cobrem a parte de baixo
  else if (recinto) { const [u, d, largo, i, estreito = largo] = casa.olhares[recinto], [r, eu = u, ed = d, ei = i] = retrato() ? [estreito].flat() : [largo]; pe.pos.copy(noLoteEm(eu, ed, OLHO + pisoAqui())); pe.yaw = -rad(lote.norte + r); pe.pitch = rad(ei - (retrato() ? 11 : 0)); } // de pé, os botões cobrem a parte de baixo
  else { recuar(); pe.yaw = -rad(lote.norte); pe.pitch = casa ? (host.clientHeight < 500 ? .05 : .09) : retrato() ? -.13 : .02; }
}
const recuar = () => pe.pos.copy(lote.frente).addScaledVector(lote.dir, -(retrato() && casa ? 16.6 * casa.esc - 5 : 8.6)).setY(!casa && retrato() ? 3.6 : OLHO).addScaledVector(new THREE.Vector3(lote.dir.z, 0, -lote.dir.x), casa || retrato() ? 0 : 1.6); // outro lado da rua, como na referência 03: calçada, poste e lote inteiros na vista

export function ir(id, novoModo = 'chao', dur = 2.4) {
  lugar = viagem = null; acesa = 1; acendendo = false;
  const mudou = id && id !== lote?.id, comCasa = mudou && casa; // a casa escolhida vai junto para o outro lote
  if (mudou) { const riscado = !!cabe; pararDia(); tirarCasa(true); lote = loteDe(id); if (riscado) riscar(true); if (habitada) povoar(); if (comCasa) erguer(1.7); marcar(); if (!comCasa) { semear(); podar(); } }
  const antes = recinto, atras = nosFundos(); recinto = casa && novoModo in casa.olhares ? novoModo : null; modo = recinto ? 'chao' : lote ? novoModo : 'geral'; girar = false; avisar(); enquadrar(); sombra(); pintarCeu(); if (mudou || atras !== nosFundos()) refletir(); const pisca = !parado && !mudou && (recinto === 'suite') !== (antes === 'suite'); /* entre andares a câmera corta: voando, atravessaria parede e laje */ if (pisca) { R.domElement.animate([{ opacity: 0 }, { opacity: 0, offset: .15 }, { opacity: 1 }], { duration: 650, easing: 'ease-out' }); dur = 0; } voar(dur); if (pisca) avisar(); if (voo && (DENTRO.has(recinto) || DENTRO.has(antes))) voo.arco = 0; // entra e sai pela porta, não pelo telhado
}
export function irLugar(id) { const vidro = !parado && (id === 'salao' || lugar?.id === 'salao'); // entra e sai do salão pelo vidro da frente, sem atravessar parede
  if (vidro) { cam.position.set(X(200), OLHO, Z(1040)); cam.lookAt(X(id === 'salao' ? 120 : 222), OLHO, Z(id === 'salao' ? 1090 : 800)); }
  if (dia) dia.anda = false; /* a hora escolhida vai junto */ viagem = recinto = null; acesa = 1; acendendo = false; lugar = LUGARES.find((l) => l.id === id); modo = 'chao'; girar = false; avisar(); enquadrar(); sombra(); pintarCeu(); voar(2.6); if (vidro && voo) voo.arco = 0; }
/** Chegada: da rua, pela portaria (o portão abre), pela mão direita das ruas internas, até a frente do lote. Com a casa de pé, o dia termina no caminho e ela espera acesa. */
export function chegar() {
  if (viagem) return pular(); if (!lote) return; if (dia) { pararDia(); pintarCeu(); refletir(); } lugar = recinto = null; modo = 'chao'; girar = false; enquadrar(); if (parado) { voar(0); sombra(); return; }
  const [ex, ey] = paraMapa(pe.pos.x, pe.pos.z), porCima = lote.quadra === 1 || (lote.quadra === 3 && lote.norte === 180) || (lote.quadra === 2 && ey < 900), pts = [[214, 1652], [250, 1592], [258, 1500], [257, 1376], [262, 1300], [300, 1266], [360, 1262]];
  const reta = [[425, 1255], [464, 1200], [468, 1060], [468, 800], [468, 580], [476, 510], [520, 470], [600, 465], [900, 465], [1300, 465], [1700, 465]], retorno = porCima && ey < 420 && ex > 1990; // os dois lotes do fim da rua ficam no retorno
  const rota = retorno ? [...reta, [1940, 464], [2035, 440], [2080, 385], [2084, 300]] : porCima ? [...reta, [1960, 465], [2040, 480], [2060, 540], [2060, 700]] : [[405, 1268], [436, 1300], [462, 1345], [530, 1360], [640, 1361], [900, 1361], [1300, 1361], [1700, 1361], [1960, 1361], [2060, 1335], [2092, 1270], [2092, 1100]];
  const falta = (p) => Math.hypot(p[0] - ex, p[1] - ey); let fim = rota.length; rota.forEach((p, i) => { if (falta(p) < falta(rota[Math.min(fim, rota.length - 1)]) || i === 0) fim = i; }); while (fim > 0 && falta(rota[fim]) < (retorno ? 40 : 90)) fim--;
  const antes = rota.slice(0, fim + 1); if (!retorno && fim + 1 < rota.length) { const [a, b] = [rota[fim], rota[fim + 1]], t = clamp(((ex - a[0]) * (b[0] - a[0]) + (ey - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2), 0, 1), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (t > .3 && falta(q) < 80) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]), k = Math.max(0, d - 80) / d; if (k > .2) antes.push([a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k]); } }
  partir([...pts, ...antes, [ex, ey]], 1.45, 10.5, 13, 30); if (casa) { viagem.anoitece = true; dia = { ...claridade(...horario()[0]), t: 0, h: 0 }; escurecer(0); } sombra(); avisar();
}
/** Põe a câmera para andar pela curva dos pontos (px do mapa) até a pose já enquadrada. */
function partir(pts, y, veloz, min, max) { const curva = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(X(a), y, Z(b))), false, 'centripetal'); curva.arcLengthDivisions = 400; const L = curva.getLength(); voo = null; viagem = { curva, L, t: 0, dur: clamp(L / veloz, min, max), para: poseAtual() }; cam.position.copy(curva.getPointAt(0)); cam.fov = viagem.para.fov; }
/** Da frente do lote ao clube na altura dos olhos, pelo mesmo caminho da distância informada (a passo de corrida: a pé de verdade levaria minutos). */
const JARDIM = { 910: [[400, 912], [330, 914], [288, 910], [254, 878]], 1165: [[400, 1165], [355, 1158], [306, 1112], [268, 1068], [263, 1030], [267, 985], [270, 935], [252, 880]] }; // caminhos da planta entre a rua e a praça do clube
export function passear() {
  if (viagem) return pular(); if (!lote) return; const rota = caminho(C.lotes.find((l) => l.id === lote.id), 'clube').pontos, entrada = rota.at(-1), quina = (p, a) => { const d = Math.hypot(a[0] - p[0], a[1] - p[1]), k = Math.min(45, d / 2) / d; return [p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k]; };
  irLugar('clube'); if (parado) return;
  partir([rota[0], ...rota.slice(1, -1).flatMap((p, i) => [quina(p, rota[i]), quina(p, rota[i + 2])]), quina(entrada, rota.at(-2)), ...JARDIM[entrada[1]], [232, 830], paraMapa(pe.pos.x, pe.pos.z)], OLHO, 5, 12, 34); sombra(); avisar();
}
const escurecer = (k) => { const h = dia.b - .1 - 1.3 * (1 - k); if (Math.abs(h - dia.h) > .012) porSol(h); };
function pular() { if (viagem.anoitece) escurecer(1); viagem = null; enquadrar(); sombra(); voar(1.6); }
const marcha = (t) => { const a = .1, b = .2, v = 1 / (1 - a / 2 - b / 2); return t < a ? v * t * t / (2 * a) : t < 1 - b ? v * (t - a / 2) : 1 - v * (1 - t) ** 2 / (2 * b); }; // arranca, anda firme e encosta
function rodar(dt) {
  const j = viagem; j.t = Math.min(1, j.t + dt / j.dur); const e = marcha(j.t), a = j.curva.getPointAt(e), b = j.curva.getPointAt(Math.min(1, e + 11 / j.L)), c = j.curva.getPointAt(Math.min(1, e + 5 / j.L)), k = clamp((e * j.L - (j.L - 15)) / 15, 0, 1), s = k * k * (3 - 2 * k);
  cam.position.copy(a); if (b.distanceToSquared(a) > .5) { b.add(c).multiplyScalar(.5); b.y = a.y + (1 - clamp(j.t * 5, 0, 1)) * .25; j.q = olhar(a, b); } virar(j.q, j.para.q, s); cam.position.y += (j.para.pos.y - a.y) * s; cam.fov = j.para.fov;
  if (j.anoitece) escurecer(clamp(j.t / .85, 0, 1)); if (sombraEm.distanceTo(cam.position) > 13) sombra(); if (j.t >= 1) { viagem = null; sombra(); avisar(); }
}
export const trocarModo = (m) => ir(lote?.id, m, 1.9);
/** Voo baixo em frente ao lote, com a rua e o céu na vista. */
const EA = new THREE.Euler(0, 0, 0, 'YXZ'), EB = EA.clone();
/** Vira de um olhar ao outro pelo lado mais curto com o horizonte reto: a interpolação direta tombava a câmera nas curvas grandes. */
function virar(a, b, k) { EA.setFromQuaternion(a); EB.setFromQuaternion(b); cam.quaternion.setFromEuler(EA.set(EA.x + (EB.x - EA.x) * k, EA.y + Math.atan2(Math.sin(EB.y - EA.y), Math.cos(EB.y - EA.y)) * k, 0)); }
export function rasante() { ir(lote.id, 'aereo'); orb.az = -rad(lote.norte) - rad(32); orb.el = rad(17); orb.dist *= 1.08; voar(3.4); }
export function vizinho(d) { const i = lotes.indexOf(lote); ir(lotes[(i + d + lotes.length) % lotes.length].id, modo === 'geral' ? 'chao' : recinto ?? modo); }
let acesa = 1, acendendo = false; // 0: a casa espera às escuras, na hora azul, quem recebeu o link acender as luzes
export function esperar() { if (!casa) return; dia = { ...claridade(...horario()[0]), t: 0, h: 0 }; acesa = 0; escurecer(1); avisar(); }
export function acender() { if (parado) { acesa = 1; casa?.luzes(noite, azul); luz.shadow.needsUpdate = true; } else acendendo = true; avisar(); }
let pintura = 'clara'; export function trocarCor(nome) { pintura = nome; casa?.pintar(nome); avisar(); }
let familia = ''; // sobrenome no murete da frente
export function nomear(nome) { familia = nome; if (casa) { casa.placa(nome); casa.luzes(noite, azul, acesa); luz.shadow.needsUpdate = true; if (nome && (modo !== 'chao' || recinto)) ir(lote.id, 'chao'); } avisar(); }
const erguer = (ritmo) => { riscar(false); casa = criarCasa(modelo, lote.larg, lote.calcada, lote.fundo, parado); casa.ritmo = ritmo; casa.placa(familia); casa.pintar(pintura); casa.grupo.position.copy(lote.frente); casa.grupo.rotation.y = lote.rot; cena.add(casa.grupo); espelhar(); casa.luzes(noite, azul, acesa); escala.visible = false; podar(); semear(); if (lote.id === 'Q3-L11' && modelo === 'sobrado') revelar.preparar(retrato()); };
export function subirCasa() {
  if (!lote) return; tirarCasa(true); recinto = null; medidasSim = null; erguer(1);
  if (modo === 'chao') { enquadrar(); voar(1.6); } else { modo = 'aereo'; enquadrar(); orb.az = rad(34 - lote.norte); orb.el = rad(19); orb.dist *= .86; voar(1.8); girar = !parado; } sombra(); avisar(); // do alto, a câmera desce e a casa sobe de frente
}
/** Troca o modelo; com casa de pé, a nova sobe no lugar sem mexer na câmera. */
export function trocarModelo(id) {
  modelo = id; if (!casa) return avisar(); tirarCasa(true); erguer(1.7); if (habitada) povoar(); if (recinto && !casa.olhares[recinto]) recinto = 'sala'; luz.shadow.needsUpdate = true; if (recinto || (modo === 'chao' && dentroDaCasa(pe.pos.x, pe.pos.z, .8))) { enquadrar(); voar(1.2); } avisar();
}
export function tirarCasa(quieto) { if (!casa) return; cena.remove(casa.grupo); casa.descartar(); casa = null; girar = false; if (!quieto) { if (recinto) { recinto = null; enquadrar(); voar(1.6); } medidasSim = null; escala.visible = true; podar(); semear(); luz.shadow.needsUpdate = true; avisar(); } }
export function alternarMedidas() { medidasSim = !comMedidas(); escala.visible = comMedidas() && !casa && !!lote; luz.shadow.needsUpdate = true; avisar(); }
export function alternarHora() { pararDia(); noiteAlvo = noiteAlvo ? 0 : 1; if (parado) { noite = noiteAlvo; sombra(); pintarCeu(); refletir(); } avisar(); }
export const estado = () => ({ lote: lote?.id ?? null, modo, recinto, modelo, casa: !!casa, familia: casa ? familia : '', pintura: casa ? pintura : 'clara', suite: !!casa?.olhares.suite, fundos: nosFundos(), cabe: cabe?.sobra ?? null, habitada, espera: acesa === 0 && !acendendo, medidas: comMedidas(), tarde: !!noiteAlvo, sol: hora(dia ? [dia.m, dia.d, Math.round(dia.h * 4) / 4] : horario()[noiteAlvo]), dia: dia && { a: dia.a, b: dia.b, h: dia.h, mes: dia.m, anda: dia.anda }, voando: !!voo || !!viagem, viagem: !!viagem, lugar: lugar?.nome ?? null, lugarId: lugar?.id ?? null, olho: [pe.pos.x, pe.pos.z], pronto: !casa || casa.pronta() });
/** Foto do que está na tela, em até 2.000 px. */
export function fotografar() { const r = R.getPixelRatio(), c = document.createElement('canvas'); R.setPixelRatio(clamp(2000 / Math.max(host.clientWidth, host.clientHeight), r, 3)); R.render(cena, cam); c.width = R.domElement.width; c.height = R.domElement.height; c.getContext('2d').drawImage(R.domElement, 0, 0); R.setPixelRatio(r); R.render(cena, cam); return c; }
/** A mesma vista de dia e com a casa acesa; depois a cena volta à hora em que estava. */
export function diaENoite() {
  revelar.calar(true); const era = dia, base = claridade(...horario()[0]), fotos = [horario()[0][2], Math.min(18.75, base.b)].map((h) => { dia = { ...base, h, t: 0, anda: false }; tom = -1; clarear(); return fotografar(); });
  if (era) { dia = era; tom = -1; clarear(); } else { pararDia(); sombra(); pintarCeu(); refletir(); } R.render(cena, cam); revelar.calar(false); return fotos;
}
/** Os dois modelos no mesmo lote, vistos da rua; depois a cena volta a como estava. */
export function duasCasas(outra) {
  const era = [casa, modelo, modo, recinto, lugar, olho], pose = [pe.pos.clone(), pe.yaw, pe.pitch], ver = () => { cancelAnimationFrame(quadro); sombra(); quadroNovo(tAnt); return fotografar(); };
  revelar.calar(true); voo = recinto = lugar = null; modo = 'chao'; olho = 0; enquadrar(); const fotos = [ver()];
  cena.remove(casa.grupo); modelo = outra; erguer(1); casa.avancar(60); enquadrar(); fotos.push(ver()); tirarCasa(true);
  [casa, modelo, modo, recinto, lugar, olho] = era; cena.add(casa.grupo); casa.luzes(noite, azul, acesa); espelhar(); podar(); semear(); pe.pos.copy(pose[0]); [, pe.yaw, pe.pitch] = pose; ver(); revelar.calar(false); return fotos;
}
export function vista() { const [x, y] = paraMapa(cam.position.x, cam.position.z); cam.getWorldDirection(v); return { x, y, rumo: Math.atan2(v.x, -v.z) * 180 / Math.PI, escuro: noite * .3 + azul * .7, alto: cam.position.y }; }

function quadroNovo(t) {
  if (!rodando) return; const dt = Math.min(.5, (t - tAnt) / 1000 || .016); medir(t - tAnt); tAnt = t;
  if (viagem) rodar(dt);
  else if (voo) { voo.t = Math.min(1, voo.t + dt / voo.dur); const k = voo.t, e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    cam.position.lerpVectors(voo.de.pos, voo.para.pos, e); cam.position.y += Math.sin(Math.PI * e) * voo.arco; virar(voo.de.q, voo.para.q, e); if (voo.arco > 6) { giro.setFromQuaternion(cam.quaternion, 'YXZ'); giro.x = Math.min(giro.x, giro.x * (1 - Math.sin(Math.PI * e)) - Math.sin(Math.PI * e) * Math.min(.62, voo.arco * .024)); giro.y += Math.sin(Math.PI * e) * voo.desvia; cam.quaternion.setFromEuler(giro); } cam.fov = voo.de.fov + (voo.para.fov - voo.de.fov) * e; derivaV = 0; if (k >= 1) { voo = null; avisar(); } }
  else { if (girar) orb.az += dt * .16; derivaV += (deriva - derivaV) * Math.min(1, dt * 1.5); if (Math.abs(derivaV) > .01) { if (modo === 'chao') pe.yaw -= rad(derivaV) * dt; else orb.az += rad(derivaV) * dt; } if (pivo && casa) contornar(dt); const p = poseAtual(); cam.position.copy(p.pos); cam.quaternion.copy(p.q); cam.fov = p.fov; }
  if (selo) { selo.visible = comMedidas() && !recinto; alto.visible = (selo.visible || (!!casa && !(habitada && modo === 'aereo'))) && modo !== 'chao'; alto.children[0].visible = !casa; } if (!parado) { casa?.quadro(dt, cam.position); vento.value += dt; }
  cam.near = clamp(cam.position.y * .06, .1, 6); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (grama) grama.visible = modo === 'chao'; // do alto, a imagem do chão basta
  muroSul.position.z = casa && modo === 'chao' && !viagem && !lugar ? Math.max(0, cam.position.z + 4 - Z(1407)) : 0; // no celular, a casa inteira só cabe vista de trás do gradil: ele recua com a pessoa
  if (acendendo) { acesa = Math.min(1, acesa + dt / 3.6); casa?.luzes(noite, azul, acesa); if (acesa === 1) { acendendo = false; avisar(); } }
  if (casa && !casa.pronta()) { casa.avancar(dt * (casa.ritmo ?? 1)); if (casa.pronta() || ++obra % 3 === 0) luz.shadow.needsUpdate = true; /* na obra, sombra nova a cada 3 quadros */ if (casa.pronta()) avisar(); }
  if (habitada && onda < DURA + ATRASO * lotes.length) { onda += dt; assentar(); } if (predios.quadro(dt, cam.position, modo === 'chao', viagem ? 26 : 11)) luz.shadow.needsUpdate = true;
  const dentro = DENTRO.has(recinto) || lugar?.id === 'salao' ? 1 : 0; if (olho !== dentro) { olho = parado ? dentro : clamp(olho + Math.sign(dentro - olho) * dt * .8, 0, 1); } expor();
  if (dia) passarDia(dt); else if (noite !== noiteAlvo) { noite = clamp(noite + Math.sign(noiteAlvo - noite) * dt / 1.6, 0, 1); sombra(); pintarCeu(); if (noite === noiteAlvo) refletir(); }
  cena.fog.near = 110 + cam.position.y * 1.1; cena.fog.far = cena.fog.near + 720; // do alto, a névoa recua com a câmera
  ceu.position.copy(cam.position); ceu.material.uniforms.abre.value = 1 + 2.4 * clamp((cam.position.y - 30) / 50, 0, 1); ceu.material.uniforms.desce.value = cam.position.y / 900; /* do alto só se vê a beirada do céu: ela desce até onde o chão acaba, e traz o azul e as nuvens */ revelar.quadro(dt, cam.position, !!casa && servePara(estado()), R, parado); if (revelar.cheia && !luz.shadow.needsUpdate) { casa.grupo.traverse((o) => { if (o.material?.userData?.bacia) o.layers.enable(1); }); cam.layers.set(1); R.render(cena, cam); cam.layers.set(0); } else R.render(cena, cam); posicionar(); cv?.(); quadro = requestAnimationFrame(quadroNovo);
}
let tufosMax = Infinity, lentos = 0; // aparelho não acompanha: baixa a resolução em vez de travar
function medir(ms) { lentos = ms > 38 && ms < 500 ? lentos + 1 : Math.max(0, lentos - 1); if (lentos > 25 && R.getPixelRatio() <= 1.2 && grama?.count > 16000) { tufosMax = grama.count = 16000; lentos = 0; } if (lentos > 25 && R.getPixelRatio() > .75) { R.setPixelRatio(R.getPixelRatio() * .8); tamanho(); lentos = 0; } }
let dePe = null;
function tamanho() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
  if (dePe !== null && dePe !== retrato() && modo === 'geral' && !voo) enquadrar(); dePe = retrato(); } // girou o aparelho

function controles(c) {
  const ps = new Map(); let pin = null, andou = 0;
  const olharPe = (dx, dy) => { const k = rad(cam.fov) / c.clientHeight; if (DENTRO.has(recinto) && !revelar.aberta) pivo ??= firmar(); pe.yaw += dx * k; pe.pitch = clamp(pe.pitch + dy * k, -1.2, 1.2); };
  const orbitar = (dx, dy) => { orb.az -= dx * .005; orb.el = clamp(orb.el + dy * .004, rad(8), rad(88)); };
  const perto = (f) => { if (modo !== 'chao') orb.dist = clamp(orb.dist * f, 22, longe); };
  c.addEventListener('pointerdown', (e) => { if (viagem) return pular(); ps.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); if (ps.size === 1) andou = 0; });
  c.addEventListener('pointermove', (e) => { const a = ps.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size === 2) { const [p, q] = [...ps.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pin) perto(pin / d); pin = d; andou = 99; return; }
    andou += Math.abs(dx) + Math.abs(dy); if (voo || andou < 5) return; girar = false; modo === 'chao' ? olharPe(dx, dy) : orbitar(dx, dy); });
  const fim = (e) => { const era = ps.delete(e.pointerId); if (ps.size < 2) pin = null; if (era && e.type === 'pointerup' && !ps.size && andou < 5 && !voo) tocar(e); };
  c.addEventListener('pointerup', fim); c.addEventListener('pointercancel', fim);
  c.addEventListener('wheel', (e) => { e.preventDefault(); perto(Math.exp(e.deltaY * .001)); }, { passive: false });
  c.addEventListener('keydown', (e) => { if (viagem && e.key !== 'Tab') { e.preventDefault(); return pular(); } if (voo) return; const d = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[e.key];
    if (d) { e.preventDefault(); girar = false; if (modo !== 'chao') orbitar(...d); else if (d[1]) andar(pe.pos.clone().add(new THREE.Vector3(-Math.sin(pe.yaw), 0, -Math.cos(pe.yaw)).multiplyScalar(Math.sign(d[1]) * 1.5)), .25); else olharPe(...d); }
    else if (e.key === '+' || e.key === '=') perto(.88); else if (e.key === '-') perto(1.14); });
}
function andar(p, dur) { // caminhar: fica no condomínio e fora da casa
  if (recinto || lugar?.id === 'salao') { const a = pe.pos.clone(), k = Math.ceil(Math.hypot(p.x - a.x, p.z - a.z) / .15) || 1, livre = recinto ? (x, z) => casa.pisavel(...noLote(x, z), recinto === 'suite') : predios.noSalao; let i = 0; // entre móveis e paredes: vai até onde há passagem
    while (i < k && livre(a.x + (p.x - a.x) * (i + 1) / k, a.z + (p.z - a.z) * (i + 1) / k)) i++; if (i * .15 < .25) return; pe.pos.set(a.x + (p.x - a.x) * i / k, a.y, a.z + (p.z - a.z) * i / k); if (recinto) { const f = firmar(), d = rumoPe(); for (let r = f.r + .15; r <= 1.7; r += .15) { const q = f.c.clone().addScaledVector(d, -r); if (!livreEm(q)) break; pe.pos.copy(q); } } return voar(dur); } // chegou perto da parede: fica a um passo e meio dela, com o cômodo à vista
  const sul = Z(1376), vao = pe.pos.x + (p.x - pe.pos.x) * (sul - pe.pos.z) / (p.z - pe.pos.z || 1), cruza = (p.z > sul) !== (pe.pos.z > sul) && (vao < X(134) || vao > X(294)); // só o portão dos carros liga a rua interna à calçada de fora
  const mx = X(380.7), emZ = pe.pos.z + (p.z - pe.pos.z) * (mx - pe.pos.x) / (p.x - pe.pos.x || 1); if ((p.x > mx) !== (pe.pos.x > mx) && emZ < Z(508)) return; // muro das quadras
  if (Math.abs(p.x) > M.largura * K / 2 - 2.5 || p.z < Z(20) || p.z > M.altura * K / 2 - 1 || cruza || predios.dentro(p.x, p.z) || (casa && (dentroDaCasa(p.x, p.z, .8) || noQuintal(p.x, p.z))) || (habitada && naVizinha(p.x, p.z, .8))) return;
  pe.pos.set(p.x, OLHO, p.z); if (centroSombra().distanceTo(sombraEm) > 12) sombra(); voar(dur);
}
const raio = new THREE.Raycaster(), solo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function tocar(e) {
  const r = host.getBoundingClientRect(), O = raio.ray; raio.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
  if (modo === 'chao' && casa?.pronta() && !recinto && !lugar) for (let t = 2, q = new THREE.Vector3(); t < 40 && O.at(t, q).y > .4; t += .3) if (q.y < casa.alto && dentroDaCasa(q.x, q.z, 0, -.5)) return ir(lote.id, 'sala', 1.9); // tocar na casa é entrar nela
  solo.constant = recinto ? -pisoAqui() : -(lugar?.piso ?? 0); const p = raio.ray.intersectPlane(solo, new THREE.Vector3()); if (!p) return;
  if (modo === 'chao') { const d = p.distanceTo(cam.position); if (d < 45) andar(p, clamp(d / 9, .5, 2.4)); return; } // caminha até o ponto tocado
  const l = lotes.find((o) => p.x > o.x0 && p.x < o.x1 && p.z > o.z0 && p.z < o.z1); if (l && !(modo === 'aereo' && l === lote)) ir(l.id, 'chao');
}

const respiro = () => new Promise((r) => setTimeout(r)); // devolve a vez ao navegador: o "Carregando" continua girando
/** Materiais e imagens vão para a placa de vídeo antes de aparecer, sem congelar a tela. */
async function aquecer(o) {
  await R.compileAsync(o, cam, cena); const ims = new Set(); o.traverse((x) => { for (const m of [x.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && v.image) ims.add(v); });
  let t = performance.now(); const folga = async () => { if (performance.now() - t > 12) { await respiro(); t = performance.now(); } };
  for (const q of R.info.programs) { q.getUniforms(); await folga(); } // o primeiro uso de cada material é o que mais segura a tela: um por vez
  for (const i of ims) { R.initTexture(i); await folga(); }
}
/** Deixa prontos os materiais do modelo escolhido: o primeiro "Subir uma casa" já sai sem espera. */
async function aquecerCasa() { await respiro(); const c = criarCasa(modelo, 19, 30 * K, 34, true); cena.add(c.grupo); espelhar(); cena.remove(c.grupo); await aquecer(c.grupo); c.descartar(); }
async function iniciar(container) {
  host = container; const resp = await fetch(M.imagem); if (!resp.ok) throw new Error(`Mapa: ${resp.status}`); const [img] = await Promise.all([resp.blob().then((b) => createImageBitmap(b)), carregarFotos()]); // antes de criar a cena: se falhar, o próximo toque tenta de novo
  R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, leve ? 1.5 : 1.75)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = true; R.toneMapping = THREE.ACESFilmicToneMapping;
  cena = new THREE.Scene(); cena.fog = new THREE.Fog('#fff', 130, 760); cam = new THREE.PerspectiveCamera(45, 1, .1, 1000); dirCeu = new THREE.Vector3(0, 1, 0);
  luz = new THREE.DirectionalLight('#fff', 3); luz.castShadow = true; luz.shadow.mapSize.setScalar(leve ? 1024 : 2048); luz.shadow.camera.far = 400; luz.shadow.bias = -.0004; luz.shadow.autoUpdate = false; hemi = new THREE.HemisphereLight('#eae8e2', '#837c6e', .5); cena.add(luz, luz.target, hemi);
  ceu = fazerCeu(); cena.add(ceu); pm = new THREE.PMREMGenerator(R); await respiro();
  const c = document.createElement('canvas'); c.width = M.largura; c.height = M.altura; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, M.largura, M.altura); pintar(g); limparCopas(g, c); for (const [de, em, l] of [[8, 0, 8], [2526, 2552, 26]]) g.drawImage(c, de, 1400, l, 259, em, 1400, l, 259); g.drawImage(c, 0, 1640, 2578, 7, 0, 1652, 2578, 7); /* margem branca do papel, nas pontas da rua e embaixo; */ g.clearRect(2558, 0, 20, 1400); g.clearRect(0, 0, 5, 1400); /* e fora dos muros, onde aparece o terreno real */ pixels = g.getImageData(0, 0, M.largura, M.altura).data;
  await respiro(); fazerChao(new THREE.CanvasTexture(c)); muro(); await respiro(); predios = await montarPredios(cena, { leve, macio, pixels, respiro }); await respiro(); const itens = mobiliario(lotes); plantar(itens.arvores); await respiro(); rua = montarRua(cena, itens, { leve, juntar, macio }); await respiro(); revelar = criarRevelar(cena, [luz, hemi], leve); escala = fazerEscala(); escala.visible = false; cena.add(escala);
  const vem = montarEntorno(R, cena, perto, leve, RUIDO).then((e) => { entorno = e; fora.material.color.set(e.vazio); e.hora(noite); luz.shadow.needsUpdate = true; }).catch((err) => console.warn('Entorno não carregou; fica o chão liso:', err));
  await Promise.race([vem, new Promise((r) => setTimeout(r, 3000))]); // internet lenta: abre sem a vizinhança, que entra quando chegar
  container.append(R.domElement); rotulos = document.createElement('div'); rotulos.className = 'v-rotulos'; container.append(rotulos);
  numeros = lotes.map((l) => ({ ...rotulo('num', l.lote, new THREE.Vector3(l.cx, .5, l.cz), () => ir(l.id, 'chao')), id: l.id })); numeros.forEach((n) => { const l = loteDe(n.id); n.e.setAttribute('aria-label', `Ir para a frente do lote ${l.lote}, quadra ${l.quadra}`); });
  nomes = LUGARES.filter((l) => l.px).map((l) => rotulo('lugar', l.placa ?? l.nome, new THREE.Vector3(X(l.px[0]), l.id === 'quadras' ? 1 : 7, Z(l.px[1])), () => irLugar(l.id))); nomes.forEach((o, i) => o.e.setAttribute('aria-label', `Visitar: ${LUGARES[i].nome}`)); for (const g of PASSAGENS) nomes.push(Object.assign(rotulo('lugar', g.nome, new THREE.Vector3(X(g.px[0]), 1.7, Z(g.px[1])), () => irLugar(g.para)), { em: g.em }));
  quadras = M.quadras.map((q) => { const [x, y] = q.n === 1 ? [1985, 175] : q.pos, o = { ...rotulo('quadra', '', new THREE.Vector3(X(x), .5, Z(y))), id: q.n }; o.e.innerHTML = `Q<span>uadra </span>${q.n}`; return o; }); // a 1 fica na ponta: no meio, taparia o número de um lote
  new ResizeObserver(medirBarra).observe(container.parentElement.querySelector('.vivo-base'));
  new ResizeObserver(tamanho).observe(container); controles(container);
}
/** Abre a cena. Sem lote: vista do condomínio inteiro. Com lote: começa de cima, como no mapa, e desce até a frente dele. */
export async function abrir(container, id, { aoMudar, aCadaQuadro }) {
  if (!R) await iniciar(container); avisar = aoMudar; cv = aCadaQuadro; tamanho();
  if (!id) tirarCasa(true); acesa = 1; acendendo = false; pararDia(); lugar = viagem = recinto = null;
  modo = 'geral'; avisar(); enquadrar(); orb.el = rad(86); voo = null; const p = poseOrb(); cam.position.copy(p.pos); cam.quaternion.copy(p.q); cam.fov = p.fov;
  sombra(); pintarCeu(); refletir(); if (!casa) await aquecerCasa(); await aquecer(cena); R.render(cena, cam);
  return () => { rodando = true; tAnt = performance.now(); cancelAnimationFrame(quadro); quadro = requestAnimationFrame(quadroNovo); if (id) ir(id, 'chao', 3.4); else { enquadrar(); voar(2.4); } };
}
export function fechar() { rodando = false; cancelAnimationFrame(quadro); }
