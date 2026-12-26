import { montarSom } from './som.js';
import { CONFIG as C } from './config.js';
import { criarMapa } from './mapa.js';
import { criarMinimapa } from './minimapa.js';
import { aPe, camera } from './percurso.js';
import { filmar } from './filme.js';
import { FACE } from './sol.js';

const $ = (s) => document.querySelector(s);
const NO_3D = { portaria: 'portaria', 'portaria-dentro': 'portaria', 'lz-festas': 'salao', 'lz-academia': 'clube', 'lz-firepit': 'fogo', 'lz-playground': 'playground' }; // ponto 360° → lugar do 3D
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

$('#local').textContent = C.projeto.local;
$('#aviso').textContent = C.projeto.aviso;
$('#credito').textContent = C.projeto.credito;

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

// ---------- ficha ----------
const ficha = $('#ficha');
const telaMapa = $('#tela-mapa'), celularMapa = matchMedia('(max-width: 700px)');
function mostrarFicha(item, focar = true) {
  if (!item) { ficha.hidden = true; telaMapa.classList.remove('ficha-aberta'); return; }
  const dl = $('#ficha-dados'), ul = $('#ficha-itens'); dl.replaceChildren(); ul.replaceChildren();
  const linha = (k, v) => { if (v == null) return; const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); };
  if (item.tipo === 'lote') {
    $('#ficha-sobre').textContent = `Quadra ${item.quadra}`;
    $('#ficha-titulo').textContent = `Lote ${item.lote}`;
    linha('Área', `${mapa.fmt(item.area)} m²`);
    linha('Largura', item.testada != null ? `${mapa.fmt(item.testada)} m${item.lateral != null ? `, lateral de ${mapa.fmt(item.lateral)} m` : ''}` : 'não informado');
    linha('Frente', item.via);
    const f = FACE[camera(item).norte]; linha('Sol', `Frente para o ${f.frente}, fundo para o ${f.fundo}: ${f.dica}`);
    const pe = aPe(item), ate = (px) => { const d = Math.round(px * C.escalaMapa / 10) * 10; return `${d} m (${Math.max(1, Math.round(d / 80))} min)`; }; linha('A pé', `Social Club a cerca de ${ate(pe.clube)}, portaria a ${ate(pe.portaria)}`);
    linha('Status', item.status);
    ul.hidden = true;
  } else {
    $('#ficha-sobre').textContent = 'Área comum';
    $('#ficha-titulo').textContent = item.nome;
    for (const i of item.itens) { const li = document.createElement('li'); li.textContent = i; ul.appendChild(li); }
    ul.hidden = false;
  }
  const visitavel = item.tipo === 'lote';
  $('#ficha-visitar').hidden = $('#ficha-enviar').hidden = !visitavel; $('#ficha-foto360').hidden = !visitavel || !pontoDoLote(item.id);
  const temLazer = item.tipo === 'area' && item.id === C.lazer.area;
  $('#ficha-lazer').hidden = !temLazer; $('#ficha-fotos').hidden = !temLazer;
  $('#ficha-portaria').classList.toggle('secundario', !!visitavel || temLazer);
  ficha.hidden = false;
  // a ficha reserva seu espaço (coluna à direita no desktop, faixa inferior no celular); o mapa encolhe e o lote fica à vista
  telaMapa.style.setProperty('--ficha-h', `${ficha.offsetHeight}px`);
  telaMapa.classList.add('ficha-aberta');
  if (focar && visitavel) abrirVivo(null, item.id); // tocar no lote já leva para a frente dele; a ficha espera na volta
  if (focar) requestAnimationFrame(() => requestAnimationFrame(() => mapa.mostrarAtivo(celularMapa.matches ? 1.5 : 0)));
}
// pontos 360° no mapa: cada um abre a visita direto naquele ponto
const pinos360 = C.mapa.pontos360.map(({ ponto, pos }) => {
  const p = C.pontos.find((x) => x.id === ponto), b = document.createElement('button');
  b.type = 'button'; b.className = 'pino360' + (p.grupo === 'lazer' ? ' lz' : p.lote ? ' lt' : ''); b.dataset.ponto = ponto;
  b.setAttribute('aria-label', `Visita 360°: ${p.nome}`);
  b.innerHTML = '<span class="p360-ponto" aria-hidden="true"></span><span class="p360-txt"></span>';
  if (p.grupo !== 'lazer') b.querySelector('.p360-ponto').textContent = '360°'; // lazer: só o nome; número solto parecia lote
  b.querySelector('.p360-txt').textContent = p.curto;
  b.addEventListener('click', (e) => abrirVisita(e, ponto));
  $('#mapa').append(b); return [b, pos];
});
const mapa = criarMapa(C, { svg: $('#svg'), pino: $('#pino-portaria'), pinos: [[$('#pino-lazer'), () => (celularMapa.matches ? C.lazer.pinoCelular : C.lazer.pino)], ...pinos360], aoSelecionar: mostrarFicha });
$('#ficha-fechar').addEventListener('click', () => { const foco = mapa.estado().ativo; mapa.selecionar(null); if (foco) $('#svg').focus(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ficha.hidden && $('#tela-tour').hidden && $('#tela-vivo').hidden && $('#tela-lazer').hidden) mapa.selecionar(null); });
$('#z-mais').addEventListener('click', () => mapa.zoomEm(1.4));
$('#z-menos').addEventListener('click', () => mapa.zoomEm(1 / 1.4));
$('#z-reset').addEventListener('click', () => mapa.restaurar());

// ---------- visita 360° ----------
const pontos = new Map(C.pontos.map((p) => [p.id, p]));
const pontoDoLote = (loteId) => C.pontos.find((p) => p.lote === loteId);
// Direção e distância entre câmeras, no sistema do mapa (px → m). yaw da câmera: positivo gira para a esquerda.
function rumo(de, para) {
  const k = de.escala ?? C.escalaMapa; // pontos do lazer usam a planta do clube, com escala própria
  const dx = (para.pos[0] - de.pos[0]) * k, dn = (de.pos[1] - para.pos[1]) * k; // y cresce para o sul
  const graus = Math.atan2(dx, dn) * 180 / Math.PI; // 0 = norte, horário
  return { yaw: (de.norte ?? 0) - graus, dist: Math.hypot(dx, dn) };
}
// via: ponto do caminho confirmado (px do mapa) por onde o hotspot aponta, quando a linha reta cortaria trecho fechado
const alvo = (p, id) => (p.via?.[id] ? { pos: p.via[id] } : pontos.get(id));
const hotspotsDe = (p) => (p.vizinhos ?? []).map((id) => {
  const q = pontos.get(id), r = rumo(p, alvo(p, id));
  // mira no chão do ponto vizinho; terreno plano até haver topografia
  const [dy, dp] = p.ajuste?.[id] ?? [0, 0]; // afasta rótulos de destinos quase na mesma direção
  return { para: id, nome: q.nome, rotulo: q.curto ?? q.nome, yaw: r.yaw + dy, pitch: -Math.atan(C.alturaCamera / r.dist) * 180 / Math.PI + dp, acao: () => irPara(id, p) };
});

let pano = null, abrindo = false, salvo = null, origemFoco = null, atual = null;
const veu = (on) => new Promise((r) => { if (movimentoReduzido) return r(); $('#veu').classList.toggle('on', on); setTimeout(r, 230); });
function rotular(p) {
  $('#tour-fotos').hidden = p.grupo !== 'lazer' || !$('#tela-lazer').hidden; // fotos e planta: 2ª opção do lazer (oculta quando a visita saiu da própria foto)
  $('#tour-3d').hidden = !NO_3D[p.id] || !$('#tela-lazer').hidden;
  $('#tour-nome').textContent = p.nome; $('#tour-aviso').textContent = p.aviso;
  $('#tela-tour').classList.toggle('provisorio', !!p.provisorio);
}

