# Fotos do Verano

A cena do site vira foto aqui. Tudo é gratuito e roda na nuvem; o aparelho de quem visita só mostra a imagem pronta.

1. `python baixa.py ph` baixa texturas, plantas e céus.
2. `node exporta.js '#q3-l11-terrea' terrea` despeja a cena do site (precisa do site na porta 8124 e de `verano/testes/three.js`). O `#` é obrigatório.
3. `VISTAS="x,y,z x,y,z" python monta.py terrea terrea.blend dia ph` monta a cena no Blender (`pip install bpy`). Em `VISTAS` vão o quintal, o jantar e a sala de `fotos.sh`: é onde a grama e a cerca ganham detalhe.
4. `CASA=terrea bash fotos.sh <pasta> sala jantar suite quintal chao chao-pe suite-pe` tira as fotos e o recorte da água, com a luz de cada ponto. Prova rápida: `LARG=2400 AMOSTRAS=12` na frente.
5. `python vistas.py <pasta>/terrea ../site/assets/vistas/terrea` junta os dois e grava as imagens do site.

Clube e portaria cabem numa cena só: `node exporta.js '#clube' lazer`, `VISTAS=-97.2619,1.65,71.6119 python monta.py lazer lazer.blend dia ph` e `CASA=lazer bash fotos.sh <pasta> clube portaria`. Pasta nova de fotos só aparece no site depois de entrar em `PRONTAS`, em `src/revelar.js`.

Vista do alto: `node exporta.js '#condominio' alto`, `python monta.py alto alto.blend dia ph` e `CASA=alto bash fotos.sh <pasta> alto alto-pe` (uma foto para tela deitada, outra para o celular em pé; 6 e 11 minutos com 4 núcleos). `BRUMA=começo,alcance,cor` em `fotografa.py` põe o ar da distância. A câmera é fixa: posição em `MIRANTE` e pedaço da imagem em `VISTAS.alto`, em `src/revelar.js`; mudou um, refaça a foto. A foto só vale com a câmera parada, e o celular deitado fica no 3D. Teste: `node vistas.js pc|cel alto`.

Para dividir o trabalho entre várias máquinas, `bash maquina.sh <pasta> <casa> <fotos…>` faz os cinco passos numa máquina limpa e manda cada foto pronta para o ramo `fotos/<casa>`.
`RAMO=lazer-a` na frente troca o ramo, para duas máquinas não disputarem o mesmo. Cada máquina precisa de uns 10 GB de memória: uma foto por vez em cada uma.

Os outros sete lugares do lazer saem da mesma cena do clube: `bash maquina.sh <pasta> lazer salao fogo playground poliesportiva quadras padel areia` (uns 11 minutos por foto com 4 núcleos). As quatro posições de `VISTAS` do lazer em `maquina.sh` põem planta de verdade perto de cada câmera. Cuidados que já custaram refazer foto:

- **Planta dentro da quadra:** `fora_da_quadra`, em `monta.py`, afasta as moitas pelo tamanho de cada uma. Mudou o jardim ou a medida de uma quadra (`QUADRAS`)? Olhe a foto no nível do piso.
- **Canteiro invadindo a mureta:** `rente`, em `site/src/predios.js`, para a curva do canteiro no limite da quadra.
- **Linha de jogo com sombra embaixo:** a altura das linhas em `quadra` é rente ao piso de cada quadra; subir, elas flutuam.

Em volta da portaria, `monta.py` cria o que o site só desenha liso, no mesmo lugar e na mesma medida:

- **Rua de terra:** `relevo_rua` dá a altura de cada ponto (sulcos dos pneus, buracos rasos), `leito` faz a malha e `terra_de_perto` põe o solo fotografado. A vista do alto continua com a versão simples, `terra`.
- **Pasto, cascalho e palmeiras:** o capim, o cascalho e a mata do fundo só aparecem quando a câmera está a menos de 12 m da rua de terra; `palmeira` monta a copa folíolo por folíolo.
- **Guia da portaria:** a terra escorre por cima dela em `relevo_rua`, só naquele trecho. Se a guia mudar de lugar em `site/src/rua.js`, mude junto o `68.46`.
- **Árvores:** `reparte` divide as árvores verdes e a mata entre três modelos, com sorteio próprio, para não mudar os canteiros. No jardim (`retas`) a de tronco deitado não entra. `formas` dá três portes ao mesmo ipê; os dois colados ao clube ficam na forma original, senão o galho entra no telhado. A palmeira azulada em frente ao Espaço Festas sai de `palmeira(…, azul=True)`, folha por folha em `leque`.

