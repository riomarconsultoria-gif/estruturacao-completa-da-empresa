# bash maquina.sh <pasta de trabalho> <casa ou lazer> <fotos...> : numa máquina limpa, baixa o que falta, monta a cena, calcula as fotos e envia cada uma pronta para o ramo fotos/<casa>
# RAMO=lazer-a envia para fotos/lazer-a: várias máquinas dividem as fotos da mesma cena. Sem nome de foto, só prepara e monta.
# Pode ser interrompido: rodando de novo, pula o que já ficou pronto. Precisa de uns 10 GB de memória e 15 GB de disco.
set -eo pipefail; R=$(cd "$(dirname "$0")" && pwd); V=$(dirname "$R"); mkdir -p "$1"; T=$(cd "$1" && pwd); C=$2; shift 2; cd "$T"; PY=$T/venv/bin/python; diz() { echo "$(date +%T) $*"; }
confere() { echo "$1  $2" | sha256sum -c --quiet; }
case $C in # as três vistas de perto: quintal, jantar e sala de fotos.sh
  sobrado) W="-14.5095,1.95,11.9786 -19.7095,1.95,26.4786 -19.6095,1.95,31.7786" H="#q3-l11-$C";; terrea) W="-14.5095,1.95,12.9786 -18.9095,1.95,22.5786 -18.7095,1.95,32.2786" H="#q3-l11-$C";;
  chale) W="-14.5095,1.95,13.9786 -19.8095,1.96,26.5786 -20.3095,1.95,33.2786" H="#q3-l11-$C";; concreto) W="-14.5095,1.95,12.9786 -19.8095,1.96,26.5786 -20.1095,1.95,30.9786" H="#q3-l11-$C";;
  lazer) W="-97.2619,1.65,71.6119 -103.4143,1.65,-39.2214 -88.9833,1.65,-71.069 -86.0429,1.65,-29.8118" H="#clube";; alto) W= H="#condominio";; *) echo "casa desconhecida: $C"; exit 1;; esac
[ -e ok-py ] || { python3 -m venv venv; $PY -m pip install -q bpy==5.3.1 numpy pillow; $PY -c 'import bpy'; touch ok-py; diz blender; }
[ -s "$V/testes/three.js" ] || { curl -sSfL https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js -o three.js; confere 08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7 three.js; cp three.js "$V/testes/three.js"; }
[ -s carro/CarConcept.glb ] || { mkdir -p carro; curl -sSfL https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb -o carro/x; confere c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b carro/x; mv carro/x carro/CarConcept.glb; }
[ ok-ph -nt "$R/baixa.py" ] || { $PY "$R/baixa.py" ph | tee baixa.log; ! grep -q FALHA baixa.log; touch ok-ph; diz materiais; }
[ -e $C.pronta ] || {
  curl -sf -o /dev/null http://localhost:8124/ || { (cd "$V/site" && exec python3 -m http.server 8124 >/dev/null 2>&1) & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 2; }
  node "$R/exporta.js" "$H" "$T/cena-$C"; diz exportada
  VISTAS="$W" $PY "$R/monta.py" "$T/cena-$C" "$T/$C.blend" dia "$T/ph" > $C.log 2>&1 || { tail -5 $C.log; exit 1; }; touch $C.pronta; diz montada; }
for k in "$@"; do
  [ -e $C/$k.enviada ] && continue; [ -s $C/p-$k.png ] || CASA=$C PY=$PY bash "$R/fotos.sh" "$T" $k; [ -s $C/p-$k.png ] || { diz "FALHOU $k"; exit 1; }; diz calculada $k
  rm -rf uma; mkdir uma; cp $C/?-$k.png uma/; $PY "$R/vistas.py" uma "$V/site/assets/vistas/$C"
  cd "$V"; git add "site/assets/vistas/$C"; git commit -qm "Verano: foto $k de $C"; for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/fotos/${RAMO:-$C} && break; sleep $((i * 5)); done; cd "$T"; touch $C/$k.enviada; diz enviada $k
done; diz TUDO-PRONTO $C