async function abrirVisita(e, pontoId = C.mapa.portaria.ponto) {
  if (abrindo) return; abrindo = true; origemFoco = e?.currentTarget ?? null;
  if ($('#tela-lazer').hidden) salvo = mapa.estado(); // lote, zoom e posição voltam iguais (do lazer, o estado já está guardado)
  $('#carregando').hidden = false; // o mapa continua navegável enquanto a visita carrega
  try {
    pano ??= await import('./panorama.js');
    const p = pontos.get(pontoId);
    const tela = $('#tela-tour');
    tela.style.visibility = 'hidden'; tela.hidden = false; // monta fora da vista: nada de tela preta nem geometria provisória
    const ok = await pano.abrir($('#tour-canvas'), p, hotspotsDe(p));
    if (!ok) return;
    atual = p; rotular(p); miniNaVisita(); entrar('visita');
    await veu(true);
    tela.style.visibility = ''; document.body.classList.add('em-tour'); $('#tela-mapa').inert = true;
    $('#tour-canvas').focus();
    await veu(false);
  } catch (err) {
    console.warn('Visita não carregou:', err);
    pano?.fechar(); $('#tela-tour').hidden = true; $('#tela-tour').style.visibility = '';
    toast('Não foi possível abrir a visita agora. Tente de novo em instantes.');
  } finally { $('#carregando').hidden = true; abrindo = false; }
}
// Hotspot: troca de ponto dentro da visita. Se o panorama falhar, fica onde está e o mesmo hotspot tenta de novo.
async function irPara(id, de) {
  if (abrindo) return; abrindo = true;
  const p = pontos.get(id);
  // Chega olhando para o próximo ponto do percurso (o caminho continua à vista); no fim da linha, a direção inicial do ponto.
  const seguinte = p.grupo === 'lazer' || (p.lote && p.rua === de.rua && p.norte !== de.norte) ? null : // atravessou a rua: chega de frente para o lote
    (p.vizinhos ?? []).find((v) => v !== de.id); // no lazer, chega de frente para o ambiente
  const chegada = seguinte ? { yaw: rumo(p, alvo(p, seguinte)).yaw, pitch: 0 } : null;
  $('#carregando').hidden = false;
  try {
    const t0 = performance.now();
    await pano.carregarAntes?.(p);
    await veu(true);
    const ok = await pano.abrir($('#tour-canvas'), p, hotspotsDe(p), chegada);
    if (ok) { atual = p; rotular(p); mini.lote(p.lote ?? null); }
    await veu(false);
    window.verano.ultimaTroca = Math.round(performance.now() - t0);
  } catch (err) {
    console.warn('Ponto não carregou:', id, err);
    await veu(false);
    toast(`Não foi possível abrir “${p.nome}”. Você continua aqui; toque no ponto para tentar de novo.`);
  } finally { $('#carregando').hidden = true; abrindo = false; }
}
async function voltarMapa() {
  await veu(true);
  const fim = atual; pano?.fechar(); atual = null; $('#mini').hidden = true;
  $('#tela-tour').hidden = true; document.body.classList.remove('em-tour');
  if (!$('#tela-lazer').hidden) { // veio da foto do lazer: volta à foto do ambiente em que a visita terminou
    $('#tour-voltar').textContent = '← Voltar ao mapa';
    if (fim?.espaco) await fotoDoEspaco(fim.espaco);
    $('#tela-amb').inert = false; $('#amb-360').focus(); sair(); await veu(false); return;
  }
  $('#tela-mapa').inert = false; sair();
  if (salvo) mapa.restaurarEstado(salvo);
  (origemFoco && document.contains(origemFoco) ? origemFoco : $('#svg')).focus();
  await veu(false);
}
// no celular em pé a foto 360° mostra a portaria pequena: ali a chegada abre em 3D, que tem o botão da foto
for (const id of ['#cta-portaria', '#pino-portaria', '#ficha-portaria']) $(id).addEventListener('click', async (e) => { if (!celularMapa.matches) return abrirVisita(e); await abrirVivo(e); if (!telaVivo.hidden) vivo.irLugar('portaria'); else abrirVisita(e); });
$('#ficha-visitar').addEventListener('click', (e) => abrirVivo(e, mapa.estado().ativo));
$('#ficha-foto360').addEventListener('click', (e) => { const p = pontoDoLote(mapa.estado().ativo); if (p) abrirVisita(e, p.id); });
$('#tour-voltar').addEventListener('click', voltarMapa);
$('#tour-reset').addEventListener('click', () => atual && pano.direcaoInicial(atual));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#tela-tour').hidden) voltarMapa(); });

