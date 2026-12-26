import { montarRuas, pinoDoLote } from './percurso.js';

// Configuração central do Verano: textos, mapa, lotes, panorama e avisos.
// Coordenadas do mapa em pixels da imagem assets/mapa/setorizacao.jpg (2578 × 1659),
// recorte da setorização do book mobile p.33 (mesmo desenho do book desktop p.39).
// Divisas detectadas na própria imagem (tools/linhas-lotes.py); ver docs/referencias.md.

const FONTE_LOTE = 'Contorno: setorização do book (mobile p.33 / desktop p.39). Área, testada e vias: implantação V2 do site oficial.';

// Retângulo [x0,y0]-[x1,y1]; canto arredondado opcional ('tl','tr','bl','br') onde a quadra faz curva.
function ret(x0, y0, x1, y1, canto, r = 30) {
  const arco = (cx, cy, a0) => Array.from({ length: 7 }, (_, i) => {
    const a = (a0 + i * 15) * Math.PI / 180;
    return [Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))];
  });
  const p = [];
  canto === 'tl' ? p.push(...arco(x0 + r, y0 + r, 180)) : p.push([x0, y0]);
  canto === 'tr' ? p.push(...arco(x1 - r, y0 + r, 270)) : p.push([x1, y0]);
  canto === 'br' ? p.push(...arco(x1 - r, y1 - r, 0)) : p.push([x1, y1]);
  canto === 'bl' ? p.push(...arco(x0 + r, y1 - r, 90)) : p.push([x0, y1]);
  return p;
}

// Divisas (px). Quadra 1: lotes 2 a 7 (não há lote 1 desenhado em nenhuma fonte).
const Q1x = [376, 613, 877, 1109, 1373, 1607, 1891], Q1y = [5, 385];
const Q3x = { topo: [517, 866, 1076, 1280, 1484, 1694, 2011], base: [517, 744, 954, 1164, 1374, 1584, 1794, 2011] }, Q3y = [514, 897, 1278];
const Q2x = [2140, 2552], Q2y = [5, 255, 455, 653, 996, 1195, 1410];

const CERRADO = 'Rua Alto do Cerrado', VERANEIO = 'Rua Alto do Veraneio', PARQUE = 'Rua Alto do Parque', TERRAS = 'Rua Terras Altas';

// [lote, área m², testada m, via, lateral indicada m | null]
const dadosQ1 = [[2, 714, 21, CERRADO, 34], [3, 816, 24, CERRADO, null], [4, 714, 21, CERRADO, null], [5, 816, 24, CERRADO, null], [6, 714, 21, CERRADO, null], [7, 814.43, 22.23, CERRADO, 34]];
const dadosQ3topo = [[1, 1018.43, 28.23, `${CERRADO}, esquina com ${TERRAS}`, 34], [2, 646, 19, CERRADO, null], [3, 629, 18.5, CERRADO, null], [4, 629, 18.5, CERRADO, null], [5, 646, 19, CERRADO, null], [6, 950.5, 26.23, `${CERRADO}, esquina com ${PARQUE}`, 34]];
const dadosQ3base = [[13, 644.43, 19, `${VERANEIO}, esquina com ${TERRAS}`, 34], [12, 646, 19, VERANEIO, null], [11, 646, 19, VERANEIO, null], [10, 646, 19, VERANEIO, null], [9, 646, 19, VERANEIO, null], [8, 646, 19, VERANEIO, null], [7, 644.5, 17.23, `${VERANEIO}, esquina com ${PARQUE}`, 34]];
const dadosQ2 = [[1, 828, 23, PARQUE, 36], [2, 648, 18, PARQUE, null], [3, 648, 18, PARQUE, null], [4, 1116, 31, PARQUE, null], [5, 648, 18, PARQUE, null], [6, 720, 20, PARQUE, 36]];

