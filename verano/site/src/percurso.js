// Liga os pontos 360° das ruas: cada ponto leva ao próximo ponto pronto, para os dois lados da mesma rua, ao lote do outro lado e às esquinas.
// Câmeras (px do mapa): as mesmas de blender/base_medida.py. Lote sem imagem pronta não vira ponto e é pulado.
const PERTO = 88; // px (8 m): lotes frente a frente têm câmeras quase no mesmo lugar, e o passo seria no próprio pé
const MESMA_CALCADA = 350, EM_FRENTE = 145; // px: até onde se procura o próximo lote do mesmo lado (32 m) e o lote do outro lado (13 m)
const EIXO = { veraneio: 1344, cerrado: 449, parque: 2076 };
const PORTAO = [217, 1262], ESQ_NO = [456, 447], ESQ_NE = [2085, 447], ESQ_SE = [2076, 1344];

export const idDoLote = (l) => `lote-${l.id.toLowerCase()}`;

export function camera(l) {
  const xs = l.poly.map((p) => p[0]), ys = l.poly.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  if (l.id === 'Q3-L12') return { rua: 'veraneio', pos: [851, 1352], norte: 0 }; // ponto que já existia
  if (l.quadra === 1) return { rua: 'cerrado', pos: [cx, EIXO.cerrado], norte: 0 };
  if (l.quadra === 2) return { rua: 'parque', pos: [EIXO.parque, cy], norte: 90 };
  return cy < 897 ? { rua: 'cerrado', pos: [cx, EIXO.cerrado], norte: 180 } : { rua: 'veraneio', pos: [cx, EIXO.veraneio], norte: 0 };
}

// As ruas internas formam um anel; o clube (duas entradas) e a portaria saem da rua oeste. px do mapa; PASSARELA é o trecho final, da rua até a porta.
const ANEL = [ESQ_NO, ESQ_NE, ESQ_SE, [449, 1344]], ENTRADAS = { clube: [[449, 1165], [449, 910]], portaria: [[449, 1262]] }, PASSARELA = { clube: 235, portaria: 232 };
/** Caminhada da frente do lote até o clube ou a portaria pelo lado mais curto do anel, em px do mapa: { px: comprimento, pontos: do eixo da rua à entrada }. */
export function caminho(l, destino) {
  const lados = ANEL.map((a, i) => { const b = ANEL[(i + 1) % 4]; return [a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]; }), volta = lados.reduce((t, [, , c]) => t + c, 0);
  const noAnel = ([x, y]) => { let s = 0, melhor = [Infinity]; for (const [a, b, c] of lados) { const t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / c ** 2)), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot(p[0] - x, p[1] - y); if (d < melhor[0]) melhor = [d, s + c * t, p]; s += c; } return melhor; }; // [fora do anel, posição no anel, ponto]
  const [fora, s, inicio] = noAnel(camera(l).pos), rotas = ENTRADAS[destino].flatMap((p) => [1, -1].map((sentido) => { const ate = (q) => ((noAnel(q)[1] - s) * sentido + volta) % volta, d = ate(p); return { px: fora + d + PASSARELA[destino], pontos: [camera(l).pos, ...(fora > 45 ? [inicio] : []), ...ANEL.filter((q) => ate(q) < d && ate(q) > 1).sort((a, b) => ate(a) - ate(b)), p] }; }));
  return rotas.reduce((a, b) => (b.px < a.px ? b : a));
}
export const aPe = (l) => ({ clube: caminho(l, 'clube').px, portaria: caminho(l, 'portaria').px });

/** Onde fica o pino no mapa: na testada do lote, para os dois lados da rua não se empilharem. */
export function pinoDoLote(p) {
  const a = p.norte * Math.PI / 180, d = p.rua === 'parque' ? 64 : 65; // px da câmera até a testada
  return [Math.round(p.pos[0] + d * Math.sin(a)), Math.round(p.pos[1] - d * Math.cos(a))];
}