// ---------- condomínio em 3D: do alto, na frente do lote e casa ilustrativa ----------
const telaVivo = $('#tela-vivo'), mini = criarMinimapa(C, $('#mini'), (id) => (telaVivo.hidden ? abrirVivo(null, id) : vivo.ir(id)));
let vivo = null, focoVivo = null, tocou = false, vinha = null, entrando = false;
$('#vivo-canvas').addEventListener('pointerdown', () => { tocou = true; $('#vivo-dica').textContent = ''; }); // a dica some no primeiro toque
let regua = false; // a régua do sol está pedida; a hora escolhida continua valendo com ela fechada
const fase = (s) => (!s.dia ? (s.tarde ? 'tarde' : 'dia') : s.dia.h > s.dia.b - 1 ? 'noite' : s.dia.h > s.dia.b - 1.6 ? 'tarde' : 'dia'), HORA = { // o botão mostra a próxima: entardecer, noite, dia
  dia: ['Entardecer', 'Ver o entardecer', 'M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0M12 5v4M4.9 9.4l2.4 2M19.1 9.4l-2.4 2'], tarde: ['Noite', 'Ver a noite', 'M20 14.6A8.4 8.4 0 1 1 9.4 4a6.8 6.8 0 0 0 10.6 10.6z'], noite: ['Dia', 'Ver de dia', 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4'] }, apertado = () => celularMapa.matches || innerHeight < 500;
function rotularVivo() {
  const s = vivo.estado(), l = C.lotes.find((x) => x.id === s.lote), noLote = l && s.modo !== 'geral' && !s.lugar;
  $('#vivo-nome').textContent = noLote && s.familia ? `Casa da família ${s.familia}` : noLote ? `Lote ${l.lote} · Quadra ${l.quadra}` : s.viagem ? 'A pé até o clube' : s.lugar ?? 'Condomínio Verano';
  $('#vivo-dados').textContent = s.lugar && s.viagem ? `Do lote ${l.lote}, Quadra ${l.quadra}: cerca de ${metros(aPe(l).clube)} m, ${Math.max(1, Math.round(metros(aPe(l).clube) / 80))} min` : s.lugar ? 'Área comum do condomínio' : noLote ? `${s.familia ? `Lote ${l.lote}, Quadra ${l.quadra} · ` : ''}${mapa.fmt(l.area)} m² · ${s.familia ? '' : `${mapa.fmt(l.testada)} m de frente · `}${l.status.toLowerCase()}` : `${C.lotes.filter((x) => x.status === 'Disponível').length} lotes disponíveis. Toque em um.`;
  if (noLote) { const mais = document.createElement('span'); mais.className = 'so-pc'; mais.textContent = ` · frente para o ${FACE[camera(l).norte].frente} · clube a ${metros(aPe(l).clube)} m a pé`; $('#vivo-dados').append(mais); }
  $('#vivo-dica').textContent = s.viagem ? `Toque para ir direto ao ${s.lugar ? 'clube' : 'lote'}.` : s.cabe && noLote ? `Em tamanho real. Ainda sobram uns ${s.cabe} m². O lote inteiro tem a área de ${Math.floor(l.area / 70)} apartamentos de 70 m².` : tocou || s.voando || s.modo === 'geral' ? '' : s.modo !== 'chao' ? 'Arraste para girar em volta do lote.' : s.casa && !s.recinto && !s.lugar ? 'Toque na casa para entrar.' : celularMapa.matches ? 'Arraste para olhar. Toque no chão para andar.' : 'Arraste para olhar em volta. Toque no chão para caminhar.';
  if (vinha && !s.viagem && s.casa && s.lote === vinha && s.modo === 'chao' && !s.recinto && !s.lugar) toast(s.familia ? `Bem-vindos, família ${s.familia}.` : 'Bem-vindos à casa nova.'); vinha = s.viagem ? s.lote : null;
  const comCasa = !!(noLote && s.casa), nome = $(`#vivo-modelos [data-modelo=${s.modelo}]`).textContent;
  $('#vivo-casa').hidden = $('#vivo-lotes').hidden = !noLote; $('#vivo-casa').textContent = s.casa ? `Casa: ${nome}` : 'Subir uma casa (4 modelos)'; $('#vivo-casa').classList.toggle('de-pe', comCasa); $('.vivo-barra').classList.toggle('com-casa', comCasa); if (!comCasa) for (const x of ['casa', 'fim']) painel(null, x);
  for (const b of document.querySelectorAll('#vivo-modelos button')) b.setAttribute('aria-pressed', b.dataset.modelo === s.modelo); for (const b of document.querySelectorAll('#vivo-cores button')) b.setAttribute('aria-pressed', b.dataset.cor === s.pintura);
  for (const b of document.querySelectorAll('#vivo-modos button')) { b.setAttribute('aria-pressed', b.dataset.modo === (s.recinto ?? s.modo)); if (['sala', 'jantar', 'quintal'].includes(b.dataset.modo)) b.hidden = !s.casa; if (b.dataset.modo === 'suite') b.hidden = !s.suite; } $('#vivo-modos').hidden = !noLote;
  { const g = $('#vivo-lugares'); g.hidden = !s.lugar; for (const b of g.children) { const aqui = b.dataset.lugar === s.lugarId; if (aqui && b.getAttribute('aria-pressed') !== 'true') g.scrollTo({ left: b.offsetLeft - g.offsetLeft - (g.clientWidth - b.offsetWidth) / 2 }); b.setAttribute('aria-pressed', aqui); } } $('#vivo-360').hidden = !Object.values(NO_3D).includes(s.lugarId);
  telaVivo.classList.toggle('as-escuras', s.espera); $('#vivo-acender').hidden = !(s.espera && s.pronto && !s.voando); $('#vivo-acender p').textContent = `Esta é a casa da família ${s.familia}`; telaVivo.classList.toggle('em-viagem', s.viagem); $('#mini').hidden = s.modo === 'geral'; $('#mini').classList.toggle('desce', $('#vivo-nome').textContent.length > 29); /* sobrenome longo ocupa duas linhas */ // na vista geral os números já estão nos próprios lotes
  $('#vivo-chegar').hidden = $('#vivo-passear').hidden = $('#vivo-enviar').hidden = !noLote; $('#vivo-chegar').textContent = s.casa ? 'Chegar em casa' : 'Chegar pela portaria';
  $('#vivo-cabe').hidden = !noLote || s.casa; $('#vivo-cabe').setAttribute('aria-pressed', !!s.cabe); $('#vivo-medidas').hidden = !noLote || !!s.recinto; $('#vivo-medidas').setAttribute('aria-pressed', s.medidas); { const b = $('#vivo-hora'), [nome, dizer, traco] = HORA[fase(s)]; b.lastElementChild.textContent = nome; b.setAttribute('aria-label', dizer); b.querySelector('path').setAttribute('d', traco); } $('#vivo-hora').hidden = !!s.dia && regua;
  if (s.dia) { const r = $('#sol-barra'); if (regua) painel('sol'); r.min = Math.ceil(s.dia.a * 4) / 4; r.max = Math.floor(s.dia.b * 4) / 4; r.value = s.dia.h; $('#sol-hora').textContent = s.sol; for (const b of document.querySelectorAll('#sol-epoca button')) b.setAttribute('aria-pressed', +b.dataset.mes === s.dia.mes); } else painel(null, 'sol');
  marcarEndereco(nomeDaCena(s));
  $('#vivo-sol').textContent = s.dia ? (regua ? '' : `Sol de ${s.sol}.`) : noLote && !s.recinto && !s.tarde ? `Sol de ${s.sol}, quando ilumina a fachada.` : s.fundos && !s.tarde ? `Sol de ${s.sol}, quando ilumina os fundos.` : `Sol de ${s.sol}.`;
  const rua = $('#vivo-rua'), [onde, antes] = s.modo === 'geral' ? ['.vivo-barra', '#vivo-hora'] : comCasa && !apertado() ? ['#painel-casa', '#vivo-tirar'] : ['#painel-mais', '#vivo-dia']; if (rua.parentElement !== $(onde)) $(onde).insertBefore(rua, $(antes)); // à mão na vista geral e junto dos modelos de casa
  const casaAqui = comCasa && !apertado() ? ['#painel-casa', '#vivo-tirar'] : ['#painel-mais', '#vivo-cabe']; for (const b of [$('#vivo-dia-aqui'), $('#vivo-familia')]) { b.hidden = !comCasa; if (b.parentElement !== $(casaAqui[0])) $(casaAqui[0]).insertBefore(b, $(casaAqui[1])); }
  { const b = $('#vivo-chegar'), [d, a] = comCasa ? ['#painel-casa', '#vivo-cores + *'] : ['#painel-mais', '#vivo-dia']; b.classList.toggle('claro', comCasa); if (b.parentElement !== $(d)) $(d).insertBefore(b, $(a)); } // com a casa de pé, chegar nela é o próximo passo natural
  rua.setAttribute('aria-pressed', s.habitada); $('#vivo-casas').textContent = s.habitada ? 'As casas vizinhas são só para imaginar a rua pronta. ' : '';
  mini.lote(noLote ? s.lote : null);
  if (entrando && comCasa && s.pronto && !s.voando && !abrindo) { entrando = false; setTimeout(() => { const a = vivo.estado(); if (!telaVivo.hidden && !tocou && !document.querySelector('dialog[open]') && a.casa && a.modo === 'chao' && !a.recinto && !a.voando) vivo.trocarModo('sala'); }, 1800); }
}
// Painéis da barra: um aberto por vez. painel(null, 'x') fecha só se for o x.
const paineis = ['casa', 'mais', 'sol', 'fim'];
function painel(nome, so) { for (const p of paineis) if (!so || p === so) $(`#painel-${p}`).hidden = p !== nome; const mais = !$('#painel-mais').hidden; $('.vivo-base').classList.toggle('so-mais', mais); $('#vivo-mais').textContent = mais ? 'Fechar' : 'Mais'; $('#vivo-mais').setAttribute('aria-expanded', !$('#painel-mais').hidden); if ($('#vivo-casa').classList.contains('de-pe')) $('#vivo-casa').setAttribute('aria-expanded', !$('#painel-casa').hidden); else $('#vivo-casa').removeAttribute('aria-expanded'); }
// Sobrenome da família: só letras (com acento), espaço, hífen e apóstrofo. No endereço, o que não é a–z vira 0 + dois dígitos (ç = 0e7).
const limparNome = (t) => t.normalize('NFC').replace(/’/g, "'").replace(/[^A-Za-zÀ-ÖØ-öø-ÿ '-]/g, '').replace(/\s+/g, ' ').trim().replace(/^fam[ií]lia /i, '').slice(0, 24).trim();
const noLink = (n) => [...n.toLowerCase()].map((c) => (/[a-z]/.test(c) ? c : `0${c.charCodeAt(0).toString(16).padStart(2, '0')}`)).join('');
const doLink = (h) => limparNome(h.replace(/-/g, ' ').replace(/0([0-9a-f]{2})/g, (_, x) => String.fromCharCode(parseInt(x, 16)))).replace(/(^|[ '-])([^ '-])/g, (_, a, b) => a + b.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E)(?= )/g, (x) => x.toLowerCase());
// O endereço guarda a cena: #q3-l13-chale-grafite-quintal-tarde abre direto no lote, com a casa, a cor, o ponto de vista e a luz.
const nomeDaCena = (s) => [...(s.lugar ? [s.lugarId] : s.modo === 'geral' ? ['condominio'] : [s.lote.toLowerCase(), s.casa && s.modelo, s.casa && s.pintura !== 'clara' && s.pintura, s.casa && (s.recinto ?? (s.modo === 'aereo' && 'alto'))]), s.habitada && 'rua', fase(s) === 'noite' ? !(s.familia && s.modo === 'chao' && !s.recinto) && 'noite' : s.tarde && 'tarde', /* presente à noite abre às escuras, com as luzes por acender */ !s.lugar && s.modo !== 'geral' && s.familia && `familia-${noLink(s.familia)}`].filter(Boolean).join('-');
const marcarEndereco = (nome) => { if (location.hash.slice(1) !== nome) location.replace(`#${nome}`); };
// O “voltar” do aparelho fecha a tela aberta em vez de sair do site: ao abrir a primeira tela, entra uma página no histórico.
let naTela = false;
const TELAS = [['#tela-tour', '#tour-voltar'], ['#tela-vivo', '#vivo-voltar'], ['#tela-amb', '#amb-planta'], ['#tela-lazer', '#lazer-mapa']], aberta = () => TELAS.find(([t]) => !$(t).hidden && $(t).style.visibility !== 'hidden');
function entrar(nome) { fecharCapa(); if (!naTela) { naTela = true; location.hash = nome; } }
function sair() { if (aberta()) return entrar('visita'); if (naTela && window === top) { naTela = false; history.back(); } else { naTela = false; marcarEndereco('mapa'); } } // dentro de um quadro, o histórico é da página de fora: só marca
async function abrirEndereco() {
  const h = location.hash.slice(1).toLowerCase();
  const lista = /^lotes(-q\dl\d+)+$/.test(h) && C.lotes.filter((l) => h.slice(6).split('-').includes(l.id.toLowerCase().replace('-', '')));
  if (!h || h === 'mapa' || lista) {
    if (naTela && !abrindo) { naTela = false; document.querySelector('dialog[open]')?.close(); const t = aberta(); if (t) $(t[1]).click(); }
    if (lista?.length) { fecharCapa(); for (const l of C.lotes) separar(l.id, lista.includes(l)); setTimeout(toast, 700, lista.length > 1 ? `${lista.length} lotes separados para você. Toque em um.` : 'Um lote separado para você. Toque nele.'); } return;
  }
  if (h === 'filme') return visitaGuiada();
  const [, lugar, id, modelo, cor, ver, rua, tarde, familia] = h.match(/^(?:(condominio|portaria|clube|salao|quadras|fogo|playground|poliesportiva|padel|areia)|(q\d-l\d+)(?:-(sobrado|terrea|chale|concreto)(?:-(areia|terracota|grafite))?(?:-(sala|jantar|suite|quintal|alto))?)?)(-rua)?(-tarde|-noite)?(?:-familia-([a-z0-9-]{1,99}))?$/) ?? [], l = id && C.lotes.find((x) => x.id.toLowerCase() === id);
  if (!(l || lugar) || (!telaVivo.hidden && (abrindo || nomeDaCena(vivo.estado()) === h))) return;
  if (telaVivo.hidden) await abrirVivo(null, l?.id ?? null, false); else if (l) vivo.ir(l.id); if (telaVivo.hidden) return;
  if (lugar) { if (lugar === 'condominio') vivo.trocarModo('geral'); else vivo.irLugar(lugar); }
  if (familia) vivo.nomear(doLink(familia)); if (modelo) { vivo.trocarCor(cor ?? 'clara'); vivo.trocarModelo(modelo); vivo.subirCasa(); if (ver) vivo.trocarModo(ver === 'alto' ? 'aereo' : ver); }
  if (!!rua !== vivo.estado().habitada) vivo.alternarVizinhas(); if (vivo.estado().dia) vivo.solDoDia(); if ((tarde === '-tarde') !== vivo.estado().tarde) vivo.alternarHora(); if (tarde === '-noite') anoitecer(true);
  if (familia && modelo && !ver && !tarde) vivo.esperar(); // presente: a casa da família espera no escuro, e quem abriu o link acende
}
$('#vivo-acender button').addEventListener('click', () => { const { familia } = vivo.estado(); vivo.acender(); $('#vivo-canvas').focus({ preventScroll: true }); setTimeout(() => { toast(`Bem-vindos, família ${familia}.`); if (vivo.estado().casa && !vivo.estado().recinto) terminar('Passar um dia aqui', umDiaAqui); }, movimentoReduzido ? 0 : 3400); });
addEventListener('hashchange', abrirEndereco);
addEventListener('keydown', (e) => { if (e.key === 'Tab') document.documentElement.classList.add('teclado'); }); addEventListener('pointerdown', () => document.documentElement.classList.remove('teclado'));

// ---------- capa ----------
const capa = $('#capa'), areas = C.lotes.map((l) => l.area), soCapa = (on) => { for (const o of telaMapa.children) if (o !== capa) o.inert = on; };
$('#capa-dados').textContent = `${C.lotes.filter((l) => l.status === 'Disponível').length} lotes disponíveis, de ${mapa.fmt(Math.min(...areas), 0)} a ${mapa.fmt(Math.max(...areas), 0)} m². Toque em um, suba uma casa e entre nela.`; soCapa(!capa.hidden);
function fecharCapa() { if (capa.hidden) return; soCapa(false); capa.classList.add('saindo'); setTimeout(() => (capa.hidden = true), movimentoReduzido ? 0 : 450); }
$('#capa-lotes').addEventListener('click', () => { fecharCapa(); setTimeout(toast, 700, 'Escolha um lote para pisar nele.'); $('#svg').focus({ preventScroll: true }); }); $('#capa-filme').addEventListener('click', () => entrar('filme')); $('#capa-casa').addEventListener('click', () => { entrando = true; tocou = false; entrar('q3-l13-sobrado-rua-tarde'); }); // a mesma cena da foto, ao vivo; um instante depois, porta adentro

// ---------- enviar e comparar lotes ----------
const metros = (px) => Math.round(px * C.escalaMapa / 10) * 10;
function enviarLote(id, outra) { // outra: segundo modelo, para a família escolher entre as duas casas
  const l = C.lotes.find((x) => x.id === id), dentro = window !== top, link = `${location.href.split('#')[0]}#${telaVivo.hidden ? id.toLowerCase() : nomeDaCena(vivo.estado())}`;
  const { familia, casa, modelo } = telaVivo.hidden ? {} : vivo.estado(), nome = (m) => $(`#vivo-modelos [data-modelo=${m}]`).textContent, t = [`${C.projeto.nome}, ${C.projeto.local.replace(' · ', ', ')}`, `Lote ${l.lote} da Quadra ${l.quadra}: ${mapa.fmt(l.area)} m²${l.testada != null ? `, ${mapa.fmt(l.testada)} m de frente` : ''}, ${l.via}.`, `Frente para o ${FACE[camera(l).norte].frente}, a cerca de ${metros(aPe(l).clube)} m a pé do Social Club.`, outra ? `Qual das duas casas combina mais com ${familia ? `a família ${familia}` : 'a gente'}?` : familia ? `Assim ficaria a casa da família ${familia}.` : '', outra ? [modelo, outra].map((m, i) => `${i + 1}. ${nome(m)}${dentro ? '' : `: ${link.replace(`-${modelo}`, `-${m}`)}`}`).join('\n') : dentro ? '' : `${familia && /-familia-/.test(link) && !/-(sala|jantar|suite|quintal|alto|tarde|noite)-/.test(link) ? 'Abra e acenda as luzes' : 'Veja em 3D'}: ${link}`, 'Imagens ilustrativas. Confirme a disponibilidade com o corretor.'].filter(Boolean).join('\n');
  mostrarEnvio(`Enviar o lote ${l.lote} da Quadra ${l.quadra}`, t, 'a este lote');
  const g = $('#enviar-duas div'); $('#enviar-duas').hidden = !casa; $('#enviar-juntas').hidden = !outra; if (casa) g.replaceChildren(...[...document.querySelectorAll('#vivo-modelos button')].filter((b) => b.dataset.modelo !== modelo).map((b) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = b.textContent; x.setAttribute('aria-pressed', b.dataset.modelo === outra); x.addEventListener('click', () => { enviarLote(id, b.dataset.modelo === outra ? undefined : b.dataset.modelo); g.querySelector(`[data-modelo=${b.dataset.modelo}]`).focus(); }); x.dataset.modelo = b.dataset.modelo; return x; }));
}
function mostrarEnvio(titulo, t, destino) {
  $('#enviar-duas').hidden = true;
  $('#enviar-titulo').textContent = titulo; $('#enviar-texto').value = t; $('#enviar-zap').href = `https://wa.me/?text=${encodeURIComponent(t)}`;
  $('#enviar-nota').textContent = window !== top ? `Nesta prévia a mensagem vai sem link. No endereço final do site, ela leva quem recebe direto ${destino}.` : ''; if (!$('#enviar').open) $('#enviar').showModal(); const c = $('#enviar-texto'); c.style.height = 'auto'; c.style.height = `${c.scrollHeight + 2}px`; c.scrollTop = 0;
}
$('#enviar-copiar').addEventListener('click', async () => { const c = $('#enviar-texto'); try { await navigator.clipboard.writeText(c.value); toast('Mensagem copiada.'); $('#enviar').close(); } catch { c.focus(); c.select(); $('#enviar-nota').textContent = 'Este navegador não deixou copiar sozinho. O texto está selecionado: copie por aqui.'; } });
const COLUNAS = [['Lote', (l) => l.quadra * 100 + l.lote, (l) => `Q${l.quadra} · ${l.lote}`], ['Área', (l) => l.area, (l) => `${mapa.fmt(l.area, 0)} m²`], ['Frente', (l) => l.testada ?? 0, (l) => (l.testada != null ? `${mapa.fmt(l.testada, 1)} m` : '–')], ['Face', (l) => FACE[camera(l).norte].frente, (l) => FACE[camera(l).norte].frente], ['Clube a pé', (l) => aPe(l).clube, (l) => `${metros(aPe(l).clube)} m`]];
let ordem = [0, 1];
// Lotes separados: a estrela da tabela marca, o mapa mostra, e a mensagem leva todos. O endereço #lotes-q3l13-q1l03 abre o mapa com eles marcados.
const separados = new Set(), osSeparados = () => C.lotes.filter((l) => separados.has(l.id)).sort((a, b) => a.quadra - b.quadra || a.lote - b.lote);
function separar(id, sim) { separados[sim ? 'add' : 'delete'](id); $(`g.lote[data-id="${id}"]`).classList.toggle('separado', sim); const n = separados.size, b = $('#comparar-enviar'); b.hidden = !n; b.textContent = n > 1 ? `Enviar os ${n} lotes` : 'Enviar o lote'; }
$('#comparar-enviar').addEventListener('click', () => {
  const ls = osSeparados(), um = ls.length === 1; $('#comparar').close();
  mostrarEnvio(um ? 'Enviar o lote separado' : `Enviar ${ls.length} lotes`, [`${C.projeto.nome}, ${C.projeto.local.replace(' · ', ', ')}`, um ? 'Lote separado para você:' : 'Lotes separados para você:', ...ls.map((l) => `• Lote ${l.lote} da Quadra ${l.quadra}: ${mapa.fmt(l.area)} m²${l.testada != null ? `, ${mapa.fmt(l.testada)} m de frente` : ''}`), window !== top ? '' : `Veja no mapa: ${location.href.split('#')[0]}#lotes-${ls.map((l) => l.id.toLowerCase().replace('-', '')).join('-')}`, 'Imagens ilustrativas. Confirme a disponibilidade com o corretor.'].filter(Boolean).join('\n'), 'ao mapa com estes lotes marcados');
});
function comparar() {
  const [cab, corpo] = [$('#comparar thead tr'), $('#comparar tbody')], [k, s] = ordem; cab.replaceChildren(); corpo.replaceChildren();
  COLUNAS.forEach(([nome], i) => { const th = document.createElement('th'), b = document.createElement('button'); th.scope = 'col'; th.setAttribute('aria-sort', i !== k ? 'none' : s > 0 ? 'ascending' : 'descending'); b.type = 'button'; b.textContent = nome; b.addEventListener('click', () => { ordem = [i, i === k ? -s : 1]; comparar(); $(`#comparar th:nth-child(${i + 1}) button`).focus(); }); th.append(b); cab.append(th); });
  const v = COLUNAS[k][1], atual = telaVivo.hidden ? mapa.estado().ativo : vivo.estado().lote;
  for (const l of [...C.lotes].sort((a, b) => s * (v(a) > v(b) ? 1 : v(a) < v(b) ? -1 : 0) || a.quadra - b.quadra || a.lote - b.lote)) {
    const tr = document.createElement('tr'); tr.classList.toggle('atual', l.id === atual); COLUNAS.forEach(([, , txt], i) => { const td = document.createElement('td'); if (i) td.textContent = txt(l); else { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt(l); b.setAttribute('aria-label', `Ir para o lote ${l.lote}, quadra ${l.quadra}`); const e = document.createElement('button'); e.type = 'button'; e.className = 'estrela'; e.textContent = '★'; e.setAttribute('aria-pressed', separados.has(l.id)); e.setAttribute('aria-label', `Separar o lote ${l.lote}, quadra ${l.quadra}`); e.addEventListener('click', (ev) => { ev.stopPropagation(); separar(l.id, !separados.has(l.id)); e.setAttribute('aria-pressed', separados.has(l.id)); }); td.append(e, b); } tr.append(td); });
    tr.addEventListener('click', () => { $('#comparar').close(); if (telaVivo.hidden) mapa.selecionar(l.id); else vivo.ir(l.id, vivo.estado().modo === 'aereo' ? 'aereo' : 'chao'); }); corpo.append(tr);
  }
  if (!$('#comparar').open) $('#comparar').showModal();
}
for (const b of document.querySelectorAll('[data-fechar]')) { const d = b.closest('dialog'); b.addEventListener('click', () => d.close()); d.addEventListener('close', () => { if (!telaVivo.hidden && !document.activeElement?.offsetParent) $('#vivo-mais').focus({ preventScroll: true }); }); }
$('#vivo-familia').addEventListener('click', () => { $('#familia-nome').value = vivo.estado().familia; $('#familia').showModal(); $('#familia-nome').select(); });
const porNome = () => { vivo.nomear(limparNome($('#familia-nome').value)); painel(null); $('#familia').close(); };
$('#familia-por').addEventListener('click', porNome); $('#familia-nome').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); porNome(); } });
$('#mapa-comparar').addEventListener('click', comparar); $('#ficha-enviar').addEventListener('click', () => enviarLote(mapa.estado().ativo));

