// Fonds animés des mondes : un ciel en shader, à l'infini, qui suit la caméra.
// Chaque monde a son motif, toujours discret (le trait est proche du fond) pour
// que les œuvres restent devant : jamais de vide, jamais figé.
//   ecrans : une ville lointaine de fenêtres d'écrans qui s'allument (le web)
//   trame  : une trame de sérigraphie dont les formes dérivent (le design)
//   onde   : une forme d'onde géante, une tête de lecture, une bande perforée (le montage)
//   flux   : des colonnes de cartes de fil d'actualité qui défilent (le contenu)
//   calme  : des lignes de latitude qui descendent lentement, comme une houle (Toi)
import * as THREE from 'three'

export const STYLES_FOND = ['ecrans', 'trame', 'onde', 'flux', 'calme']

const DEFAUTS = {
  sombre: { fond: '#05070d', trait: '#1a2138' },
  clair: { fond: '#eceef3', trait: '#c9cfdc' },
}

const COMMUN = /* glsl */`
uniform float temps; uniform vec3 fond; uniform vec3 trait; uniform vec3 accent; uniform float force;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float boite(vec2 f, vec2 a, vec2 b) { return step(a.x, f.x) * step(f.x, b.x) * step(a.y, f.y) * step(f.y, b.y); }
`

// chaque motif : vec3 motif(float lon /* 0..1 autour */, float lat /* radians */)
const MOTIFS = {
  ecrans: /* glsl */`
vec3 motif(float lon, float lat) {
  vec3 c = fond;
  vec2 g = vec2(lon * 180.0 + temps * 0.35, lat * 60.0);
  vec2 id = floor(g), f = fract(g);
  float hauteur = 0.04 + pow(hash(vec2(floor(id.x / 3.0), 7.0)), 2.0) * 0.42; // immeubles de trois colonnes
  float dedans = step(-0.02, lat) * step(lat, hauteur);
  c = mix(c, trait, dedans * 0.22 * force);
  float r = hash(id);
  float allume = step(0.62, hash(id + floor(temps * 0.22 + r * 9.0)));
  float fenetre = boite(f, vec2(0.2, 0.25), vec2(0.8, 0.75)) * dedans * allume;
  vec3 teinte = mix(trait * 1.9, accent, step(0.94, r));
  c = mix(c, teinte, fenetre * (0.35 + 0.65 * r) * force);
  c = mix(c, trait * 1.6, (1.0 - smoothstep(0.0, 0.003, abs(lat + 0.02))) * 0.6 * force); // horizon
  return c;
}`,
  trame: /* glsl */`
vec3 motif(float lon, float lat) {
  vec2 g = vec2(lon * 150.0, lat * 48.0 + temps * 0.05);
  vec2 f = fract(g) - 0.5;
  float x = lon * 6.2831853, y = lat;
  float n = sin(x * 2.0 + temps * 0.05 + sin(y * 4.0 - temps * 0.03) * 1.8) * sin(y * 6.0 - temps * 0.04 + sin(x * 3.0) * 0.7);
  float rayon = 0.44 * smoothstep(0.15, 0.85, n);
  float point = 1.0 - smoothstep(rayon - 0.05, rayon, length(f));
  return mix(fond, trait, point * force);
}`,
  onde: /* glsl */`
vec3 motif(float lon, float lat) {
  vec3 c = fond;
  float x = lon * 260.0, id = floor(x), f = fract(x);
  float amp = (0.5 + 0.5 * sin(id * 0.21 + temps * 1.1)) * (0.5 + 0.5 * sin(id * 0.047 - temps * 0.5)) * 0.2 + 0.012;
  float barre = boite(vec2(f, abs(lat - 0.1)), vec2(0.3, -1.0), vec2(0.7, amp));
  float lu = step(fract(lon - temps * 0.015), 0.5);
  c = mix(c, mix(trait, mix(trait, accent, 0.45), lu), barre * force);
  float tete = 1.0 - smoothstep(0.0, 0.0012, abs(fract(temps * 0.015) - lon));
  c = mix(c, accent, tete * step(abs(lat - 0.1), 0.3) * force);
  float bande = step(abs(lat - 0.55), 0.07);
  vec2 t = vec2(fract(lon * 140.0 - temps * 0.4), (lat - 0.48) / 0.14);
  float trou = boite(t, vec2(0.3, 0.08), vec2(0.7, 0.22)) + boite(t, vec2(0.3, 0.78), vec2(0.7, 0.92));
  c = mix(c, trait * 1.4, bande * (1.0 - trou) * 0.5 * force);
  return c;
}`,
  flux: /* glsl */`
vec3 flux(float x, float y) {
  float cx = x * 36.0, id = floor(cx), fx = fract(cx);
  float vitesse = 0.12 + hash(vec2(id, 3.0)) * 0.3;
  float yy = (y + temps * vitesse) / 1.9, cid = floor(yy), fy = fract(yy);
  float h = hash(vec2(id, cid));
  float carte = boite(vec2(fx, fy), vec2(0.08, 0.04), vec2(0.92, 0.96)) * step(0.22, h);
  float lignes = boite(vec2(fx, fy), vec2(0.18, 0.12), vec2(0.18 + 0.6 * hash(vec2(cid, id)), 0.16))
               + boite(vec2(fx, fy), vec2(0.18, 0.2), vec2(0.6, 0.23));
  float avatar = 1.0 - smoothstep(0.07, 0.09, length(vec2((fx - 0.24) * 0.53, fy - 0.89)));
  vec3 c = mix(fond, trait, carte * 0.8 * force);
  vec3 encre = trait * mix(1.9, 2.6, step(0.9, h)); // pas de couleur d'accent : des cartes, pas des points
  return mix(c, encre, carte * clamp(lignes + avatar, 0.0, 1.0) * force);
}
vec3 motif(float lon, float lat) { return flux(lon, lat * 5.73); }`,
  calme: /* glsl */`
vec3 motif(float lon, float lat) {
  float w = fract(lat * 5.0 + temps * 0.025);
  float ligne = 1.0 - smoothstep(0.0, 0.025, abs(w - 0.5));
  float meridien = 1.0 - smoothstep(0.0, 0.004, abs(fract(lon * 24.0) - 0.5) / 24.0 * 6.2831853);
  float m = max(ligne * (0.4 + 0.6 * (1.0 - abs(lat) / 1.57)), meridien * 0.35);
  return mix(fond, trait, m * force);
}`,
}

