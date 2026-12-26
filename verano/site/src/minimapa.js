// Minimapa: mostra onde o visitante está e para onde olha. Tocar em um lote leva para a frente dele. Serve à cena 3D e às fotos 360°.
const NS = 'http://www.w3.org/2000/svg';
const el = (t, a, pai) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); pai.append(e); return e; };

export function criarMinimapa(C, caixa, aoEscolher) {
  const { largura: W, altura: H, imagem } = C.mapa, svg = caixa.querySelector('svg'), btn = caixa.querySelector('.mini-ampliar');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); el('image', { href: imagem, width: W, height: H }, svg);
  const nos = new Map();
  for (const l of C.lotes) {
    const g = el('g', { class: 'mini-lote', tabindex: 0, role: 'button', 'aria-label': `Ir para a frente do lote ${l.lote}, quadra ${l.quadra}` }, svg);
    el('path', { d: 'M' + l.poly.map((p) => p.join(' ')).join('L') + 'Z' }, g);
    const xs = l.poly.map((p) => p[0]), ys = l.poly.map((p) => p[1]);
    el('text', { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }, g).textContent = l.lote;
    const vai = () => { ampliar(false); aoEscolher(l.id); };
    g.addEventListener('click', vai); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vai(); } });
    nos.set(l.id, g);
  }
  for (const q of C.mapa.quadras) { const [x, y] = q.n === 1 ? [1985, 175] : q.pos, g = el('g', { class: 'mini-quadra', 'aria-hidden': 'true' }, svg); el('circle', { cx: x, cy: y, r: 76 }, g); el('text', { x, y }, g).textContent = `Q${q.n}`; } // os números se repetem entre as quadras
  const eu = el('g', { class: 'mini-eu', 'aria-hidden': 'true' }, svg); el('path', { d: 'M0 0L-150 -260A300 300 0 0 1 150 -260Z' }, eu); el('circle', { r: 34 }, eu);
  function ampliar(on) { caixa.classList.toggle('grande', on); btn.textContent = on ? 'Reduzir' : 'Ampliar'; btn.setAttribute('aria-expanded', on); }
  btn.addEventListener('click', () => ampliar(!caixa.classList.contains('grande')));
  const foto = svg.querySelector('image'); let escuro = 0;
  return { ampliar,
    luz(k) { if (Math.abs(k - escuro) < .03) return; escuro = k; foto.style.filter = k > .03 ? `brightness(${1 - k * .55}) saturate(${1 - k * .35})` : ''; }, // anoitece junto com a cena
    aqui(x, y, rumo) { eu.setAttribute('transform', `translate(${Math.min(W - 40, Math.max(40, x))} ${Math.min(H - 40, Math.max(40, y))}) rotate(${rumo})`); },
    lote(id) { for (const [k, g] of nos) g.classList.toggle('ativo', k === id); } };
}