let imagens = [];
/** Em pé, corta para 4:5: sem o excesso de céu e de asfalto. */
function recortar(c) { const h = Math.round(c.width * 1.25); if (c.height <= h) return c; const k = document.createElement('canvas'); k.width = c.width; k.height = h; k.getContext('2d').drawImage(c, 0, (h - c.height) * .34); return k; }
const AVISO = 'Imagem ilustrativa. Casa, móveis e jardim são sugestões e não fazem parte do lote.', jpg = (x) => new Promise((r) => x.toBlob(r, 'image/jpeg', .9)), notaDoLote = (l) => [`Lote ${l.lote} · Quadra ${l.quadra}`, `${mapa.fmt(l.area)} m² · ${mapa.fmt(l.testada)} m de frente`];
function cartao(fotos, foco, titulo, nota, nomes, alto = 880) { // uma foto grande, ou duas empilhadas; foto mais baixa corta o asfalto do pé
  const letra = getComputedStyle(document.body).fontFamily, k = document.createElement('canvas'), W = k.width = 1080, H = k.height = alto + 470, m = 54, n = fotos.length, fh = (alto - (n - 1) * 10) / n, g = k.getContext('2d'); g.fillStyle = '#f4f0e8'; g.fillRect(0, 0, W, H);
  fotos.forEach((q, i) => { const hq = q.height * alto / 880, e = Math.max((W - 2 * m) / q.width, fh / hq), sw = (W - 2 * m) / e, sh = fh / e; g.drawImage(q, (q.width - sw) / 2, (hq - sh) * foco, sw, sh, m, m + i * (fh + 10), W - 2 * m, fh); if (nomes) { g.font = `500 30px ${letra}`; g.fillStyle = 'rgba(61,40,27,.88)'; g.fillRect(m, m + i * (fh + 10), g.measureText(nomes[i]).width + 44, 58); g.fillStyle = '#fff'; g.fillText(nomes[i], m + 22, m + i * (fh + 10) + 40); } });
  g.fillStyle = '#3d281b'; let t = 58; do g.font = `500 ${t}px ${letra}`; while (g.measureText(titulo).width > W - 2 * m && --t > 30); g.fillText(titulo, m, alto + 152); g.fillStyle = '#6b5842'; g.font = `400 36px ${letra}`; nota.forEach((x, i) => g.fillText(x, m, alto + 216 + i * 52));
  g.fillStyle = '#b6a782'; g.fillRect(m, alto + 316, W - 2 * m, 2); g.fillStyle = '#7d6d58'; g.font = `400 21px ${letra}`; g.fillText(AVISO, m, alto + 426, W - 2 * m); { const q = document.createElement('canvas'), z = q.getContext('2d'); q.width = 400; q.height = 60; z.drawImage($('.logo'), 0, 0, 400, 60); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#3d281b'; z.fillRect(0, 0, 400, 60); g.drawImage(q, m, alto + 344, 200, 30); }
  return k;
}
async function guardarImagem() { // duas versões: o cartão-postal, para mandar, e a foto inteira da vista
  const s = vivo.estado(), l = C.lotes.find((x) => x.id === s.lote), noLote = l && !s.lugar && s.modo !== 'geral', c = recortar(vivo.fotografar()), letra = getComputedStyle(document.body).fontFamily;
  const nota = noLote ? notaDoLote(l) : ['Condomínio Verano', 'Campo Grande · MS'], titulo = noLote ? (s.familia ? `Casa da família ${s.familia}` : s.casa ? 'Assim ficaria a sua casa' : 'O seu lugar no Verano') : s.lugar ?? 'Visto do alto';
  const k = cartao([c], .34, titulo, nota, null, noLote && s.casa && s.modo === 'chao' && !s.recinto && c.width > c.height ? 776 : 880);
  const f = c.getContext('2d'), u = Math.min(c.width * (c.width < c.height ? 1.25 : 1), c.height * 1.5) / 100, v = f.createLinearGradient(0, c.height - u * 14, 0, c.height);
  v.addColorStop(0, 'rgba(30,18,10,0)'); v.addColorStop(1, 'rgba(30,18,10,.8)'); f.fillStyle = v; f.fillRect(0, c.height - u * 14, c.width, u * 14); f.fillStyle = '#fff';
  const legenda = (t, peso, px, y) => { do f.font = `${peso} ${px}px ${letra}`; while (f.measureText(t).width > c.width - u * 6 && (px *= .96) > 8); f.fillText(t, u * 3, c.height - y); };
  legenda(noLote ? `Verano · ${s.familia ? `Casa da família ${s.familia} · ` : ''}${nota[0].replace(' ·', ',')} · ${mapa.fmt(l.area)} m²` : `Verano · ${s.lugar ?? 'Condomínio'}`, 500, u * 2.6, u * 5.6); legenda(AVISO, 400, u * 1.7, u * 2.8);
  const b = await Promise.all([k, c].map(jpg)); if (!b.every(Boolean)) return toast('A imagem não pôde ser gerada neste aparelho.');
  diaNoite = noLote && s.casa ? async () => { const x = await jpg(cartao(vivo.diaENoite().map(recortar), s.recinto && c.height > c.width ? .3 : .6, titulo, nota)); return x && URL.createObjectURL(x); } : null; mostrarImagens(b, `Vista de ${$('#vivo-nome').textContent}`);
}
// Dentro do quadro do Claude o navegador bloqueia baixar e compartilhar: lá fica só o toque longo na imagem.
const solto = window.top === window, podeMandar = solto && !!navigator.canShare?.({ files: [new File([''], 'verano.jpg', { type: 'image/jpeg' })] });
$('#foto-baixar').hidden = !solto; $('#foto-mandar').hidden = !podeMandar; $('#foto-dica').hidden = solto;
$('#foto-mandar').addEventListener('click', async () => { const b = await (await fetch($('#foto-img').src)).blob(); navigator.share({ files: [new File([b], 'verano.jpg', { type: 'image/jpeg' })] }).catch((e) => { if (e.name !== 'AbortError') toast('Não foi possível compartilhar. Use Baixar.'); }); });
const mostrarImagens = (b, alt) => { imagens.forEach((x) => URL.revokeObjectURL(x)); imagens = b.map((x) => URL.createObjectURL(x)); $('#foto-img').alt = alt; $('#foto-outra').hidden = b.length < 2; verImagem(0); $('#foto').showModal(); };
const verImagem = (i) => { $('#foto-baixar').href = imagens[i]; $('#foto-img').src = imagens[i]; $('#foto-img').dataset.qual = i; $('#foto-outra').textContent = i ? 'Ver o cartão' : 'Ver só a foto'; $('#foto-dia').hidden = i === 2 || !diaNoite; };
let diaNoite = null; // com a casa de pé: gera, só quando pedem, o cartão com a mesma vista de dia e à noite
$('#foto-outra').addEventListener('click', () => verImagem(+$('#foto-img').dataset.qual ? 0 : 1));
/** Trava o botão enquanto a imagem é feita; se não sair, avisa. */
async function preparar(b, fazer) { if (b.disabled) return; const t = b.textContent; let x; b.disabled = true; b.textContent = 'Preparando…'; await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); try { x = await fazer(); } finally { b.disabled = false; b.textContent = t; } if (!x) toast('A imagem não pôde ser gerada neste aparelho.'); return x; }
$('#foto-dia').addEventListener('click', async (e) => { if (await preparar(e.currentTarget, async () => (imagens[2] ??= await diaNoite()))) verImagem(2); });
$('#enviar-juntas').addEventListener('click', async (e) => { const s = vivo.estado(), l = C.lotes.find((x) => x.id === s.lote), casas = [s.modelo, $('#enviar-duas [aria-pressed=true]').dataset.modelo], nomes = casas.map((m, i) => `${i + 1}. ${$(`#vivo-modelos [data-modelo=${m}]`).textContent}`);
  const b = await preparar(e.currentTarget, () => jpg(cartao(vivo.duasCasas(casas[1]).map(recortar), .57, 'Qual das duas casas?', notaDoLote(l), nomes))); if (b) { diaNoite = null; $('#enviar').close(); mostrarImagens([b], `Duas casas no mesmo lote: ${nomes.join(' e ')}`); } });
async function abrirVivo(e, id = null, historico = true) {
  if (abrindo) return; abrindo = true; $('#toast').classList.remove('on'); if (historico) entrar(id?.toLowerCase() ?? 'condominio'); focoVivo = e?.currentTarget ?? null;
  if ($('#tela-tour').hidden) salvo = mapa.estado(); // vindo da foto 360°, o estado do mapa já está guardado
  $('#carregando').hidden = false;
  try {
    vivo ??= await import('./vivo.js');
    telaVivo.style.visibility = 'hidden'; telaVivo.hidden = false;
    const partir = await vivo.abrir($('#vivo-canvas'), id, { aoMudar: rotularVivo, aCadaQuadro: () => { const v = vivo.vista(); mini.aqui(v.x, v.y, v.rumo); mini.luz(v.escuro); ouvir(v); } });
    await veu(true);
    if (!$('#tela-tour').hidden) { pano?.fechar(); atual = null; $('#tela-tour').hidden = true; document.body.classList.remove('em-tour'); }
    telaVivo.style.visibility = ''; $('#tela-mapa').inert = true; $('.topo').inert = true;
    $('#vivo-canvas').focus(); partir();
    await veu(false);
  } catch (err) { // sem 3D no aparelho: o mapa e a ficha do lote continuam funcionando
    console.warn('Cena 3D não abriu:', err); telaVivo.hidden = true; telaVivo.style.visibility = ''; if ($('#tela-tour').hidden) $('#mini').hidden = true;
    await veu(false); toast('A vista em 3D não abriu neste aparelho. O mapa continua disponível.');
    sair();
  } finally { $('#carregando').hidden = true; abrindo = false; }
}
// ---------- visita guiada ----------
let filmando = 0;
function pararFilme() { if (!filmando) return; filmando = 0; vivo.derivar(0); telaVivo.classList.remove('em-filme'); $('#filme').hidden = true; }
/** O sol anda de uma hora a outra em alguns segundos, no ritmo do relógio. */
let relogio = 0;
function correrSol(vez, de, ate, seg) { const eu = ++relogio, t0 = performance.now(); (function passo() { if (filmando !== vez || eu !== relogio || !vivo.estado().dia) return; const k = movimentoReduzido ? 1 : Math.min(1, (performance.now() - t0) / 1000 / seg); vivo.porSol(de + (ate - de) * k); if (k < 1) requestAnimationFrame(passo); })(); }
const fimDoDia = () => Math.min(18.75, vivo.estado().dia.b);
function anoitecer(ja) { if (!vivo.estado().dia) vivo.solDoDia(); const ate = fimDoDia(); vivo.porSol(ja ? ate : ate - 1.25); if (!ja) correrSol(filmando, ate - 1.25, ate, 2.5); }
/** Toca as cenas com a tela livre; o primeiro toque para. */
async function passar(cenas, parar) {
  const vez = (filmando = Date.now()); regua = false; painel(null); telaVivo.classList.add('em-filme'); $('#filme').hidden = false; $('#filme-parar').textContent = parar; $('#vivo-canvas').focus({ preventScroll: true });
  const fim = await filmar(cenas(vez), vivo, (t) => { $('#filme-texto').textContent = t; }, () => filmando === vez); if (fim) pararFilme(); return fim;
}
/** Com a casa de pé: da manhã na suíte à noite na piscina, em meio minuto. */
async function umDiaAqui() {
  if (filmando || !vivo.estado().casa) return; const { familia } = vivo.estado(); if (!vivo.estado().dia) vivo.solDoDia();
  if (await passar((vez) => [
    [familia ? `Bom dia, família ${familia}` : 'Bom dia', () => { vivo.trocarModo('suite'); correrSol(vez, 7, 9, 5); }, 5, 1.5],
    ['Almoço com as portas abertas', () => { vivo.trocarModo('jantar'); correrSol(vez, 11.5, 13, 5); }, 5, 1.5],
    ['A tarde é da piscina', () => { vivo.trocarModo('quintal'); correrSol(vez, 14.5, 16.5, 5); }, 5, -1.5],
    ['O sol vai embora devagar', () => correrSol(vez, 16.5, fimDoDia() - .75, 4.5), 4.5, -1.5],
    ['E a casa se acende', () => correrSol(vez, fimDoDia() - .75, fimDoDia(), 3), 7, 0],
  ], 'Parar')) { toast(familia ? `Amanhã tem mais, família ${familia}.` : 'Amanhã tem mais.'); terminar('Enviar este lote', () => enviarLote(vivo.estado().lote)); }
}
async function visitaGuiada() {
  if (telaVivo.hidden) await abrirVivo(null, null, false); if (telaVivo.hidden || filmando) return;
  const s = vivo.estado(), l = C.lotes.find((x) => x.id === (s.lote ?? 'Q3-L13'));
  const fim = await passar((vez) => [
    [`${C.lotes.length} lotes no ${C.projeto.local.split(' · ')[0]}`, () => { if (s.dia) vivo.solDoDia(); vivo.trocarModo('geral'); if (s.casa) vivo.tirarCasa(); if (s.habitada) vivo.alternarVizinhas(); if (s.tarde) vivo.alternarHora(); }, 3.5, 2.5],
    ['Você chega pela portaria', () => vivo.irLugar('portaria'), 3.5, 1.5],
    ['O Social Club fica logo na entrada', () => vivo.irLugar('clube'), 3.5, -2],
    [`Este é o lote ${l.lote} da Quadra ${l.quadra}, com ${mapa.fmt(l.area, 0)} m²`, () => vivo.ir(l.id), 3, 0],
    ['Imagine a sua casa nele', () => vivo.subirCasa(), 1.5, 0],
    ['Entre e fique à vontade', () => vivo.trocarModo('sala'), 4.5, 2.5],
    ['O jantar com a piscina ao lado', () => vivo.trocarModo('jantar'), 4.5, 2],
    [innerWidth < innerHeight ? 'O descanso na sua suíte' : 'Acorde com o verde na janela', () => vivo.trocarModo('suite'), 4.5, 2],
    ['O fim de tarde no quintal', () => { vivo.trocarModo('quintal'); vivo.alternarHora(); }, 5.5, -2],
    ['E a rua com os vizinhos', () => { vivo.rasante(); vivo.alternarVizinhas(); }, 8, 4],
    ['A noite chega e a casa se acende', () => { vivo.trocarModo('chao'); vivo.solDoDia(); correrSol(vez, fimDoDia() - 1.25, fimDoDia(), 4); }, 7, 0],
  ], 'Parar a visita');
  if (fim) { const { familia } = vivo.estado(); toast(familia ? `Bem-vindos, família ${familia}.` : 'Agora é com você.'); s.lote ? terminar('Enviar este lote', () => enviarLote(l.id)) : terminar('Escolher meu lote', voltarDoVivo); }
}
telaVivo.addEventListener('pointerdown', (e) => { if (filmando) { pararFilme(); e.stopPropagation(); } }, true); // o primeiro toque só para a visita
addEventListener('keydown', (e) => { if (filmando && e.key !== 'Tab' && !e.target.closest?.('button')) { pararFilme(); e.stopPropagation(); e.preventDefault(); } }, true);
$('#filme-parar').addEventListener('click', () => { pararFilme(); $('#vivo-canvas').focus({ preventScroll: true }); }); $('#vivo-filme').addEventListener('click', visitaGuiada); $('#vivo-dia-aqui').addEventListener('click', umDiaAqui);
// Mesmo lugar, nas duas visitas: a foto 360° aprovada e o passeio em 3D.
async function ver360() {
  const { lugarId } = vivo.estado(); if (!naTela) marcarEndereco('mapa'); // aberto por link: o “voltar” leva ao mapa, não de novo ao 3D
  await abrirVisita(null, Object.keys(NO_3D).find((k) => NO_3D[k] === lugarId)); if ($('#tela-tour').hidden) return;
  vivo.fechar(); calar(); telaVivo.hidden = true; painel(null); mini.ampliar(false); $('.topo').inert = false;
}
async function voltarDoVivo() {
  if (abrindo) return; pararFilme(); await veu(true);
  const { lote } = vivo.estado(); vivo.fechar(); calar(); telaVivo.hidden = true; painel(null); sair(); $('#mini').hidden = true; mini.ampliar(false); $('#tela-mapa').inert = false; $('.topo').inert = false;
  mapa.restaurarEstado({ vb: (salvo ?? mapa.estado()).vb, ativo: lote ?? salvo?.ativo ?? null }); // a ficha do último lote visitado fica aberta
  if (lote) requestAnimationFrame(() => requestAnimationFrame(() => mapa.mostrarAtivo(celularMapa.matches ? 1.5 : 0))); // o lote visitado fica à vista, mesmo com a ficha aberta
  (focoVivo && document.contains(focoVivo) && !focoVivo.hidden ? focoVivo : $('#svg')).focus();
  await veu(false);
}
// Fotos 360°: o mesmo minimapa, com a posição do ponto e o rumo do olhar. Fora quando a visita foi aberta a partir da foto do lazer.
function miniNaVisita() {
  $('#mini').hidden = !telaLazer.hidden; if ($('#mini').hidden) return;
  mini.lote(atual.lote ?? null);
  const passo = () => { if (!atual || $('#tela-tour').hidden) return; const lz = atual.grupo === 'lazer'; // a planta do lazer é o mapa girado 90°
    const pos = lz ? C.mapa.pontos360.find((x) => x.ponto === atual.id).pos : atual.pos; mini.aqui(...pos, (atual.norte ?? 0) - pano.info().vista.yaw - (lz ? 90 : 0)); requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
}
$('#cta-aerea').addEventListener('click', (e) => abrirVivo(e));
$('#vivo-voltar').addEventListener('click', voltarDoVivo); $('#vivo-360').addEventListener('click', ver360); $('#vivo-chegar').addEventListener('click', () => { vivo.chegar(); $('#vivo-canvas').focus({ preventScroll: true }); }); $('#vivo-passear').addEventListener('click', () => { vivo.passear(); $('#vivo-canvas').focus({ preventScroll: true }); });
$('#vivo-ant').addEventListener('click', () => vivo.vizinho(-1)); $('#vivo-prox').addEventListener('click', () => vivo.vizinho(1));
$('#vivo-modos').addEventListener('click', (e) => { const m = e.target.closest('button')?.dataset.modo; if (!m) return; clearTimeout(recolhe); for (const x of ['casa', 'fim']) painel(null, x); vivo.trocarModo(m); }); // escolheu para onde ir: a fileira da casa sai da frente
$('#vivo-lugares').addEventListener('click', (e) => { const l = e.target.closest('button')?.dataset.lugar; if (l === '') vivo.trocarModo('geral'); else if (l) vivo.irLugar(l); });
$('#vivo-cores').addEventListener('click', (e) => { const c = e.target.closest('button')?.dataset.cor; if (!c) return; vivo.trocarCor(c); if (['sala', 'jantar', 'suite'].includes(vivo.estado().recinto)) vivo.trocarModo('chao'); }); // a cor é da fachada: de dentro, sai para mostrar
$('#vivo-modelos').addEventListener('click', (e) => { const m = e.target.closest('button')?.dataset.modelo; if (m && m !== vivo.estado().modelo) vivo.trocarModelo(m); });
let recolhe = 0; // no celular, em pé ou deitado, a fileira de modelos sai da frente da casa depois da escolha
for (const g of ['#vivo-modelos', '#vivo-cores']) $(g).addEventListener('click', () => { clearTimeout(recolhe); if (celularMapa.matches || innerHeight < 500) recolhe = setTimeout(() => { const p = $('#painel-casa'); if (p.hidden) return; const foco = p.contains(document.activeElement); painel(null); if (foco) $('#vivo-casa').focus({ preventScroll: true }); }, 3500); });
$('#vivo-casa').addEventListener('click', () => { clearTimeout(recolhe); if (vivo.estado().casa) { const abrir = $('#painel-casa').hidden; fecharRegua(); return painel(abrir ? 'casa' : null); } vivo.subirCasa(); painel('casa'); }); $('#vivo-tirar').addEventListener('click', () => { vivo.tirarCasa(); $('#vivo-casa').focus({ preventScroll: true }); });
$('#vivo-hora').addEventListener('click', () => { const f = fase(vivo.estado()); if (f === 'tarde') return anoitecer(); if (vivo.estado().dia) vivo.solDoDia(); if (vivo.estado().tarde === (f === 'noite')) vivo.alternarHora(); });
function fecharRegua() { regua = false; if (vivo.estado().dia?.anda) vivo.solDoDia(); else rotularVivo(); painel(null, 'sol'); } // o sol ainda corria sozinho: volta à hora de antes; hora escolhida: fica
$('#vivo-mais').addEventListener('click', () => { const abrir = $('#painel-mais').hidden; fecharRegua(); painel(abrir ? 'mais' : null); });
/** Casa acesa: a cena fica livre, com o próximo passo à mão. */
let depois = null;
function terminar(nome, acao) { painel('fim'); $('#fim-outro').textContent = nome; depois = acao; }
$('#fim-foto').addEventListener('click', () => guardarImagem()); $('#fim-outro').addEventListener('click', () => { painel(null); depois?.(); });
// Som ambiente: só toca depois do toque da pessoa, e para quando ela sai do 3D ou troca de aba.
let audio = null, som = null, comSom = false, somT = 0;
const calar = () => { if (audio?.state === 'running') audio.suspend(); };
function ouvir(v) {
  if (!comSom || document.hidden) return; if (audio.state === 'suspended') audio.resume(); const agora = performance.now(); if (agora - somT < 250) return; somT = agora;
  const s = vivo.estado(); som.cena({ alto: s.suite && s.recinto === 'suite' ? 1.6 : v.alto, escuro: v.escuro, dentro: ['sala', 'suite'].includes(s.recinto) || s.lugarId === 'salao', agua: s.recinto === 'quintal' ? 1 : s.recinto === 'jantar' ? .5 : 0, fogo: s.lugarId === 'fogo' ? 1 : 0 }); som.quadro();
}
function trocarSom() {
  try { if (!som) { audio = new AudioContext(); som = montarSom(audio); } } catch (err) { console.warn('Som não abriu:', err); toast('Este navegador não deixou tocar o som.'); return; }
  comSom = !comSom; if (comSom) audio.resume(); som.volume(comSom ? .8 : 0, .5); if (!comSom) setTimeout(() => { if (!comSom) calar(); }, 2500);
  const b = $('#vivo-som'); b.textContent = comSom ? 'Desligar o som' : 'Ligar o som'; b.setAttribute('aria-pressed', comSom); toast(comSom ? 'Som ligado.' : 'Som desligado.');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) calar(); });
