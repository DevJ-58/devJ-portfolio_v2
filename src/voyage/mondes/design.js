// Monde 2 — le design : une galerie de papier où les affiches pendent à des
// fils, se balancent, et qu'une lumière traverse lentement. Au bout du chemin,
// la dernière affiche se déplie comme une porte de papier sur le monde suivant.
import * as THREE from 'three'
import { creerFond } from '../noyau/fond.js'
import { creationsDepart } from '../donnees/creationsDepart.js'

const H = 1.6 // hauteur d'une affiche
const Y_CAM = 1.75
const PORTE = { x: 0, y: Y_CAM, z: -42, l: 1.5, h: 2.15 }
const ENTREE = { x: 0, y: Y_CAM, z: 5 }
const COULEURS = {
  clair: { fond: '#ece7de', sol: '#e2dccf', fil: '#5b5246', ombre: 0.22, eclat: 0.1, affiche: 0.96, verso: '#f4f0e8' },
  sombre: { fond: '#15130f', sol: '#0e0c09', fil: '#8a8070', ombre: 0.5, eclat: 0.2, affiche: 0.9, verso: '#2a261f' },
}
const verso = { value: new THREE.Color(COULEURS.clair.verso) }

// lumière qui glisse : une bande plus claire traverse l'affiche (dans son shader)
function materiauAffiche(tex, lumiere) {
  const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lumiere, { verso })
    sh.fragmentShader = 'uniform float temps;\nuniform float phase;\nuniform float eclat;\nuniform vec3 verso;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (!gl_FrontFacing) diffuseColor.rgb = verso; // le dos d'une affiche : du papier nu
      float axe = vMapUv.x * 0.55 + vMapUv.y * 0.45;
      float centre = fract(temps * 0.045 + phase) * 1.8 - 0.4;
      diffuseColor.rgb += eclat * smoothstep(0.16, 0.0, abs(axe - centre));`)
  }
  m.customProgramCacheKey = () => 'affiche-lumiere'
  return m
}

// ombre portée : un rectangle aux bords doux, derrière l'affiche
const ombreGeo = new THREE.PlaneGeometry(1, 1)
function materiauOmbre() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { force: { value: 0.22 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float force; varying vec2 vUv;
      void main(){ vec2 d = abs(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.78, 1.0, d.x)) * (1.0 - smoothstep(0.82, 1.0, d.y));
      gl_FragColor = vec4(0.0, 0.0, 0.0, a * force); }`,
  })
}

