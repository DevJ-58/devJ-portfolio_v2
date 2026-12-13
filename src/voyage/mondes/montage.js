// Monde 3 — le montage : une salle de montage dans le noir. Une timeline court
// au sol (clips, tête de lecture), deux pellicules défilent au-dessus, et des
// écrans jouent les montages de Fréjus. On longe la timeline ; au bout, le
// dernier écran éclate en pixels qui s'envolent vers nous et ouvrent le monde suivant.
import * as THREE from 'three'
import { creerFond } from '../noyau/fond.js'
import { creerVideos, plusProches } from '../noyau/videos.js'
import { montagesDepart } from '../donnees/montagesDepart.js'

const Y = 1.7
const ENTREE = { x: 0, y: Y, z: 5 }
const PORTE = { x: 32, y: 1.8, z: -4, l: 3.2, h: 1.8 }
const CELLULES = { x: 48, y: 27 }
const H_ECRAN = 1.9
const COULEURS = {
  sombre: { fond: '#07060a', sol: '#0d0c12', piste: '#15141c', cadre: '#1c1b24', lum: 1, pellicule: '#141319' },
  clair: { fond: '#e7e4ee', sol: '#dcd8e4', piste: '#cfcad9', cadre: '#c4bfd0', lum: 0.95, pellicule: '#2a2733' },
}

// pellicule : bande sombre perforée, cases claires — dessinée une fois
function texturePellicule() {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const g = c.getContext('2d')
  g.fillStyle = '#111'; g.fillRect(0, 0, 512, 96)
  g.fillStyle = '#e9e6ef'
  for (let x = 6; x < 512; x += 32) { g.fillRect(x, 8, 14, 10); g.fillRect(x, 78, 14, 10) }
  g.fillStyle = '#2b2933'
  for (let x = 4; x < 512; x += 128) g.fillRect(x, 24, 120, 48)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  return t
}

// l'éclatement : une grille de cellules qui échantillonnent la vidéo de la porte
const VERT_ECLAT = /* glsl */`
uniform float progres; uniform vec2 taille; uniform vec2 grille;
attribute vec2 aCase; attribute float aAlea;
varying vec2 vUv; varying float vAlpha;
void main(){
  vec2 pas = 1.0 / grille;
  vUv = aCase + uv * pas;
  float t = clamp((progres - aAlea * 0.45) / 0.55, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 p = position;
  float a = t * (aAlea - 0.5) * 7.0;
  p.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xy * (1.0 - 0.4 * t);
  vec4 centre = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec2 dir = centre.xy / (taille * 0.5);
  centre.xy += dir * t * (1.6 + aAlea * 2.0);
  centre.z += t * t * (3.0 + aAlea * 5.0);
  vAlpha = 1.0 - smoothstep(0.55, 1.0, t);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(centre.xyz + p, 1.0);
}`
const FRAG_ECLAT = /* glsl */`
uniform sampler2D carte; uniform float lum; uniform float video;
varying vec2 vUv; varying float vAlpha;
void main(){
  if (vAlpha < 0.01) discard;
  vec4 c = texture2D(carte, vUv);
  // une VideoTexture arrive non décodée (transfert linéaire forcé) : la décoder du sRGB comme les autres
  if (video > 0.5) c = sRGBTransferEOTF(c);
  gl_FragColor = vec4(c.rgb * lum, vAlpha);
}`

