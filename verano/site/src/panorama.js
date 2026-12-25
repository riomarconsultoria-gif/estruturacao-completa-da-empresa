// Visualizador 360° (base do tour da Alvite: esfera invertida, ImageBitmapLoader, troca 4K → 8K,
// liberação de texturas). Carregado só quando o visitante abre a visita: o mapa não depende do three.js.
import * as THREE from 'three';

const deg = THREE.MathUtils.degToRad;
export const celular = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;

let renderer, scene, camera, esfera, host, camadaHs, rodando = false, quadro = 0;
let hs = []; // hotspots do ponto atual: { yaw, pitch, el }
const estado = { yaw: 0, pitch: 0, fov: celular ? 75 : 68 };
const texturas = new Map(); // url -> Promise<Texture>

function iniciar(container) {
  if (renderer) { container.appendChild(renderer.domElement); return; }
  host = container;
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, celular ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // o JPG já sai do Blender com a transformação de vista aplicada
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(estado.fov, 1, 0.1, 100);
  camera.rotation.order = 'YXZ';
  esfera = new THREE.Mesh(new THREE.SphereGeometry(50, 96, 48).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
  scene.add(esfera);
  container.appendChild(renderer.domElement);
  camadaHs = document.createElement('div'); camadaHs.className = 'hotspots'; container.appendChild(camadaHs);
  new ResizeObserver(redimensionar).observe(container);
  controles(container);
}
function redimensionar() {
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function aplicar() {
  camera.fov = estado.fov; camera.updateProjectionMatrix();
  camera.rotation.set(deg(estado.pitch), deg(estado.yaw), 0);
}
function loop() { if (!rodando) return; renderer.render(scene, camera); posicionarHs(); quadro = requestAnimationFrame(loop); }

// Hotspots: botões HTML presos a uma direção (yaw/pitch no mesmo sistema da câmera). Atrás da câmera, somem.
const v = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
function posicionarHs() {
  const w = host.clientWidth, h = host.clientHeight;
  for (const o of hs) {
    v.set(0, 0, -1).applyEuler(eu.set(deg(o.pitch), deg(o.yaw), 0)).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    o.el.style.visibility = vis ? '' : 'hidden';
    if (!vis) continue;
    const esq = v.x > 0.3; // perto da borda direita, o rótulo abre para a esquerda do ponto
    o.el.classList.toggle('esq', esq);
    o.el.style.transform = `translate(${(v.x + 1) / 2 * w - (esq ? o.el.offsetWidth - 44 : 0)}px, ${(1 - v.y) / 2 * h}px)`;
  }
}
function montarHs(lista) {
  camadaHs.replaceChildren(); hs = [];
  for (const o of lista ?? []) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hotspot'; b.dataset.para = o.para;
    b.setAttribute('aria-label', `Ir para: ${o.nome ?? o.rotulo}`);
    b.innerHTML = '<span class="hs-anel" aria-hidden="true"></span><span class="hs-txt"></span>';
    b.querySelector('.hs-txt').textContent = o.rotulo;
    b.addEventListener('click', (e) => { e.stopPropagation(); o.acao(); });
    b.addEventListener('pointerdown', (e) => e.stopPropagation()); // o toque no hotspot não vira arraste da vista
    camadaHs.appendChild(b); hs.push({ ...o, el: b });
  }
}

// Arraste com mouse e toque, pinça e roda para zoom, setas no teclado. Sem giro automático.
function controles(c) {
  const ps = new Map(); let pinca = null;
  c.addEventListener('pointerdown', (e) => { ps.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => {
    const a = ps.get(e.pointerId); if (!a) return;
    const dx = e.clientX - a[0], dy = e.clientY - a[1]; ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size === 2) {
      const [p, q] = [...ps.values()], dist = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (pinca) zoom(pinca / dist); pinca = dist; return;
    }
    const k = estado.fov / c.clientHeight;
    estado.yaw += dx * k; estado.pitch = THREE.MathUtils.clamp(estado.pitch + dy * k, -85, 85); aplicar();
  });
  const fim = (e) => { ps.delete(e.pointerId); if (ps.size < 2) pinca = null; };
  c.addEventListener('pointerup', fim); c.addEventListener('pointercancel', fim);
  c.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  c.addEventListener('keydown', (e) => {
    const s = 4, m = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
    if (m) { e.preventDefault(); estado.yaw += m[0]; estado.pitch = THREE.MathUtils.clamp(estado.pitch + m[1], -85, 85); aplicar(); }
    else if (e.key === '+' || e.key === '=') zoom(0.9); else if (e.key === '-') zoom(1.1);
  });
}
function zoom(f) { estado.fov = THREE.MathUtils.clamp(estado.fov * f, 35, 112); aplicar(); }
// Campo vertical que garante o campo horizontal pedido pelo ponto (a fachada inteira), em qualquer formato de tela.
// Limite de 112° no celular em pé: o mínimo para a fachada inteira caber; acima disso a perspectiva estica demais as bordas.
const proporcao = () => host.clientWidth / host.clientHeight || 1.6;
const estreita = (ponto) => (proporcao() < 1 ? ponto.estreita : null); // tela em pé: ajuste próprio; desktop fica como está
function fovInicial(ponto) {
  const a = proporcao(), h = deg(estreita(ponto)?.hfov ?? ponto.hfovInicial ?? 70);
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / a)), 50, 112);
}

