// Monde 5 — Toi : un espace calme après le voyage. Fréjus (deux photos
// détourées) et AXIS (le vrai moteur d'avatar, rendu dans une texture) attendent
// sur une estrade ; la phrase demande « Et toi ? ». Derrière eux, une porte
// montre la salle d'écrans du début : la franchir relance le voyage.
import * as THREE from 'three'
import { creerFond } from '../noyau/fond.js'

const Y = 1.7
const ENTREE = { x: 0, y: Y, z: 5 }
const PORTE = { x: 0, y: 1.6, z: -17, l: 2.2, h: 3 }
const AXIS = { x: 0, y: 3.05, z: -7.2, taille: 1.5 }
const PHOTOS = [
  { url: '/asset/creations/toi-1.webp', x: -1.5, z: -6.4, aspect: 0.58 },
  { url: '/asset/creations/toi-2.webp', x: 1.5, z: -6.4, aspect: 0.6 },
]
const H_PHOTO = 2.35
const COULEURS = {
  sombre: { fond: '#0c0d10', trait: '#1d212b', sol: '#101216', estrade: '#161920', cadre: '#2a2f3b', photo: 1 },
  clair: { fond: '#f1efe9', trait: '#d6d0c3', sol: '#e7e3d9', estrade: '#dcd7cb', cadre: '#bdb6a6', photo: 0.97 },
}

