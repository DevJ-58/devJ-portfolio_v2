// Moteur du voyage : une progression continue et bouclée traverse une suite de
// mondes. Chaque monde a sa trajectoire de caméra et une porte de sortie qui
// montre, en direct, le monde suivant. On change de monde quand la progression
// passe la frontière : la trajectoire de chaque monde se termine juste derrière
// sa porte, et la suivante commence juste derrière l'entrée du monde suivant.
//
// Convention de continuité (vérifiée en développement) :
//   dernière clé d'un monde  = repère de sa porte,   (0, 0, -1), regard vers -z ;
//   première clé du suivant  = repère de son entrée, (0, 0, -1), regard vers -z.
import * as THREE from 'three'
import { creerProgression } from './noyau/progression.js'
import { creerTrajectoire } from './noyau/trajectoire.js'
import { cameraDeSortie, aFranchi, estPassee, creerMateriauPorte } from './noyau/portail.js'
import { creerPostTraitement } from './noyau/postTraitement.js'
import { creerChargeur } from './noyau/textures.js'
import { decouper } from './decoupage.js'

export { decouper }

const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const DEBUT_APPROCHE = 0.55 // l'approche de la porte occupe les 45 derniers % d'un monde

export function creerMoteur({ toile, mondes: fabriques, donnees, accent, clair, rappels = {} }) {
  const mobile = window.innerWidth < 760
  const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const chargeur = creerChargeur()
  const ctx = { renderer, charger: chargeur.charger, accent, clair, donnees, mobile }
  const mondes = fabriques.map((f) => f(ctx))
  const longueur = mondes.reduce((s, m) => s + m.longueur, 0)
  const debuts = mondes.map((_, i) => mondes.slice(0, i).reduce((s, m) => s + m.longueur, 0))
  const progression = creerProgression({ longueur })
  const trajectoires = mondes.map((m) => creerTrajectoire(m.cles))

  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 140)
  const cameraB = camera.clone()
  const cible = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
  const souris = new THREE.Vector2(), sourisL = new THREE.Vector2()
  const rayon = new THREE.Raycaster()

  const rtScene = new THREE.WebGLRenderTarget(1, 1, { samples: 4 })
  const rtPorte = new THREE.WebGLRenderTarget(1, 1, { samples: 4 })
  rtScene.texture.colorSpace = rtPorte.texture.colorSpace = THREE.SRGBColorSpace
  mondes.forEach((m) => {
    m.porte.material = creerMateriauPorte({ accent })
    m.porte.material.uniforms.tMonde.value = rtPorte.texture
  })
  const post = creerPostTraitement(renderer)

  // en développement : chaque trajectoire doit traverser sa porte
  if (import.meta.env?.DEV) {
    const a = { position: new THREE.Vector3(), regard: new THREE.Vector3() }, b = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
    mondes.forEach((m, i) => {
      trajectoires[i].echantillonner(0.9, a); trajectoires[i].echantillonner(1, b)
      const p = m.porte.geometry.parameters
      if (!aFranchi(a.position, b.position, m.porte, (p.width * m.porte.scale.x) / 2, (p.height * m.porte.scale.y) / 2)) console.warn(`[voyage] la trajectoire du monde « ${m.nom} » ne traverse pas sa porte`)
    })
  }

  const frustum = new THREE.Frustum(), mat = new THREE.Matrix4()
  const visible = (objet, cam) => {
    cam.updateMatrixWorld(); mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(mat)
    return frustum.intersectsObject(objet)
  }

  const taille = () => {
    const w = window.innerWidth, h = window.innerHeight, pr = renderer.getPixelRatio()
    renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.fov = w / h < 0.8 ? 70 : 55; camera.updateProjectionMatrix()
    rtScene.setSize(Math.round(w * pr), Math.round(h * pr)); rtPorte.setSize(Math.round(w * pr), Math.round(h * pr))
    mondes.forEach((m) => m.porte.material.uniforms.res.value.set(Math.round(w * pr), Math.round(h * pr)))
  }
  taille()
  window.addEventListener('resize', taille)

  const etat = { index: 0, u: 0, tours: 0 }
  let indexPrec = -1, uPrec = -1, choc = 0, vise = null, raf = 0, dernier = performance.now(), arret = false
  const respiration = new THREE.Vector3(), local = new THREE.Vector3()
  const plan = new THREE.Plane(), plans = [plan], normale = new THREE.Vector3()

  const image = (now) => {
    raf = requestAnimationFrame(image)
    const dt = Math.min(0.05, (now - dernier) / 1000); dernier = now
    const t = now / 1000
    sourisL.lerp(souris, 1 - Math.exp(-dt * 4))
    const r = progression.avancer(dt)
    const { index, u } = decouper(r.pos, mondes)
    etat.index = index; etat.u = u; etat.tours = r.tours
    const monde = mondes[index], suivant = mondes[(index + 1) % mondes.length]
    if (index !== indexPrec) { if (indexPrec !== -1) choc = 1; indexPrec = index; uPrec = -1 }
    if (Math.abs(u - uPrec) > 0.004) { uPrec = u; rappels.surMonde?.(index, u) }
    // médias : seul le monde courant (et le suivant, vu par la porte) joue
    mondes.forEach((m, i) => {
      const a = i === index || (m === suivant && u > 0.7)
      if (m.actif !== a) { m.actif = a; m.activer?.(a) }
    })

    // caméra : trajectoire + respiration + regard à la souris (la caméra ne s'arrête jamais)
    trajectoires[index].echantillonner(u, cible)
    respiration.set(Math.sin(t * 0.6) * 0.05, Math.sin(t * 0.9) * 0.04, 0)
    const libre = 1 - clamp01((u - 0.85) / 0.1) // près de la porte, la souris ne dévie plus la caméra
    camera.position.copy(cible.position).add(respiration)
    camera.position.x += sourisL.x * 0.3 * libre; camera.position.y += sourisL.y * 0.12 * libre
    cible.regard.x += sourisL.x * 1.2 * libre; cible.regard.y += sourisL.y * 0.45 * libre
    camera.lookAt(cible.regard)
    camera.updateMatrixWorld()

    const approche = clamp01((u - DEBUT_APPROCHE) / (1 - DEBUT_APPROCHE))
    monde.mettreAJour({ t, dt, u, approche, souris: sourisL, camera, clair: ctx.clair })

    // déjà passée de l'autre côté de la porte : on est dans le monde suivant
    const traversee = estPassee(monde.porte, camera.position, camera.near, approche)

    // visée
    rayon.setFromCamera(sourisL, camera)
    const v = traversee ? null : monde.viser(rayon)
    if ((v?.donnee || null) !== (vise?.donnee || null)) { vise = v; rappels.surVise?.(v) }

    if (traversee) {
      cameraDeSortie(camera, monde.porte, suivant.entree, cameraB)
      if (suivant !== monde) suivant.mettreAJour({ t, dt, u: 0, approche: 0, souris: sourisL, camera: cameraB, clair: ctx.clair })
      suivant.porte.visible = false // sa cible n'est pas à jour pendant le passage
      renderer.setRenderTarget(rtScene); renderer.render(suivant.scene, cameraB)
      suivant.porte.visible = true
      post.rendre(rtScene.texture, { temps: t, choc, vitesse: r.vitesse })
      choc *= Math.exp(-dt * 3.5)
      return
    }

    // le monde suivant, vu à travers la porte
    if (visible(monde.porte, camera)) {
      cameraDeSortie(camera, monde.porte, suivant.entree, cameraB)
      if (suivant !== monde) suivant.mettreAJour({ t, dt, u: 0, approche: 0, souris: sourisL, camera: cameraB, clair: ctx.clair })
      monde.porte.visible = false
      // ce qui se trouve derrière l'entrée du monde suivant ne doit pas boucher la vue
      suivant.entree.updateMatrixWorld()
      normale.set(0, 0, -1).transformDirection(suivant.entree.matrixWorld)
      plan.setFromNormalAndCoplanarPoint(normale, suivant.entree.getWorldPosition(local))
      renderer.clippingPlanes = plans
      suivant.porte.visible = false // elle lirait la cible qu'on est en train d'écrire
      renderer.setRenderTarget(rtPorte); renderer.render(suivant.scene, cameraB)
      suivant.porte.visible = true
      renderer.clippingPlanes = []
      monde.porte.visible = true
      const pu = monde.porte.material.uniforms; pu.temps.value = t; pu.approche.value = approche
    }
    renderer.setRenderTarget(rtScene); renderer.render(monde.scene, camera)
    post.rendre(rtScene.texture, { temps: t, choc, vitesse: r.vitesse })
    choc *= Math.exp(-dt * 3.5)
  }

  const reprendre = () => { if (arret) return; dernier = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(image) }
  const surVisibilite = () => {
    if (document.hidden) { cancelAnimationFrame(raf); mondes.forEach((m) => { if (m.actif) { m.actif = false; m.activer?.(false) } }) } else reprendre()
  }
  document.addEventListener('visibilitychange', surVisibilite)
  raf = requestAnimationFrame(image)

  return {
    pousser(delta) { progression.pousser(delta) },
    allerAuMonde(i) { progression.aller(debuts[i] + mondes[i].longueur * 0.08) },
    definirMode(c) { ctx.clair = c; mondes.forEach((m) => m.appliquerMode(c)) },
    definirSouris(x, y, immediat = false) { souris.set(x, y); if (immediat) sourisL.set(x, y) },
    cliquer() { if (vise) rappels.surClic?.(vise); return vise },
    get longueur() { return longueur },
    get etat() { return { ...etat } },
    liberer() {
      arret = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', taille)
      document.removeEventListener('visibilitychange', surVisibilite)
      mondes.forEach((m) => { m.porte.material.dispose(); m.liberer() })
      chargeur.liberer(); post.liberer(); rtScene.dispose(); rtPorte.dispose(); renderer.dispose()
    },
  }
}