$('#vivo-som').addEventListener('click', trocarSom);
$('#vivo-cabe').addEventListener('click', () => vivo.alternarCabe()); $('#vivo-medidas').addEventListener('click', () => vivo.alternarMedidas()); $('#vivo-dia').addEventListener('click', () => { regua = true; if (vivo.estado().dia) rotularVivo(); else vivo.solDoDia(); }); $('#sol-fim').addEventListener('click', fecharRegua);
$('#sol-barra').addEventListener('input', (e) => vivo.porSol(+e.target.value)); $('#sol-epoca').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) vivo.porSol(vivo.estado().dia.h, +b.dataset.mes); });
$('#vivo-foto').addEventListener('click', guardarImagem); $('#vivo-comparar').addEventListener('click', comparar); $('#vivo-rua').addEventListener('click', () => vivo.alternarVizinhas()); $('#vivo-enviar').addEventListener('click', () => enviarLote(vivo.estado().lote)); $('#vivo-fontes').addEventListener('click', () => $('#fontes').showModal());
$('.vivo-base').addEventListener('click', () => mini.ampliar(false)); $('#painel-mais').addEventListener('click', (e) => { if (!e.target.closest('#vivo-medidas')) painel(null, 'mais'); });
{ const c = $('#vivo-canvas'); let p = null, t = 0; const solta = () => { p = null; clearTimeout(t); t = setTimeout(() => telaVivo.classList.remove('mexendo'), 450); }; // enquanto a pessoa arrasta, a cena fica livre
  c.addEventListener('pointerdown', (e) => { p = [e.clientX, e.clientY]; clearTimeout(t); }); c.addEventListener('pointerup', solta); c.addEventListener('pointercancel', solta);
  c.addEventListener('pointermove', (e) => { if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 10) { telaVivo.classList.add('mexendo'); for (const x of ['casa', 'mais']) painel(null, x); } }); }
