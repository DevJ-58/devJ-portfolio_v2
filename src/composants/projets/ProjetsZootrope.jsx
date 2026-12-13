import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as THREE from 'three'
import usePortfolioData from '@/hooks/usePortfolioData'
import utiliserTheme from '@/store/utiliserTheme'
import ProjectDetailOverlay from '@/composants/ui/projets3d/ProjectDetailOverlay'
import ProjetsFull from '@/composants/ProjetsFull'
import './zootrope.css'

// /projets « zootrope » : une scène 3D en une seule page, sans long défilement.
// 1. Introduction automatique : plongée dans un tunnel d'écrans (passable).
// 2. Une salle circulaire tapissée d'écrans, une silhouette au centre.
//    La molette (ou le glisser) fait seulement tourner le mur ;
//    le survol met un écran en avant, le clic le sort du mur et ouvre sa fiche.
// Repli sur l'ancienne grille si l'utilisateur réduit les animations ou sans WebGL.

const CATEGORIES = {
  frontend: { label: 'Frontend', color: '#5DCAA5' },
  fullstack: { label: 'Fullstack', color: '#378ADD' },
  ia: { label: 'IA & Data', color: '#D4537E' },
  impact: { label: 'Impact social', color: '#EF9F27' },
}
// La couleur de la scène suit le thème du portfolio (accent vif)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const lisse = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
const entre = (p, a, b) => clamp01((p - a) / (b - a))
// part de l'intro passée dans le tunnel ; au-delà, on bascule dans la salle
const COUPE = 0.56

function webglDispo() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

// Texture de secours : un écran sobre avec le titre du projet
function textureTitre(titre, couleur) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400
  const g = c.getContext('2d')
  g.fillStyle = '#0b0f17'; g.fillRect(0, 0, 640, 400)
  g.fillStyle = couleur; g.fillRect(0, 0, 640, 6)
  g.fillStyle = 'rgba(255,255,255,0.08)'
  for (let i = 0; i < 5; i += 1) g.fillRect(40, 220 + i * 26, 560 - i * 70, 10)
  g.fillStyle = '#f2f0ec'; g.font = 'italic 600 54px Fraunces, Georgia, serif'
  g.fillText(titre.slice(0, 18), 40, 160)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
