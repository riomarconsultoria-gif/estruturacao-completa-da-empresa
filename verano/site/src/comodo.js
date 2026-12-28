// Reflexo do cômodo (parallax-corrected reflections): o cômodo onde a pessoa está é retratado em volta, uma face por quadro, e o que brilha lá dentro (piso, vidro, metal, laca) reflete
// as paredes, as janelas e as lâmpadas de verdade, no lugar certo, em vez do céu de fora. Vale até a pessoa entrar em outro cômodo, mudar a hora ou trocar a casa.
import * as THREE from 'three';

const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
const U = { quarto: { value: nada }, quartoDe: { value: new THREE.Vector3() }, quartoAte: { value: new THREE.Vector3() }, quartoMeio: { value: new THREE.Vector3() }, quartoVale: { value: 0 } };
/** Para o onBeforeCompile dos materiais da casa. Precisa de ondeCasa (do mundo para o sistema da casa) já declarada em 's'. */
export function refletirComodo(s) {
  Object.assign(s.uniforms, U);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D quarto; uniform vec3 quartoDe, quartoAte, quartoMeio; uniform float quartoVale;').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  float noQuarto = 0.;
  #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
  if (quartoVale > 0. && material.roughness < .6) { vec3 pM = (vec4(-vViewPosition, 0.) * viewMatrix).xyz + cameraPosition, rM = normalize((vec4(reflect(-geometryViewDir, normal), 0.) * viewMatrix).xyz), rC = mat3(ondeCasa) * rM + 1e-4, pC = (ondeCasa * vec4(pM, 1.)).xyz + rC * .12, folga = min(pC - quartoDe, quartoAte - pC);
    noQuarto = quartoVale * smoothstep(.6, .5, material.roughness) * smoothstep(0., .1, min(folga.x, min(folga.y * .25, folga.z))); vec3 alem = (mix(quartoDe, quartoAte, step(0., rC)) - pC) / rC;
    if (noQuarto > 0.) radiance = mix(radiance, textureCubeUV(quarto, normalize(pM + rM * (min(alem.x, min(alem.y, alem.z)) + .12) - quartoMeio), material.roughness).rgb, noQuarto); }
  #endif`);
}

export function criarComodo(R, pm) {
  const alvo = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), olhos = new THREE.CubeCamera(.05, 400, alvo), raio = new THREE.Raycaster(), P = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(); let feito = null, chave = null, face = 0, retrato = null;
  /** Paredes, piso e forro em volta de um ponto, no sistema da casa: a maior distância entre três alturas, para o móvel ou o telhado inclinado não passar por parede. */
  const medir = (grupo, pe, chao) => { const alcance = (x, y, z, alturas, a = pe) => Math.max(...alturas.map((h) => { raio.set(P.set(a.x, chao + h, a.z), D.set(x, y, z).applyQuaternion(Q)); raio.far = 9; return raio.intersectObject(grupo, true)[0]?.distance ?? 9; })); grupo.getWorldQuaternion(Q);
    const h = [1.1, 1.75, 2.35], [e, d, f, t] = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, z]) => alcance(x, 0, z, h)), meio = D.set((d - e) / 2, 0, (t - f) / 2).applyQuaternion(Q).add(pe).clone(), alto = 1.7 + Math.min(3, Math.max(alcance(0, 1, 0, [1.7]), alcance(0, 1, 0, [1.7], meio))), aqui = grupo.worldToLocal(P.set(pe.x, chao, pe.z)).clone(); return new THREE.Box3(new THREE.Vector3(aqui.x - e, aqui.y, aqui.z - f), new THREE.Vector3(aqui.x + d, aqui.y + alto, aqui.z + t)); };
  return {
    /** nova: o que identifica o retrato (casa, cômodo, hora), ou nada fora de um cômodo pronto; o último continua valendo até haver outro. */
    quadro(dt, cena, casa, nova, pe, chao) {
      const v = U.quartoVale; if (!nova || feito === nova) { if (feito === nova) v.value = Math.min(1, v.value + dt / .6); return; }
      if (v.value > 0) { v.value = Math.max(0, v.value - dt / .3); return; } // apaga o anterior antes de retratar: senão ele entraria no novo
      if (chave !== nova) { chave = nova; face = 0; const b = medir(casa.grupo, pe, chao); b.getCenter(P).setY(b.min.y + 1.5); casa.grupo.localToWorld(P); U.quartoMeio.value.copy(P); U.quartoDe.value.copy(b.min); U.quartoAte.value.copy(b.max); U.quartoDe.value.x /= casa.esc; U.quartoAte.value.x /= casa.esc; olhos.position.copy(P); if (olhos.coordinateSystem !== R.coordinateSystem) { olhos.coordinateSystem = R.coordinateSystem; olhos.updateCoordinateSystem(); } olhos.updateMatrixWorld(true); }
      const era = R.getRenderTarget(); if (face < 6) { R.setRenderTarget(alvo, face); R.render(cena, olhos.children[face++]); }
      else { retrato?.dispose(); retrato = pm.fromCubemap(alvo.texture); U.quarto.value = retrato.texture; feito = nova; } R.setRenderTarget(era);
    },
    /** A casa saiu de cena. */ esquecer() { feito = chave = null; U.quartoVale.value = 0; }, u: U };
}
