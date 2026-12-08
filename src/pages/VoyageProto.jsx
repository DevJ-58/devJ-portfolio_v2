// PROTOTYPE JETABLE — /voyage-proto
// Deux lieux (le web, le design) et le passage de l'un à l'autre, en boucle.
// Une seule toile WebGL : chaque lieu est rendu dans une texture, puis un shader
// plein écran les fond l'un dans l'autre (encre qui gagne depuis le centre).
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import utiliserTheme from '@/store/utiliserTheme'

const ECRANS = ['axis-portfolio', 'techpulse', 'zikmuci', 'klb-restaurant', 'technovore', 'action-verite', 'habitia', 'devpeek', 'garo', 'sige', 'lmdz', 'team-innovation'].map((n) => `/asset/projets/${n}.webp`)
const AFFICHES = ['/asset/zikmu.jpg', '/asset/terasse.jpg', '/asset/santeAI.jpg', '/asset/devjlog.png']

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const lisse = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }

// Chronologie (progression continue, bouclée sur LONGUEUR)
// 0 → 1 : le web · 1 → 1.5 : passage · 1.5 → 2.5 : le design · 2.5 → 3 : passage retour
const LONGUEUR = 3

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tA; uniform sampler2D tB;
uniform float t; uniform float temps; uniform float aspect; uniform vec3 accent;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * bruit(p); p *= 2.03; a *= .5; } return v; }
void main(){
  vec2 c = (vUv - .5) * vec2(aspect, 1.);
  float n = fbm(c * 2.6 + temps * .06);
  float d = length(c) * .85 + (n - .5) * .55;          // champ : centre d'abord, bords déchirés
  float front = t * 1.5 - .3;                          // le front d'encre avance
  float m = 1. - smoothstep(front - .03, front + .03, d);     // 1 = lieu B
  vec2 dir = normalize(c + 1e-4);
  // A est aspiré vers l'extérieur, B arrive d'un léger zoom
  vec2 uvA = vUv + dir * t * .18 * (1. - m) / vec2(aspect, 1.) * .5;
  vec2 uvB = (vUv - .5) * mix(1.18, 1., smoothstep(0., 1., t)) + .5;
  vec3 a = texture2D(tA, uvA).rgb;
  vec3 b = texture2D(tB, uvB).rgb;
  vec3 col = mix(a, b, m);
  float bord = (1. - smoothstep(0., .022, abs(d - front))) * step(.001, t) * step(t, .999);
  col = mix(col, accent, bord * .9);
  gl_FragColor = vec4(col, 1.);
}`
const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

export default function VoyageProto() {
  const toileRef = useRef(null)
  const [p, setP] = useState(0)
  const { theme, getThemeEffectif } = utiliserTheme()
  const eff = getThemeEffectif ? getThemeEffectif() : theme
  const accent = eff?.accentVif || '#22c55e'

  useEffect(() => {
    const toile = toileRef.current
    const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    const loader = new THREE.TextureLoader()
    const charger = (url) => { const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
    const souris = new THREE.Vector2()

    // ── Lieu 1 : le web — salle d'écrans, nuit
    const web = new THREE.Scene(); web.background = new THREE.Color('#04070f'); web.fog = new THREE.Fog('#04070f', 7, 22)
    const camWeb = new THREE.PerspectiveCamera(55, 1, .1, 100)
    const mur = new THREE.Group(); web.add(mur)
    const R = 8, COL = 20, RANGS = 4, LT = (2 * Math.PI * R / COL) * .9, HT = LT / 1.6
    const geo = new THREE.PlaneGeometry(LT, HT)
    const texE = ECRANS.map(charger)
    const tuiles = []
    for (let c = 0; c < COL; c++) for (let r = 0; r < RANGS; r++) {
      const a = (c / COL) * Math.PI * 2, y = .6 + r * (HT + .15)
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texE[(c * 3 + r * 5) % texE.length], side: THREE.DoubleSide }))
      m.position.set(Math.sin(a) * R, y, -Math.cos(a) * R); m.lookAt(0, y, 0)
      m.userData.base = m.position.clone(); m.userData.pop = 0
      mur.add(m); tuiles.push(m)
    }
    const sol = new THREE.Mesh(new THREE.CircleGeometry(8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(.22) }))
    sol.rotation.x = -Math.PI / 2; web.add(sol)
    const anneau = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.53, 128), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .5 }))
    anneau.rotation.x = -Math.PI / 2; anneau.position.y = .01; web.add(anneau)

    // ── Lieu 2 : le design — galerie d'affiches suspendues, papier clair
    const design = new THREE.Scene(); design.background = new THREE.Color('#ece7de'); design.fog = new THREE.Fog('#ece7de', 6, 30)
    const camDesign = new THREE.PerspectiveCamera(50, 1, .1, 100)
    const texA = AFFICHES.map(charger)
    const affiches = []
    const fil = new THREE.LineBasicMaterial({ color: '#1b1b1b', transparent: true, opacity: .35 })
    for (let i = 0; i < 16; i++) {
      const tex = texA[i % texA.length]
      const g = new THREE.Group()
      const cote = i % 2 ? 1 : -1
      g.position.set(cote * (1.5 + (i * 0.37) % 1.4), 2.1 + ((i * 0.53) % 1) * .9, -3 - i * 2.4)
      const larg = 1.5 + ((i * .71) % 1) * .7
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * 1.35), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }))
      const ombre = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * 1.35), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .12 }))
      ombre.position.set(.08, -.1, -.06)
      const gf = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, larg * .675, 0), new THREE.Vector3(0, 9, 0)])
      g.add(ombre, m, new THREE.Line(gf, fil))
      g.rotation.y = -cote * .35
      g.userData = { cote, phase: i * 1.7, pop: 0, mesh: m }
      design.add(g); affiches.push(g)
    }
    const solD = new THREE.Mesh(new THREE.PlaneGeometry(60, 120), new THREE.MeshBasicMaterial({ color: '#e2dcd1' }))
    solD.rotation.x = -Math.PI / 2; solD.position.z = -30; design.add(solD)

    // ── Passage : deux cibles + quad plein écran
    const rtA = new THREE.WebGLRenderTarget(1, 1, { samples: 4 }), rtB = new THREE.WebGLRenderTarget(1, 1, { samples: 4 })
    rtA.texture.colorSpace = rtB.texture.colorSpace = THREE.SRGBColorSpace
    const passage = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tA: { value: rtA.texture }, tB: { value: rtB.texture }, t: { value: 0 }, temps: { value: 0 }, aspect: { value: 1 }, accent: { value: new THREE.Color(accent) } } })
    const ecran = new THREE.Scene(); const camO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    ecran.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), passage))

    const taille = () => {
      const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio()
      renderer.setSize(w, h, false)
      ;[camWeb, camDesign].forEach((c) => { c.aspect = w / h; c.updateProjectionMatrix() })
      rtA.setSize(w * pr, h * pr); rtB.setSize(w * pr, h * pr)
      passage.uniforms.aspect.value = w / h
    }
    taille(); addEventListener('resize', taille)

    // ── Entrées : la molette fait avancer le voyage (avec inertie), sans fin
    const S = { cible: 0, pos: 0 }
    const molette = (e) => { e.preventDefault(); S.cible += e.deltaY * .00045 }
    let ty = null
    const tdeb = (e) => { ty = e.touches[0].clientY }
    const tbouge = (e) => { if (ty == null) return; S.cible += (ty - e.touches[0].clientY) * .0016; ty = e.touches[0].clientY }
    const bouge = (e) => souris.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
    addEventListener('wheel', molette, { passive: false })
    addEventListener('touchstart', tdeb); addEventListener('touchmove', tbouge)
    addEventListener('pointermove', bouge)
    const rayon = new THREE.Raycaster()

    const poserWeb = (k, t) => {
      camWeb.position.set(souris.x * .3, 1.75 + souris.y * .12, 4.2 - k * 1.2)
      camWeb.lookAt(souris.x * .8, 1.9 + souris.y * .3, -8)
      mur.rotation.y = k * 1.4 + t * .02
      rayon.setFromCamera(souris, camWeb)
      const vise = rayon.intersectObjects(tuiles)[0]?.object
      tuiles.forEach((m) => { m.userData.pop += ((m === vise ? 1 : 0) - m.userData.pop) * .12; m.position.copy(m.userData.base).multiplyScalar(1 - m.userData.pop * .08); m.scale.setScalar(1 + m.userData.pop * .16) })
    }
    const poserDesign = (k, t) => {
      const z = 2 - k * 34
      camDesign.position.set(Math.sin(k * 6) * .35 + souris.x * .4, 2.4 + souris.y * .15, z)
      camDesign.lookAt(Math.sin(k * 6 + .5) * .3 + souris.x * 1.2, 2.5 + souris.y * .4, z - 8)
      rayon.setFromCamera(souris, camDesign)
      const vise = rayon.intersectObjects(affiches.map((g) => g.userData.mesh))[0]?.object
      affiches.forEach((g) => {
        const u = g.userData
        u.pop += ((u.mesh === vise ? 1 : 0) - u.pop) * .1
        g.rotation.y = -u.cote * .35 * (1 - u.pop) + Math.sin(t * .7 + u.phase) * .05
        g.rotation.z = Math.sin(t * .5 + u.phase) * .015
        g.scale.setScalar(1 + u.pop * .12)
      })
    }

    let raf = 0, dernierP = -1
    const boucle = (now) => {
      raf = requestAnimationFrame(boucle)
      const t = now / 1000
      S.pos += (S.cible - S.pos) * .07
      const q = ((S.pos % LONGUEUR) + LONGUEUR) % LONGUEUR
      const arr = Math.round(q * 100) / 100
      if (arr !== dernierP) { dernierP = arr; setP(arr) }
      passage.uniforms.temps.value = t
      // segments
      let a, b, m
      const kWeb = (x) => x, kDes = (x) => x
      if (q < 1) { poserWeb(kWeb(q), t); a = [web, camWeb]; b = null; m = 0 }
      else if (q < 1.5) { poserWeb(1 + (q - 1) * .6, t); poserDesign(0, t); a = [web, camWeb]; b = [design, camDesign]; m = lisse((q - 1) / .5) }
      else if (q < 2.5) { poserDesign(kDes(q - 1.5), t); a = [design, camDesign]; b = null; m = 0 }
      else { poserDesign(1 + (q - 2.5) * .3, t); poserWeb(0, t); a = [design, camDesign]; b = [web, camWeb]; m = lisse((q - 2.5) / .5) }
      renderer.setRenderTarget(rtA); renderer.render(a[0], a[1])
      if (b) { renderer.setRenderTarget(rtB); renderer.render(b[0], b[1]) }
      renderer.setRenderTarget(null)
      passage.uniforms.t.value = m
      renderer.render(ecran, camO)
    }
    raf = requestAnimationFrame(boucle)
    return () => {
      cancelAnimationFrame(raf); removeEventListener('resize', taille); removeEventListener('wheel', molette)
      removeEventListener('touchstart', tdeb); removeEventListener('touchmove', tbouge); removeEventListener('pointermove', bouge)
      renderer.dispose()
    }
  }, [accent])

  // Typographie : une phrase par lieu, grande, rare
  const o = (a, b, c, d) => Math.min(clamp01((p - a) / (b - a)), 1 - clamp01((p - c) / (d - c)))
  const webO = Math.max(o(-1, 0, .55, .85), o(2.9, 3, 9, 10))
  const desO = o(1.45, 1.7, 2.1, 2.4)
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#04070f', fontFamily: 'Fraunces, Georgia, serif' }}>
      <canvas ref={toileRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      <div style={{ position: 'absolute', left: 'clamp(20px,5vw,72px)', bottom: 'clamp(28px,9vh,96px)', color: '#f2f0ec', opacity: webO, transform: `translateY(${(1 - webO) * 30}px)`, pointerEvents: 'none' }}>
        <p style={{ margin: 0, font: '400 .72rem/1 "Space Mono", monospace', letterSpacing: '.22em', textTransform: 'uppercase', color: accent }}>01 — Le web</p>
        <h1 style={{ margin: '14px 0 0', font: '400 clamp(3rem,9vw,8.5rem)/.9 Fraunces, Georgia, serif', letterSpacing: '-.03em' }}>Je <em>construis.</em></h1>
      </div>
      <div style={{ position: 'absolute', right: 'clamp(20px,5vw,72px)', bottom: 'clamp(28px,9vh,96px)', textAlign: 'right', color: '#141414', opacity: desO, transform: `translateY(${(1 - desO) * 30}px)`, pointerEvents: 'none' }}>
        <p style={{ margin: 0, font: '400 .72rem/1 "Space Mono", monospace', letterSpacing: '.22em', textTransform: 'uppercase' }}>02 — Le design</p>
        <h1 style={{ margin: '14px 0 0', font: '400 clamp(3rem,9vw,8.5rem)/.9 Fraunces, Georgia, serif', letterSpacing: '-.03em' }}>Je <em>compose.</em></h1>
      </div>
      <p style={{ position: 'absolute', left: '50%', top: 22, transform: 'translateX(-50%)', margin: 0, font: '400 .64rem/1 "Space Mono", monospace', letterSpacing: '.2em', textTransform: 'uppercase', color: p > 1.25 && p < 2.75 ? '#141414' : '#f2f0ec', opacity: .6 }}>Prototype · défilez</p>
    </div>
  )
}