export function creerMondeMontage(ctx) {
  const { charger, accent } = ctx
  const donnees = ctx.donnees?.montages?.length ? ctx.donnees.montages : montagesDepart
  const videos = creerVideos({ charger, dom: !ctx.sansDom && typeof document !== 'undefined' })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COULEURS.sombre.fond)
  scene.fog = new THREE.Fog(COULEURS.sombre.fond, 7, 22)
  // le fond animé du monde, à l'infini derrière la brume
  const ciel = creerFond('onde', { accent: ctx.accent, couleurs: { sombre: { fond: '#07060a', trait: '#1b1923' }, clair: { fond: '#e7e4ee', trait: '#cdc8d9' } } })
  scene.add(ciel.mesh)

  // ── sol et timeline
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.sol }))
  sol.rotation.x = -Math.PI / 2; sol.position.set(16, 0, -2); scene.add(sol)
  const timeline = new THREE.Group(); timeline.position.set(0, 0.01, -1); scene.add(timeline)
  const piste = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.7), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.piste }))
  piste.rotation.x = -Math.PI / 2; piste.position.x = 17; timeline.add(piste)
  const teintes = [new THREE.Color(accent), new THREE.Color('#8b85a0'), new THREE.Color('#5d5870')]
  const clips = []
  const mod = (a, b) => ((a % b) + b) % b
  for (let piste_ = 0; piste_ < 3; piste_++) {
    let x = -2 + piste_ * 0.7
    while (x < 36) {
      const l = 0.8 + mod(x * 7.3 + piste_ * 3.1, 2.6)
      const clip = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.36), new THREE.MeshBasicMaterial({ color: teintes[(Math.round(x * 3) + piste_) % 3], transparent: true, opacity: piste_ === 0 ? 0.85 : 0.55 }))
      clip.rotation.x = -Math.PI / 2; clip.position.set(x + l / 2, 0.005, -0.5 + piste_ * 0.5)
      timeline.add(clip); clips.push(clip)
      x += l + 0.12 + mod(x * 1.7, 0.6)
    }
  }
  const tete = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 2.6), new THREE.MeshBasicMaterial({ color: accent }))
  tete.position.set(0, 1.3, -1); scene.add(tete)
  const piedTete = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: accent }))
  piedTete.rotation.x = -Math.PI / 2; piedTete.rotation.z = Math.PI / 4; piedTete.position.y = -1.29; tete.add(piedTete)

  // ── pellicules au-dessus
  const texPell = texturePellicule()
  const pellicules = [4.3, 5.0].map((y, i) => {
    const t = texPell ? texPell.clone() : null
    if (t) { t.repeat.set(30, 1); t.needsUpdate = true }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.55), new THREE.MeshBasicMaterial({ map: t, color: COULEURS.sombre.pellicule, transparent: true, opacity: 0.9 }))
    m.position.set(16, y, -3.2 - i * 0.8); m.rotation.z = (i ? -1 : 1) * 0.015
    scene.add(m)
    return m
  })

  // ── écrans vidéo
  const ecrans = []
  const nEcrans = Math.max(donnees.length, Math.min(12, donnees.length * 2))
  for (let i = 0; i < nEcrans && donnees.length; i++) {
    const d = donnees[i % donnees.length]
    const lot = videos.video(d.video, d.img, d.titre)
    const groupe = new THREE.Group()
    const x = 2 + i * (26 / Math.max(1, nEcrans - 1)), arriere = i % 2 === 1
    groupe.position.set(x, 1.85 + ((i * 7) % 3) * 0.12, arriere ? -5.2 : -3.1)
    groupe.rotation.y = (arriere ? 0.05 : 0.18) * (i % 3 === 0 ? -1 : 1)
    const cadre = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.cadre }))
    cadre.position.z = -0.01
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lot.texture, toneMapped: false }))
    groupe.add(cadre, ecran); scene.add(groupe)
    const e = { groupe, cadre, ecran, lot, donnee: d, pop: 0, base: groupe.position.clone(), aspect: 0 }
    ecran.userData.ecran = e
    ecrans.push(e)
  }
  const poser = (e) => {
    const a = Math.min(1.8, e.lot.aspect); e.aspect = a
    const h = a > 1 ? H_ECRAN * 0.8 : H_ECRAN, l = h * a
    e.ecran.scale.set(l, h, 1); e.cadre.scale.set(l + 0.08, h + 0.08, 1)
  }

  // ── la porte : un dernier écran au bout de la timeline, qui éclate
  const dPorte = donnees.find((d) => d.id === 'axis-projets') || donnees[0] || { titre: 'Montage' }
  const lotPorte = videos.video(dPorte.video, dPorte.img, dPorte.titre)
  const porte = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l, PORTE.h))
  porte.position.set(PORTE.x, PORTE.y, PORTE.z); scene.add(porte)
  const cadrePorte = new THREE.Mesh(new THREE.PlaneGeometry(PORTE.l + 0.1, PORTE.h + 0.1), new THREE.MeshBasicMaterial({ color: COULEURS.sombre.cadre }))
  cadrePorte.position.set(PORTE.x, PORTE.y, PORTE.z - 0.05); scene.add(cadrePorte)
  const n = CELLULES.x * CELLULES.y
  const geoCase = new THREE.PlaneGeometry(PORTE.l / CELLULES.x * 1.02, PORTE.h / CELLULES.y * 1.02)
  const cases = new Float32Array(n * 2), aleas = new Float32Array(n)
  const eclat = new THREE.InstancedMesh(geoCase, new THREE.ShaderMaterial({
    vertexShader: VERT_ECLAT, fragmentShader: FRAG_ECLAT, transparent: true, depthWrite: false,
    uniforms: { carte: { value: lotPorte.texture }, video: { value: 0 }, progres: { value: 0 }, lum: { value: 1 }, taille: { value: new THREE.Vector2(PORTE.l, PORTE.h) }, grille: { value: new THREE.Vector2(CELLULES.x, CELLULES.y) } },
  }), n)
  const mat4 = new THREE.Matrix4()
  for (let j = 0, k = 0; j < CELLULES.y; j++) for (let i = 0; i < CELLULES.x; i++, k++) {
    cases[k * 2] = i / CELLULES.x; cases[k * 2 + 1] = j / CELLULES.y
    aleas[k] = (Math.sin(k * 12.9898) * 43758.5453) % 1 * 0.5 + 0.5 * (Math.abs(i - CELLULES.x / 2) / CELLULES.x + Math.abs(j - CELLULES.y / 2) / CELLULES.y)
    aleas[k] = Math.abs(aleas[k]) % 1
    mat4.makeTranslation(-PORTE.l / 2 + (i + 0.5) * PORTE.l / CELLULES.x, -PORTE.h / 2 + (j + 0.5) * PORTE.h / CELLULES.y, 0)
    eclat.setMatrixAt(k, mat4)
  }
  geoCase.setAttribute('aCase', new THREE.InstancedBufferAttribute(cases, 2))
  geoCase.setAttribute('aAlea', new THREE.InstancedBufferAttribute(aleas, 1))
  eclat.position.set(PORTE.x, PORTE.y, PORTE.z + 0.02); eclat.frustumCulled = false
  scene.add(eclat)

  const entree = new THREE.Object3D(); entree.position.set(ENTREE.x, ENTREE.y, ENTREE.z); scene.add(entree)

  // ── trajectoire : on longe la timeline, puis on se tourne vers l'écran du bout
  const cles = [
    { u: 0, pos: [0, Y, ENTREE.z - 1], regard: [0, Y, ENTREE.z - 11] },
    { u: 0.12, pos: [2.2, Y, 2.4], regard: [4.5, 1.85, -5] },
    { u: 0.32, pos: [9, Y, 2.2], regard: [11.5, 1.85, -5] },
    { u: 0.52, pos: [16, Y, 2.2], regard: [18.5, 1.85, -5] },
    { u: 0.7, pos: [23, Y, 2.2], regard: [26, 1.85, -5] },
    { u: 0.86, pos: [PORTE.x, PORTE.y, -0.4], regard: [PORTE.x, PORTE.y, -10] },
    { u: 1, pos: [PORTE.x, PORTE.y, PORTE.z - 1], regard: [PORTE.x, PORTE.y, PORTE.z - 7] },
  ]

  let clair = false, courant = false, vise = null
  const appliquerMode = (c) => {
    ciel.appliquerMode(c)
    clair = c
    const k = c ? COULEURS.clair : COULEURS.sombre
    scene.background.set(k.fond); scene.fog.color.set(k.fond)
    sol.material.color.set(k.sol); piste.material.color.set(k.piste)
    ecrans.forEach((e) => e.cadre.material.color.set(k.cadre)); cadrePorte.material.color.set(k.cadre)
    pellicules.forEach((p) => p.material.color.set(k.pellicule))
    eclat.material.uniforms.lum.value = k.lum
  }
  appliquerMode(!!ctx.clair)

  const positions = [...ecrans.map((e) => e.base), new THREE.Vector3(PORTE.x, PORTE.y, PORTE.z)]

  return {
    nom: 'montage', longueur: 1, scene, cles, porte, entree,
    activer(a) { courant = a; videos.activer(a) },
    mettreAJour({ t, dt, approche, camera }) {
      ciel.mettreAJour(t)
      const k = 1 - Math.exp(-Math.max(0, dt) * 7)
      tete.position.x = ((t * 1.6) % 40) - 2
      // en portrait, la phrase occupe le bas de l'écran : la timeline recule vers l'horizon
      timeline.position.z = tete.position.z = camera.aspect < 1 ? -2.8 : -1
      pellicules.forEach((p, i) => { if (p.material.map) p.material.map.offset.x = (t * (i ? -0.04 : 0.03)) % 1 })
      for (const e of ecrans) {
        if (e.ecran.material.map !== e.lot.texture) { e.ecran.material.map = e.lot.texture; e.ecran.material.needsUpdate = true }
        if (e.aspect !== Math.min(1.8, e.lot.aspect)) poser(e)
        e.pop += ((e === vise ? 1 : 0) - e.pop) * k
        e.groupe.position.copy(e.base); e.groupe.position.z += e.pop * 0.35
        e.ecran.material.color.setScalar((clair ? 0.95 : 1) * (vise && e !== vise ? 0.6 : 1) * (1 - approche * 0.5))
      }
      const u = eclat.material.uniforms
      if (u.carte.value !== lotPorte.texture) u.carte.value = lotPorte.texture
      u.video.value = u.carte.value?.isVideoTexture ? 1 : 0
      u.progres.value = THREE.MathUtils.clamp((approche - 0.35) / 0.65, 0, 1)
      cadrePorte.visible = u.progres.value < 0.4
      // seules les vidéos proches de la caméra jouent, et seulement dans le monde courant
      if (courant) videos.jouer(plusProches(positions, camera.position, 4))
    },
    viser(rayon) {
      const h = rayon.intersectObjects(ecrans.map((e) => e.ecran), false)[0]?.object
      vise = h ? h.userData.ecran : null
      return vise ? { type: 'montage', donnee: vise.donnee } : null
    },
    appliquerMode,
    liberer() {
      videos.liberer()
      scene.traverse((o) => { if (o !== porte) { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.() } })
      porte.geometry.dispose()
      texPell?.dispose()
    },
  }
}
