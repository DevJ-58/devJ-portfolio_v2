import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { plusProches, creerVideos } from '../../src/voyage/noyau/videos.js'

const V = (x) => new THREE.Vector3(x, 0, 0)

describe('plusProches', () => {
  it('garde les n plus proches du point', () => {
    const pts = [V(10), V(-1), V(5), V(2), V(-8), V(0.5)]
    expect(plusProches(pts, V(0), 4)).toEqual(new Set([1, 2, 3, 5]))
  })
  it('n plus grand que la liste : tous ; liste vide : aucun', () => {
    expect(plusProches([V(1), V(2)], V(0), 4)).toEqual(new Set([0, 1]))
    expect(plusProches([], V(0), 4)).toEqual(new Set())
  })
})

describe('creerVideos sans DOM', () => {
  it('renvoie la vignette et ne plante pas sur jouer / activer', () => {
    const vignette = new THREE.Texture()
    const v = creerVideos({ charger: () => vignette, dom: false })
    const r = v.video('/x.mp4', '/x.webp', 'X')
    expect(r.texture).toBe(vignette)
    expect(r.element).toBeNull()
    v.jouer(new Set([0])); v.activer(false); v.liberer()
  })
})

describe('creerVideos avec une vidéo (élément simulé)', () => {
  // un <video> minimal : événements, lecture, pause
  const faux = () => {
    const ecoute = {}
    return {
      paused: true, videoWidth: 0, videoHeight: 0,
      setAttribute() {}, removeAttribute() {}, load() {},
      addEventListener(t, f) { ecoute[t] = f },
      emettre(t) { ecoute[t]?.() },
      play() { this.paused = false; return Promise.resolve() },
      pause() { this.paused = true },
    }
  }
  it('une vidéo prête mais en pause montre sa vignette (une VideoTexture en pause reste noire)', () => {
    const el = faux()
    globalThis.document = { createElement: () => el }
    try {
      const vignette = new THREE.Texture()
      const v = creerVideos({ charger: () => vignette, dom: true })
      const r = v.video('/x.mp4', '/x.webp', 'X')
      el.emettre('loadeddata')
      expect(r.texture).toBe(vignette)
      v.jouer(new Set([0]))
      expect(r.texture).toBeInstanceOf(THREE.VideoTexture)
      v.activer(false)
      expect(r.texture).toBe(vignette)
    } finally { delete globalThis.document }
  })
})