export function creerMondeDesign(ctx) {
  const { charger } = ctx
  const donnees = ctx.donnees?.creations?.length ? ctx.donnees.creations : creationsDepart
  const affichesDonnees = donnees.filter((c) => !c.type || c.type === 'affiche')
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COULEURS.clair.fond)
  scene.fog = new THREE.Fog(COULEURS.clair.fond, 9, 30)
  // le fond animé du monde, à l'infini derrière la brume
  const ciel = creerFond('trame', { accent: ctx.accent, couleurs: { sombre: { fond: '#15130f', trait: '#2b261e' }, clair: { fond: '#ece7de', trait: '#d6cebf' } } })
  scene.add(ciel.mesh)

  const sol = new THREE.Mesh(new THREE.PlaneGeometry(40, 80), new THREE.MeshBasicMaterial({ color: COULEURS.clair.sol }))
  sol.rotation.x = -Math.PI / 2; sol.position.set(0, 0, -20); scene.add(sol)
  const filMat = new THREE.LineBasicMaterial({ color: COULEURS.clair.fil, transparent: true, opacity: 0.55 })
  const ombres = []

  // ── les affiches suspendues, en quinconce de part et d'autre du chemin
  const affiches = []
  const n = Math.min(affichesDonnees.length, 22)
  for (let i = 0; i < n; i++) {
    const d = affichesDonnees[i]
    const cote = i % 2 ? 1 : -1
    const z = 0.5 - i * 1.6
    const x = cote * (1.45 + ((i * 7) % 3) * 0.3)
    const haut = 2.55 + ((i * 5) % 4) * 0.12
    const lumiere = { temps: { value: 0 }, phase: { value: (i * 0.37) % 1 }, eclat: { value: COULEURS.clair.eclat } }
    const tex = charger(d.img, d.titre)
    const pivot = new THREE.Group() // accroché en haut : il se balance
    pivot.position.set(x, haut, z)
    const support = new THREE.Group(); pivot.add(support) // tourne vers le visiteur au survol
    const papier = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materiauAffiche(tex, lumiere))
    const ombre = new THREE.Mesh(ombreGeo, materiauOmbre()); ombres.push(ombre)
    const fils = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.38, 0, 0), new THREE.Vector3(-0.38, 7, 0), new THREE.Vector3(0.38, 0, 0), new THREE.Vector3(0.38, 7, 0),
    ]), filMat)
    support.add(ombre, papier, fils)
    scene.add(pivot)
    const repos = -cote * 0.42 // tournée vers le chemin
    support.rotation.y = repos
    const a = { pivot, support, papier, ombre, fils, tex, lumiere, donnee: d, repos, pop: 0, phase: i * 1.7, aspect: 0 }
    papier.userData.affiche = a
    affiches.push(a)
  }
  const poser = (a, aspect) => {
    a.aspect = aspect
    const l = H * aspect
    a.papier.scale.set(l, H, 1); a.papier.position.y = -H / 2
    a.ombre.scale.set(l * 1.08, H * 1.06, 1); a.ombre.position.set(0.07, -H / 2 - 0.08, -0.04)
    a.fils.scale.x = l
  }
  affiches.forEach((a) => poser(a, a.tex.userData.aspect || 0.7))

  // ── la porte de papier : la dernière affiche, pivot sur son bord gauche
  const derniere = affichesDonnees[affichesDonnees.length - 1] || { img: null, titre: 'Design' }
  const texPorte = charger(derniere.img, derniere.titre)
  const lumierePorte = { temps: { value: 0 }, phase: { value: 0.1 }, eclat: { value: COULEURS.clair.eclat } }
  const charniere = new THREE.Group(); charniere.position.set(PORTE.x - PORTE.l / 2, PORTE.y, PORTE.z); scene.add(charniere)
  const feuille = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l, PORTE.h), materiauAffiche(texPorte, lumierePorte))
  feuille.position.x = PORTE.l / 2; charniere.add(feuille)
  const ombrePorte = new THREE.Mesh(ombreGeo, materiauOmbre()); ombres.push(ombrePorte)
  ombrePorte.scale.set(PORTE.l * 1.08, PORTE.h * 1.05, 1); ombrePorte.position.set(PORTE.x + 0.08, PORTE.y - 0.08, PORTE.z - 0.06); scene.add(ombrePorte)
  const filsPorte = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.5, PORTE.h / 2, 0), new THREE.Vector3(-0.5, 7, 0), new THREE.Vector3(0.5, PORTE.h / 2, 0), new THREE.Vector3(0.5, 7, 0),
  ]), filMat)
  filsPorte.position.set(PORTE.x, PORTE.y, PORTE.z - 0.03); scene.add(filsPorte)

  // la surface porte (matériau fourni par le moteur), juste derrière la feuille
  const porte = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l, PORTE.h))
  porte.position.set(PORTE.x, PORTE.y, PORTE.z - 0.02); scene.add(porte)
  const entree = new THREE.Object3D(); entree.position.set(ENTREE.x, ENTREE.y, ENTREE.z); scene.add(entree)

  // la feuille garde le cadrage de son image (« cover ») sur un format fixe
  const cadrerPorte = () => {
    const a = texPorte.userData.aspect || PORTE.l / PORTE.h, cible = PORTE.l / PORTE.h
    if (a > cible) { texPorte.repeat.set(cible / a, 1); texPorte.offset.set((1 - cible / a) / 2, 0) }
    else { texPorte.repeat.set(1, a / cible); texPorte.offset.set(0, (1 - a / cible) / 2) }
  }

  // ── trajectoire : on avance en ondulant entre les affiches (≈ 46 unités)
  const cles = [
    { u: 0, pos: [0, Y_CAM, ENTREE.z - 1], regard: [0, Y_CAM, ENTREE.z - 11] },
    { u: 0.15, pos: [0.5, Y_CAM, -3], regard: [-2.2, 1.8, -9] },
    { u: 0.32, pos: [-0.5, Y_CAM, -11], regard: [2.2, 1.8, -17] },
    { u: 0.5, pos: [0.45, Y_CAM, -19], regard: [-2.2, 1.8, -25] },
    { u: 0.68, pos: [-0.35, Y_CAM, -27.5], regard: [0.6, 1.8, -36] },
    { u: 0.85, pos: [0, Y_CAM, -37.5], regard: [0, Y_CAM, -44] },
    { u: 1, pos: [0, PORTE.y, PORTE.z - 1], regard: [0, PORTE.y, PORTE.z - 7] },
  ]

  let clair = true
  const appliquerMode = (c) => {
    ciel.appliquerMode(c)
    clair = c
    const k = c ? COULEURS.clair : COULEURS.sombre
    scene.background.set(k.fond); scene.fog.color.set(k.fond)
    sol.material.color.set(k.sol); filMat.color.set(k.fil); verso.value.set(k.verso)
    ombres.forEach((o) => { o.material.uniforms.force.value = k.ombre })
    affiches.forEach((a) => { a.lumiere.eclat.value = k.eclat; a.papier.material.color.setScalar(k.affiche) })
    lumierePorte.eclat.value = k.eclat; feuille.material.color.setScalar(k.affiche)
  }
  appliquerMode(!!ctx.clair)

  let vise = null
  const versCam = new THREE.Vector3()

  return {
    nom: 'design', longueur: 1, scene, cles, porte, entree,
    mettreAJour({ t, dt, approche, camera }) {
      ciel.mettreAJour(t)
      const k = 1 - Math.exp(-dt * 6)
      for (const a of affiches) {
        if (a.tex.userData.chargee && a.aspect !== a.tex.userData.aspect) poser(a, a.tex.userData.aspect)
        a.lumiere.temps.value = t
        a.pivot.rotation.z = Math.sin(t * 0.7 + a.phase) * 0.035 * (1 - a.pop)
        a.pivot.rotation.x = Math.sin(t * 0.5 + a.phase * 1.3) * 0.025 * (1 - a.pop)
        a.pop += ((a === vise ? 1 : 0) - a.pop) * k
        // au survol, l'affiche se tourne de face vers le visiteur
        a.pivot.getWorldPosition(versCam); versCam.subVectors(camera.position, versCam)
        const face = Math.atan2(versCam.x, versCam.z)
        a.support.rotation.y = a.repos + (face - a.repos) * a.pop
        a.support.position.z = a.pop * 0.25
      }
      lumierePorte.temps.value = t
      if (texPorte.userData.chargee && !texPorte.userData.cadree) { cadrerPorte(); texPorte.userData.cadree = true }
      // la porte de papier se déplie : 0 → −100° quand l'approche passe de 0.3 à 1
      const o = THREE.MathUtils.clamp((approche - 0.3) / 0.7, 0, 1)
      const ouverture = o * o * (3 - 2 * o)
      charniere.rotation.y = -THREE.MathUtils.degToRad(100) * ouverture
      charniere.rotation.z = Math.sin(t * 0.8) * 0.01 * (1 - ouverture)
      ombrePorte.material.uniforms.force.value = (clair ? COULEURS.clair : COULEURS.sombre).ombre * (1 - ouverture)
    },
    viser(rayon) {
      const h = rayon.intersectObjects(affiches.map((a) => a.papier), false)[0]?.object
      vise = h ? h.userData.affiche : null
      return vise ? { type: 'affiche', donnee: vise.donnee } : null
    },
    appliquerMode,
    liberer() {
      scene.traverse((o) => { if (o !== porte) { o.geometry?.dispose?.(); o.material?.dispose?.() } })
    },
  }
}
