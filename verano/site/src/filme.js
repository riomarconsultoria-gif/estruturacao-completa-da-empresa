// Visita guiada: um minuto da portaria à piscina, sem tocar em nada.
const quadro = () => new Promise(requestAnimationFrame);
/** cenas: [legenda, ação, segundos depois de chegar, giro da câmera em graus/s]. Devolve false se segue() disser para parar. */
export async function filmar(cenas, vivo, legenda, segue) {
  for (const [texto, acao, tempo, giro] of cenas) {
    vivo.derivar(0); acao(); legenda(texto);
    for (let t = 0, antes = performance.now(); t < tempo;) { // conta em quadros: com a aba escondida, a visita espera
      const agora = await quadro(), dt = Math.max(0, Math.min(.5, (agora - antes) / 1000)); antes = agora; if (!segue()) return false;
      const s = vivo.estado(); if (!t && (s.voando || !s.pronto)) continue; if (!t) vivo.derivar(giro); t += dt || .001;
    }
  }
  return true;
}
