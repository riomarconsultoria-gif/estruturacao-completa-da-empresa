// Sol real sobre o Verano. Posição e giro do terreno: planta casada com imagem de satélite (12/2026); o "para cima" da planta aponta 11° a oeste do norte.
const LAT = -20.4434, LON = -54.5476, FUSO = -4, GIRO = 11, rad = Math.PI / 180;

/** Rumo (graus, no sistema da planta: 0 = para cima, horário) e altura do sol. Fórmula de Spencer; hora oficial de Campo Grande. */
export function sol([mes, dia, h]) {
  const n = (Date.UTC(2026, mes - 1, dia) - Date.UTC(2026, 0, 1)) / 864e5, b = 2 * Math.PI * (n + (h - 12) / 24) / 365;
  const eq = 229.18 * (7.5e-5 + .001868 * Math.cos(b) - .032077 * Math.sin(b) - .014615 * Math.cos(2 * b) - .040849 * Math.sin(2 * b));
  const d = .006918 - .399912 * Math.cos(b) + .070257 * Math.sin(b) - .006758 * Math.cos(2 * b) + .000907 * Math.sin(2 * b) - .002697 * Math.cos(3 * b) + .00148 * Math.sin(3 * b);
  const H = ((h * 60 + eq + 4 * (LON - 15 * FUSO)) / 4 - 180) * rad, f = LAT * rad, el = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H));
  return { az: (Math.atan2(-Math.sin(H), Math.tan(d) * Math.cos(f) - Math.sin(f) * Math.cos(H)) / rad + GIRO + 360) % 360, el: el / rad };
}
// Por rumo do olhar para o lote (0 = lote acima da rua). [dia, entardecer]: datas reais em que o sol bate na fachada.

export const FACE = {
  0: { frente: 'sul', fundo: 'norte', dica: 'sol no fundo no inverno e na frente no verão', horas: [[12, 21, 8], [12, 21, 17.5]] },
  180: { frente: 'norte', fundo: 'sul', dica: 'sol na frente no inverno e no fundo no verão', horas: [[6, 21, 10], [6, 21, 16.5]] },
  90: { frente: 'oeste', fundo: 'leste', dica: 'sol da tarde na frente e da manhã no fundo', horas: [[12, 21, 16], [12, 21, 17.5]] },
};
export const FUNDOS = { 0: FACE[180].horas, 180: FACE[0].horas, 90: [[12, 21, 8.5], [12, 21, 17.5]] }; // datas em que o sol bate nos fundos: jantar e quintal
export const GERAL = { horas: [[12, 21, 7], [12, 21, 17.5]] };
export const hora = ([mes, dia, h]) => `${dia}/${String(mes).padStart(2, '0')}, ${Math.floor(h)}h${h % 1 ? String(Math.round(h % 1 * 60)).padStart(2, '0') : ''}`;
export const LAZER = { horas: [[12, 21, 6.9], [12, 21, 17.5]] }; // sol baixo e de lado, como nas perspectivas aprovadas; do outro lado, o muro sombreia as quadras