export function creerMondeToi(ctx) {
  const { charger, accent } = ctx
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COULEURS.sombre.fond)
  scene.fog = new THREE.Fog(COULEURS.sombre.fond, 8, 28)
  const fond = creerFond('calme', { accent, couleurs: { sombre: COULEURS.sombre, clair: COULEURS.clair } })
  scene.add(fond.mesh)

  // ── le sol, l'estrade, l'anneau sous AXIS
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.sol }))
  sol.rotation.x = -Math.PI / 2; sol.position.z = -8; scene.add(sol)
  const estrade = new THREE.Mesh(new THREE.CircleGeometry(3.6, 72), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.estrade }))
  estrade.rotation.x = -Math.PI / 2; estrade.position.set(0, 0.005, -6.8); scene.add(estrade)
  const anneau = new THREE.Mesh(new THREE.RingGeometry(3.56, 3.6, 96, 1, 0, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide }))
  anneau.rotation.x = -Math.PI / 2; anneau.position.set(0, 0.01, -6.8); scene.add(anneau)

  // ── les deux photos détourées, qui se tournent doucement vers nous
  const photos = PHOTOS.map((p, i) => {
    const tex = charger(p.url, 'Fréjus Kouadio')
    tex.colorSpace = THREE.SRGBColorSpace
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, toneMapped: false }))
    m.name = `photo-${i + 1}`
    m.position.set(p.x, H_PHOTO / 2 + 0.02, p.z)
    m.scale.set(H_PHOTO * p.aspect, H_PHOTO, 1)
    m.userData = { cible: { type: 'toi', donnee: { titre: 'Fréjus Kouadio', contexte: 'À propos' } }, base: p, tex }
    scene.add(m)
    return m
  })

  // ── AXIS : son moteur d'avatar dessine dans un canvas hors écran, qui sert de texture
  const secoursAxis = charger('/asset/devjlog.png', 'AXIS')
  const axis = new THREE.Mesh(new THREE.PlaneGeometry(AXIS.taille, AXIS.taille), new THREE.MeshBasicMaterial({ map: secoursAxis, transparent: true, toneMapped: false }))
  axis.name = 'axis'
  axis.position.set(AXIS.x, AXIS.y, AXIS.z)
  axis.userData = { cible: { type: 'axis', donnee: { titre: 'AXIS', contexte: 'Assistant IA' } } }
  scene.add(axis)
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.64, 72), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.7, side: THREE.DoubleSide }))
  halo.rotation.x = -Math.PI / 2; halo.position.set(AXIS.x, AXIS.y - AXIS.taille * 0.48, AXIS.z); scene.add(halo)
  let avatar = null, texAxis = null, libere = false
  if (!ctx.sansDom && typeof document !== 'undefined') {
    import('../../composants/ui/axis/moteurAvatar.js').then(({ creerMoteurAvatar }) => {
      if (libere) return
      const toile = document.createElement('canvas'); toile.width = toile.height = 512
      try {
        avatar = creerMoteurAvatar(toile, { accent })
        avatar.definirActif(false) // c'est le voyage qui le fait avancer, image par image
        avatar.redimensionner(512, 512)
        texAxis = new THREE.CanvasTexture(toile); texAxis.colorSpace = THREE.SRGBColorSpace
        axis.material.map = texAxis; axis.material.needsUpdate = true
      } catch { avatar = null } // pas de second contexte WebGL : le logo reste
    }).catch(() => {})
  }

  // ── la porte du fond, dans un cadre fin
  const porte = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l, PORTE.h))
  porte.position.set(PORTE.x, PORTE.y, PORTE.z); scene.add(porte)
  const cadre = new THREE.Group(); cadre.position.copy(porte.position); scene.add(cadre)
  const matCadre = new THREE.MeshBasicMaterial({ color: COULEURS.sombre.cadre })
  const e = 0.05
  ;[[0, PORTE.h / 2 + e / 2, PORTE.l + 2 * e, e], [0, -PORTE.h / 2 - e / 2, PORTE.l + 2 * e, e], [-PORTE.l / 2 - e / 2, 0, e, PORTE.h], [PORTE.l / 2 + e / 2, 0, e, PORTE.h]]
    .forEach(([x, y, l, h]) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(l, h), matCadre); b.position.set(x, y, 0.001); cadre.add(b) })

  const entree = new THREE.Object3D(); entree.position.set(ENTREE.x, ENTREE.y, ENTREE.z); scene.add(entree)

  // ── trajectoire : on approche lentement, on s'arrête devant eux, on passe entre eux vers la porte
  const cles = [
    { u: 0, pos: [0, Y, ENTREE.z - 1], regard: [0, Y, ENTREE.z - 11] },
    { u: 0.3, pos: [0, 1.75, -0.4], regard: [0, 2.0, -7] },
    { u: 0.55, pos: [0, 1.75, -1.6], regard: [0, 2.1, -7.2] },
    { u: 0.8, pos: [0, 1.65, -9.5], regard: [0, 1.6, -17] },
    { u: 1, pos: [PORTE.x, PORTE.y, PORTE.z - 1], regard: [PORTE.x, PORTE.y, PORTE.z - 7] },
  ]

  let clair = false, courant = false, vise = null
  const appliquerMode = (c) => {
    clair = c
    const k = c ? COULEURS.clair : COULEURS.sombre
    scene.background.set(k.fond); scene.fog.color.set(k.fond)
    sol.material.color.set(k.sol); estrade.material.color.set(k.estrade); matCadre.color.set(k.cadre)
    photos.forEach((p) => p.material.color.setScalar(k.photo))
    fond.appliquerMode(c)
  }
  appliquerMode(!!ctx.clair)
  const cibles = [...photos, axis]
  const v = new THREE.Vector3()

  return {
    nom: 'toi', longueur: 1, scene, cles, porte, entree,
    activer(a) { courant = a },
    mettreAJour({ t, dt, camera }) {
      fond.mettreAJour(t)
      anneau.rotation.z = t * 0.05
      halo.scale.setScalar(1 + Math.sin(t * 1.3) * 0.04)
      axis.position.y = AXIS.y + Math.sin(t * 0.8) * 0.05
      for (const p of photos) {
        // la vraie proportion de l'image, une fois chargée
        const a = p.userData.tex.userData?.aspect
        if (a && Math.abs(p.scale.x - H_PHOTO * a) > 1e-3) p.scale.x = H_PHOTO * a
        // se tourner (un peu) vers la caméra, et respirer
        v.copy(camera.position).sub(p.position)
        const cap = THREE.MathUtils.clamp(Math.atan2(v.x, v.z), -0.5, 0.5)
        p.rotation.y += (cap * 0.6 + Math.sin(t * 0.5 + p.position.x) * 0.03 - p.rotation.y) * (1 - Math.exp(-Math.max(0, dt) * 3))
        p.material.color.setScalar((clair ? COULEURS.clair.photo : 1) * (vise && vise !== p && vise !== axis ? 0.75 : 1))
      }
      axis.lookAt(camera.position.x, axis.position.y, camera.position.z)
      if (avatar && courant) { avatar.etape(Math.min(0.05, Math.max(0, dt))); texAxis.needsUpdate = true }
    },
    viser(rayon) {
      const h = rayon.intersectObjects(cibles, false)[0]?.object
      vise = h || null
      return h ? h.userData.cible : null
    },
    appliquerMode,
    liberer() {
      libere = true
      avatar?.detruire(); texAxis?.dispose()
      fond.liberer()
      scene.traverse((o) => { if (o !== porte && o !== fond.mesh) { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.() } })
      porte.geometry.dispose()
    },
  }
}
