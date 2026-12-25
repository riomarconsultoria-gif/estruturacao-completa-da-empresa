# lote.sh saida "nome lote passos..." ... : roda até 4 capturas ao mesmo tempo e junta numa folha
f=$1; shift; i=0; l=""; for a in "$@"; do set -- $a; PORTA=8124 LIMPO=${LIMPO-1} timeout 90 node w.js "$@" & done; wait
