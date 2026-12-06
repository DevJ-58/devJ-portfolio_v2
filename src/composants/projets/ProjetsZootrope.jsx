import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as THREE from 'three'
import usePortfolioData from '@/hooks/usePortfolioData'
import utiliserTheme from '@/store/utiliserTheme'
import ProjectDetailOverlay from '@/composants/ui/projets3d/ProjectDetailOverlay'
import ProjetsFull from '@/composants/ProjetsFull'
import './zootrope.css'

// /projets « zootrope » : une scène 3D pilotée par le défilement.
// 1. Un tambour d'écrans (les captures des projets) vu de face, comme un tunnel.
// 2. La caméra plonge dans le tunnel jusqu'à un sol bleu lumineux.
// 3. Une salle circulaire tapissée d'écrans, une silhouette au centre :
//    chaque cran de défilement fait tourner le mur et amène un projet au premier plan.
// 4. Fin : « votre projet, prochain sur le mur ».
// Repli sur l'ancienne grille si l'utilisateur réduit les animations ou sans WebGL.

const CATEGORIES = {
  frontend: { label: 'Frontend', color: '#5DCAA5' },
  fullstack: { label: 'Fullstack', color: '#378ADD' },
  ia: { label: 'IA & Data', color: '#D4537E' },
  impact: { label: 'Impact social', color: '#EF9F27' },
}
// La couleur de la scène suit le thème du portfolio (accent vif)
// Découpage du défilement (0 → 1)
const P_TUNNEL = 0.2 // fin de la plongée dans le tunnel
const P_SALLE = 0.27 // arrivée dans la salle
const P_FIN = 0.93 // début de la conclusion
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const lisse = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
const entre = (p, a, b) => clamp01((p - a) / (b - a))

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
  d.addColorStop(0, '#ffffff'); d.addColorStop(0.12, couleur); d.addColorStop(0.55, `rgba(${rgb},0.35)`); d.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = d; g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Zootrope({ projets, accent }) {
  const BLEU = accent
  const navigate = useNavigate()
  const hoteRef = useRef(null)
  const toileRef = useRef(null)
  const etat = useRef({ p: 0, pLisse: 0, vitesse: 0 })
  const [phase, setPhase] = useState({ p: 0, k: -1, u: 0 })
  const [indexOuvert, setIndexOuvert] = useState(false)
  const [detail, setDetail] = useState(null)
  const n = projets.length

  // ── Scène 3D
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
    const aJeter = []

    // Textures des projets (chargées en arrière-plan, secours en attendant)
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
        }, undefined, () => {})
      }
      aJeter.push(secours)
      return entree
    })
    // Chaque matériau d'écran suit la texture de son projet (et peut défiler si l'image est haute)
    const materiaux = []
    const materiauEcran = (k, aspectPlan) => {
      const m = new THREE.MeshBasicMaterial({ map: tex[k].tex, side: THREE.DoubleSide, toneMapped: false })
      const regler = () => {
        const e = tex[k]
        const t = e.tex.clone(); t.needsUpdate = true
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
        const r = Math.min(1, e.aspect / aspectPlan)
        t.repeat.set(1, r); t.offset.set(0, 1 - r)
        if (m.map && m.map !== e.tex) m.map.dispose?.()
        m.map = t; m.userData.r = r; m.needsUpdate = true
      }
      regler(); charges.push(regler)
      materiaux.push(m)
      return m
    }

    // ── 1. Le tunnel (tambour d'écrans)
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
        const mesh = new THREE.Mesh(geoT, materiauEcran(idx % n, 1.6)); idx += 1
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
    // le projet k occupe la colonne ancre(k) ; les autres colonnes mélangent les projets
    const ancre = (k) => Math.round((k * COLONNES) / n) % COLONNES
    const projetColonne = new Array(COLONNES).fill(-1)
    for (let k = 0; k < n; k += 1) projetColonne[ancre(k)] = k
    for (let c = 0; c < COLONNES; c += 1) {
      const a = (c / COLONNES) * Math.PI * 2
      for (let r = 0; r < RANGS; r += 1) {
        const k = projetColonne[c] >= 0 && (r === 1 || r === 2) ? projetColonne[c] : (c * 3 + r * 5) % n
        const mesh = new THREE.Mesh(geoS, materiauEcran(k, 1.6))
        const y = 0.75 + r * (HT + 0.16)
        mesh.position.set(Math.sin(a) * R, y, -Math.cos(a) * R)
        mesh.lookAt(0, y, 0)
        mur.add(mesh)
      }
    }
    // sol bleu lumineux et cercle
    const sol = new THREE.Mesh(new THREE.CircleGeometry(7.6, 96), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    sol.rotation.x = -Math.PI / 2; sol.position.y = 0.01; salle.add(sol)
    const cercle = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.63, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(BLEU).lerp(new THREE.Color('#ffffff'), 0.45), transparent: true, opacity: 0.35 }))
    cercle.rotation.x = -Math.PI / 2; cercle.position.y = 0.02; salle.add(cercle)
    // poussière lumineuse
    const pts = new Float32Array(600 * 3)
    for (let i = 0; i < 600; i += 1) { const a = Math.random() * Math.PI * 2, d = Math.random() * 7.5; pts[i * 3] = Math.cos(a) * d; pts[i * 3 + 1] = Math.random() * 7; pts[i * 3 + 2] = Math.sin(a) * d }
    const geoP = new THREE.BufferGeometry(); geoP.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    const poussiere = new THREE.Points(geoP, new THREE.PointsMaterial({ color: new THREE.Color(BLEU).lerp(new THREE.Color('#ffffff'), 0.5), size: 0.025, transparent: true, opacity: 0.6 }))
    salle.add(poussiere)
    // la silhouette au centre (dos à la caméra)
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
    // l'écran vedette (le projet au premier plan)
    const geoV = new THREE.PlaneGeometry(1.6, 1)
    const vedettes = projets.map((_, k) => { const m = new THREE.Mesh(geoV, materiauEcran(k, 1.6)); m.visible = false; salle.add(m); return m })
    const cadre = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: '#dfe7ff', transparent: true, opacity: 0.9 }))
    cadre.visible = false; salle.add(cadre)

    // ── Taille
    const taille = () => {
      const w = window.innerWidth, h = window.innerHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    taille(); window.addEventListener('resize', taille)

    // ── Défilement
    const lireDefilement = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      etat.current.p = max > 0 ? window.scrollY / max : 0
    }
    lireDefilement(); window.addEventListener('scroll', lireDefilement, { passive: true })

    const souris = { x: 0, y: 0 }
    const bouge = (e) => { souris.x = (e.clientX / window.innerWidth) * 2 - 1; souris.y = (e.clientY / window.innerHeight) * 2 - 1 }
    window.addEventListener('pointermove', bouge)

    let raf = 0, dernier = performance.now(), dernierEtat = ''
    const cible = new THREE.Vector3()
    const boucle = (now) => {
      raf = requestAnimationFrame(boucle)
      const dt = Math.min(0.05, (now - dernier) / 1000); dernier = now
      const s = etat.current
      const avant = s.pLisse
      s.pLisse += (s.p - s.pLisse) * Math.min(1, dt * 6)
      s.vitesse += ((s.pLisse - avant) / Math.max(dt, 0.001) - s.vitesse) * 0.2
      const p = s.pLisse, t = now / 1000
      const portrait = camera.aspect < 0.8

      // écrans : le contenu défile avec le défilement de la page
      for (const m of materiaux) {
        const r = m.userData.r ?? 1
        if (r < 1 && m.map) m.map.offset.y = (1 - r) * (0.5 + 0.5 * Math.sin(p * 18 + m.id * 0.7))
      }

      let k = -1, u = 0
      if (p < P_SALLE - 0.02) {
        // ── tunnel
        const q = lisse(entre(p, 0, P_TUNNEL))
        camera.fov = portrait ? 78 : 62
        camera.position.set(souris.x * 0.25 * (1 - q), -souris.y * 0.18 * (1 - q), 5 - q * (ANNEAUX * PAS + 4))
        camera.rotation.set(0, 0, q * 0.9)
        anneaux.forEach((g, i) => { g.rotation.z = i * 0.35 + (i % 2 ? 1 : -1) * (t * 0.04 + p * 3.5) })
        portail.scale.setScalar(1 + q * 0.6)
        camera.updateProjectionMatrix()
        renderer.render(tunnel, camera)
      } else {
        // ── salle : on arrive du dessus, puis on se pose derrière la silhouette
        const arrivee = lisse(entre(p, P_SALLE - 0.02, P_SALLE + 0.05))
        const sortie = lisse(entre(p, P_FIN, 1))
        camera.fov = portrait ? 70 : 52
        const recul = portrait ? 6.2 : 4.6
        camera.position.set(souris.x * 0.3, 13 - arrivee * 11.1 + sortie * 2.6, 0.2 + arrivee * (recul - 0.2) + sortie * Math.min(2.4, R - 1 - recul))
        cible.set(souris.x * -0.6, 0 + arrivee * 2.3 + sortie * 0.5, -arrivee * 8)
        camera.lookAt(cible)
        camera.updateProjectionMatrix()
        // rotation du mur : le projet courant passe devant
        const pp = entre(p, P_SALLE + 0.03, P_FIN)
        const f = pp * n - 0.5
        k = Math.min(n - 1, Math.max(0, Math.round(f)))
        u = clamp01(pp * n - k)
        const pos = Math.min(n - 1, Math.max(0, f))
        const i0 = Math.floor(pos), i1 = Math.min(n - 1, i0 + 1)
        const angle = ((ancre(i0) + (ancre(i1) - ancre(i0)) * lisse(pos - i0)) / COLONNES) * Math.PI * 2
        mur.rotation.y = angle + Math.sin(t * 0.15) * 0.01
        poussiere.rotation.y = t * 0.02
        silhouette.rotation.y = Math.sin(t * 0.5) * 0.06
        // l'écran vedette sort du mur, reste, puis y retourne
        const sortieV = lisse(entre(u, 0.05, 0.3)) * (1 - lisse(entre(u, 0.78, 0.98))) * (1 - sortie)
        vedettes.forEach((v, j) => { v.visible = j === k && sortieV > 0.001 })
        const v = vedettes[k]
        if (v && v.visible) {
          const largeur = portrait ? 3.1 : 4.6
          const z = -R + 0.3 + sortieV * (R - (portrait ? 3.4 : 3.6))
          const y = 0.75 + 1.5 * (HT + 0.16) + sortieV * ((portrait ? 2.75 : 2.4) - (0.75 + 1.5 * (HT + 0.16)))
          const ech = LT + (largeur - LT) * sortieV
          v.position.set(0, y, z); v.scale.set(ech, ech, 1)
          v.position.y += Math.sin(t * 0.8) * 0.02
          cadre.visible = true; cadre.position.set(0, v.position.y, z - 0.03); cadre.scale.set(ech * 1.018, ech * 1.03, 1)
          cadre.material.color.set(CATEGORIES[projets[k].type]?.color || '#dfe7ff')
        } else cadre.visible = false
        renderer.render(salle, camera)
      }
      // l'interface suit (mise à jour limitée)
      const cle = `${Math.round(p * 200)}|${k}|${Math.round(u * 20)}`
      if (cle !== dernierEtat) { dernierEtat = cle; setPhase({ p, k, u }) }
    }
    raf = requestAnimationFrame(boucle)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', taille)
      window.removeEventListener('scroll', lireDefilement)
      window.removeEventListener('pointermove', bouge)
      ;[tunnel, salle].forEach((sc) => sc.traverse((o) => { o.geometry?.dispose?.(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose?.() } }))
      aJeter.forEach((t) => t.dispose())
      tex.forEach((e) => e.tex.dispose?.())
      renderer.dispose()
    }
  }, [projets, n, BLEU])

  useEffect(() => { window.scrollTo(0, 0) }, [])
  useEffect(() => {
    const echap = (e) => { if (e.key === 'Escape') { setDetail(null); setIndexOuvert(false) } }
    window.addEventListener('keydown', echap)
    return () => window.removeEventListener('keydown', echap)
  }, [])

  const allerA = (k) => {
    setIndexOuvert(false)
    const max = document.documentElement.scrollHeight - window.innerHeight
    const p = P_SALLE + 0.03 + ((k + 0.55) / n) * (P_FIN - P_SALLE - 0.03)
    window.scrollTo({ top: p * max, behavior: 'smooth' })
  }

  const { p, k, u } = phase
  const projet = k >= 0 ? projets[k] : null
  const cat = projet ? CATEGORIES[projet.type] : null
  const ficheVisible = projet && u > 0.22 && u < 0.86 && p < P_FIN
  const enLigne = projet && (projet.status === 'EN LIGNE' || projet.status === 'EN PRODUCTION')
  const texte = (a, b) => ({ opacity: clamp01(Math.min(entre(p, a, a + 0.02), 1 - entre(p, b - 0.02, b))) })
  const voile = 0.75 * Math.max(0, 1 - Math.abs(p - (P_SALLE - 0.02)) / 0.025)

  return (
    <div className="zt" style={{ height: `${(4.5 + n * 1.15) * 100}vh`, '--bleu': BLEU }} ref={hoteRef}>
      <canvas className="zt-toile" ref={toileRef} aria-hidden="true" />
      <div className="zt-voile" style={{ opacity: voile }} aria-hidden="true" />

      <header className="zt-tete">
        <button type="button" className="zt-lien" onClick={() => navigate('/experience', { state: { skipGreeting: true } })}>← Retour</button>
        <span className="zt-logo">&lt;<span>/DevJ</span>&gt; <em>Projets</em></span>
        <div className="zt-tete__droite">
          {projet && p >= P_SALLE && p < P_FIN && <span className="zt-compteur">{String(k + 1).padStart(2, '0')} <i>/ {String(n).padStart(2, '0')}</i></span>}
          <button type="button" className="zt-lien" onClick={() => setIndexOuvert((v) => !v)} aria-expanded={indexOuvert}>Index</button>
        </div>
      </header>

      {/* ouverture */}
      <div className="zt-titre" style={texte(-1, 0.07)}>
        <h1><em>Les</em> Projets</h1>
        <p>{n} projets. Une seule signature.</p>
      </div>
      <p className="zt-phrase" style={texte(0.075, 0.13)}>Chaque écran est un projet.</p>
      <p className="zt-phrase" style={texte(0.135, 0.19)}>Faites défiler, <em>ils défilent avec vous.</em></p>
      <p className="zt-aide" style={{ opacity: 1 - entre(p, 0.01, 0.05) }}>Faites défiler <span aria-hidden="true">↓</span></p>

      {/* le projet au premier plan */}
      {projet && (
        <aside className={`zt-fiche${ficheVisible ? ' est-visible' : ''}`} style={{ '--c': cat?.color || BLEU }} aria-live="polite" key={projet.id || projet.titre}>
          <span className="zt-fiche__cat"><i aria-hidden="true" />{cat?.label || 'Projet'}{projet.categorie ? ` · ${projet.categorie}` : ''}</span>
          <h2 className="zt-fiche__titre">{projet.titre}</h2>
          {projet.desc && <p className="zt-fiche__desc">{projet.desc}</p>}
          <div className="zt-fiche__actions">
            <button type="button" className="zt-bouton" onClick={() => setDetail(projet)}>Détails</button>
            {projet.lien && <a className="zt-bouton zt-bouton--plein" href={projet.lien} target="_blank" rel="noopener noreferrer">{enLigne ? 'Voir le site' : 'Voir le code'} ↗</a>}
          </div>
        </aside>
      )}

      {/* conclusion */}
      <div className="zt-fin" style={{ opacity: entre(p, P_FIN + 0.01, P_FIN + 0.05), pointerEvents: p > P_FIN + 0.03 ? 'auto' : 'none' }}>
        <h2>Votre projet,<br /><em>prochain sur le mur.</em></h2>
        <div className="zt-fiche__actions">
          <button type="button" className="zt-bouton zt-bouton--plein" onClick={() => navigate('/experience', { state: { skipGreeting: true } })}>En parler à AXIS</button>
          <button type="button" className="zt-bouton" onClick={() => navigate('/portfolio', { state: { skipGreeting: true } })}>Voir le portfolio</button>
        </div>
      </div>

      {/* index des projets */}
      {indexOuvert && (
        <nav className="zt-index" aria-label="Index des projets">
          <ol>
            {projets.map((pr, i) => (
              <li key={pr.id || pr.titre}>
                <button type="button" onClick={() => allerA(i)}><span>{String(i + 1).padStart(2, '0')}</span>{pr.titre}<i style={{ background: CATEGORIES[pr.type]?.color || BLEU }} /></button>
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
  const { theme, getThemeEffectif } = utiliserTheme()
  const eff = getThemeEffectif ? getThemeEffectif() : theme
  const accent = eff?.accentVif || theme?.accent || '#2f6bff'
  const projets = useMemo(() => donnees.map((p) => ({ ...p, tags: Array.isArray(p.tags) ? p.tags : p.tags ? Object.values(p.tags) : [] })), [donnees])
  const [repli] = useState(() => (typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !webglDispo())))
  if (repli) return <ProjetsFull />
  if (chargement && !projets.length) return <div className="zt zt--attente"><p>Chargement des projets…</p></div>
  if (!projets.length) return <ProjetsFull />
  return <Zootrope projets={projets} accent={accent} />
}