$('#tour-3d').addEventListener('click', async () => { const id = NO_3D[atual.id]; await abrirVivo(null); if (!telaVivo.hidden) vivo.irLugar(id); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !telaVivo.hidden && !document.querySelector('dialog[open]')) voltarDoVivo(); });

// ---------- explorar o lazer: mapa → planta do Social Club → perspectiva ----------
const L = C.lazer, telaLazer = $('#tela-lazer'), telaAmb = $('#tela-amb');
const fotos = [$('#amb-a'), $('#amb-b')];
let salvoLazer = null, focoLazer = null, amb = null, angulo = 0, frente = 0, trocando = false;
const src = (a) => `lazer/${a.img}.jpg`;
const LARGURA = '(max-aspect-ratio: 3/4) 200vh, 100vw'; // em pé a foto enche a altura
const srcset = (a) => `lazer/${a.img}-1280.jpg 1280w, lazer/${a.img}.jpg 2400w`;
const carregar = (img, a) => new Promise((ok, falha) => {
  img.onload = () => ok(); img.onerror = falha; img.sizes = LARGURA; img.srcset = srcset(a); img.src = src(a); img.alt = a.alt;
  if (img.complete && img.naturalWidth) ok();
});
const preCarregar = (a) => { const i = new Image(); i.sizes = LARGURA; i.srcset = srcset(a); i.src = src(a); };

