// Passe finale : grain de film permanent (rien n'est jamais figé), aberration
// de couleur qui monte avec la vitesse, et un choc bref à chaque passage de porte.
import * as THREE from 'three'

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
export const FRAG_FINAL = /* glsl */`
uniform sampler2D tScene; uniform float temps; uniform float choc; uniform float vitesse;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 c = vUv - .5;
  float force = clamp(abs(vitesse) * .25, 0., .35) + choc;
  vec2 dir = c * (.003 + force * .03);
  vec3 col;
  col.r = texture2D(tScene, vUv + dir).r;
  col.g = texture2D(tScene, vUv).g;
  col.b = texture2D(tScene, vUv - dir).b;
  col += (h(vUv * 900. + fract(temps * 7.3)) - .5) * .05;
  col += choc * .1;
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`

export function creerPostTraitement(renderer) {
  const materiau = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG_FINAL, depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: null }, temps: { value: 0 }, choc: { value: 0 }, vitesse: { value: 0 } },
  })
  const scene = new THREE.Scene()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), materiau); quad.frustumCulled = false
  scene.add(quad)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  return {
    rendre(texture, { temps, choc, vitesse }) {
      const u = materiau.uniforms
      u.tScene.value = texture; u.temps.value = temps; u.choc.value = choc; u.vitesse.value = vitesse
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
    },
    liberer() { quad.geometry.dispose(); materiau.dispose() },
  }
}
