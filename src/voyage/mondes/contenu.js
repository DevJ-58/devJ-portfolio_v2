// Monde 4 — le contenu : un puits. On s'approche du bord, on bascule, et on
// tombe en hélice le long d'une paroi couverte de téléphones qui jouent les
// TikTok de Fréjus. Au fond, un grand téléphone debout : son écran s'élargit,
// sa coque s'ouvre en deux, et le monde suivant apparaît.
import * as THREE from 'three'
import { creerFond } from '../noyau/fond.js'
import { creerVideos, plusProches } from '../noyau/videos.js'
import { contenusDepart } from '../donnees/contenusDepart.js'

const Y = 1.7
const ENTREE = { x: 0, y: Y, z: 5 }
const C = { x: 0, z: -9 } // axe du puits
const R_PUITS = 4.2, R_TEL = 3.3, FOND = -44, BAISSE = 3.2 // BAISSE : de combien le regard plonge
const PORTE = { x: 0, y: -42.6, z: -12.2, l: 3.6, h: 2.4 }
const PAS_Y = 1.45, Y0 = -3
// la caméra descend de Y_HAUT à Y_BAS en regardant BAISSE plus bas. L'hélice fait
// exactement deux tours entre le premier et le dernier point regardé, et ces deux
// points sont sur la paroi d'en face (cap −z) : pas de demi-tour au fond du puits.
const Y_HAUT = -1, Y_BAS = -37
const PAS_A = (4 * Math.PI) / ((Y_HAUT - Y_BAS) / PAS_Y)
const A0 = 1.5 * Math.PI - PAS_A * ((Y0 - (Y_HAUT - BAISSE)) / PAS_Y)
const ECRAN = { l: 1.3, h: 1.3 * 16 / 9 }
const COULEURS = {
  sombre: { fond: '#0a0d18', paroi: '#0f1322', anneau: '#262d47', coque: '#151a2b', lum: 1 },
  clair: { fond: '#e8ecf4', paroi: '#dde2ec', anneau: '#b9c1d3', coque: '#1b2030', lum: 0.95 },
}

// angle de la paroi où se trouve le téléphone placé à la hauteur y
const angleA = (y) => A0 + PAS_A * ((Y0 - y) / PAS_Y)

function rectArrondi(l, h, r) {
  const s = new THREE.Shape(), x = -l / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + l - r, y); s.quadraticCurveTo(x + l, y, x + l, y + r)
  s.lineTo(x + l, y + h - r); s.quadraticCurveTo(x + l, y + h, x + l - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  return new THREE.ShapeGeometry(s, 6)
}

