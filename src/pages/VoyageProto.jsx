// PROTOTYPE JETABLE — /voyage-proto (v2 : un monde qui s'ouvre dans l'autre)
// La salle d'écrans (le web) contient une porte : un écran qui montre EN DIRECT
// la galerie d'affiches, avec la bonne perspective. La caméra suit une trajectoire,
// fonce dans la porte, la traverse, et continue dans la galerie.
// Rien n'est figé : les sites défilent dans les écrans, la caméra respire,
// les affiches se balancent, grain de film permanent, choc de couleur au passage.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import utiliserTheme from '@/store/utiliserTheme'

const ECRANS = ['axis-portfolio', 'techpulse', 'zikmuci', 'klb-restaurant', 'technovore', 'action-verite', 'habitia', 'devpeek', 'garo', 'sige', 'lmdz', 'team-innovation'].map((n) => `/asset/projets/${n}.webp`)
const AFFICHES = ['/asset/zikmu.jpg', '/asset/terasse.jpg', '/asset/santeAI.jpg', '/asset/devjlog.png']

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const lisse = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }

// Géométrie du passage : la porte est dans le mur de la salle (monde A),
// la sortie est l'entrée de la galerie (monde B). B = A + DECALAGE.
const PORTE_Z = -7.6, PORTE_Y = 2.0
const DECALAGE = new THREE.Vector3(0, 0.4, 14)