/** lotes: todos; prontos: ids com imagem; fixos: { dentro, cerrado, retorno } (pontos de rua). Devolve os pontos na ordem do percurso. */
export function montarRuas(lotes, prontos, fixos, comum) {
  const novos = prontos.map((id) => {
    const l = lotes.find((x) => x.id === id); if (!l) throw new Error(`Lote desconhecido: ${id}`);
    const { rua, pos, norte } = camera(l), nome = `Lote ${l.lote} · Quadra ${l.quadra}`;
    return { id: idDoLote(l), lote: l.id, rua, nome: `Frente do lote ${l.lote} · Quadra ${l.quadra}`, curto: nome,
      arquivos: { padrao: `panoramas/${idDoLote(l)}-4k.jpg` }, pos, norte, ...comum };
  });
  const { dentro, cerrado, retorno } = fixos, na = (rua) => novos.filter((p) => p.rua === rua);
  const V = na('veraneio').sort((a, b) => a.pos[0] - b.pos[0]);                 // oeste → leste
  // o ponto do meio da rua sai quando já há lote pronto a menos de 20 m: seria a mesma vista
  const meio = na('cerrado').some((p) => Math.abs(p.pos[0] - cerrado.pos[0]) < 220) ? [] : [cerrado];
  const C = [...na('cerrado'), ...meio].sort((a, b) => a.pos[0] - b.pos[0]);    // oeste → leste
  const P = [...na('parque'), retorno].sort((a, b) => b.pos[1] - a.pos[1]);     // sul → norte
  const viz = new Map([dentro, ...meio, retorno, ...novos].map((p) => [p, []]));
  const ligar = (a, b, via) => { if (!a || !b || a === b || viz.get(a).some(([q]) => q === b)) return; viz.get(a).push([b, via]); };
  const dois = (a, b, via) => { ligar(a, b, via ?? pinoDoLote(b)); ligar(b, a, via ?? pinoDoLote(a)); };
  const dist = (a, b) => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]), longe = (a, b) => dist(a, b) >= PERTO;
  // segue pela mesma calçada; se ali não há lote pronto por perto, vai ao ponto mais próximo adiante
  const seguinte = (p, fila) => fila.find((q) => q.lote && q.norte === p.norte && dist(p, q) < MESMA_CALCADA) ?? fila.find((q) => longe(p, q));

  dois(V[0], dentro, PORTAO);
  for (const rua of [V, C, P]) rua.forEach((p, i) => { // sem ponto adiante a mais de 8 m, a rua acaba ali
    ligar(p, seguinte(p, rua.slice(0, i).reverse())); ligar(p, seguinte(p, rua.slice(i + 1)));
  });
  for (const p of C) { // atravessa a rua: o lote do outro lado mais em frente, mirando a testada dele
    const q = C.filter((x) => x.lote && x.norte !== p.norte && dist(p, x) < EM_FRENTE).sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (q) dois(p, q, null);
  }
  const l1 = P.find((p) => p.lote && !longe(p, retorno)); if (l1) { ligar(retorno, l1); ligar(l1, retorno); } // vizinhos de porta
  // esquinas: todo ponto da ponta (inclusive o par frente a frente) enxerga a rua seguinte
  const ponta = (rua, fim) => { const e = rua.at(fim); return e ? rua.filter((p) => !longe(p, e)) : []; };
  for (const p of ponta(V, 0)) ligar(p, C[0], ESQ_NO);
  for (const p of ponta(C, 0)) ligar(p, V[0], ESQ_NO);
  const norte = P.filter((p) => p.pos[1] < EIXO.cerrado).at(0); // o mais perto da esquina com o Cerrado
  for (const p of ponta(C, -1)) ligar(p, norte, ESQ_NE);
  for (const p of P) if (norte && !longe(p, norte)) ligar(p, C.at(-1), ESQ_NE); // o lote 1 da quadra 2 fica ao lado do retorno: os dois saem para o Cerrado
  if (P[0]?.lote) { // a ponta sul do Parque só existe quando há lote pronto ali
    for (const p of ponta(V, -1)) ligar(p, P[0], ESQ_SE);
    ligar(P[0], V.at(-1), ESQ_SE);
  }
  for (const [p, lista] of viz) {
    p.vizinhos = [...(p.vizinhos ?? []), ...lista.map(([q]) => q.id)];
    p.via = { ...p.via, ...Object.fromEntries(lista.filter(([, v]) => v).map(([q, v]) => [q.id, v])) };
    // dois destinos quase na mesma direção: abre os rótulos até 16° (ajuste em yaw, positivo para a esquerda)
    const rumo = ([q, v]) => { const [x, y] = v ?? q.pos; return Math.atan2(x - p.pos[0], p.pos[1] - y) * 180 / Math.PI; };
    lista.forEach((a, i) => lista.slice(i + 1).forEach((b) => {
      const d = ((rumo(b) - rumo(a) + 540) % 360) - 180, e = (16 - Math.abs(d)) / 2 * (d < 0 ? -1 : 1);
      if (Math.abs(d) < 16) p.ajuste = { ...p.ajuste, [a[0].id]: [e, 0], [b[0].id]: [-e, 0] };
    }));
  }
  return [dentro, ...V, ...C, ...P.reverse()];
}
