# CASA=terrea bash fotos.sh <pasta com terrea.blend> <nomes...> : calcula as fotos da casa no lote 11 em <pasta>/terrea, uma por vez (cada uma usa ~7 GB de memória). Clube e portaria: CASA=lazer bash fotos.sh <pasta com lazer.blend> clube portaria salao fogo playground poliesportiva quadras padel areia
# Capas: precisam de capa.blend na pasta. LARG e AMOSTRAS menores servem para prova rápida.
# Interior: branco em 5900 K, senão o lado de fora azula (campo vira lago e terra vira asfalto); VIDRO baixo tira o reflexo das lâmpadas; no salão é 0, porque a fita de luz do teto riscava a árvore lá fora.
set -o pipefail; P=$1; shift; R=$(cd "$(dirname "$0")" && pwd); PY=${PY:-python}; S1=.6935,.6444,.3222; S2=.5054,.6409,-.5778; S3=.7983,.4261,.4254
case ${CASA:=sobrado} in # quintal, jantar, sala, suíte e suíte em pé: as mesmas posições de site/src/revelar.js
  sobrado) Q=-14.5095,1.95,11.9786 J=-19.7095,1.95,26.4786 L=-19.6095,1.95,31.7786 Y=-22.8895,5.21,26.1786 YP=-23.4095,5.21,31.3786;;
  terrea) Q=-14.5095,1.95,12.9786 J=-18.9095,1.95,22.5786 L=-18.7095,1.95,32.2786 Y=-22.8595,1.96,27.6286 YP=-24.1095,1.96,23.4786;;
  chale) Q=-14.5095,1.95,13.9786 J=-19.8095,1.96,26.5786 L=-20.3095,1.95,33.2786 Y=-20.6095,4.85,26.9286 YP=;;
  concreto) Q=-14.5095,1.95,12.9786 J=-19.8095,1.96,26.5786 L=-20.1095,1.95,30.9786 Y=-22.3895,5.25,27.3786 YP=-22.7595,5.25,31.3786;;
  alto) Q=;; # vista do condomínio inteiro: alto (tela deitada) e alto-pe (celular em pé)
esac
D=$P/$CASA; mkdir -p $D
f() { m $1 $2 && PANO=1 POS=$2 ROT=0,0 SOLDE=$3 EXPO=$4 LUZ=$5 BRANCO=$6 VIDRO=$7 $PY $R/fotografa.py $P/$CASA.blend $D/p-$1.png ${LARG:-$8} $((${LARG:-$8} / 2)) ${AMOSTRAS:-$9} 2>&1 | grep -iE "Trace|Error|Saved"; }
l() { f $1 $2 $S3 .8 .4 "" 1.25 5120 16; } # lazer ao ar livre
m() { [ -s "$D/m-$1.png" ] || MASCARA=1 PANO=1 POS=$2 ROT=0,0 $PY $R/fotografa.py $P/$CASA.blend $D/m-$1.png 2560 1280 6 2>&1 | grep -iE "Trace|Error|Saved"; }
a() { PANO=1 POS=$2 ROT=0,0 CORTE=$3 SOLDE=.7917,.4472,.4161 EXPO=.45 BRUMA=$4,1700,cfd9e2 LUZ=.8 VIDRO=1.25 $PY $R/fotografa.py $P/$CASA.blend $D/p-$1.png ${LARG:-10800} $((${LARG:-10800} / 2)) ${AMOSTRAS:-16} 2>&1 | grep -iE "Trace|Error|Saved"; } # só o pedaço do 360° que a tela alcança, com mais pontos: 3840 x 2160
capa() { ROT=0,0 CEU=kloppenheim_06_puresky GIRO=36 LUZ=2.4 EXPO=.55 BRANCO=7700 SOL=2.5,9,ffa860 POS=$2 FOV=$3 SHIFT=$4 $PY $R/fotografa.py $P/capa.blend $P/$1.png $5 $6 64 2>&1 | grep -iE "Trace|Error|Saved"; }
for k in "$@"; do case $k in
  sala) f sala $L $S1 1.1 .5 5900 .15 5120 20;; jantar) f jantar $J $S2 .95 .5 5900 .15 5120 20;; quintal) f quintal $Q $S2 .85 .45 "" 1.25 5120 16;;
  suite) f suite $Y $S1 1.5 .6 5900 .15 5120 20;; suite-pe) f suite-pe $YP $S1 1.5 .6 5900 .15 4096 20;;
  chao) f chao -20.8095,1.65,49.1786 $S1 .8 .4 "" 1.25 5120 16;; chao-pe) f chao-pe -20.8095,1.65,52.1786 $S1 .8 .4 "" 1.25 4096 16;;
  clube) l clube -96.5381,1.65,-2.669;; portaria) BRUMA=120,2600,cfd9e2 l portaria -97.2619,1.65,71.6119;;
  salao) f salao -103.9571,1.77,25.1976 $S3 1.1 .5 5900 0 5120 20;; fogo) l fogo -94.0048,1.65,3.3024;; playground) l playground -102.9619,1.65,-1.1309;; poliesportiva) l poliesportiva -100.3381,1.65,-10.3595;;
  quadras) l quadras -103.4143,1.65,-39.2214;; padel) l padel -88.9833,1.65,-71.069;; areia) l areia -86.0429,1.65,-29.8118;;
  alto) a alto 0,79.916,173.8815 .32222,.67778,.18889,.58889 260;; alto-pe) LARG=${LARG:-14400} a alto-pe -276.242,291.863,0 .61667,.88333,.05556,.4 480;;
  capa-pc) capa capa-final -59.6,1.65,49.8 57 -.01 1920 1080;; capa-pe) capa capa-pe-final -61,1.65,50.4 86 -.04 960 1560;;
esac || exit 1; done
