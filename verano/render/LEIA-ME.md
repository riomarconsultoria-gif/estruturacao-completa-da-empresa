# Fotos do Verano

A cena do site vira foto aqui. Tudo é gratuito e roda na nuvem; o aparelho de quem visita só mostra a imagem pronta.

1. `python baixa.py ph` baixa texturas, plantas e céus.
2. `node exporta.js q3-l11-sobrado l11` despeja a cena do site (precisa do site na porta 8124 e de `verano/testes/three.js`).
3. `VISTAS="x,y,z x,y,z" python monta.py l11 l11.blend dia ph` monta a cena no Blender (`pip install bpy`).
4. `bash fotos.sh <pasta> sala jantar suite quintal chao chao-pe suite-pe capa-pc capa-pe` tira as fotos e o recorte da água, com a luz de cada ponto. Para uma prova rápida, chame `fotografa.py` com tamanho menor e `CORTE=x0,x1,y0,y1`.
5. `python vistas.py . ../site/assets/vistas` junta os dois e grava as imagens do site.

`texturas.py` e `carro.py` preparam os materiais e o carro do 3D ao vivo (`site/assets/material`).

Mudou a casa, o lote ou a posição das câmeras em `src/casa.js` ou `src/vivo.js`? As fotos precisam ser refeitas e as posições de `src/revelar.js`, conferidas.

## De onde vem cada material

| Origem | O que usamos | Licença |
|---|---|---|
| [Poly Haven](https://polyhaven.com/license), texturas | bark_brown_02, castle_wall_slates, clean_asphalt, concrete_wall_008, laminate_floor_02, large_floor_tiles_02, leafy_grass, oak_wood_planks, painted_plaster_wall, plank_flooring_04, rough_linen, wool_boucle | CC0: uso comercial livre, sem crédito obrigatório |
| Poly Haven, plantas (as folhas de jacaranda_tree e searsia_lucida também estão no 3D ao vivo) | jacaranda_tree, tree_small_02, grass_bermuda_01, searsia_lucida, pachira_aquatica_01 | CC0 |
| Poly Haven, céus | kloofendal_48d_partly_cloudy_puresky, kloppenheim_06_puresky, evening_road_01_puresky | CC0 |
| [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), de Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH | carro, simplificado e sem os logotipos | CC BY 4.0: uso comercial livre **com crédito**, que está em "O que é ilustrativo", no site |

As árvores das fotos são modelos parecidos (o ipê é um jacarandá recolorido), não espécies confirmadas para o condomínio.
