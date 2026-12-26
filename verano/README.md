# Verano: prévia digital

- `site/`: o site. Abra com `python3 -m http.server 8124` dentro da pasta.
- `testes/`: conferências automáticas em navegador (Playwright). Antes, salve o `three.module.min.js` 0.170 (pacote `three`) como `testes/three.js` e deixe o site aberto na porta 8124. Principais:
  - `fluxo.js pc|cel a|b`: caminho completo do cliente. `filme.js pc|cel`: visita guiada. `umdia.js pc|cel`: "Um dia aqui", da manhã à noite na casa. `rota.js`, `casas.js`, `interior.js`: medidas e passagem.
  - `painel.js`, `tela.js`, `barra.js`, `mapa.js`: botões e mapa no computador, no celular em pé e deitado.
  - `presente.js [cel]`: link com o nome da família abre a casa às escuras e o toque acende.
  - `separar.js [cel|deitado]`: estrela na comparação separa lotes; a mensagem leva todos e o link `#lotes-q3l13-q1l03` abre o mapa com eles marcados.
  - `cor.js [cel]`: cor da casa. `viagem.js`, `viagem-cel.js`: chegada pela portaria (com casa, o dia termina no caminho).
  - `familia.js [cel]`: nome da família na casa e no link. `som.js`: volume do som ambiente. `ida360.js [cel]`: 3D para foto 360° e volta.
  - `falha.js 0|1|2`, `lento.js`, `peso2.js`: internet ruim, aparelho lento e peso da cena.
  - `w.js`, `voo.js`, `folha.py`: tiram fotos das cenas e juntam numa folha para olhar.
- `satelite/`: levantamento por satélite (`index.html`) e os scripts usados. Os dados brutos não estão aqui: vêm de INPE, Copernicus e OpenStreetMap.
- `prompt-chatgpt/`: pedido de segunda opinião e as imagens anexas.

As cenas 3D são ilustrativas: alturas, móveis, árvores, luzes e trajeto do carro não vêm de projeto executivo.
