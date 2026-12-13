// Vidéo de démonstration du voyage, image par image sur une horloge virtuelle
// (le rendu logiciel est trop lent pour filmer en temps réel).
// Usage : serveur Vite sur le port 3100, puis
//   node outils/voyage/demo.cjs videos/voyage-jalon-2.mp4 jalon-2
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const SORTIE = path.resolve(process.argv[2] || 'videos/voyage-jalon-1.mp4')
const IPS = 30, L = 1280, H = 720
const images = fs.mkdtempSync(path.join(os.tmpdir(), 'voyage-demo-'))

const s = (v) => ({ stringValue: v }), n = (v) => ({ integerValue: String(v) })
const NOMS = ['axis-portfolio', 'techpulse', 'zikmuci', 'klb-restaurant', 'technovore', 'action-verite', 'habitia', 'devpeek', 'garo', 'sige', 'lmdz', 'team-innovation']
const PROJETS = NOMS.map((t, i) => ({ name: `x/projets_portfolio/p${i}`, fields: { titre: s(t), type: s(['frontend', 'fullstack', 'ia', 'impact'][i % 4]), img: s(`/asset/projets/${t}.webp`), desc: s('Description du projet.'), ordre: n(i) } }))

const lisse = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
// chaque scénario : durée, monde de départ, vitesse de poussée (longueur/s), souris, bascule clair
const SCENARIOS = {
  // jalon 1 : web → design → retour au web
  'jalon-1': {
    duree: 50, depart: 0, clair: 42,
    vitesse: (t) => (t < 3 ? 0 : t < 12 ? 0.05 : t < 17 ? 0.11 : t < 28 ? 0.045 : t < 34 ? 0.1 : t < 40 ? 0.03 : 0),
    souris: (t) => {
      if (t > 7 && t < 11) { const k = lisse(7, 8.5, t); return [L * (0.5 - 0.22 * k), H * (0.5 - 0.06 * k)] }
      if (t > 21 && t < 26) { const k = lisse(21, 22.5, t); return [L * (0.5 - 0.2 * k), H * 0.48] }
      return [L * 0.5, H * 0.5]
    },
  },
  // jalon 2 : design → montage (survol, clair) → éclatement → web
  'jalon-2': {
    duree: 44, depart: 1, clair: 25,
    vitesse: (t) => (t < 2 ? 0 : t < 10 ? 0.115 : t < 22 ? 0.03 : t < 30 ? 0.06 : t < 38 ? 0.03 : t < 42 ? 0.02 : 0),
    souris: (t) => {
      if (t > 13 && t < 19) { const k = lisse(13, 14.5, t) * (1 - lisse(18, 19, t)); return [L * (0.5 - 0.24 * k), H * (0.5 - 0.02 * k)] }
      return [L * 0.5, H * 0.5]
    },
  },
  // jalon 3 : fin du montage → éclatement → chute dans le contenu (survol, clair) → écran qui s'élargit → web
  'jalon-3': {
    duree: 46, depart: 2, clair: 27,
    vitesse: (t) => (t < 2 ? 0 : t < 8 ? 0.11 : t < 17 ? 0.04 : t < 30 ? 0.035 : t < 36 ? 0.05 : t < 44 ? 0.03 : 0),
    souris: (t) => {
      if (t > 21 && t < 26) { const k = lisse(21, 22.5, t) * (1 - lisse(25, 26, t)); return [L * (0.5 + 0.12 * k), H * (0.5 + 0.1 * k)] }
      return [L * 0.5, H * 0.5]
    },
  },
  // jalon 4 : le tour complet — web → design → montage → contenu → Toi → web, avec les fonds
  'tour': {
    duree: 82, depart: 0, clair: 36,
    vitesse: (t) => (t < 2 ? 0 : t < 44 ? 0.08 : t < 52 ? 0.06 : t < 58 ? 0.05 : t < 70 ? 0.03 : t < 80 ? 0.06 : 0),
    souris: (t) => {
      if (t > 62 && t < 67) { const k = lisse(62, 63.5, t) * (1 - lisse(66, 67, t)); return [L * 0.5, H * (0.5 - 0.24 * k)] }
      return [L * 0.5, H * 0.5]
    },
  },
}
const SCENARIO = SCENARIOS[process.argv[3] || 'jalon-1']

;(async () => {
  const navigateur = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const ctx = await navigateur.newContext({ viewport: { width: L, height: H } })
  await ctx.route('**/firestore.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().url().includes('/projets_portfolio') ? { documents: PROJETS } : {}) }))
  await ctx.addInitScript(() => {
    let maintenant = 0, id = 0
    const file = new Map()
    performance.now = () => maintenant
    window.requestAnimationFrame = (cb) => { file.set(++id, cb); return id }
    window.cancelAnimationFrame = (i) => { file.delete(i) }
    window.__pas = (dt) => { maintenant += dt; const cbs = [...file.values()]; file.clear(); cbs.forEach((cb) => cb(maintenant)) }
  })
  const page = await ctx.newPage()
  await page.goto('http://localhost:3100/portfolio')
  await page.waitForFunction(() => window.__voyage, null, { timeout: 20000, polling: 200 }) // pas de rAF : l'horloge est virtuelle
  // laisser les images arriver avant de filmer
  if (SCENARIO.depart) await page.evaluate((i) => window.__voyage.allerAuMonde(i), SCENARIO.depart)
  for (let k = 0; k < 60; k++) { await page.evaluate(() => window.__pas(50)); await new Promise((r) => setTimeout(r, 60)) }

  const total = SCENARIO.duree * IPS
  let clair = false
  for (let f = 0; f < total; f++) {
    const t = f / IPS
    const [x, y] = SCENARIO.souris(t)
    await page.mouse.move(x, y)
    if (!clair && t >= SCENARIO.clair) { await page.click('.vy-liens button:nth-child(2)'); clair = true }
    await page.evaluate((d) => { window.__voyage.pousser(d); window.__pas(1000 / 30) }, SCENARIO.vitesse(t) / IPS)
    await page.screenshot({ path: path.join(images, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 })
    if (f % 150 === 0) console.log(`${t.toFixed(0)} s`, await page.evaluate(() => window.__voyage.etat))
  }
  await navigateur.close()
  fs.mkdirSync(path.dirname(SORTIE), { recursive: true })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(IPS), '-i', path.join(images, '%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', SORTIE])
  fs.rmSync(images, { recursive: true, force: true })
  console.log('vidéo :', SORTIE)
})()
