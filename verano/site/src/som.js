// Som ambiente feito na hora pelo navegador (sem arquivo nenhum): vento nas folhas, pássaros de dia, grilos à noite,
// água no quintal da casa, fogo no fire pit. Desligado até a pessoa pedir; para junto com a cena.
const TAU = Math.PI * 2;
function ruido(ctx, seg, faz) { // laço sem emenda: o fim se mistura com o começo
  const n = Math.round(ctx.sampleRate * seg), m = Math.round(ctx.sampleRate * .5), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const f = faz(ctx.sampleRate, c), d = b.getChannelData(c), x = new Float32Array(n + m); for (let i = 0; i < n + m; i++) x[i] = f(i); for (let i = 0; i < n; i++) d[i] = i < m ? x[i] * Math.sin(i / m * TAU / 4) + x[n + i] * Math.cos(i / m * TAU / 4) : x[i]; }
  return b;
}
const marrom = () => { let u = 0; return () => (u = (u + .02 * (Math.random() * 2 - 1)) / 1.02) * 3.5; };
const estalos = (sr) => { const base = marrom(); let e = 0, s = 0; return () => { if (Math.random() < 7 / sr) { e = .15 + Math.random() * .6; s = .985 + Math.random() * .011; } e *= s; return base() * .5 + e * (Math.random() * 2 - 1); }; };
const grilos = (sr, lado) => { // três grilos afastados, cada um com seu tom e sua pausa
  const g = [[4150, .92, 0], [4480, 1.27, .4], [3890, 1.6, .9]].map(([tom, passo, d], k) => [tom, passo, d, .5 + .5 * Math.cos((k - 1) * 1.3 + (lado ? 1 : -1))]);
  return (i) => { const t = i / sr; let v = 0; for (const [tom, passo, d, vol] of g) { const q = (t + d) % passo; if (q < .16) { const p = (q * 25) % 1; v += Math.sin(TAU * tom * t) * Math.sin(Math.PI * Math.min(1, p * 1.5)) ** 2 * vol * .3; } } return v; };
};
/** Monta os sons em qualquer contexto de áudio (o teste usa um que desenha em vez de tocar). `cena` diz o que se ouve agora. */
export function montarSom(ctx) {
  const saida = ctx.createGain(), aperta = ctx.createDynamicsCompressor(); saida.gain.value = 0; saida.connect(aperta).connect(ctx.destination);
  const fora = ctx.createBiquadFilter(); fora.type = 'lowpass'; fora.frequency.value = 9000; fora.connect(saida); // dentro de casa, o que vem de fora chega abafado
  const laco = (buffer, filtro, freq, q, para = fora) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buffer; s.loop = true; f.type = filtro; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(para); s.start(0, Math.random() * buffer.duration); return g; };
  const ar = ruido(ctx, 9, marrom), chiado = ruido(ctx, 7, () => () => Math.random() * 2 - 1);
  const vento = laco(ar, 'lowpass', 420, .3), folhas = laco(chiado, 'bandpass', 2600, .5), agua = laco(chiado, 'bandpass', 780, .9), pingos = laco(ar, 'highpass', 900, .5), fogo = laco(ruido(ctx, 8, estalos), 'lowpass', 3800, .3), noite = laco(ruido(ctx, 11, grilos), 'highpass', 2500, .3);
  for (const [g, per, quanto] of [[vento, 13, .3], [folhas, 8.3, .45], [agua, 3.7, .18]]) { const o = ctx.createOscillator(), v = ctx.createGain(), m = ctx.createGain(); o.frequency.value = 1 / per; v.gain.value = quanto; m.gain.value = 1; o.connect(v).connect(m.gain); g.disconnect(); g.connect(m).connect(fora); o.start(); } // rajadas
  const vai = (p, v, s = 1.2) => p.setTargetAtTime(v, ctx.currentTime, s);
  let dia = 1, proximo = ctx.currentTime + 1.5;
  /** Um pássaro: algumas notas assobiadas, cada uma escorregando um pouco. */
  function passaro(t) {
    const tom = 1900 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4), pan = ctx.createStereoPanner(), g = ctx.createGain(); pan.pan.value = Math.random() * 1.6 - .8; g.gain.value = (.02 + Math.random() * .035) * dia; g.connect(pan).connect(fora);
    for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), e = ctx.createGain(), dur = .09 + Math.random() * .13, f = tom * (.86 + Math.random() * .34); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (.88 + Math.random() * .3), t + dur); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + dur * .3); e.gain.linearRampToValueAtTime(0, t + dur); o.connect(e).connect(g); o.start(t); o.stop(t + dur + .02); if (i === n - 1) o.onended = () => pan.disconnect(); t += dur + .04 + Math.random() * .09; }
  }
  return {
    volume: (v, s) => vai(saida.gain, v, s),
    /** alto: metros do chão · dentro: em casa · escuro: 0 dia, 1 noite */
    cena({ alto = 1.6, dentro = false, escuro = 0, agua: a = 0, fogo: f = 0 }) {
      const sobe = Math.min(1, Math.max(0, (alto - 4) / 30)); dia = (1 - escuro) * (1 - sobe * .7);
      vai(fora.frequency, dentro ? 1500 : 9000); vai(vento.gain, .13 + sobe * .13); vai(folhas.gain, .02 * (1 - sobe)); vai(agua.gain, a * .05); vai(pingos.gain, a * .05); vai(fogo.gain, f * .5); vai(noite.gain, escuro * .055 * (1 - sobe * .8));
    },
    quadro() { const t = ctx.currentTime; if (t < proximo) return; if (dia > .25) passaro(t + .05); proximo = t + 2.5 + Math.random() * 6; },
  };
}