$('#planta-img').src = L.planta.arquivo;
$('#lazer-fonte').textContent = 'Planta e perspectivas conforme o projeto do Verano.';
const planta = $('#planta'); planta.style.setProperty('--ar', L.planta.largura / L.planta.altura);
for (const e of L.espacos) {
  const pin = document.createElement('button'); pin.type = 'button'; pin.className = 'lz-pino'; pin.dataset.espaco = e.id;
  pin.style.left = `${e.pos[0]}%`; pin.style.top = `${e.pos[1]}%`;
  pin.setAttribute('aria-label', `${e.n} · ${e.nome}: ver perspectiva`);
  pin.innerHTML = '<span class="lz-n" aria-hidden="true"></span><span class="lz-rot" aria-hidden="true"></span>';
  pin.querySelector('.lz-n').textContent = e.n; pin.querySelector('.lz-rot').textContent = e.nome;
  pin.addEventListener('click', (ev) => abrirAmbiente(e.id, ev.currentTarget));
  planta.appendChild(pin);
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button'; b.dataset.espaco = e.id;
  b.innerHTML = '<span class="lz-n" aria-hidden="true"></span><span></span><span class="lz-qtd"></span>';
  b.children[0].textContent = e.n; b.children[1].textContent = e.nome;
  b.children[2].textContent = e.angulos.length > 1 ? `${e.angulos.length} ângulos` : '1 ângulo';
  b.addEventListener('click', (ev) => abrirAmbiente(e.id, ev.currentTarget));
  li.appendChild(b); $('#lazer-lista').appendChild(li);
}

