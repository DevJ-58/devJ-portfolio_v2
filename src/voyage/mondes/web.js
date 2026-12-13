// Monde 1 — le web : une salle circulaire tapissée d'écrans de nuit.
// Chaque écran fait défiler « son » site, le mur tourne, une silhouette au
// centre. Au fond, un écran est une porte vivante sur le monde suivant ; à
// l'approche, la salle s'éteint, le mur s'écarte et la caméra la traverse.
import * as THREE from 'three'
import { creerFond } from '../noyau/fond.js'

const PORTE = { x: 0, y: 2, z: -7.6, l: 2.9, h: 1.9 }
const ENTREE = { x: 0, y: 2, z: 5 }

const COULEURS = {
  sombre: { fond: '#04070f', silhouette: '#05060a', lum: 1 },
  clair: { fond: '#e9ecf2', silhouette: '#0f172a', lum: 1 },
}

export function creerMondeWeb(ctx) {
  const { charger, accent, mobile } = ctx
  const projets = (ctx.donnees?.projets || []).filter(Boolean)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COULEURS.sombre.fond)
  scene.fog = new THREE.Fog(COULEURS.sombre.fond, 6, 21)
  // le fond animé du monde, à l'infini derrière la brume
  const ciel = creerFond('ecrans', { accent: ctx.accent, couleurs: { sombre: { fond: '#04070f', trait: '#131b33' }, clair: { fond: '#e9ecf2', trait: '#cbd2df' } } })
  scene.add(ciel.mesh)

  // ── le mur d'écrans
  const mur = new THREE.Group(); scene.add(mur)
  const R = 8, COL = mobile ? 12 : 20, RANGS = 4
  const LT = (2 * Math.PI * R / COL) * 0.9, HT = LT / 1.6
  const geo = new THREE.PlaneGeometry(LT, HT)
  // une texture par projet, partagée par ses écrans ; chaque écran fait défiler
  // sa propre fenêtre sur la page (uniforms propres, même programme GPU)
  const bases = projets.map((p) => charger(p.img, p.titre || 'Projet'))
  const tuiles = []
  for (let c = 0; c < COL; c++) for (let r = 0; r < RANGS; r++) {
    const k = projets.length ? (c * 3 + r * 5) % projets.length : -1
    const tex = k >= 0 ? bases[k] : null
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0x1a2233, side: THREE.DoubleSide, toneMapped: false })
    const fenetre = { fen: { value: 1 }, dec: { value: 0 } }
    if (tex) {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, fenetre)
        sh.fragmentShader = 'uniform float fen;\nuniform float dec;\n' + sh.fragmentShader.replace('#include <map_fragment>',
          'vec4 sampledDiffuseColor = texture2D( map, vec2( vMapUv.x, vMapUv.y * fen + dec ) );\ndiffuseColor *= sampledDiffuseColor;')
      }
      mat.customProgramCacheKey = () => 'ecran-defilant'
    }
    const m = new THREE.Mesh(geo, mat)
    const a = (c / COL) * Math.PI * 2, y = 0.6 + r * (HT + 0.15)
    m.position.set(Math.sin(a) * R, y, -Math.cos(a) * R); m.lookAt(0, y, 0)
    m.userData = { base: m.position.clone(), rotZ: m.rotation.z, k, tex, fenetre, pop: 0, phase: c * 1.3 + r * 2.1, vit: 0.05 + ((c * 7 + r * 3) % 5) * 0.012 }
    mur.add(m); tuiles.push(m)
  }

  // ── sol, anneau, silhouette
  const sol = new THREE.Mesh(new THREE.CircleGeometry(8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(0.2) }))
  sol.rotation.x = -Math.PI / 2; scene.add(sol)
  const anneau = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.53, 128), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.45 }))
  anneau.rotation.x = -Math.PI / 2; anneau.position.y = 0.01; scene.add(anneau)
  const noir = new THREE.MeshBasicMaterial({ color: COULEURS.sombre.silhouette })
  const silhouette = new THREE.Group()
  const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 6, 16), noir); corps.position.y = 1.22
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), noir); tete.position.y = 1.72
  const jambe = new THREE.CapsuleGeometry(0.075, 0.7, 4, 10), bras = new THREE.CapsuleGeometry(0.06, 0.55, 4, 10)
  const jG = new THREE.Mesh(jambe, noir); jG.position.set(-0.1, 0.42, 0)
  const jD = new THREE.Mesh(jambe, noir); jD.position.set(0.1, 0.42, 0)
  const bG = new THREE.Mesh(bras, noir); bG.position.set(-0.27, 1.12, 0); bG.rotation.z = 0.08
  const bD = new THREE.Mesh(bras, noir); bD.position.set(0.27, 1.12, 0); bD.rotation.z = -0.08
  silhouette.add(corps, tete, jG, jD, bG, bD)
  silhouette.position.set(0, 0, -1.6); silhouette.scale.setScalar(0.82)
  scene.add(silhouette)

  // ── la porte (matériau fourni par le moteur) et le repère d'entrée
  const porte = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l, PORTE.h))
  porte.position.set(PORTE.x, PORTE.y, PORTE.z); scene.add(porte)
  const entree = new THREE.Object3D(); entree.position.set(ENTREE.x, ENTREE.y, ENTREE.z); scene.add(entree)

  // ── trajectoire : flânerie dans la salle, puis course vers la porte
  const cles = [
    { u: 0, pos: [0, 2, ENTREE.z - 1], regard: [0, 2, ENTREE.z - 11] },
    { u: 0.22, pos: [1.4, 1.8, 2.8], regard: [-4, 2.1, -5] },
    { u: 0.45, pos: [-1.1, 1.8, 1.4], regard: [3, 2, -6] },
    { u: 0.62, pos: [0, 1.9, -0.2], regard: [0, 2, -8] },
    { u: 0.85, pos: [0, 2, -5.4], regard: [0, 2, -12] },
    { u: 1, pos: [0, PORTE.y, PORTE.z - 1], regard: [0, PORTE.y, PORTE.z - 7] },
  ]

  let clair = !!ctx.clair
  const appliquerMode = (c) => {
    ciel.appliquerMode(c)
    clair = c
    const k = c ? COULEURS.clair : COULEURS.sombre
    scene.background.set(k.fond); scene.fog.color.set(k.fond)
    noir.color.set(k.silhouette)
    sol.material.color.set(accent).multiplyScalar(c ? 1 : 0.2)
    if (c) sol.material.color.lerp(new THREE.Color('#ffffff'), 0.72)
  }
  appliquerMode(clair)

  let vise = null
  const mondeP = new THREE.Vector3(), ecart = new THREE.Vector3(), axeY = new THREE.Vector3(0, 1, 0)

  return {
    nom: 'web', longueur: 1, scene, cles, porte, entree,
    mettreAJour({ t, dt, approche }) {
      ciel.mettreAJour(t)
      mur.rotation.y = 0.2 + t * 0.03 * (1 - approche)
      silhouette.rotation.y = Math.sin(t * 0.5) * 0.08
      const k = 1 - Math.exp(-dt * 8)
      for (const m of tuiles) {
        const d = m.userData
        // le site défile dans l'écran
        if (d.tex?.userData.chargee) {
          const fen = Math.min(1, d.tex.userData.aspect / 1.6) * 0.62 // on ne voit qu'une partie de la page : elle défile
          d.fenetre.fen.value = fen
          d.fenetre.dec.value = (1 - fen) * (0.5 + 0.5 * Math.sin(t * d.vit + d.phase))
        }
        d.pop += ((m === vise ? 1 : 0) - d.pop) * k
        m.position.copy(d.base).multiplyScalar(1 - d.pop * 0.08)
        m.scale.setScalar(1 + d.pop * 0.16)
        m.rotation.z = d.rotZ // lookAt peut donner (π, θ, π) : garder son z d'origine
        // le mur s'ouvre autour de la porte
        if (approche > 0) {
          mondeP.copy(m.position).applyAxisAngle(axeY, mur.rotation.y)
          ecart.set(mondeP.x - PORTE.x, mondeP.y - PORTE.y, 0)
          const dist = Math.max(0.6, ecart.length())
          const force = (approche ** 1.4) * 14 / (dist * dist) * (mondeP.z < 0 ? 1 : 0)
          ecart.normalize().multiplyScalar(force); ecart.z = -force * 0.5
          ecart.applyAxisAngle(axeY, -mur.rotation.y)
          m.position.add(ecart)
          m.rotation.z = d.rotZ + ((d.phase % 2) - 1) * Math.min(0.6, force * 0.12)
        }
        const eteint = (clair ? 0.85 : 1) * (1 - approche * 0.65) * (vise && m !== vise ? 0.6 : 1)
        m.material.color.setScalar(d.tex ? eteint : eteint * 0.15)
      }
    },
    viser(rayon) {
      const h = rayon.intersectObjects(tuiles, false)[0]?.object
      vise = h && h.userData.k >= 0 ? h : null
      return vise ? { type: 'projet', donnee: projets[vise.userData.k] } : null
    },
    appliquerMode,
    liberer() {
      scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material && o !== porte) o.material.dispose?.() })
    },
  }
}