// 8K só fora do celular, com textura máxima ≥ 8192 e ≥ 4 GB (quando o navegador informa). ?res=4k|8k força para teste.
function usa8k() {
  const forcado = new URLSearchParams(location.search).get('res');
  const max = renderer.capabilities.maxTextureSize;
  if (forcado) return forcado === '8k' && max >= 8192;
  return !celular && max >= 8192 && (navigator.deviceMemory ?? 8) >= 4;
}
const bmp = new THREE.ImageBitmapLoader(); bmp.setOptions({ imageOrientation: 'flipY' });
function carregar(url) {
  if (!texturas.has(url)) texturas.set(url, bmp.loadAsync(url).then((b) => {
    const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true;
    t.userData.px = [b.width, b.height]; renderer.initTexture(t); b.close(); return t;
  }, (e) => { texturas.delete(url); throw e; }));
  return texturas.get(url);
}
function liberar(manter) {
  for (const [url, p] of texturas) if (url !== manter) { p.then((t) => t.dispose(), () => {}); texturas.delete(url); }
}
function mostrar(t, ponto) {
  esfera.material.map = t; esfera.material.needsUpdate = true;
  esfera.rotation.y = -Math.PI / 2; // centro da equirretangular olhando para −z
  esfera.userData.ponto = ponto.id;
}

let pedido = 0;
// Carrega o padrão (4K) e só depois mostra. Em desktop elegível, troca para 8K quando chegar.
// Sem `direcao`, abre na direção inicial do ponto; com ela (vinda de um hotspot), olha para onde o percurso segue.
export async function abrir(container, ponto, hotspots, direcao) {
  iniciar(container);
  const meu = ++pedido;
  const t = await carregar(ponto.arquivos.padrao); // erro sobe para quem chamou: o ponto atual continua na tela
  if (meu !== pedido) return false;
  mostrar(t, ponto); liberar(ponto.arquivos.padrao); montarHs(hotspots); redimensionar();
  if (direcao) { estado.yaw = direcao.yaw; estado.pitch = direcao.pitch ?? 0; estado.fov = fovInicial(ponto); aplicar(); } else direcaoInicial(ponto);
  rodando = true; cancelAnimationFrame(quadro); loop(); // um laço só: sem cancelar, cada troca de ponto somaria outro
  if (ponto.arquivos.alta && usa8k()) carregar(ponto.arquivos.alta).then((t8) => {
    if (meu === pedido && rodando) { mostrar(t8, ponto); liberar(ponto.arquivos.alta); }
  }, () => console.warn('8K não carregou; mantendo a versão padrão:', ponto.arquivos.alta));
  return true;
}
export const carregarAntes = (ponto) => carregar(ponto.arquivos.padrao); // pré-carrega: se falhar, nada muda na tela
export function direcaoInicial(ponto) { estado.yaw = ponto.yawInicial + (estreita(ponto)?.yaw ?? 0); estado.pitch = ponto.pitchInicial; estado.fov = fovInicial(ponto); aplicar(); }
// Ao sair: para o desenho e tira as texturas da GPU.
export function fechar() {
  pedido++; rodando = false; camadaHs?.replaceChildren(); hs = [];
  if (esfera) { esfera.material.map = null; esfera.material.needsUpdate = true; }
  liberar(null);
  renderer?.renderLists.dispose();
}
export const info = () => ({ ponto: esfera?.userData.ponto ?? null, vista: { ...estado }, hotspots: hs.map((o) => ({ para: o.para, yaw: +o.yaw.toFixed(1), pitch: +o.pitch.toFixed(1) })), textura: esfera?.material.map?.userData.px ?? null, max: renderer?.capabilities.maxTextureSize, usa8k: renderer ? usa8k() : null, carregadas: [...texturas.keys()] });