// Status por lote. Em 25/12/2026 a RIOMAR informou que todos estão disponíveis; anote aqui só os que mudarem: { 'Q3-L12': 'Reservado', … }.
const STATUS = {};

const lote = (quadra, [n, area, testada, via, lateral], poly) => {
  const id = `Q${quadra}-L${String(n).padStart(2, '0')}`;
  return { id, quadra, lote: n, area, testada, via, lateral, status: STATUS[id] ?? 'Disponível', poly, fonte: FONTE_LOTE };
};

const lotes = [
  ...dadosQ1.map((d, i) => lote(1, d, ret(Q1x[i], Q1y[0], Q1x[i + 1], Q1y[1]))),
  ...dadosQ2.map((d, i) => lote(2, d, ret(Q2x[0], Q2y[i], Q2x[1], Q2y[i + 1]))),
  ...dadosQ3topo.map((d, i) => lote(3, d, ret(Q3x.topo[i], Q3y[0], Q3x.topo[i + 1], Q3y[1], i === 0 ? 'tl' : i === 5 ? 'tr' : null))),
  ...dadosQ3base.map((d, i) => lote(3, d, ret(Q3x.base[i], Q3y[1], Q3x.base[i + 1], Q3y[2], i === 0 ? 'bl' : i === 6 ? 'br' : null))),
];

const AVISO_RUA = 'Panorama ilustrativo · posição aproximada na implantação · topografia a confirmar';
const AVISO_LZ = 'Visita ilustrativa gerada a partir das perspectivas do projeto';

// Lotes com imagem pronta E aprovada (panoramas/lote-<id>-4k.jpg). Só estes têm visita; entrar aqui já cria o botão, o ponto no mapa e as passagens.
export const LOTES_PRONTOS = ['Q3-L12'];

// Pontos de rua que não são lote. Vizinhos e direções saem de src/percurso.js.
const VISTA_RUA = { yawInicial: 0, pitchInicial: -4, hfovInicial: 105, aviso: AVISO_RUA };
const ruas = montarRuas(lotes, LOTES_PRONTOS, {
  dentro: {
    id: 'portaria-dentro', nome: 'Portaria · lado de dentro', curto: 'Portaria (dentro)',
    arquivos: { padrao: 'panoramas/portaria-dentro-4k.jpg' }, // imagem da RIOMAR (16/12/2026): lado de dentro do portão
    pos: [217, 1300], norte: 180, // praça interna; centro = o portão, olhando para fora (sul)
    vizinhos: ['portaria'], ...VISTA_RUA, pitchInicial: 0,
  },
  cerrado: {
    id: 'alto-cerrado', nome: 'Rua Alto do Cerrado', curto: 'Rua Alto do Cerrado',
    arquivos: { padrao: 'panoramas/alto-cerrado-4k.jpg' },
    pos: [1242, 451], norte: 90, ...VISTA_RUA, // centro = a rua seguindo para leste, rumo ao retorno
  },
  retorno: {
    id: 'retorno-alto-parque', nome: 'Retorno da Rua Alto do Parque', curto: 'Retorno Alto do Parque',
    arquivos: { padrao: 'panoramas/retorno-alto-parque-4k.jpg' },
    pos: [2027, 147], norte: 180, ...VISTA_RUA, // centro = o retorno e a saída, rumo sul
  },
}, VISTA_RUA);
const pinosRuas = ruas.filter((p) => p.id !== 'portaria-dentro').map((p) => ({ ponto: p.id, pos: p.lote ? pinoDoLote(p) : p.pos }));