const VERT_ECRAN = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const VERT_MESH = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`

// La surface de la porte : le monde B vu à travers, légèrement liquide, cadre à l'accent
const FRAG_PORTE = /* glsl */`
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
  col = mix(col, accent, cadre * (.65 + .35 * pouls));
  gl_FragColor = vec4(col, 1.);
}`

// Passe finale : grain de film permanent + aberration de couleur selon la vitesse / le choc
const FRAG_FINAL = /* glsl */`
uniform sampler2D tScene; uniform float temps; uniform float choc; uniform float aspect;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 c = vUv - .5;
  vec2 dir = c * (.004 + choc * .035);
  vec3 col;
  col.r = texture2D(tScene, vUv + dir).r;
  col.g = texture2D(tScene, vUv).g;
  col.b = texture2D(tScene, vUv - dir).b;
  col += (h(vUv * 900. + fract(temps * 7.3)) - .5) * .055;
  col += choc * .12;
  gl_FragColor = vec4(col, 1.);
}`

export default function VoyageProto() {
  const toileRef = useRef(null)
  const [s, setS] = useState(0)
  const { theme, getThemeEffectif } = utiliserTheme()
  const eff = getThemeEffectif ? getThemeEffectif() : theme
  const accent = eff?.accentVif || '#22c55e'

  useEffect(() => {
    const toile = toileRef.current
    const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    const loader = new THREE.TextureLoader()
    const charger = (url, rappel) => { const t = loader.load(url, rappel); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
    const souris = new THREE.Vector2(), sourisL = new THREE.Vector2()

    // ── Monde A : la salle d'écrans, de nuit
    const A = new THREE.Scene(); A.background = new THREE.Color('#04070f'); A.fog = new THREE.Fog('#04070f', 6, 20)
    const mur = new THREE.Group(); A.add(mur)
    const R = 8, COL = 20, RANGS = 4, LT = (2 * Math.PI * R / COL) * .9, HT = LT / 1.6
    const geo = new THREE.PlaneGeometry(LT, HT)
    const tuiles = []
    const sources = ECRANS.map((u) => ({ u, img: null }))
    for (let c = 0; c < COL; c++) for (let r = 0; r < RANGS; r++) {
      const a = (c / COL) * Math.PI * 2, y = .6 + r * (HT + .15)
      const src = sources[(c * 3 + r * 5) % sources.length]
      const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
      const tex = charger(src.u, (t) => { // chaque écran fait défiler « son » site, lentement
        const rap = Math.min(1, (t.image.width / t.image.height) / 1.6)
        t.repeat.set(1, rap); t.userData.course = 1 - rap; t.needsUpdate = true
      })
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
      mat.map = tex
      const m = new THREE.Mesh(geo, mat)
      m.position.set(Math.sin(a) * R, y, -Math.cos(a) * R); m.lookAt(0, y, 0)
      m.userData = { base: m.position.clone(), pop: 0, phase: c * 1.3 + r * 2.1, vit: .05 + ((c * 7 + r * 3) % 5) * .012 }
      mur.add(m); tuiles.push(m)
    }
    const sol = new THREE.Mesh(new THREE.CircleGeometry(8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(.2) }))
    sol.rotation.x = -Math.PI / 2; A.add(sol)
    const anneau = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.53, 128), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .45 }))
    anneau.rotation.x = -Math.PI / 2; anneau.position.y = .01; A.add(anneau)

    // la porte
    const rtB = new THREE.WebGLRenderTarget(1, 1, { samples: 4 }); rtB.texture.colorSpace = THREE.SRGBColorSpace
    const matPorte = new THREE.ShaderMaterial({ vertexShader: VERT_MESH, fragmentShader: FRAG_PORTE, uniforms: { tMonde: { value: rtB.texture }, res: { value: new THREE.Vector2(1, 1) }, temps: { value: 0 }, approche: { value: 0 }, accent: { value: new THREE.Color(accent) } } })
    const porte = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.9), matPorte)
    porte.position.set(0, PORTE_Y, PORTE_Z); A.add(porte)

    // ── Monde B : la galerie d'affiches, papier clair
    const B = new THREE.Scene(); B.background = new THREE.Color('#ece7de'); B.fog = new THREE.Fog('#ece7de', 5, 34)
    const texA = AFFICHES.map((u) => charger(u))
    const affiches = []
    const fil = new THREE.LineBasicMaterial({ color: '#1b1b1b', transparent: true, opacity: .35 })
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group()
      const cote = i % 2 ? 1 : -1
      g.position.set(cote * (1.4 + (i * .37) % 1.5), 2.2 + ((i * .53) % 1) * .9, PORTE_Z + DECALAGE.z - 4 - i * 2.6)
      const larg = 1.5 + ((i * .71) % 1) * .8
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * 1.35), new THREE.MeshBasicMaterial({ map: texA[i % texA.length], side: THREE.DoubleSide }))
      const ombre = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * 1.35), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .12 }))
      ombre.position.set(.08, -.1, -.06)
      g.add(ombre, m, new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, larg * .675, 0), new THREE.Vector3(0, 9, 0)]), fil))
      g.userData = { cote, phase: i * 1.7, pop: 0, mesh: m }
      B.add(g); affiches.push(g)
    }
    const solB = new THREE.Mesh(new THREE.PlaneGeometry(60, 140), new THREE.MeshBasicMaterial({ color: '#e0d9cd' }))
    solB.rotation.x = -Math.PI / 2; solB.position.z = -40; B.add(solB)
    // le cadre de sortie, vu de dos dans la galerie : on vient de là
    const cadreB = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.9), new THREE.MeshBasicMaterial({ color: '#04070f' }))
    cadreB.position.set(0, PORTE_Y + DECALAGE.y, PORTE_Z + DECALAGE.z + .02); cadreB.rotation.y = Math.PI; B.add(cadreB)

    // ── Caméras : une seule trajectoire, exprimée dans le repère de A ;
    // une fois la porte franchie, on rend B avec la même caméra décalée.
    const cam = new THREE.PerspectiveCamera(55, 1, .05, 120)
    const camB = cam.clone()
    const rtScene = new THREE.WebGLRenderTarget(1, 1, { samples: 4 }); rtScene.texture.colorSpace = THREE.SRGBColorSpace
    const matFinal = new THREE.ShaderMaterial({ vertexShader: VERT_ECRAN, fragmentShader: FRAG_FINAL, uniforms: { tScene: { value: rtScene.texture }, temps: { value: 0 }, choc: { value: 0 }, aspect: { value: 1 } } })
    const ecran = new THREE.Scene(); ecran.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matFinal))
    const camO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const taille = () => {
      const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio()
      renderer.setSize(w, h, false)
      ;[cam, camB].forEach((c) => { c.aspect = w / h; c.updateProjectionMatrix() })
      rtB.setSize(w * pr, h * pr); rtScene.setSize(w * pr, h * pr)
      matPorte.uniforms.res.value.set(w * pr, h * pr)
      matFinal.uniforms.aspect.value = w / h
    }
    taille(); addEventListener('resize', taille)

    // ── Entrées
    const S = { cible: 0, pos: 0, vitesse: 0 }
    const FIN = 2
    const molette = (e) => { e.preventDefault(); S.cible = Math.min(FIN, Math.max(0, S.cible + e.deltaY * .0005)) }
    let ty = null
    const tdeb = (e) => { ty = e.touches[0].clientY }
    const tbouge = (e) => { if (ty == null) return; S.cible = Math.min(FIN, Math.max(0, S.cible + (ty - e.touches[0].clientY) * .0018)); ty = e.touches[0].clientY }
    const bouge = (e) => souris.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
    addEventListener('wheel', molette, { passive: false })
    addEventListener('touchstart', tdeb); addEventListener('touchmove', tbouge)
    addEventListener('pointermove', bouge)
    const rayon = new THREE.Raycaster()

    // trajectoire (repère A) : s 0→1 = la salle puis la porte ; 1→2 = la galerie
    const regard = new THREE.Vector3(), pos = new THREE.Vector3()
    const trajectoire = (s, t) => {
      const resp = new THREE.Vector3(Math.sin(t * .6) * .06, Math.sin(t * .9) * .05, 0) // la caméra respire
      if (s < 1) {
        const a = lisse(s / .55) // flânerie dans la salle : on tourne la tête, on s'avance
        const b = clamp01((s - .55) / .45) // puis la course vers la porte
        const bb = b * b * (3 - 2 * b)
        const flane = new THREE.Vector3(Math.sin(a * Math.PI) * 1.6, 1.75, 4 - a * 2.5)
        const avant = new THREE.Vector3(0, PORTE_Y, PORTE_Z - .9)
        pos.copy(flane).lerp(avant, bb ** 1.6)
        regard.set(Math.sin(a * Math.PI * 1.2) * -5 * (1 - bb), 2 + (1 - bb) * .2, PORTE_Z - 6)
      } else {
        const u = s - 1
        pos.set(Math.sin(u * 7) * .5, PORTE_Y + Math.sin(u * 4) * .15, PORTE_Z - .9 - u * 46)
        regard.set(Math.sin(u * 7 + .7) * 1.2, PORTE_Y + .2, pos.z - 9)
      }
      pos.add(resp)
      cam.position.set(pos.x + sourisL.x * .35, pos.y + sourisL.y * .15, pos.z)
      cam.lookAt(regard.x + sourisL.x * 1.4, regard.y + sourisL.y * .5, regard.z)
    }

    const mondeP = new THREE.Vector3(), ecart = new THREE.Vector3(), axeY = new THREE.Vector3(0, 1, 0)
    let raf = 0, dernier = -1, tPrec = 0, chocV = 0
    const boucle = (now) => {
      raf = requestAnimationFrame(boucle)
      const t = now / 1000, dt = Math.min(.05, t - tPrec || .016); tPrec = t
      sourisL.lerp(souris, .06)
      const avant = S.pos
      S.pos += (S.cible - S.pos) * .06
      S.vitesse = (S.pos - avant) / dt
      const arr = Math.round(S.pos * 100) / 100
      if (arr !== dernier) { dernier = arr; setS(arr) }

      trajectoire(S.pos, t)
      const dedans = cam.position.z < PORTE_Z // la porte est franchie
      camB.position.copy(cam.position).add(DECALAGE); camB.quaternion.copy(cam.quaternion)

      // vie de la salle : les sites défilent, le mur tourne (et ralentit à l'approche)
      const approche = clamp01((S.pos - .55) / .45)
      mur.rotation.y = t * .03 * (1 - approche) + .2
      rayon.setFromCamera(sourisL, cam)
      const vise = dedans ? null : rayon.intersectObjects(tuiles)[0]?.object
      tuiles.forEach((m) => {
        const u = m.userData, tex = m.material.map
        if (tex.userData.course) tex.offset.y = tex.userData.course * (.5 + .5 * Math.sin(t * u.vit + u.phase))
        u.pop += ((m === vise ? 1 : 0) - u.pop) * .12
        m.position.copy(u.base).multiplyScalar(1 - u.pop * .08); m.scale.setScalar(1 + u.pop * .16)
        // le mur s'ouvre : les écrans proches de la porte s'écartent et reculent
        if (approche > 0) {
          mondeP.copy(m.position).applyAxisAngle(axeY, mur.rotation.y)
          ecart.set(mondeP.x - porte.position.x, mondeP.y - PORTE_Y, 0)
          const d = Math.max(.6, ecart.length())
          const force = approche ** 1.4 * 9 / (d * d) * (mondeP.z < 0 ? 1 : 0)
          ecart.normalize().multiplyScalar(force); ecart.z = -force * .6
          ecart.applyAxisAngle(axeY, -mur.rotation.y)
          m.position.add(ecart)
          m.rotation.z = (u.phase % 2 - 1) * force * .08
        }
        const eteint = 1 - approche * .65 // la salle s'éteint quand on fonce vers la porte
        m.material.color.setScalar(eteint)
      })
      matPorte.uniforms.temps.value = t; matPorte.uniforms.approche.value = approche
      porte.scale.setScalar(1 + approche ** 1.5 * .9)
      // vie de la galerie
      affiches.forEach((g) => {
        const u = g.userData
        g.rotation.y = -u.cote * .35 + Math.sin(t * .6 + u.phase) * .08
        g.rotation.z = Math.sin(t * .45 + u.phase) * .02
        g.position.y += Math.sin(t * .8 + u.phase) * .0008
      })
      if (dedans) {
        rayon.setFromCamera(sourisL, camB)
        const v = rayon.intersectObjects(affiches.map((g) => g.userData.mesh))[0]?.object
        affiches.forEach((g) => { const u = g.userData; u.pop += ((u.mesh === v ? 1 : 0) - u.pop) * .1; g.scale.setScalar(1 + u.pop * .12); g.rotation.y *= 1 - u.pop * .9 })
      }

      // choc au franchissement, aberration selon la vitesse
      const dPorte = Math.abs(cam.position.z - PORTE_Z)
      chocV = Math.max(chocV * .92, Math.max(0, 1 - dPorte / .9) * Math.min(1, Math.abs(S.vitesse) * 2))
      matFinal.uniforms.choc.value = Math.min(1, chocV + Math.min(.35, Math.abs(S.vitesse) * .25))
      matFinal.uniforms.temps.value = t

      if (!dedans) { renderer.setRenderTarget(rtB); renderer.render(B, camB) }
      renderer.setRenderTarget(rtScene)
      renderer.render(dedans ? B : A, dedans ? camB : cam)
      renderer.setRenderTarget(null)
      renderer.render(ecran, camO)
    }
    raf = requestAnimationFrame(boucle)
    return () => {
      cancelAnimationFrame(raf); removeEventListener('resize', taille); removeEventListener('wheel', molette)
      removeEventListener('touchstart', tdeb); removeEventListener('touchmove', tbouge); removeEventListener('pointermove', bouge)
      renderer.dispose()
    }
  }, [accent])

  const o = (a, b, c, d) => Math.min(clamp01((s - a) / (b - a)), 1 - clamp01((s - c) / (d - c)))
  const webO = o(-1, 0, .45, .7)
  const desO = o(1.08, 1.25, 1.75, 1.95)
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#04070f' }}>
      <canvas ref={toileRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      <div style={{ position: 'absolute', left: 'clamp(20px,5vw,72px)', bottom: 'clamp(28px,9vh,96px)', color: '#f2f0ec', opacity: webO, transform: `translateY(${(1 - webO) * 30}px)`, pointerEvents: 'none' }}>
        <p style={{ margin: 0, font: '400 .72rem/1 "Space Mono", monospace', letterSpacing: '.22em', textTransform: 'uppercase', color: accent }}>01 — Le web</p>
        <h1 style={{ margin: '14px 0 0', font: '400 clamp(3rem,9vw,8.5rem)/.9 Fraunces, Georgia, serif', letterSpacing: '-.03em' }}>Je <em>construis.</em></h1>
      </div>
      <div style={{ position: 'absolute', right: 'clamp(20px,5vw,72px)', bottom: 'clamp(28px,9vh,96px)', textAlign: 'right', color: '#141414', opacity: desO, transform: `translateY(${(1 - desO) * 30}px)`, pointerEvents: 'none' }}>
        <p style={{ margin: 0, font: '400 .72rem/1 "Space Mono", monospace', letterSpacing: '.22em', textTransform: 'uppercase' }}>02 — Le design</p>
        <h1 style={{ margin: '14px 0 0', font: '400 clamp(3rem,9vw,8.5rem)/.9 Fraunces, Georgia, serif', letterSpacing: '-.03em' }}>Je <em>compose.</em></h1>
      </div>
      <p style={{ position: 'absolute', left: '50%', top: 22, transform: 'translateX(-50%)', margin: 0, font: '400 .64rem/1 "Space Mono", monospace', letterSpacing: '.2em', textTransform: 'uppercase', color: s > 1 ? '#141414' : '#f2f0ec', opacity: .6 }}>Prototype · défilez</p>
    </div>
  )
}
