import { sol, FACE } from '../site/src/sol.js'; import { CONFIG as C } from '../site/src/config.js'; import { camera } from '../site/src/percurso.js';
const cont = {}; for (const l of C.lotes) { const n = camera(l).norte; (cont[n] ??= []).push(l.id); } for (const k in cont) console.log(k, FACE[k].frente, cont[k].length, cont[k].join(' '));
const face = { norte: 0, sul: 180, leste: 90, oeste: 270 };
for (const f in face) for (const mes of [6, 12]) { let n = 0; for (let h = 4; h < 20; h += 1 / 60) { const s = sol([mes, 21, h]); if (s.el > 0 && Math.cos((s.az - face[f]) * Math.PI / 180) > 0) n++; } console.log(f, mes, (n / 60).toFixed(1)); }
for (const f in FACE) for (const t of FACE[f].horas) { const s = sol(t), c = Math.cos(s.el * Math.PI / 180) * Math.cos((s.az - (+f + 180)) * Math.PI / 180); console.log('luz na fachada', FACE[f].frente, t.join('/'), 'az', s.az.toFixed(0), 'el', s.el.toFixed(0), 'incid', c.toFixed(2)); if (c <= .1) throw new Error('fachada sem sol'); }