export function creerMondeContenu(ctx) {
  const { charger, accent } = ctx
  const donnees = ctx.donnees?.contenus?.length ? ctx.donnees.contenus : contenusDepart
  const videos = creerVideos({ charger, dom: !ctx.sansDom && typeof document !== 'undefined' })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COULEURS.sombre.fond)
  scene.fog = new THREE.Fog(COULEURS.sombre.fond, 6, 26)
  // le fond animé du monde, à l'infini derrière la brume
  const ciel = creerFond('flux', { accent: ctx.accent, couleurs: { sombre: { fond: '#0a0d18', trait: '#1a2140' }, clair: { fond: '#e8ecf4', trait: '#c8cfdf' } } })
  scene.add(ciel.mesh)

  // ── le sol percé, le bord du puits, la paroi, les anneaux
  const sol = new THREE.Mesh(new THREE.RingGeometry(R_PUITS, 40, 64), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.paroi }))
  sol.rotation.x = -Math.PI / 2; sol.position.set(C.x, 0, C.z); scene.add(sol)
  const bord = new THREE.Mesh(new THREE.TorusGeometry(R_PUITS, 0.03, 6, 96), new THREE.MeshBasicMaterial({ color: accent }))
  bord.rotation.x = Math.PI / 2; bord.position.set(C.x, 0.01, C.z); scene.add(bord)
  const paroi = new THREE.Mesh(new THREE.CylinderGeometry(R_PUITS, R_PUITS, -FOND + 2, 48, 1, true), ciel.materiauParoi({ rayon: R_PUITS, brume: [6, 26] }))
  paroi.position.set(C.x, FOND / 2 - 1, C.z); scene.add(paroi)
  const fond = new THREE.Mesh(new THREE.CircleGeometry(R_PUITS, 48), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.paroi }))
  fond.rotation.x = -Math.PI / 2; fond.position.set(C.x, FOND, C.z); scene.add(fond)
  const anneaux = []
  const geoAnneau = new THREE.TorusGeometry(R_PUITS - 0.05, 0.015, 4, 96)
  for (let y = -6; y > FOND; y -= 6) {
    const a = new THREE.Mesh(geoAnneau, new THREE.MeshBasicMaterial({ color: COULEURS.sombre.anneau }))
    a.rotation.x = Math.PI / 2; a.position.set(C.x, y, C.z); scene.add(a); anneaux.push(a)
  }

  // ── les téléphones, en hélice sur la paroi, tournés vers l'axe
  const geoCoque = rectArrondi(ECRAN.l + 0.1, ECRAN.h + 0.22, 0.1)
  const geoEcran = new THREE.PlaneGeometry(ECRAN.l, ECRAN.h)
  const telephones = []
  const n = donnees.length ? Math.max(26, donnees.length) : 0
  for (let i = 0; i < n; i++) {
    const d = donnees[i % donnees.length]
    const lot = videos.video(d.video, d.img, d.titre)
    const y = Y0 - i * PAS_Y, a = angleA(y)
    const groupe = new THREE.Group()
    groupe.position.set(C.x + Math.cos(a) * R_TEL, y, C.z + Math.sin(a) * R_TEL)
    groupe.lookAt(C.x, y, C.z)
    const coque = new THREE.Mesh(geoCoque, new THREE.MeshBasicMaterial({ color: COULEURS.sombre.coque }))
    const ecran = new THREE.Mesh(geoEcran, new THREE.MeshBasicMaterial({ map: lot.texture, toneMapped: false }))
    ecran.position.z = 0.01
    groupe.add(coque, ecran); scene.add(groupe)
    const t = { groupe, coque, ecran, lot, donnee: d, pop: 0, base: groupe.position.clone(), quat: groupe.quaternion.clone(), vers: new THREE.Vector3(C.x - groupe.position.x, 0, C.z - groupe.position.z).normalize(), phase: i * 1.7 }
    ecran.userData.tel = t
    telephones.push(t)
  }

  // ── le grand téléphone du fond : derrière son écran, la porte
  const dPorte = donnees[0] || { titre: 'Contenu' }
  const lotPorte = videos.video(dPorte.video, dPorte.img, dPorte.titre)
  const porte = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l, PORTE.h))
  porte.position.set(PORTE.x, PORTE.y, PORTE.z); scene.add(porte)
  const L_GRAND = PORTE.h * 9 / 16
  const grandEcran = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lotPorte.texture, toneMapped: false, transparent: true }))
  grandEcran.scale.set(L_GRAND, PORTE.h, 1); grandEcran.position.set(PORTE.x, PORTE.y, PORTE.z + 0.02); scene.add(grandEcran)
  const moities = [-1, 1].map((cote) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L_GRAND / 2 + 0.12, PORTE.h + 0.36), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.coque, transparent: true }))
    m.userData.cote = cote
    m.position.set(PORTE.x + cote * (L_GRAND / 4 + 0.06), PORTE.y, PORTE.z + 0.01); scene.add(m)
    return m
  })

  const entree = new THREE.Object3D(); entree.position.set(ENTREE.x, ENTREE.y, ENTREE.z); scene.add(entree)

  // ── trajectoire : le bord, la bascule, la chute en hélice, le redressement au fond
  const cles = [
    { u: 0, pos: [0, Y, ENTREE.z - 1], regard: [0, Y, ENTREE.z - 11] },
    { u: 0.08, pos: [0, 1.3, -4.2], regard: [0, -3.2, -9.5] },
  ]
  const NH = 16
  for (let k = 0; k < NH; k++) {
    const f = k / (NH - 1), y = Y_HAUT + (Y_BAS - Y_HAUT) * f
    const a = angleA(y - BAISSE)
    cles.push({
      u: 0.15 + f * 0.63,
      pos: [C.x - Math.cos(a) * 1.2, y, C.z - Math.sin(a) * 1.2],
      regard: [C.x + Math.cos(a) * R_TEL, y - BAISSE, C.z + Math.sin(a) * R_TEL],
    })
  }
  cles.push(
    { u: 0.88, pos: [PORTE.x, PORTE.y + 1.2, PORTE.z + 5.6], regard: [PORTE.x, PORTE.y, PORTE.z - 4] },
    { u: 1, pos: [PORTE.x, PORTE.y, PORTE.z - 1], regard: [PORTE.x, PORTE.y, PORTE.z - 7] },
  )

  let clair = false, courant = false, vise = null
  const appliquerMode = (c) => {
    ciel.appliquerMode(c)
    clair = c
    const k = c ? COULEURS.clair : COULEURS.sombre
    scene.background.set(k.fond); scene.fog.color.set(k.fond)
    sol.material.color.set(k.paroi); fond.material.color.set(k.paroi)
    anneaux.forEach((a) => a.material.color.set(k.anneau))
    telephones.forEach((t) => t.coque.material.color.set(k.coque)); moities.forEach((m) => m.material.color.set(k.coque))
  }
  appliquerMode(!!ctx.clair)

  const positions = [...telephones.map((t) => t.base), new THREE.Vector3(PORTE.x, PORTE.y, PORTE.z)]
  const q = new THREE.Quaternion(), axeY = new THREE.Vector3(0, 1, 0)
  const lisse = (a, b, x) => { const v = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }

  return {
    nom: 'contenu', longueur: 1, scene, cles, porte, entree,
    activer(a) { courant = a; videos.activer(a) },
    mettreAJour({ t, dt, approche, camera }) {
      ciel.mettreAJour(t)
      const k = 1 - Math.exp(-Math.max(0, dt) * 7)
      const lum = clair ? COULEURS.clair.lum : 1
      for (const tel of telephones) {
        if (tel.ecran.material.map !== tel.lot.texture) { tel.ecran.material.map = tel.lot.texture; tel.ecran.material.needsUpdate = true }
        tel.pop += ((tel === vise ? 1 : 0) - tel.pop) * k
        // chaque téléphone se balance doucement, et s'avance quand on le vise
        tel.groupe.position.copy(tel.base).addScaledVector(tel.vers, tel.pop * 0.3)
        tel.groupe.position.y += Math.sin(t * 0.9 + tel.phase) * 0.06
        tel.groupe.quaternion.copy(tel.quat).multiply(q.setFromAxisAngle(axeY, Math.sin(t * 0.7 + tel.phase) * 0.1))
        tel.ecran.material.color.setScalar(lum * (vise && tel !== vise ? 0.6 : 1))
      }
      // le grand écran s'élargit jusqu'à la porte et s'efface ; la coque s'ouvre
      if (grandEcran.material.map !== lotPorte.texture) { grandEcran.material.map = lotPorte.texture; grandEcran.material.needsUpdate = true }
      const e = lisse(0.3, 0.75, approche), f = lisse(0.55, 0.9, approche)
      grandEcran.scale.x = L_GRAND + (PORTE.l - L_GRAND) * e
      grandEcran.material.opacity = 1 - f
      grandEcran.material.color.setScalar(lum)
      grandEcran.visible = f < 0.999
      for (const m of moities) {
        m.position.x = PORTE.x + m.userData.cote * (L_GRAND / 4 + 0.06 + (PORTE.l / 2 - L_GRAND / 4 + 0.3) * e)
        m.material.opacity = 1 - f
        m.visible = f < 0.999
      }
      if (courant) videos.jouer(plusProches(positions, camera.position, 4))
    },
    viser(rayon) {
      const h = rayon.intersectObjects(telephones.map((t) => t.ecran), false)[0]?.object
      vise = h ? h.userData.tel : null
      return vise ? { type: 'contenu', donnee: vise.donnee } : null
    },
    appliquerMode,
    liberer() {
      videos.liberer()
      scene.traverse((o) => { if (o !== porte) { o.geometry?.dispose?.(); o.material?.dispose?.() } })
      porte.geometry.dispose()
    },
  }
}
