// Corrections issues de la revue des mondes 3 et 4.
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { creerMondeContenu } from '../../src/voyage/mondes/contenu.js'
import { creerMondeMontage } from '../../src/voyage/mondes/montage.js'
import { creerTrajectoire } from '../../src/voyage/noyau/trajectoire.js'
import { creerVideos } from '../../src/voyage/noyau/videos.js'

const ctx = (charger = () => new THREE.Texture()) => ({ charger, accent: '#22d3ee', clair: false, sansDom: true, donnees: {} })

describe('chute du contenu : pas de toupie', () => {
  const echantillons = () => {
    const traj = creerTrajectoire(creerMondeContenu(ctx()).cles)
    const o = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
    return Array.from({ length: 2001 }, (_, k) => {
      traj.echantillonner(k / 2000, o)
      const d = o.regard.clone().sub(o.position)
      return { u: k / 2000, cap: Math.atan2(d.x, -d.z), plonge: Math.atan2(-d.y, Math.hypot(d.x, d.z)) }
    })
  }
  it('le regard ne plonge jamais de plus de 62°', () => {
    for (const e of echantillons()) expect(e.plonge * 180 / Math.PI, `u = ${e.u}`).toBeLessThanOrEqual(62)
  })
  it('le cap tourne au plus de 25° par centième de voyage', () => {
    const s = echantillons()
    for (let k = 1; k < s.length; k++) {
      let d = Math.abs(s[k].cap - s[k - 1].cap); if (d > Math.PI) d = 2 * Math.PI - d
      expect(d * 180 / Math.PI * 20, `u = ${s[k].u}`).toBeLessThanOrEqual(25) // 20 pas de 1/2000 = 1/100
    }
  })
})

describe('vidéos : jamais d\'écran noir, rien de chargé avant la lecture', () => {
  const faux = () => {
    const ecoute = {}
    return {
      paused: true, preload: 'auto', setAttribute() {}, removeAttribute() {}, load() {},
      addEventListener(t, f) { ecoute[t] = f }, emettre(t) { ecoute[t]?.() },
      play() { this.paused = false; return Promise.resolve() }, pause() { this.paused = true },
    }
  }
  it('la texture vidéo est à envoyer dès loadeddata (sinon noire jusqu\'à la 1re image présentée)', () => {
    const el = faux(); globalThis.document = { createElement: () => el }
    try {
      const v = creerVideos({ charger: () => new THREE.Texture(), dom: true })
      const r = v.video('/x.mp4', '/x.webp', 'X')
      el.emettre('loadeddata'); v.jouer(new Set([0]))
      expect(r.texture).toBeInstanceOf(THREE.VideoTexture)
      expect(r.texture.version).toBeGreaterThan(0)
    } finally { delete globalThis.document }
  })
  it('aucune vidéo ne se charge avant qu\'on la joue (preload none)', () => {
    const el = faux(); globalThis.document = { createElement: () => el }
    try {
      creerVideos({ charger: () => new THREE.Texture(), dom: true }).video('/x.mp4', '/x.webp', 'X')
      expect(el.preload).toBe('none')
    } finally { delete globalThis.document }
  })
})

describe('éclatement du montage : la vidéo est décodée du sRGB', () => {
  it('signale au shader une texture vidéo, qu\'il décode', () => {
    const video = new THREE.VideoTexture({ addEventListener() {}, removeEventListener() {} })
    const m = creerMondeMontage(ctx(() => video))
    const eclat = m.scene.children.find((o) => o.isInstancedMesh)
    m.mettreAJour({ t: 1, dt: 0.016, approche: 0.5, camera: new THREE.PerspectiveCamera() })
    expect(eclat.material.uniforms.video.value).toBe(1)
    expect(eclat.material.fragmentShader).toMatch(/sRGBTransferEOTF/)
  })
})
