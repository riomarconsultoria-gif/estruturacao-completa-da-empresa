# bash fotos.sh <pasta com l11.blend e capa.blend> <nomes...> : calcula as fotos do lote 11 e as capas, uma por vez (cada uma usa ~7 GB de memória)
# Interior: branco em 5900 K, senão o lado de fora azula (campo vira lago e terra vira asfalto); VIDRO baixo tira o reflexo das lâmpadas.
set -o pipefail; P=$1; shift; R=$(cd "$(dirname "$0")" && pwd); PY=${PY:-python}; S1=.6935,.6444,.3222; S2=.5054,.6409,-.5778
f() { PANO=1 POS=$2 ROT=0,0 SOLDE=$3 EXPO=$4 LUZ=$5 BRANCO=$6 VIDRO=$7 $PY $R/fotografa.py $P/l11.blend $P/p-$1.png $8 $(($8 / 2)) $9 2>&1 | grep -iE "Trace|Error|Saved"; }
m() { [ -s "$P/m-$1.png" ] || MASCARA=1 PANO=1 POS=$2 ROT=0,0 $PY $R/fotografa.py $P/l11.blend $P/m-$1.png 2560 1280 6 2>&1 | grep -iE "Trace|Error|Saved"; }
capa() { ROT=0,0 CEU=kloppenheim_06_puresky GIRO=36 LUZ=2.4 EXPO=.55 BRANCO=7700 SOL=2.5,9,ffa860 POS=$2 FOV=$3 SHIFT=$4 $PY $R/fotografa.py $P/capa.blend $P/$1.png $5 $6 64 2>&1 | grep -iE "Trace|Error|Saved"; }
Q=-14.5095,1.95,11.9786; J=-19.7095,1.95,26.4786; L=-19.6095,1.95,31.7786
for k in "$@"; do case $k in
  sala) m sala $L; f sala $L $S1 1.25 .5 5900 .15 5120 20;; jantar) m jantar $J; f jantar $J $S2 1.05 .5 5900 .15 5120 20;; suite) f suite -22.8895,5.21,26.1786 $S1 1.25 .5 5900 .15 5120 20;;
  quintal) m quintal $Q; f quintal $Q $S2 .95 .45 "" 1.25 5120 16;; chao) f chao -20.8095,1.65,49.1786 $S1 .8 .4 "" 1.25 5120 16;;
  chao-pe) f chao-pe -20.8095,1.65,52.1786 $S1 .8 .4 "" 1.25 4096 16;; suite-pe) f suite-pe -23.4095,5.21,31.3786 $S1 1.25 .5 5900 .15 4096 20;;
  capa-pc) capa capa-final -59.6,1.65,49.8 57 -.01 1920 1080;; capa-pe) capa capa-pe-final -61,1.65,50.4 86 -.04 960 1560;;
esac || exit 1; done