async function abrirLazer(e) {
  salvoLazer = mapa.estado(); focoLazer = e?.currentTarget ?? null; // seleção, zoom e posição do mapa voltam iguais
  for (const s of L.espacos) preCarregar(s.angulos[0]);
  await veu(true);
  telaLazer.hidden = false; $('#tela-mapa').inert = true; document.body.classList.add('em-lazer'); entrar('lazer');
  telaLazer.querySelector('.lz-pino').focus();
  await veu(false);
}
async function lazerParaMapa() {
  await veu(true);
  telaAmb.hidden = true; telaLazer.hidden = true; telaLazer.inert = false; amb = null;
  $('#tela-mapa').inert = false; document.body.classList.remove('em-lazer'); sair();
  if (salvoLazer) mapa.restaurarEstado(salvoLazer);
  (focoLazer && document.contains(focoLazer) && !focoLazer.hidden ? focoLazer : $('#svg')).focus();
  await veu(false);
}
let focoAmb = null;
async function abrirAmbiente(id, origem) {
  if (trocando) return; trocando = true; focoAmb = origem ?? null;
  amb = L.espacos.find((s) => s.id === id); angulo = 0;
  try {
    const img = fotos[frente]; fotos[1 - frente].classList.remove('on');
    await Promise.all([carregar(img, amb.angulos[0]), veu(true)]);
    img.classList.add('on');
    $('#amb-nome').textContent = amb.nome; $('#amb-aviso').textContent = L.aviso;
    rotularAmb();
    telaAmb.hidden = false; telaLazer.inert = true;
    vizinhosPre();
    $('#amb-planta').focus();
    await veu(false);
  } catch (err) {
    console.warn('Perspectiva não carregou:', err); await veu(false);
    toast('Não foi possível abrir a imagem agora. Tente de novo em instantes.');
  } finally { trocando = false; }
}
function contar() { $('#amb-cont').textContent = amb.angulos.length > 1 ? `${angulo + 1}/${amb.angulos.length}` : ''; }
// anterior/próximo espaço sem sair da foto, na ordem da planta (volta ao início no fim)
const vizinho = (d) => { const n = L.espacos.length; return L.espacos[(L.espacos.indexOf(amb) + d + n) % n]; };
function rotularAmb() {
  $('#amb-nome').textContent = amb.nome; $('#amb-outro').hidden = amb.angulos.length < 2; contar();
  $('#amb-360').hidden = !amb.visita;
  for (const [b, d, txt] of [[$('#amb-ant'), -1, 'Espaço anterior'], [$('#amb-prox'), 1, 'Próximo espaço']]) {
    const v = vizinho(d); b.querySelector('.amb-viz').textContent = v.nome; b.setAttribute('aria-label', `${txt}: ${v.nome}`);
  }
}
function vizinhosPre() {
  if (amb.angulos[1]) preCarregar(amb.angulos[1]);
  preCarregar(vizinho(1).angulos[0]); preCarregar(vizinho(-1).angulos[0]);
}
async function trocarFoto(espaco, ang, erro) { // troca cruzada curta (CSS) entre as duas camadas
  if (!amb || trocando) return; trocando = true;
  const tras = fotos[1 - frente];
  try {
    await carregar(tras, espaco.angulos[ang]);
    tras.style.animation = tras.style.objectPosition = ''; tras.classList.add('on'); fotos[frente].classList.remove('on'); frente = 1 - frente;
    const mudou = espaco !== amb; amb = espaco; angulo = ang; rotularAmb(); vizinhosPre();
    if (mudou) focoAmb = planta.querySelector(`.lz-pino[data-espaco="${amb.id}"]`); // na volta à planta, foco no espaço que está na tela
  } catch { toast(erro); } finally { trocando = false; }
}
// volta da visita 360°: mostra a foto do espaço em que a pessoa estava (sem transição extra, o véu já cobre a tela)
async function fotoDoEspaco(id) { const e = L.espacos.find((s) => s.id === id); if (e && e !== amb) await trocarFoto(e, 0, 'Não foi possível abrir a foto deste espaço agora.'); }
const outroAngulo = () => amb && amb.angulos.length > 1 && trocarFoto(amb, (angulo + 1) % amb.angulos.length, 'Não foi possível abrir este ângulo agora.');
const irEspaco = (d) => amb && trocarFoto(vizinho(d), 0, 'Não foi possível abrir este espaço agora.');
async function ambParaPlanta() {
  await veu(true);
  telaAmb.hidden = true; telaLazer.inert = false; amb = null; sair();
  (focoAmb && document.contains(focoAmb) ? focoAmb : telaLazer.querySelector('.lz-pino')).focus();
  await veu(false);
}
// Explorar o lazer abre direto a visita 360°; fotos e planta ficam como 2ª opção (na ficha e dentro da visita)
const C_LAZER_INICIO = 'lz-festas';
$('#ficha-lazer').addEventListener('click', (e) => abrirVisita(e, C_LAZER_INICIO));
$('#pino-lazer').addEventListener('click', (e) => abrirVisita(e, C_LAZER_INICIO));
$('#ficha-fotos').addEventListener('click', abrirLazer);
$('#tour-fotos').addEventListener('click', async () => { // da visita para a foto do ambiente em que a pessoa está
  const p = atual; if (!p?.espaco || abrindo) return;
  await veu(true);
  pano?.fechar(); atual = null; $('#mini').hidden = true; $('#tela-tour').hidden = true; document.body.classList.remove('em-tour');
  salvoLazer = salvo; focoLazer = origemFoco; // a volta ao mapa devolve o mesmo zoom e posição
  telaLazer.hidden = false; telaAmb.inert = false; document.body.classList.add('em-lazer');
  await abrirAmbiente(p.espaco, planta.querySelector(`.lz-pino[data-espaco="${p.espaco}"]`)); // abre a foto e tira o véu
});
$('#lazer-mapa').addEventListener('click', lazerParaMapa);
$('#amb-planta').addEventListener('click', ambParaPlanta);
$('#amb-mapa').addEventListener('click', lazerParaMapa);
$('#amb-outro').addEventListener('click', outroAngulo);
$('#amb-360').addEventListener('click', async (e) => {
  if (!amb?.visita) return;
  $('#tour-voltar').textContent = '← Voltar à foto'; telaAmb.inert = true;
  await abrirVisita(e, amb.visita);
  if ($('#tela-tour').hidden) { telaAmb.inert = false; $('#tour-voltar').textContent = '← Voltar ao mapa'; } // não abriu
});
$('#amb-ant').addEventListener('click', () => irEspaco(-1));
$('#amb-prox').addEventListener('click', () => irEspaco(1));
{ // deslizar na foto (celular): em pé, percorre a foto; na beirada, ou deitado, troca de espaço
  let x0 = null, y0 = 0, de = 0, sobra = 0;
  const f = $('.amb-fotos'), foto = () => fotos[frente];
  f.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; const i = foto(), est = getComputedStyle(i);
    sobra = est.objectFit === 'cover' ? Math.max(0, i.naturalWidth * i.clientHeight / i.naturalHeight - i.clientWidth) : 0; if (!sobra) return;
    de = parseFloat(est.objectPosition); i.style.animation = 'none'; i.style.objectPosition = `${de}% 50%`;
  }, { passive: true });
  f.addEventListener('touchmove', (e) => { if (x0 !== null && sobra) foto().style.objectPosition = `${Math.min(100, Math.max(0, de - (e.touches[0].clientX - x0) / sobra * 100))}% 50%`; }, { passive: true });
  f.addEventListener('touchend', (e) => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (sobra && (dx < 0 ? de < 97 : de > 3)) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) irEspaco(dx < 0 ? 1 : -1);
  });
}
addEventListener('keydown', (e) => {
  if (!$('#tela-tour').hidden) return; // a visita 360° trata as próprias teclas
  if (!telaAmb.hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); irEspaco(e.key === 'ArrowRight' ? 1 : -1); return; }
  if (e.key !== 'Escape') return;
  if (!telaAmb.hidden) ambParaPlanta(); else if (!telaLazer.hidden) lazerParaMapa();
});

// Testes no console: window.verano.info()
window.verano = { mapa, vivo: () => vivo?.estado(), info: () => pano?.info(), atual: () => atual?.id ?? null, ponto: () => atual?.id ?? null,
  lazer: () => ({ planta: !telaLazer.hidden, ambiente: telaAmb.hidden ? null : amb?.id, angulo, img: fotos[frente].currentSrc }) };
abrirEndereco();
