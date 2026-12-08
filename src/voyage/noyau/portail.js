// Portails : un monde vu à travers une porte du monde précédent.
// La caméra du monde suivant est la caméra courante transportée du repère de
// la porte vers le repère d'entrée du monde suivant :
//   camB = sortie · porte⁻¹ · camA
// La surface de la porte affiche ce rendu en coordonnées écran : ce qu'on voit
// « derrière » a donc la vraie perspective, comme par une fenêtre.
import * as THREE from 'three'

const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _s = new THREE.Vector3()

export function cameraDeSortie(camA, porte, sortie, camB) {
  porte.updateMatrixWorld(); sortie.updateMatrixWorld(); camA.updateMatrixWorld()
  _inv.copy(porte.matrixWorld).invert()
  _m.copy(sortie.matrixWorld).multiply(_inv).multiply(camA.matrixWorld)
  _m.decompose(camB.position, camB.quaternion, _s)
  camB.scale.set(1, 1, 1)
  camB.projectionMatrix.copy(camA.projectionMatrix)
  camB.projectionMatrixInverse.copy(camA.projectionMatrixInverse)
  if (camB.isPerspectiveCamera && camA.isPerspectiveCamera) {
    camB.fov = camA.fov; camB.aspect = camA.aspect; camB.near = camA.near; camB.far = camA.far
  }
  camB.updateMatrixWorld(true)
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3()

// Vrai si le segment avant → apres traverse le plan de la porte de son côté +z
// (devant) vers son côté −z (derrière), à l'intérieur du cadre.
export function aFranchi(avant, apres, porte, demiLargeur, demiHauteur) {
  porte.updateMatrixWorld()
  _inv.copy(porte.matrixWorld).invert()
  _a.copy(avant).applyMatrix4(_inv); _b.copy(apres).applyMatrix4(_inv)
  if (!(_a.z >= 0 && _b.z < 0)) return false
  const f = _a.z / (_a.z - _b.z)
  const x = _a.x + (_b.x - _a.x) * f, y = _a.y + (_b.y - _a.y) * f
  return Math.abs(x) <= demiLargeur && Math.abs(y) <= demiHauteur
}

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
const FRAG = /* glsl */`
uniform sampler2D tMonde; uniform vec2 res; uniform float temps; uniform float approche; uniform vec3 accent;
varying vec2 vUv;
void main(){
  vec2 c = vUv - .5;
  vec2 uv = gl_FragCoord.xy / res;
  float r = length(c);
  uv += c * sin(r * 34. - temps * 2.6) * .006 * (1. - approche);
  vec3 col = texture2D(tMonde, uv).rgb;
  float d = max(abs(c.x) / .5, abs(c.y) / .5);
  float cadre = smoothstep(.955, .975, d);
  float pouls = .6 + .4 * sin(temps * 2.2);
  col = mix(col, accent, cadre * (.65 + .35 * pouls) * (1. - approche * .6));
  gl_FragColor = vec4(col, 1.);
}`

// La caméra est passée de l'autre côté de la porte — ou si près de son plan que
// le plan proche la coupe déjà : on montre alors le monde suivant.
const _local = new THREE.Vector3()
export function estPassee(porte, position, near, approche) {
  if (approche <= 0) return false
  porte.updateMatrixWorld()
  return porte.worldToLocal(_local.copy(position)).z < near * 1.5
}

export function creerMateriauPorte({ accent }) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      tMonde: { value: null },
      res: { value: new THREE.Vector2(1, 1) },
      temps: { value: 0 },
      approche: { value: 0 },
      accent: { value: new THREE.Color(accent) },
    },
    side: THREE.DoubleSide,
  })
}
