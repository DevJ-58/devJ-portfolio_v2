// Textures vidéo du voyage : chaque vidéo montre sa vignette (ou le titre)
// jusqu'à sa première image, puis la vidéo elle-même. Seules les vidéos qu'on
// demande de jouer chargent et tournent ; une vidéo qui échoue garde sa vignette.
import * as THREE from 'three'

export function plusProches(positions, point, n) {
  return new Set(positions
    .map((p, i) => [p.distanceToSquared(point), i])
    .sort((a, b) => a[0] - b[0])
    .slice(0, n)
    .map(([, i]) => i))
}

export function creerVideos({ charger, dom = typeof document !== 'undefined' }) {
  const lots = []
  let actif = true

  return {
    video(url, vignette, titre) {
      const secours = charger(vignette, titre)
      const lot = { secours, videoTex: null, element: null, pret: false }
      if (dom && url) {
        const el = document.createElement('video')
        Object.assign(el, { muted: true, loop: true, playsInline: true, preload: 'none', crossOrigin: 'anonymous' })
        el.setAttribute('playsinline', ''); el.setAttribute('muted', '')
        el.addEventListener('loadeddata', () => {
          lot.videoTex = new THREE.VideoTexture(el)
          lot.videoTex.colorSpace = THREE.SRGBColorSpace
          lot.videoTex.needsUpdate = true // l'image courante existe : l'envoyer tout de suite, pas d'écran noir
          lot.pret = true
        }, { once: true })
        el.addEventListener('error', () => { lot.echec = true }, { once: true })
        el.src = url
        lot.element = el
      }
      lots.push(lot)
      return {
        // une VideoTexture n'est envoyée au GPU que pendant la lecture : en pause, elle resterait noire
        get texture() { return lot.pret && !lot.element.paused ? lot.videoTex : lot.secours },
        get element() { return lot.element },
        get aspect() {
          const el = lot.element
          return el && el.videoWidth ? el.videoWidth / el.videoHeight : (lot.secours.userData?.aspect || 9 / 16)
        },
      }
    },
    jouer(indices) {
      lots.forEach((lot, i) => {
        const el = lot.element
        if (!el || lot.echec) return
        if (actif && indices.has(i)) { if (el.paused) el.play().catch(() => {}) }
        else if (!el.paused) el.pause()
      })
    },
    activer(a) {
      actif = a
      if (!a) lots.forEach((lot) => lot.element?.pause())
    },
    liberer() {
      lots.forEach((lot) => {
        lot.videoTex?.dispose()
        if (lot.element) { lot.element.pause(); lot.element.removeAttribute('src'); lot.element.load() }
      })
      lots.length = 0
    },
  }
}
