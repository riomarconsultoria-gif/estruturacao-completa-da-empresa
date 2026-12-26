// Mapa da implantação: imagem + contornos no mesmo sistema de coordenadas (viewBox em px da imagem).
// Zoom e arraste mudam só o viewBox, então os contornos nunca se descolam da imagem.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, pai) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  pai?.appendChild(e); return e;
};
const fmt = (n, casas = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
const d = (poly) => 'M' + poly.map((p) => p.join(' ')).join('L') + 'Z';
const centro = (poly) => {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

export function criarMapa(C, { svg, pino, pinos = [], aoSelecionar }) {
  const M = C.mapa, W = M.largura, H = M.altura;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  // Celular em pé: a implantação (larga) gira 90° para ocupar a tela alta; a portaria fica embaixo.
  const conteudo = el('g', {}, svg);
  el('image', { href: M.imagem, x: 0, y: 0, width: W, height: H }, conteudo).setAttribute('aria-hidden', 'true');
  const camada = el('g', {}, conteudo);
  const retos = []; // textos e selos que voltam a ficar na vertical quando o mapa gira
  const vias = el('g', { 'aria-hidden': 'true' }, camada);
  const nomesVias = M.vias.map((v) => { const t = el('text', { class: 'via', x: v.pos[0], y: v.pos[1] }, vias); t.textContent = v.nome.toUpperCase(); return [t, v]; });

  const nos = new Map();
  const selecionavel = (g, item, rotulo) => {
    g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', rotulo);
    g.setAttribute('aria-pressed', 'false');
    g.addEventListener('click', () => { if (!arrastou) selecionar(item.id); });
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selecionar(item.id); } });
    nos.set(item.id, { g, item });
  };

  for (const a of M.areas) {
    const g = el('g', { class: 'area-ctx' }, camada);
    el('path', { d: d(a.poly) }, g);
    selecionavel(g, { ...a, tipo: 'area' }, `${a.nome}: áreas de lazer`);
  }
  for (const l of C.lotes) {
    const g = el('g', { class: 'lote', 'data-id': l.id }, camada);
    el('path', { d: d(l.poly) }, g);
    const [cx, cy] = centro(l.poly), tg = el('g', {}, g); retos.push([tg, cx, cy]);
    el('text', { class: 'num', x: cx, y: cy - 4 }, tg).textContent = l.lote;
    el('text', { class: 'area', x: cx, y: cy + 28 }, tg).textContent = `${fmt(l.area)} m²`; el('text', { class: 'area inteira', x: cx, y: cy + 48 }, tg).textContent = `${fmt(Math.round(l.area))} m²`; // celular de longe: sem os centavos
    selecionavel(g, { ...l, tipo: 'lote' }, `Quadra ${l.quadra}, lote ${l.lote}, ${fmt(l.area)} metros quadrados`);
  }
  const selos = el('g', { 'aria-hidden': 'true' }, camada);
  for (const q of M.quadras) {
    const g = el('g', { class: 'selo' }, selos); retos.push([g, ...q.pos]);
    el('circle', { cx: q.pos[0], cy: q.pos[1], r: 42 }, g);
    el('text', { x: q.pos[0], y: q.pos[1] + 2 }, g).textContent = `Q${q.n}`; // como no minimapa: o número sozinho parecia lote
  }

  // ---------- estado de vista ----------
  // O viewBox acompanha o formato da tela (sem faixas vazias); VW × VH é o conteúdo, já girado ou não.
  const emPe = matchMedia('(max-width: 700px) and (orientation: portrait)');
  let girado = false, VW = W, VH = H;
  function orientar() {
    girado = emPe.matches; [VW, VH] = girado ? [H, W] : [W, H];
    conteudo.setAttribute('transform', girado ? `translate(0 ${W}) rotate(-90)` : '');
    for (const [g, x, y] of retos) g.setAttribute('transform', girado ? `rotate(90 ${x} ${y})` : '');
    // nome de rua acompanha a rua, mas nunca de cabeça para baixo
    for (const [t, v] of nomesVias) t.setAttribute('transform', `rotate(${v.rot + (girado && v.rot - 90 < -90 ? 180 : 0)} ${v.pos[0]} ${v.pos[1]})`);
  }
  orientar();
  const prop = () => (svg.clientWidth || 1) / (svg.clientHeight || 1);
  const largMax = () => Math.max(VW, VH * prop()); // vista geral: conteúdo inteiro visível
  const cheia = () => { const w = largMax(), h = w / prop(); return { x: (VW - w) / 2, y: (VH - h) / 2, w, h }; };
  let vb = cheia(), ativo = null;
  const zoomAtual = () => largMax() / vb.w;
  const faixa = (v, tam, total) => (tam >= total ? (total - tam) / 2 : Math.min(total - tam, Math.max(0, v)));
  function limitar() {
    vb.w = Math.min(largMax(), Math.max(VW / M.zoomMax, vb.w)); vb.h = vb.w / prop();
    vb.x = faixa(vb.x, vb.w, VW); vb.y = faixa(vb.y, vb.h, VH);
  }
  let emGeral = true; // vista geral antes de a área mudar de tamanho (a ficha abrindo encolhe o mapa)
  function aplicar() {
    limitar(); emGeral = zoomAtual() <= 1.001;
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    svg.parentElement.classList.toggle('perto', zoomAtual() >= 1.8); // aproximado: cabem os nomes dos pontos do lazer
    svg.parentElement.classList.toggle('longe', emGeral); posicionarPino();
  }
  function paraSvg(cx, cy) {
    const p = svg.createSVGPoint(); p.x = cx; p.y = cy;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }
  function posicionarPino() {
    const m = conteudo.getScreenCTM(); if (!m) return;
    const r = svg.getBoundingClientRect();
    for (const [el_, pos] of [[pino, M.portaria.pos], ...pinos]) { // portaria + pinos extras ([elemento, [px, py] ou função que os devolve])
      const p = svg.createSVGPoint(); [p.x, p.y] = typeof pos === 'function' ? pos() : pos;
      const s = p.matrixTransform(m), x = s.x - r.left, y = s.y - r.top;
      el_.style.left = `${x}px`; el_.style.top = `${y}px`;
      el_.hidden = x < -10 || y < -10 || x > r.width + 10 || y > r.height + 10;
      el_.classList.toggle('esq', x > r.width - 190); // perto da borda direita, o rótulo abre para a esquerda
      el_.classList.toggle('dir', x < 110); // perto da borda esquerda, o rótulo dos pontos 360° abre para a direita
    }
  }
  function zoomEm(fator, cx, cy) {
    // botões e teclado: aproxima em torno do lote ativo, se ele estiver à vista; senão, do centro
    const r = svg.getBoundingClientRect(), l = cx == null && ativo ? nos.get(ativo).g.querySelector('path').getBoundingClientRect() : null;
    const lx = l && l.left + l.width / 2, ly = l && l.top + l.height / 2, ve = l && lx > r.left && lx < r.right && ly > r.top && ly < r.bottom;
    cx ??= ve ? lx : r.left + r.width / 2; cy ??= ve ? ly : r.top + r.height / 2;
    const antes = paraSvg(cx, cy);
    const w = Math.min(largMax(), Math.max(VW / M.zoomMax, vb.w / fator));
    const k = w / vb.w;
    vb.x = antes.x - (antes.x - vb.x) * k; vb.y = antes.y - (antes.y - vb.y) * k; vb.w = w;
    aplicar();
    if (ve) mostrarAtivo(); // o lote cresceu: se passou da borda, o mapa desliza para mostrá-lo inteiro
  }
  function mover(dxTela, dyTela) {
    const m = svg.getScreenCTM(); vb.x -= dxTela / m.a; vb.y -= dyTela / m.d; aplicar();
  }

  // ---------- mouse e toque ----------
  const ponteiros = new Map(); let arrastou = false, movido = 0, pinca = null;
  svg.addEventListener('pointerdown', (e) => {
    ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ponteiros.size === 1) { movido = 0; arrastou = false; }
    if (ponteiros.size === 2) { const [a, b] = [...ponteiros.values()]; pinca = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  svg.addEventListener('pointermove', (e) => {
    const ant = ponteiros.get(e.pointerId); if (!ant) return;
    const dx = e.clientX - ant.x, dy = e.clientY - ant.y;
    ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ponteiros.size === 2) {
      const [a, b] = [...ponteiros.values()], dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinca) zoomEm(dist / pinca, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinca = dist; arrastou = true; return;
    }
    movido += Math.abs(dx) + Math.abs(dy);
    if (movido > 6) {
      if (!arrastou) { arrastou = true; svg.setPointerCapture(e.pointerId); svg.classList.add('arrastando'); }
      mover(dx, dy);
    }
  });
  const soltar = (e) => {
    ponteiros.delete(e.pointerId); svg.classList.remove('arrastando');
    if (ponteiros.size < 2) pinca = null;
    if (ponteiros.size === 0) setTimeout(() => (arrastou = false), 0); // o click que vem depois de um arraste é ignorado
  };
  svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoomEm(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  svg.addEventListener('keydown', (e) => {
    if (e.target !== svg && !'+=-0'.includes(e.key)) return; // setas ficam só no mapa; zoom vale também com um lote em foco
    const passo = 80;
    const acoes = { '+': () => zoomEm(1.4), '=': () => zoomEm(1.4), '-': () => zoomEm(1 / 1.4), '0': () => restaurar(),
      ArrowLeft: () => mover(passo, 0), ArrowRight: () => mover(-passo, 0), ArrowUp: () => mover(0, passo), ArrowDown: () => mover(0, -passo) };
    if (acoes[e.key]) { e.preventDefault(); acoes[e.key](); }
  });
  // Ao mudar o tamanho (ficha abrindo, janela, giro do aparelho): mantém o centro e a escala na tela.
  let largAnt = svg.clientWidth;
  new ResizeObserver(() => {
    const geral = emGeral, virou = emPe.matches !== girado;
    if (virou) orientar();
    if (geral || virou) vb = cheia();
    else if (largAnt && svg.clientWidth) {
      const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2;
      vb.w *= svg.clientWidth / largAnt; vb.h = vb.w / prop(); vb.x = cx - vb.w / 2; vb.y = cy - vb.h / 2;
    }
    largAnt = svg.clientWidth; aplicar();
  }).observe(svg.parentElement); // o <svg> não avisa quando só a altura muda; a caixa .mapa avisa

  // ---------- seleção ----------
  function selecionar(id, focar = true) {
    if (ativo) { const n = nos.get(ativo); n.g.classList.remove('ativo'); n.g.setAttribute('aria-pressed', 'false'); }
    ativo = id && nos.has(id) ? id : null;
    svg.classList.toggle('tem-ativo', !!ativo && nos.get(ativo).item.tipo === 'lote');
    if (ativo) { const n = nos.get(ativo); n.g.classList.add('ativo'); n.g.setAttribute('aria-pressed', 'true'); }
    aoSelecionar(ativo ? nos.get(ativo).item : null, focar);
  }
  function restaurar() { vb = cheia(); aplicar(); }
  // Mantém o item ativo dentro da área visível do mapa (e aproxima até zoomMin, se pedido).
  function mostrarAtivo(zoomMin = 0) {
    if (!ativo) return;
    const caixa = () => nos.get(ativo).g.querySelector('path').getBoundingClientRect();
    let b = caixa();
    if (zoomAtual() < zoomMin) { zoomEm(zoomMin / zoomAtual(), b.x + b.width / 2, b.y + b.height / 2); b = caixa(); }
    const s = svg.getBoundingClientRect(), m = 12;
    const fora = b.left < s.left + m || b.right > s.right - m || b.top < s.top + m || b.bottom > s.bottom - m;
    if (fora || zoomMin) mover(s.left + s.width / 2 - (b.left + b.width / 2), s.top + s.height / 2 - (b.top + b.height / 2));
  }

  aplicar();
  return {
    selecionar, restaurar, zoomEm, fmt,
    estado: () => ({ vb: { ...vb }, ativo }),
    restaurarEstado: (s) => { vb = { ...s.vb }; aplicar(); selecionar(s.ativo, false); },
    mostrarAtivo, girado: () => girado,
    focarAtivo: () => ativo && nos.get(ativo).g.focus(),
    zoomAtual,
  };
}