// Halo radial (sol et portail)
function textureHalo(couleur) {
  const c0 = new THREE.Color(couleur), rgb = `${Math.round(c0.r * 255)},${Math.round(c0.g * 255)},${Math.round(c0.b * 255)}`
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')
  const d = g.createRadialGradient(256, 256, 0, 256, 256, 256)
  d.addColorStop(0, `rgba(${rgb},0.55)`); d.addColorStop(0.5, `rgba(${rgb},0.28)`); d.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = d; g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Zootrope({ projets, accent, accentTexte, clair, basculerMode }) {
  const BLEU = accent
  const navigate = useNavigate()
  const toileRef = useRef(null)
  const etiquetteRef = useRef(null)
  const api = useRef({}) // fonctions exposées par la scène (choisir, fermer, passer l'intro)
  const [phase, setPhase] = useState('intro') // 'intro' puis 'salle'
  const [introP, setIntroP] = useState(0)
  const [survole, setSurvole] = useState(-1)
  const [choisi, setChoisi] = useState(-1)
  const [ficheVisible, setFicheVisible] = useState(false)
  const [indexOuvert, setIndexOuvert] = useState(false)
  const [detail, setDetail] = useState(null)
  const [tactile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches)
  const n = projets.length

  useEffect(() => {
    const toile = toileRef.current
    if (!toile || !n) return
    const mobile = window.innerWidth < 760
    const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200)
    const charges = []
    let nbCharges = 0 // images de projets arrivées (ou en échec) : l'intro attend les écrans
    const aJeter = []

    // ── Textures des projets (secours sobre en attendant l'image)
    const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous')
    const tex = projets.map((p) => {
      const secours = textureTitre(p.titre || 'Projet', CATEGORIES[p.type]?.color || BLEU)
      const entree = { tex: secours, aspect: 1.6 }
      if (p.img) {
        loader.load(p.img, (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          entree.aspect = t.image.width / t.image.height
          entree.tex = t
          charges.forEach((f) => f())
          nbCharges += 1
        }, undefined, () => { nbCharges += 1 })
      }
      aJeter.push(secours)
      return entree
    })
    const materiauEcran = (k) => {
      const m = new THREE.MeshBasicMaterial({ map: tex[k].tex, side: THREE.DoubleSide, toneMapped: false })
      const regler = () => {
        const e = tex[k]
        const t = e.tex.clone(); t.needsUpdate = true
        const r = Math.min(1, e.aspect / 1.6)
        t.repeat.set(1, r); t.offset.set(0, 1 - r)
        if (m.map && m.map !== e.tex) m.map.dispose?.()
        m.map = t; m.needsUpdate = true
      }
      regler(); charges.push(regler)
      return m
    }

    // ── 1. Le tunnel (tambour d'écrans) : l'introduction
    const tunnel = new THREE.Scene()
    tunnel.background = new THREE.Color('#03050a')
    tunnel.fog = new THREE.Fog('#03050a', 6, 30)
    const ANNEAUX = mobile ? 9 : 12, PAR_ANNEAU = mobile ? 10 : 12, RAYON = 2.4, PAS = 1.65
    const anneaux = []
    const geoT = new THREE.PlaneGeometry((2 * Math.PI * RAYON / PAR_ANNEAU) * 0.9, PAS * 0.84)
    let idx = 0
    for (let i = 0; i < ANNEAUX; i += 1) {
      const g = new THREE.Group(); g.position.z = -i * PAS
      for (let j = 0; j < PAR_ANNEAU; j += 1) {
        const a = (j / PAR_ANNEAU) * Math.PI * 2
        const mesh = new THREE.Mesh(geoT, materiauEcran(idx % n)); idx += 1
        mesh.position.set(Math.cos(a) * RAYON, Math.sin(a) * RAYON, 0)
        mesh.lookAt(0, 0, 0); mesh.rotateZ(Math.PI / 2)
        g.add(mesh)
      }
      g.rotation.z = i * 0.35
      tunnel.add(g); anneaux.push(g)
    }
    const halo = textureHalo(BLEU); aJeter.push(halo)
    const portail = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshBasicMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    portail.position.z = -ANNEAUX * PAS - 1.5
    tunnel.add(portail)

    // ── 2. La salle d'écrans
    const salle = new THREE.Scene()
    salle.background = new THREE.Color('#04070f')
    salle.fog = new THREE.Fog('#04070f', 9, 26)
    const mur = new THREE.Group(); salle.add(mur)
    const R = 8.2, COLONNES = mobile ? 16 : 22, RANGS = 4, LT = (2 * Math.PI * R / COLONNES) * 0.9, HT = LT / 1.6
    const geoS = new THREE.PlaneGeometry(LT, HT)
    const ancre = (k) => Math.round((k * COLONNES) / n) % COLONNES
    const projetColonne = new Array(COLONNES).fill(-1)
    for (let k = 0; k < n; k += 1) projetColonne[ancre(k)] = k
    const tuiles = []
    for (let c = 0; c < COLONNES; c += 1) {
      const a = (c / COLONNES) * Math.PI * 2
      for (let r = 0; r < RANGS; r += 1) {
        const k = projetColonne[c] >= 0 && (r === 1 || r === 2) ? projetColonne[c] : (c * 3 + r * 5) % n
        const mesh = new THREE.Mesh(geoS, materiauEcran(k))
        const y = 0.75 + r * (HT + 0.16)
        mesh.position.set(Math.sin(a) * R, y, -Math.cos(a) * R)
        mesh.lookAt(0, y, 0)
        mesh.userData = { k, colonne: c, rang: r, base: mesh.position.clone(), pop: 0, lum: 1 }
        mur.add(mesh); tuiles.push(mesh)
      }
    }
    const sol = new THREE.Mesh(new THREE.CircleGeometry(7.6, 96), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    sol.rotation.x = -Math.PI / 2; sol.position.y = 0.01; salle.add(sol)
    const cercle = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.63, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(BLEU).lerp(new THREE.Color('#ffffff'), 0.45), transparent: true, opacity: 0.35 }))
    cercle.rotation.x = -Math.PI / 2; cercle.position.y = 0.02; salle.add(cercle)
    const noir = new THREE.MeshBasicMaterial({ color: '#05060a' })
    const silhouette = new THREE.Group()
    const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 6, 16), noir); corps.position.y = 1.22
    const tete = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), noir); tete.position.y = 1.72
    const jambeG = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.7, 4, 10), noir); jambeG.position.set(-0.1, 0.42, 0)
    const jambeD = jambeG.clone(); jambeD.position.x = 0.1
    const brasG = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.55, 4, 10), noir); brasG.position.set(-0.27, 1.12, 0); brasG.rotation.z = 0.08
    const brasD = brasG.clone(); brasD.position.x = 0.27; brasD.rotation.z = -0.08
    silhouette.add(corps, tete, jambeG, jambeD, brasG, brasD)
    silhouette.position.z = -1.3; silhouette.scale.setScalar(0.82)
    salle.add(silhouette)
    // l'écran ouvert : il quitte le mur et se pose devant le visiteur
    const vedette = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }))
    vedette.visible = false; salle.add(vedette)
    const cadre = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }))
    cadre.visible = false; salle.add(cadre)

    // ── État de l'interaction
    const S = {
      debut: null, ouverture: performance.now(), intro: 0, salle: false,
      rot: 0, rotCible: 0, derniereAction: performance.now(),
      souris: new THREE.Vector2(9, 9), sourisEcran: { x: 0, y: 0 }, survol: null,
      choisi: null, selP: 0, selSens: 0, depart: { pos: new THREE.Vector3(), quat: new THREE.Quaternion() },
      glisse: null,
    }
    const DUREE_INTRO = 7.5
    const ATTENTE_MAX = 2500 // au plus tard, on plonge même si des écrans manquent
    const PRETS = Math.min(8, projets.filter((p) => p.img).length)
    const portrait = () => camera.aspect < 0.8
    const posVedette = () => new THREE.Vector3(0, portrait() ? 2.7 : 2.35, portrait() ? -2.6 : -3.2)
    const largeurVedette = () => (portrait() ? 3.2 : 4.6)

    const choisir = (tuile) => {
      if (!tuile) return
      S.choisi = tuile
      tuile.updateWorldMatrix(true, false)
      tuile.getWorldPosition(S.depart.pos); tuile.getWorldQuaternion(S.depart.quat)
      vedette.material.map = tuile.material.map; vedette.material.needsUpdate = true
      cadre.material.color.set(CATEGORIES[projets[tuile.userData.k].type]?.color || BLEU)
      S.selSens = 1
      setChoisi(tuile.userData.k); setSurvole(-1)
      toile.style.cursor = ''
    }
    const fermer = () => { if (S.choisi) S.selSens = -1; setFicheVisible(false) }
    const passerIntro = () => { if (!S.salle) S.debut = performance.now() - DUREE_INTRO * 0.72 * 1000 }
    const pretsAPlonger = (now) => nbCharges >= PRETS || now - S.ouverture > ATTENTE_MAX
    const tournerVers = (k) => {
      // amène la colonne du projet k devant, par le plus court chemin, puis l'ouvre
      const cible = (ancre(k) / COLONNES) * Math.PI * 2
      let d = cible - S.rotCible
      d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
      S.rotCible += d; S.derniereAction = performance.now()
      const tuile = tuiles.find((t) => t.userData.colonne === ancre(k) && t.userData.rang === 1)
      setTimeout(() => choisir(tuile), 900)
    }
    // mode clair / sombre du portfolio, appliqué à chaud sans reconstruire la scène
    const appliquerMode = (estClair) => {
      S.clair = estClair
      const fondT = estClair ? '#e9ecf2' : '#03050a', fondS = estClair ? '#eef0f5' : '#04070f'
      tunnel.background.set(fondT); tunnel.fog.color.set(fondT)
      salle.background.set(fondS); salle.fog.color.set(fondS)
      ;[portail, sol].forEach((m) => { m.material.blending = estClair ? THREE.NormalBlending : THREE.AdditiveBlending; m.material.needsUpdate = true })
      cercle.material.color.set(BLEU).lerp(new THREE.Color(estClair ? '#0f172a' : '#ffffff'), estClair ? 0.25 : 0.45)
      cercle.material.opacity = estClair ? 0.5 : 0.35
      noir.color.set(estClair ? '#0f172a' : '#05060a')
    }
    api.current = { fermer, passerIntro, tournerVers, appliquerMode }

    // ── Taille
    const taille = () => {
      const w = window.innerWidth, h = window.innerHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    taille(); window.addEventListener('resize', taille)

    // ── Entrées : molette = rotation ; glisser = rotation ; survol = mise en avant ; clic = ouverture
    const molette = (e) => {
      e.preventDefault()
      if (!S.salle) { passerIntro(); return }
      if (S.choisi) return
      const d = (e.deltaMode === 1 ? 30 : 1) * (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX)
      S.rotCible += d * 0.0014
      S.derniereAction = performance.now()
    }
    const versNdc = (e) => { S.souris.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); S.sourisEcran = { x: e.clientX, y: e.clientY } }
    const bas = (e) => { versNdc(e); S.glisse = { x: e.clientX, depart: S.rotCible, bouge: false } }
    const bouge = (e) => {
      versNdc(e)
      const el = etiquetteRef.current
      if (el) el.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 18}px)`
      if (S.glisse && S.salle && !S.choisi && (e.buttons || e.pointerType === 'touch')) {
        const dx = e.clientX - S.glisse.x
        if (Math.abs(dx) > 6) S.glisse.bouge = true
        if (S.glisse.bouge) { S.rotCible = S.glisse.depart - dx * 0.004; S.derniereAction = performance.now() }
      }
    }
    const haut = (e) => {
      versNdc(e)
      const g = S.glisse; S.glisse = null
      if (g && g.bouge) return
      if (!S.salle) { passerIntro(); return }
      if (S.choisi) { if (S.selP > 0.95 && !surVedette()) fermer(); return }
      const t = viser()
      if (t) choisir(t)
    }
    const quitte = () => { S.souris.set(9, 9) }
    window.addEventListener('wheel', molette, { passive: false })
    toile.addEventListener('pointerdown', bas)
    window.addEventListener('pointermove', bouge)
    toile.addEventListener('pointerup', haut)
    toile.addEventListener('pointerleave', quitte)

    const rayon = new THREE.Raycaster()
    const viser = () => { rayon.setFromCamera(S.souris, camera); const h = rayon.intersectObjects(tuiles, false); return h.length ? h[0].object : null }
    const surVedette = () => { rayon.setFromCamera(S.souris, camera); return rayon.intersectObject(vedette, false).length > 0 }

    let raf = 0, dernier = performance.now()
    const cible = new THREE.Vector3()
    const vise3 = new THREE.Vector3()
    const qIdentite = new THREE.Quaternion()
    let dernierSurvol = -2, dernierIntro = -1
    const boucle = (now) => {
      raf = requestAnimationFrame(boucle)
      const dt = Math.min(0.05, (now - dernier) / 1000); dernier = now
      const t = now / 1000
      if (S.debut === null && pretsAPlonger(now)) S.debut = now
      S.intro = S.debut === null ? 0 : clamp01((now - S.debut) / 1000 / DUREE_INTRO)
      const ip = Math.round(S.intro * 50) / 50
      if (ip !== dernierIntro) { dernierIntro = ip; setIntroP(ip) }
      if (!S.salle && S.intro >= 1) { S.salle = true; setPhase('salle') }

      if (S.intro < COUPE) {
        // ── plongée dans le tunnel
        const q = lisse(S.intro / COUPE)
        camera.fov = portrait() ? 78 : 62
        camera.position.set(0, 0, 5 - q * (ANNEAUX * PAS + 0.5))
        camera.rotation.set(0, 0, q * 0.9)
        anneaux.forEach((g, i) => { g.rotation.z = i * 0.35 + (i % 2 ? 1 : -1) * (t * 0.05 + q * 1.4) })
        portail.scale.setScalar(1 + q * 0.6)
        camera.updateProjectionMatrix()
        renderer.render(tunnel, camera)
        return
      }
      // ── la salle
      // arrivée : la caméra descend en ralentissant et se redresse en chemin,
      // comme un opérateur qui relève l'objectif vers le mur au lieu de fixer le sol
      const a = clamp01((S.intro - COUPE) / (1 - COUPE))
      const descente = 1 - (1 - a) ** 3
      const redresse = 1 - (1 - Math.min(1, a * 1.5)) ** 2.2
      const recul = portrait() ? 6.2 : 4.6
      camera.fov = portrait() ? 70 : 52
      const px = S.salle && !tactile ? S.souris.x : 0
      const py = S.salle && !tactile ? S.souris.y : 0
      camera.position.set(Math.max(-1, Math.min(1, px)) * 0.25, 9 - descente * 7.1 + Math.max(-1, Math.min(1, py)) * 0.1, 0.2 + descente * (recul - 0.2))
      // visée : d'abord sous la caméra, puis droit vers le mur, bien avant d'arriver en bas
      cible.set(0, camera.position.y - 6, camera.position.z - 1.2)
      cible.lerp(vise3.set(Math.max(-1, Math.min(1, px)) * 0.5, 2.3, -8), redresse)
      camera.lookAt(cible)
      camera.updateProjectionMatrix()

      // rotation : molette ou glisser, sinon une lente dérive
      if (S.salle && !S.choisi && now - S.derniereAction > 4000) S.rotCible += dt * 0.025
      S.rot += (S.rotCible - S.rot) * Math.min(1, dt * 5)
      mur.rotation.y = S.rot
      silhouette.rotation.y = Math.sin(t * 0.5) * 0.06

      // survol
      let vise = null
      if (S.salle && !S.choisi && !tactile && !S.glisse?.bouge) vise = viser()
      if (vise !== S.survol) { S.survol = vise }
      const k = vise ? vise.userData.k : -1
      if (k !== dernierSurvol) { dernierSurvol = k; setSurvole(k); toile.style.cursor = vise ? 'pointer' : '' }
      const quelque = !!vise
      for (const tu of tuiles) {
        const u = tu.userData
        const cibleP = tu === vise ? 1 : 0
        u.pop += (cibleP - u.pop) * Math.min(1, dt * 9)
        const cibleL = S.choisi ? (S.clair ? 0.55 : 0.35) : quelque && tu !== vise ? (S.clair ? 0.72 : 0.55) : 1
        u.lum += (cibleL - u.lum) * Math.min(1, dt * 7)
        tu.position.copy(u.base).multiplyScalar(1 - u.pop * 0.08)
        tu.scale.setScalar(1 + u.pop * 0.16)
        tu.material.color.setScalar(u.lum)
      }

      // écran ouvert : il quitte le mur et se pose devant
      if (S.choisi) {
        S.selP = clamp01(S.selP + S.selSens * dt / 0.6)
        const e = lisse(S.selP)
        const fin = posVedette()
        vedette.visible = true; cadre.visible = true
        S.choisi.visible = e < 0.02
        vedette.position.lerpVectors(S.depart.pos, fin, e)
        vedette.position.y += Math.sin(t * 0.8) * 0.02 * e
        vedette.quaternion.slerpQuaternions(S.depart.quat, qIdentite, e)
        const l = LT + (largeurVedette() - LT) * e
        vedette.scale.set(l, l, 1)
        cadre.position.copy(vedette.position); cadre.quaternion.copy(vedette.quaternion)
        cadre.translateZ(-0.02)
        cadre.scale.set(l * 1.02, l * 1.034, 1)
        if (S.selSens > 0 && S.selP >= 1) setFicheVisible(true)
        if (S.selSens < 0 && S.selP <= 0) {
          S.choisi.visible = true; S.choisi = null; S.selSens = 0
          vedette.visible = false; cadre.visible = false; setChoisi(-1)
        }
      }
      renderer.render(salle, camera)
    }
    raf = requestAnimationFrame(boucle)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', taille)
      window.removeEventListener('wheel', molette)
      toile.removeEventListener('pointerdown', bas)
      window.removeEventListener('pointermove', bouge)
      toile.removeEventListener('pointerup', haut)
      toile.removeEventListener('pointerleave', quitte)
      ;[tunnel, salle].forEach((sc) => sc.traverse((o) => { o.geometry?.dispose?.(); if (o.material) { if (o !== vedette) o.material.map?.dispose?.(); o.material.dispose?.() } }))
      aJeter.forEach((x) => x.dispose())
      tex.forEach((e) => e.tex.dispose?.())
      renderer.dispose()
    }
  }, [projets, n, BLEU, tactile])

  useEffect(() => { api.current.appliquerMode?.(clair) }, [clair, projets, n, BLEU, tactile])

  useEffect(() => {
    const echap = (e) => { if (e.key === 'Escape') { setDetail(null); setIndexOuvert(false); api.current.fermer?.() } }
    window.addEventListener('keydown', echap)
    const ancien = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', echap); document.body.style.overflow = ancien }
  }, [])

  const projet = choisi >= 0 ? projets[choisi] : null
  const cat = projet ? CATEGORIES[projet.type] : null
  const enLigne = projet && (projet.status === 'EN LIGNE' || projet.status === 'EN PRODUCTION')
  const projetSurvole = survole >= 0 ? projets[survole] : null
  const voile = 0.4 * Math.max(0, 1 - Math.abs(introP - COUPE) / 0.04)
  const titreOpacite = 1 - entre(introP, 0.31, 0.38)
  const phraseOpacite = Math.min(entre(introP, 0.4, 0.45), 1 - entre(introP, 0.52, 0.56))

  return (
    <div className={`zt${clair ? ' zt--clair' : ''}`} style={{ '--bleu': BLEU, '--accent-texte': accentTexte }}>
      <canvas className="zt-toile" ref={toileRef} aria-label="Salle des projets : faites défiler pour tourner, cliquez sur un écran pour l'ouvrir" />
      <div className="zt-voile" style={{ opacity: voile }} aria-hidden="true" />

      <header className="zt-tete">
        <button type="button" className="zt-lien" onClick={() => navigate('/experience', { state: { skipGreeting: true } })}>← Retour</button>
        <span className="zt-logo">&lt;<span>/DevJ</span>&gt; <em>Projets</em></span>
        <div className="zt-tete__droite">
          <button type="button" className="zt-lien zt-mode" onClick={basculerMode} aria-label={clair ? 'Passer en mode sombre' : 'Passer en mode clair'}><span aria-hidden="true">{clair ? '☾' : '☀'}</span><b>{clair ? 'Sombre' : 'Clair'}</b></button>
          <span className="zt-compteur">{String(n).padStart(2, '0')} <i>projets</i></span>
          <button type="button" className="zt-lien" onClick={() => setIndexOuvert((v) => !v)} aria-expanded={indexOuvert}>Index</button>
        </div>
      </header>

      {/* introduction (se joue toute seule) */}
      {phase === 'intro' && (
        <>
          <div className="zt-titre" style={{ opacity: titreOpacite }}>
            <h1><em>Les</em> Projets</h1>
            <p>{n} projets. Une seule signature.</p>
          </div>
          <p className="zt-phrase" style={{ opacity: phraseOpacite }}>Chaque écran est <em>un projet.</em></p>
          <button type="button" className="zt-passer" onClick={() => api.current.passerIntro?.()}>Passer l'intro →</button>
        </>
      )}

      {/* étiquette qui suit la souris au survol */}
      <div className={`zt-etiquette${projetSurvole && !projet ? ' est-visible' : ''}`} ref={etiquetteRef} aria-hidden="true" style={{ '--c': CATEGORIES[projetSurvole?.type]?.color || BLEU }}>
        {projetSurvole && <><span><i />{CATEGORIES[projetSurvole.type]?.label || 'Projet'}</span><strong>{projetSurvole.titre}</strong><em>Cliquer pour ouvrir</em></>}
      </div>

      {/* aide */}
      {phase === 'salle' && !projet && (
        <p className="zt-aide">{tactile ? 'Glissez pour tourner · touchez un écran' : 'Défilez pour tourner · survolez un écran · cliquez pour l\'ouvrir'}</p>
      )}

      {/* le projet ouvert */}
      {projet && (
        <aside className={`zt-fiche${ficheVisible ? ' est-visible' : ''}`} style={{ '--c': cat?.color || BLEU }} aria-live="polite" key={projet.id || projet.titre}>
          <span className="zt-fiche__cat"><i aria-hidden="true" />{cat?.label || 'Projet'}{projet.categorie ? ` · ${projet.categorie}` : ''}</span>
          <h2 className="zt-fiche__titre">{projet.titre}</h2>
          {projet.desc && <p className="zt-fiche__desc">{projet.desc}</p>}
          <div className="zt-fiche__actions">
            <button type="button" className="zt-bouton" onClick={() => setDetail(projet)}>Détails</button>
            {projet.lien && <a className="zt-bouton zt-bouton--plein" href={projet.lien} target="_blank" rel="noopener noreferrer">{enLigne ? 'Voir le site' : 'Voir le code'} ↗</a>}
            <button type="button" className="zt-bouton" onClick={() => api.current.fermer?.()} aria-label="Fermer le projet">✕ Fermer</button>
          </div>
        </aside>
      )}

      {/* appel permanent, discret */}
      {phase === 'salle' && !projet && (
        <button type="button" className="zt-appel" onClick={() => navigate('/experience', { state: { skipGreeting: true } })}><span>Votre projet, prochain sur le mur ?</span> <b>Parlons-en →</b></button>
      )}

      {indexOuvert && (
        <nav className="zt-index" aria-label="Index des projets">
          <ol>
            {projets.map((pr, i) => (
              <li key={pr.id || pr.titre}>
                <button type="button" onClick={() => { setIndexOuvert(false); api.current.fermer?.(); api.current.passerIntro?.(); setTimeout(() => api.current.tournerVers?.(i), choisi >= 0 ? 700 : 50) }}>
                  <span>{String(i + 1).padStart(2, '0')}</span>{pr.titre}<i style={{ background: CATEGORIES[pr.type]?.color || BLEU }} />
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {detail && (
        <div className="zt-detail">
          <ProjectDetailOverlay projet={detail} categoryColor={CATEGORIES[detail.type]?.color || BLEU} onClose={() => setDetail(null)} />
        </div>
      )}
    </div>
  )
}

export default function ProjetsZootrope() {
  const { projets: donnees, chargement } = usePortfolioData([])
  const { theme, mode, getThemeEffectif, toggleMode } = utiliserTheme()
  const eff = getThemeEffectif ? getThemeEffectif() : theme
  const clair = mode === 'light'
  // accent vif pour la 3D (lueurs), accent lisible pour les textes (foncé en mode clair)
  const accent = eff?.accentVif || theme?.accent || '#2f6bff'
  const accentTexte = eff?.accent || accent
  const projets = useMemo(() => donnees.map((p) => ({ ...p, tags: Array.isArray(p.tags) ? p.tags : p.tags ? Object.values(p.tags) : [] })), [donnees])
  const [repli] = useState(() => (typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !webglDispo())))
  if (repli) return <ProjetsFull />
  if (chargement && !projets.length) return <div className={`zt zt--attente${clair ? ' zt--clair' : ''}`}><p>Chargement des projets…</p></div>
  if (!projets.length) return <ProjetsFull />
  return <Zootrope projets={projets} accent={accent} accentTexte={accentTexte} clair={clair} basculerMode={() => toggleMode()} />
}