`texturas.py` e `carro.py` preparam os materiais e o carro do 3D ao vivo (`site/assets/material`). Mais dois preparos do 3D ao vivo:

- **Árvores** (`site/assets/arvore`): `python arvore.py malha <jacaranda_tree.blend> jacaranda_tree_LOD1 <pasta>/jacaranda` faz a árvore de perto; `python arvore.py vistas … <pasta>/jac` fotografa as 64 vistas da árvore de longe (2 minutos); `python fronde.py <texturas do modelo> ../site/assets/arvore/fronde.webp <pasta>/jac` recorta as folhas e grava as imagens.
- **Luz do céu dentro das casas** (`site/assets/luz`): `node luz.js <pasta>` despeja as quatro casas e `python luz.py <pasta>/<casa>.tri ../site/assets/luz/<casa>.webp 512` calcula quanta luz chega em cada ponto (`pip install embreex`). Mudou parede, vidro ou telhado em `src/casa.js`? Refaça.

Mudou a casa, o lote ou a posição das câmeras em `src/casa.js` ou `src/vivo.js`? As fotos precisam ser refeitas e as posições de `src/revelar.js`, conferidas.

## De onde vem cada material

| Origem | O que usamos | Licença |
|---|---|---|
| [Poly Haven](https://polyhaven.com/license), texturas | asphalt_02, bark_brown_02, castle_wall_slates, clean_asphalt, concrete_wall_008, laminate_floor_02, large_floor_tiles_02, leafy_grass, oak_veneer_05, oak_wood_planks, painted_plaster_wall, plank_flooring_04, red_laterite_soil_stones, rough_linen, walnut_veneer_02, wool_boucle | CC0: uso comercial livre, sem crédito obrigatório |
| Poly Haven, plantas (as folhas de jacaranda_tree e searsia_lucida também estão no 3D ao vivo) | jacaranda_tree, island_tree_01, island_tree_02, tree_small_02, grass_bermuda_01, grass_medium_01, searsia_lucida, pachira_aquatica_01, calathea_orbifolia_01, fern_02, shrub_04 | CC0 |
| Poly Haven, céus | kloofendal_48d_partly_cloudy_puresky, kloppenheim_06_puresky, evening_road_01_puresky | CC0 |
| [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), de Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH | carro, simplificado e sem os logotipos | CC BY 4.0: uso comercial livre **com crédito**, que está em "O que é ilustrativo", no site |

As árvores das fotos são modelos parecidos (o ipê é um jacarandá recolorido), não espécies confirmadas para o condomínio.

## Técnicas de realismo do montador (aprovadas em 28/12/2026)

- **Superfícies com uso** (`desgaste` em `monta.py`): chuva escorrida e respingo na parede de fora, pó no que é deitado, brilho gasto no piso, véu no vidro. Sem trinca nem remendo: o condomínio é novo.
- **Relevo com volume** (`volume=` em `foto` e `com_desenho`, malha dividida por `fina`): lareira de pedra, junta da calçada e casca do canteiro.
- **Tecido simulado** (`capa` e `estofa`): assento, encosto, almofada e cama viram capas cheias, na mesma medida do site; cortina franzida.
- **Espalhado no chão** (`cai`): folhas, flores de ipê e pedrinhas na sarjeta; altura da grama irregular.
- **Céu físico** (`fotografa.py`, quando há `SOLDE` e não há `CEU`): sol na altura exata da hora do site; do céu fotografado ficam só as nuvens.

Exporte de novo (`exporta.js`) sempre que os nomes das árvores do site mudarem: cena antiga perde as árvores sem dar erro.

## Técnicas do 3D ao vivo (aprovadas em 28/12/2026)
- **6, foto projetada** (`site/src/revelar.js`, `imagem.js`): com a foto cheia na tela, o aparelho guarda até onde ela enxerga em volta (mapa de fundura); quando a câmera anda, a foto continua colada nas paredes e nos móveis até a do próximo ponto entrar. Onde ela não enxerga, aparece o 3D. Teste: `testes/cola.js`.
- **7, luz pré-calculada** (`luz.py`): um ponto a cada 27 cm (antes, 55 cm).
- **8, reflexo do cômodo** (`site/src/comodo.js`): vidro, piso e metal refletem o cômodo no lugar certo. Vale para superfícies com brilho; as foscas ficam de fora para não pesar. Teste: `testes/comodo.js`.
- **9, gramado e asfalto sem repetição** (hex-tiling, `site/src/vivo.js`) e **10, ar à distância e sombra de nuvem** (`site/src/superficie.js`). Teste: `testes/alto.js`.
- Peso: `testes/quadro.js <versão A> <versão B> <lugar>` compara o tempo por quadro de duas versões do site.