const VERT_CIEL = /* glsl */`
varying vec3 vDir;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vDir = p.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * p;
  gl_Position.z = gl_Position.w * 0.99999; // toujours au fond
}`
const FRAG_CIEL = (style) => COMMUN + MOTIFS[style] + /* glsl */`
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float lon = atan(d.z, d.x) / 6.2831853 + 0.5, lat = asin(clamp(d.y, -1.0, 1.0));
  gl_FragColor = vec4(motif(lon, lat), 1.0);
}`

const VERT_PAROI = /* glsl */`
varying vec2 vUv; varying float vY; varying float vDist;
void main() {
  vUv = uv;
  vec4 p = modelMatrix * vec4(position, 1.0);
  vY = p.y; vDist = distance(p.xyz, cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * p;
}`
const FRAG_PAROI = COMMUN + MOTIFS.flux.replace(/vec3 motif[\s\S]*$/, '') + /* glsl */`
uniform float pasY; uniform vec2 brume;
varying vec2 vUv; varying float vY; varying float vDist;
void main() {
  vec3 c = flux(vUv.x, vY / pasY);
  gl_FragColor = vec4(mix(c, fond, smoothstep(brume.x, brume.y, vDist)), 1.0);
}`

export function creerFond(style, { accent = '#22d3ee', clair = false, couleurs = DEFAUTS, force = 1 } = {}) {
  if (!MOTIFS[style]) throw new Error(`fond : style inconnu « ${style} »`)
  const uniforms = {
    temps: { value: 0 }, force: { value: force },
    fond: { value: new THREE.Color() }, trait: { value: new THREE.Color() }, accent: { value: new THREE.Color(accent) },
  }
  const materiau = new THREE.ShaderMaterial({
    vertexShader: VERT_CIEL, fragmentShader: FRAG_CIEL(style), uniforms,
    side: THREE.BackSide, depthWrite: false, fog: false,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), materiau)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  // le ciel est centré sur la caméra qui le dessine (y compris celle d'un portail)
  mesh.onBeforeRender = (_r, _s, camera) => { mesh.position.copy(camera.position); mesh.updateMatrixWorld() }

  const parois = []
  const appliquerMode = (c) => {
    const k = (c ? couleurs.clair : couleurs.sombre) || DEFAUTS[c ? 'clair' : 'sombre']
    uniforms.fond.value.set(k.fond); uniforms.trait.value.set(k.trait)
  }
  appliquerMode(clair)

  return {
    mesh,
    mettreAJour(t) { uniforms.temps.value = t },
    appliquerMode,
    // le motif « flux » posé sur la paroi d'un cylindre (vue de l'intérieur), avec sa brume
    materiauParoi({ rayon, brume = [6, 26] }) {
      const m = new THREE.ShaderMaterial({
        vertexShader: VERT_PAROI, fragmentShader: FRAG_PAROI, side: THREE.BackSide,
        uniforms: { ...uniforms, pasY: { value: (2 * Math.PI * rayon) / 36 }, brume: { value: new THREE.Vector2(...brume) } },
      })
      parois.push(m)
      return m
    },
    liberer() { mesh.geometry.dispose(); materiau.dispose(); parois.forEach((m) => m.dispose()) },
  }
}
