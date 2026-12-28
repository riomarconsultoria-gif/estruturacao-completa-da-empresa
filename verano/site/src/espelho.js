// Reflexo de verdade na piscina: a casa, as árvores e o céu são desenhados de baixo para cima, como se a câmera estivesse do outro lado da água.
// Em um terço do tamanho, só com a piscina à vista e só quando a câmera mexe; o resto do tempo a água reaproveita a última imagem.
import * as THREE from 'three';

export const CAMADA = 2; /** Lidos pela água (casa.js). tem: 0 = a água reflete só o céu. */ export const ESPELHO = { espelho: { value: null }, espelhoM: { value: new THREE.Matrix4() }, tem: { value: 0 } };
export function criarEspelho(R) {
  const alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(), tam = new THREE.Vector2(), antes = new THREE.Matrix4().makeScale(0, 0, 0), tela = new THREE.Matrix4(), funil = new THREE.Frustum(), p = new THREE.Vector3(), plano = new THREE.Plane(), corte = new THREE.Vector4(), q = new THREE.Vector4(), UV = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let n = 0, luzDe = 0;
  /** agua: a malha da piscina. partes: o que aparece no reflexo. hora: número que muda quando a luz muda. */
  return function refletir(cena, olho, agua, partes, hora) {
    ESPELHO.tem.value = 0; if (!agua) return; const y = agua.getWorldPosition(p).y + (agua.geometry.boundingBox ?? (agua.geometry.computeBoundingBox(), agua.geometry.boundingBox)).max.y;
    if (olho.position.y < y + .05 || olho.position.distanceTo(p) > 55 || !funil.setFromProjectionMatrix(tela.multiplyMatrices(olho.projectionMatrix, olho.matrixWorldInverse)).intersectsObject(agua)) return;
    ESPELHO.tem.value = 1; if ((antes.equals(olho.matrixWorld) && luzDe === hora) || (n++ % 2 && antes.elements[0])) return; antes.copy(olho.matrixWorld); luzDe = hora;
    R.getDrawingBufferSize(tam); const w = Math.ceil(tam.x / 3), h = Math.ceil(tam.y / 3); if (alvo.width !== w || alvo.height !== h) alvo.setSize(w, h);
    // câmera espelhada no plano da água, com o corte de perto exatamente nele: o que está abaixo não entra
    cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false; cam.matrixWorld.makeScale(1, -1, 1).setPosition(0, 2 * y, 0).multiply(olho.matrixWorld).multiply(tela.makeScale(1, -1, 1)); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.projectionMatrix.copy(olho.projectionMatrix);
    ESPELHO.espelhoM.value.copy(UV).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    plano.setFromNormalAndCoplanarPoint(THREE.Object3D.DEFAULT_UP, p.setY(y + .01)).applyMatrix4(cam.matrixWorldInverse); corte.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant); const e = cam.projectionMatrix.elements;
    q.set((Math.sign(corte.x) + e[8]) / e[0], (Math.sign(corte.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); corte.multiplyScalar(2 / corte.dot(q)); e[2] = corte.x; e[6] = corte.y; e[10] = corte.z + 1; e[14] = corte.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    for (const o of partes) o?.traverse((m) => (m.material?.userData?.bacia ? m.layers.disable(CAMADA) : m.layers.enable(CAMADA))); cam.layers.set(CAMADA);
    const era = R.getRenderTarget(), auto = cena.matrixWorldAutoUpdate; R.setRenderTarget(alvo); R.render(cena, cam); R.setRenderTarget(era); cena.matrixWorldAutoUpdate = auto; ESPELHO.espelho.value = alvo.texture;
  };
}