export const CONFIG = {
  projeto: {
    nome: 'Verano',
    local: 'Parque dos Poderes · Campo Grande, MS',
    aviso: 'Prévia digital · visualização do projeto',
    credito: 'Prévia RIOMAR',
    avisoImagens: 'Imagens ilustrativas, baseadas no material comercial. Medidas conforme a implantação divulgada.',
  },

  mapa: {
    imagem: 'assets/mapa/setorizacao.jpg',
    largura: 2578, altura: 1659,
    zoomMax: 6,
    quadras: [ // selos de quadra, como no book
      { n: 1, pos: [898, 362] }, { n: 2, pos: [2196, 655] }, { n: 3, pos: [1265, 905] },
    ],
    vias: [ // nomes conforme implantação V2 do site oficial
      { nome: CERRADO, pos: [760, 452], rot: 0 },
      { nome: VERANEIO, pos: [1200, 1335], rot: 0 },
      { nome: TERRAS, pos: [452, 900], rot: -90 },
      { nome: PARQUE, pos: [2078, 900], rot: -90 },
    ],
    areas: [ // contexto, sem panorama
      {
        id: 'social-club', nome: 'Social Club', poly: ret(12, 5, 380, 1300),
        itens: ['Administração', 'Estacionamento de visitantes', 'Praça central', 'Espaço festas', 'Banheiros', 'Academia',
          'Lounge fire pit', 'Playground', 'Open Grill', 'Quadra poliesportiva', 'Quadra de areia', 'Ducha',
          'Quadra de saibro para tênis', 'Quadra de padel'],
        fonte: 'Legenda da implantação: book desktop p.38, mobile p.33 e site oficial.',
      },
    ],
    portaria: { pos: [217, 1368], ponto: 'portaria' }, // cobertura da portaria na setorização
    // Pontos 360° clicáveis no mapa (abrem a visita direto naquele ponto). Ruas: posição da câmera. Lazer: número do espaço
    // na planta levado ao mapa (planta = recorte x 0–420, y 0–1420 do mapa girado 90°: x = 3 + 0,81·py, y = 1309 − 0,813·px,
    // com px, py na planta a 1600 px; conferido nas quadras de tênis e de basquete). No celular só aparecem os das ruas.
    pontos360: [
      { ponto: 'lz-festas', pos: [135, 1098] }, { ponto: 'lz-academia', pos: [115, 912] },
      { ponto: 'lz-firepit', pos: [281, 839] }, { ponto: 'lz-playground', pos: [135, 791] },
      ...pinosRuas,
    ],
  },

  lotes,

  // Pontos de observação 360°. yaw/pitch iniciais em graus (0 = centro da imagem equirretangular).
  // pos: câmera em px do mapa (mesmo sistema dos lotes). norte: yaw em que o panorama olha para o norte do mapa.
  // Os hotspots são calculados da posição dos vizinhos no mapa (direção e distância), não digitados à mão.
  escalaMapa: 19 / (954 - 744), // m por px: testada do lote 12 da quadra 3 (19 m) sobre a largura dele no mapa
  alturaCamera: 1.6,
  // Explorar o lazer: planta do Social Club e perspectivas do book.
  // Nomes e posições: implantação do book desktop p.38 (= mobile p.33). Ângulos: book desktop p.21–36, extraídos do
  // book mobile (mesmas imagens em resolução maior, sem margens nem textos). pos = centro do número na planta, em %.
  lazer: {
    area: 'social-club',
    pino: [200, 470], // pino “Explorar o lazer” no mapa principal, sobre as quadras (o lado da portaria tem os pontos 360°)
    pinoCelular: [205, 690], // celular (mapa girado): sobre o próprio clube, entre o zoom e o pino da portaria, sem tapar rua nem lote
    planta: { arquivo: 'lazer/planta.jpg', largura: 3200, altura: 1008, // mobile p.33 a 288 dpi, x 240–1040 pt, y 253–505 pt
      fonte: 'Implantação dos terrenos: book desktop p.38 (mobile p.33).' },
    aviso: 'Perspectiva ilustrativa do projeto',
    espacos: [
      { id: 'espaco-festas', n: 8, visita: 'lz-festas', nome: 'Espaço Festas', pos: [16.19, 32.34], angulos: [
        { img: 'festas-1', alt: 'Estar e salão com mesas, painéis de madeira e vista para o jardim', fonte: 'desktop p.22' },
        { img: 'festas-3', alt: 'Cozinha integrada com ilha e mesa de jantar', fonte: 'desktop p.23' },
        { img: 'festas-4', alt: 'Balcão de apoio com banquetas e parede de madeira', fonte: 'desktop p.24' },
      ] },
      { id: 'academia', n: 10, visita: 'lz-academia', nome: 'Academia', pos: [30.48, 27.46], angulos: [
        { img: 'academia-1', alt: 'Salão de musculação com forro de madeira e fachada envidraçada', fonte: 'desktop p.32' },
        { img: 'academia-2', alt: 'Equipamentos de musculação voltados para o jardim', fonte: 'desktop p.34' },
        { img: 'academia-3', alt: 'Esteiras diante da fachada de vidro e da vegetação', fonte: 'desktop p.33' },
      ] },
      { id: 'lounge-fire-pit', n: 11, visita: 'lz-firepit', nome: 'Lounge Fire Pit', pos: [36.11, 68.21], angulos: [
        { img: 'firepit-1', alt: 'Pergolado de madeira sobre o fire pit, cercado por jardim', fonte: 'desktop p.26' },
      ] },
      { id: 'playground', n: 12, nome: 'Playground', pos: [39.81, 32.34], visita: 'lz-playground', angulos: [
        { img: 'playground-1', alt: 'Playground com balanço, escorregador e piso emborrachado sob as árvores', fonte: 'desktop p.35' },
        { img: 'playground-2', alt: 'Caminho do jardim com o playground ao fundo, ao lado do Social Club', fonte: 'desktop p.36' },
      ] },
      { id: 'quadra-poliesportiva', n: 14, nome: 'Quadra poliesportiva', pos: [55.41, 30.79], angulos: [
        { img: 'quadra-poli-1', alt: 'Quadra poliesportiva com tabela de basquete, gol e iluminação', fonte: 'desktop p.31' },
      ] },
      { id: 'quadra-areia', n: 15, nome: 'Quadra de areia', pos: [69.25, 73.29], angulos: [
        { img: 'quadra-areia-1', alt: 'Quadra de areia com rede e alambrado', fonte: 'desktop p.30' },
      ] },
      { id: 'quadra-tenis', n: 17, nome: 'Quadra de saibro para tênis', pos: [81.98, 31.59], angulos: [
        { img: 'quadra-tenis-1', alt: 'Quadra de tênis de saibro com rede e arquibancada ao fundo', fonte: 'desktop p.28' },
      ] },
      { id: 'quadra-padel', n: 18, nome: 'Quadra de padel', pos: [89.66, 73.29], angulos: [
        { img: 'quadra-padel-1', alt: 'Quadra de padel com paredes de vidro e alambrado', fonte: 'desktop p.29' },
      ] },
    ],
  },

  pontos: [
    // Visitas 360° do lazer (16/12/2026): panoramas gerados a partir das perspectivas do book, aprovados pela RIOMAR para a prévia.
    // pos = centro do número na implantação (book mobile p.33, em pt); escala em m/pt pela quadra de tênis (23,77 m ≈ 162 pt).
    // norte = rumo (graus, horário, norte da planta para cima) para onde o centro do panorama olha, lido no conteúdo de cada imagem.
    // Todos ligados entre si: de qualquer um vai-se direto a qualquer outro.
    { id: 'lz-festas', grupo: 'lazer', espaco: 'espaco-festas', nome: 'Espaço Festas', curto: 'Espaço Festas',
      arquivos: { padrao: 'panoramas/festas-4k.jpg' }, // panoramas de IA (2000 × 1000) ampliados para 4096 × 2048 com Real-ESRGAN x2 (up/scripts/ampliar.py)
      pos: [369.5, 334.5], norte: 90, escala: 0.147, // centro = cozinha e mesas, para o leste
      vizinhos: ['lz-academia', 'lz-playground', 'lz-firepit'], ajuste: { 'lz-academia': [8, -2], 'lz-playground': [-8, 7] },
      yawInicial: 0, pitchInicial: -4, hfovInicial: 105, aviso: AVISO_LZ },
    { id: 'lz-academia', grupo: 'lazer', espaco: 'academia', nome: 'Academia', curto: 'Academia',
      arquivos: { padrao: 'panoramas/academia-4k.jpg' },
      pos: [483.8, 322.2], norte: 90, escala: 0.147, // centro = fachada de vidro para o jardim e o alambrado, para o leste
      vizinhos: ['lz-festas', 'lz-playground', 'lz-firepit'],
      yawInicial: 0, pitchInicial: -4, hfovInicial: 105, aviso: AVISO_LZ },
    { id: 'lz-firepit', grupo: 'lazer', espaco: 'lounge-fire-pit', nome: 'Lounge Fire Pit', curto: 'Fire Pit',
      arquivos: { padrao: 'panoramas/firepit-4k.jpg' },
      pos: [528.9, 424.9], norte: 270, escala: 0.147, // centro = pergolado; o prédio do clube fica à direita (norte)
      vizinhos: ['lz-festas', 'lz-academia', 'lz-playground'], ajuste: { 'lz-festas': [0, -2], 'lz-academia': [0, 9] },
      yawInicial: 0, pitchInicial: -4, hfovInicial: 105, aviso: AVISO_LZ },
    { id: 'lz-playground', grupo: 'lazer', espaco: 'playground', nome: 'Playground', curto: 'Playground',
      arquivos: { padrao: 'panoramas/playground-4k.jpg' },
      pos: [558.7, 334.5], norte: 0, escala: 0.147, // centro = brinquedos; Academia à esquerda (oeste), alambrado da poliesportiva à direita
      vizinhos: ['lz-festas', 'lz-academia', 'lz-firepit'], ajuste: { 'lz-academia': [-8, -2], 'lz-festas': [8, 7] },
      yawInicial: 0, pitchInicial: -4, hfovInicial: 105, aviso: AVISO_LZ }, // aberto (pedido de 16/12/2026: menos zoom)
    // Percurso pelas ruas (16/12/2026): panoramas 360° gerados por IA enviados pela RIOMAR (1774 × 887), que substituem os renders
    // da portaria, da esquina e do lote 12. Posições: mapa "Pontos do tour 360°" da RIOMAR, que coincide com esta implantação
    // (escala 1,861). norte = rumo (graus, horário) para onde o centro do panorama olha, lido no conteúdo de cada imagem.
    // Rota: portaria (fora) → portaria (dentro) → frente do lote 12 → Rua Alto do Cerrado → retorno da Rua Alto do Parque (e de volta).
    {
      id: 'portaria', nome: 'Portaria · lado de fora', curto: 'Portaria (fora)',
      descricao: 'Visita 360° da chegada ao condomínio.',
      arquivos: {
        padrao: 'panoramas/portaria-4k.jpg', // render da rodada 3 (4096 × 2048); abre primeiro em qualquer aparelho
        alta: 'panoramas/portaria-8k.jpg',   // 8192 × 4096 da mesma imagem, só desktop elegível
      },
      pos: [217, 1700], norte: 0, // calçada externa, do outro lado da avenida; centro = a portaria
      vizinhos: ['portaria-dentro'], ajuste: { 'portaria-dentro': [0, 5] }, // no vão do portão, sem cobrir o letreiro
      yawInicial: 0, pitchInicial: 2, hfovInicial: 80, // a portaria está longe: 80° mostra a fachada sem fechar demais
      aviso: 'Visualização do projeto. Materiais e vegetação são aproximados; o lado oposto da rua é ilustrativo.',
    },
    ...ruas,
  ],
};
