// Vérification du voyage (/portfolio) : Firestore simulé, PC et mobile.
// Usage : serveur Vite lancé sur le port 3100, puis
//   node outils/voyage/verifier.cjs [dossier-des-captures]
// Chaque contrôle s'affiche OK / KO ; le code de sortie vaut 1 si un contrôle échoue.
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const URL_VOYAGE = 'http://localhost:3100/portfolio'
const SORTIE = path.resolve(process.argv[2] || 'captures-voyage')
fs.mkdirSync(SORTIE, { recursive: true })

const s = (v) => ({ stringValue: v }), n = (v) => ({ integerValue: String(v) })
const NOMS = ['axis-portfolio', 'techpulse', 'zikmuci', 'klb-restaurant', 'technovore', 'action-verite', 'habitia', 'devpeek', 'garo', 'sige', 'lmdz', 'team-innovation']
const PROJETS = [...NOMS.map((t) => [t, `/asset/projets/${t}.webp`]), ['image-invalide', '/asset/projets/nexiste-pas.webp']]
  .map(([t, img], i) => ({ name: `x/projets_portfolio/p${i}`, fields: { titre: s(t), type: s(['frontend', 'fullstack', 'ia', 'impact'][i % 4]), img: s(img), categorie: s('Application web'), annee: s('2024'), status: s('EN LIGNE'), desc: s('Description du projet.'), tags: { arrayValue: { values: [s('React')] } }, ordre: n(i) } }))

let echecs = 0
const verdict = (appareil, nom, ok, detail = '') => { if (!ok) echecs++; console.log(`${ok ? 'OK' : 'KO'}  [${appareil}] ${nom}${detail ? ' — ' + detail : ''}`) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

// part des pixels qui diffèrent entre deux captures (comparées dans la page)
async function ecart(page, a, b) {
  return page.evaluate(async ([a, b]) => {
    const lire = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + src })
    const [ia, ib] = await Promise.all([lire(a), lire(b)])
    const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height
    const g = c.getContext('2d')
    g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data
    g.drawImage(ib, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data
    let diff = 0
    for (let k = 0; k < da.length; k += 4) if (Math.abs(da[k] - db[k]) + Math.abs(da[k + 1] - db[k + 1]) + Math.abs(da[k + 2] - db[k + 2]) > 24) diff++
    return diff / (da.length / 4)
  }, [a.toString('base64'), b.toString('base64')])
}

async function scenario(navigateur, appareil, options) {
  const ctx = await navigateur.newContext(options)
  await ctx.route('**/firestore.googleapis.com/**', (r) => {
    const u = r.request().url()
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u.includes('/projets_portfolio') ? { documents: PROJETS } : {}) })
  })
  // une boucle vidéo introuvable : elle doit garder sa vignette, sans erreur
  await ctx.route('**/asset/creations/videos/axis-projets.mp4', (r) => r.fulfill({ status: 404, body: '' }))
  // les <video> du voyage ne sont pas dans le DOM : on les recense au premier play()
  await ctx.addInitScript(() => {
    window.__videos = new Set()
    const jouer = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (...a) { window.__videos.add(this); return jouer.apply(this, a) }
  })
  const page = await ctx.newPage()
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|Failed to load resource/.test(m.text())) erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push('exception : ' + e.message))
  const etat = () => page.evaluate(() => window.__voyage.etat)
  const pousser = async (d, ms = 3500) => { await page.evaluate((d) => window.__voyage.pousser(d), d); await pause(ms); return etat() }
  const capture = (nom) => page.screenshot({ path: path.join(SORTIE, `${appareil}-${nom}.png`) })
  const opacite = (i) => page.$eval(`.vy-phrase--m${i}`, (e) => Number(e.style.opacity || 0))
  const visibilite = (cache) => page.evaluate((cache) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => cache })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (cache ? 'hidden' : 'visible') })
    document.dispatchEvent(new Event('visibilitychange'))
  }, cache)
  const enLecture = () => page.evaluate(() => [...window.__videos].filter((v) => !v.paused).length)
  const { width: L, height: H } = options.viewport
  const mobile = !!options.hasTouch

  const chercherMotif = async (motif) => {
    for (let y = 0.3; y <= 0.7; y += 0.1) for (let x = 0.15; x <= 0.85; x += 0.07) {
      if (!mobile) { await page.mouse.move(x * L, y * H); await pause(450) }
      else await page.evaluate(([x, y]) => window.__voyage.definirSouris(x * 2 - 1, -(y * 2 - 1), true), [x, y]).then(() => pause(150))
      const t = await page.$eval('.vy-etiquette', (el) => el.textContent)
      if (motif.test(t)) return [x * L, y * H]
    }
    return null
  }
  const cliquerEn = async ([x, y]) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  const chercher = chercherMotif

  await page.goto(URL_VOYAGE)
  await page.waitForFunction(() => window.__voyage, null, { timeout: 20000 })
  await pause(3500)
  await capture('01-debut')

  // 2. jamais figé, au début de chaque monde (sans aucune entrée)
  const fige = async (nom) => { const a = await page.screenshot(); await pause(600); const b = await page.screenshot(); const e = await ecart(page, a, b); verdict(appareil, `jamais figé (${nom})`, e > 0.005, `${(e * 100).toFixed(1)} % de pixels changés`) }
  await fige('monde 1')

  // 3. saut rapide : 1.2 d'un coup → monde 2, « Je compose. »
  let e = await pousser(1.2)
  verdict(appareil, 'saut rapide → monde 2', e.index === 1 && (await opacite(1)) > 0.5, `monde ${e.index}, u ${e.u.toFixed(2)}`)
  await capture('02-saut-monde2')
  await fige('monde 2')
  let v = await enLecture()
  verdict(appareil, 'aucune vidéo en lecture (mondes 1 et 2)', v === 0, `${v} en lecture`)

  // 3 bis. monde 3 : « Je monte. », vidéos proches seulement
  e = await pousser(1.0, 5000)
  verdict(appareil, 'saut → monde 3', e.index === 2 && (await opacite(2)) > 0.5, `monde ${e.index}, u ${e.u.toFixed(2)}`)
  await capture('02b-monde3')
  await fige('monde 3')
  v = await enLecture()
  verdict(appareil, 'au plus 4 vidéos en lecture (monde 3)', v >= 1 && v <= 4, `${v} en lecture`)
  await visibilite(true); await pause(500)
  v = await enLecture()
  verdict(appareil, 'onglet caché → aucune vidéo en lecture', v === 0, `${v} en lecture`)
  await visibilite(false); await pause(1500)

  // montage : survol, clic → panneau vidéo, Échap
  {
    const point = await chercherMotif(/montage/i)
    if (point) {
      await cliquerEn(point); await pause(1200)
      const ouvert = (await page.$$('.vy-montage video')).length > 0
      await capture('02c-montage')
      await page.keyboard.press('Escape'); await pause(500)
      verdict(appareil, 'montage : survol, clic, Échap', ouvert && (await page.$$('.vy-montage')).length === 0)
    } else verdict(appareil, 'montage : survol, clic, Échap', false, 'aucun montage visé')
  }

  // 3 ter. monde 4 : « Je raconte. », la chute dans le puits de téléphones
  e = await pousser(1.0, 5000)
  verdict(appareil, 'saut → monde 4', e.index === 3 && (await opacite(3)) > 0.5, `monde ${e.index}, u ${e.u.toFixed(2)}`)
  await capture('02d-monde4')
  await fige('monde 4')
  v = await enLecture()
  verdict(appareil, 'au plus 4 vidéos en lecture (monde 4)', v >= 1 && v <= 4, `${v} en lecture`)
  {
    const point = await chercherMotif(/voir la vidéo/i)
    if (point) {
      await cliquerEn(point); await pause(1200)
      const ouvert = (await page.$$('.vy-montage video')).length > 0
      await capture('02e-contenu')
      await page.keyboard.press('Escape'); await pause(500)
      verdict(appareil, 'contenu : survol, clic, Échap', ouvert && (await page.$$('.vy-montage')).length === 0)
    } else verdict(appareil, 'contenu : survol, clic, Échap', false, 'aucun téléphone visé')
  }
  e = await pousser(0.5, 4500)
  await capture('02f-fond-du-puits')

  // 3 quater. monde 5 : « Et toi ? », Fréjus et AXIS, le bouton vers le contact
  e = await pousser(0.8, 5500)
  verdict(appareil, 'saut → monde 5', e.index === 4 && (await opacite(4)) > 0.5, `monde ${e.index}, u ${e.u.toFixed(2)}`)
  await capture('02g-toi')
  await fige('monde 5')
  await page.click('.vy-phrase--m4 .vy-appel'); await pause(1200)
  const contact = (await page.$$('.vy-panneau')).length > 0
  await capture('02h-contact')
  await page.keyboard.press('Escape'); await pause(800)
  verdict(appareil, '« Parlons de ton projet » → contact, Échap', contact && (await page.$$('.vy-panneau')).length === 0)
  verdict(appareil, 'AXIS : survol', !!(await chercherMotif(/parler à axis/i)))

  // 4. retour en arrière à travers plusieurs portes
  e = await pousser(-2.7, 6000)
  verdict(appareil, 'retour → design', e.index === 1, `monde ${e.index}, u ${e.u.toFixed(2)}`)

  // 5. boucle : un tour complet ramène au web, tours = 1
  e = await pousser(4, 8000)
  verdict(appareil, 'boucle → web, tours = 1', e.index === 0 && e.tours === 1, `monde ${e.index}, tours ${e.tours}`)

  // 6. redimensionnement en plein passage de porte
  const avant = erreurs.length
  await page.evaluate(() => window.__voyage.pousser(0.17)); await pause(700)
  await page.setViewportSize({ width: 900, height: 900 }); await pause(1500)
  await capture('03-redimensionne-passage')
  verdict(appareil, 'redimensionnement en plein passage', erreurs.length === avant, 'capture 03 à contrôler (porte non étirée)')
  await page.setViewportSize({ width: L, height: H }); await pause(2500)

  // 7. onglet caché 3 s puis réaffiché : pas de changement de monde
  const e1 = await etat()
  await visibilite(true); await pause(3000); await visibilite(false); await pause(800)
  const e2 = await etat()
  verdict(appareil, 'onglet caché puis réaffiché', e1.index === e2.index && Math.abs(e1.u - e2.u) < 0.05, `u ${e1.u.toFixed(2)} → ${e2.u.toFixed(2)}`)

  // 8. mode clair basculé dans chaque monde
  const basculer = () => page.click('.vy-liens button:nth-child(2)')
  e = await pousser(0.25 - (e2.u % 1)) // monde 1, u ≈ 0.25
  await basculer(); await pause(1500); await capture('04-clair-monde1')
  e = await pousser(1.0); await capture('05-clair-monde2')
  // la couleur affichée est celle voulue (sortie sRGB) : le papier #ece7de en haut de l'image
  const ciel = await page.evaluate(async (src) => {
    const i = new Image(); await new Promise((ok) => { i.onload = ok; i.src = 'data:image/png;base64,' + src })
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height
    const g = c.getContext('2d'); g.drawImage(i, 0, 0)
    return [...g.getImageData(Math.round(i.width * 0.92), Math.round(i.height * 0.12), 1, 1).data.slice(0, 3)]
  }, (await page.screenshot()).toString('base64'))
  const proche = Math.max(Math.abs(ciel[0] - 0xec), Math.abs(ciel[1] - 0xe7), Math.abs(ciel[2] - 0xde)) <= 14
  verdict(appareil, 'couleurs justes (papier #ece7de)', proche, `rgb(${ciel.join(', ')})`)
  await basculer(); await pause(1500); await capture('06-sombre-monde2')
  verdict(appareil, 'mode clair dans chaque monde', erreurs.length === avant, `captures 04 à 06 (monde ${e.index})`)

  // 9. survol puis clic : une affiche (monde 2) et un projet (monde 1)
  let point = await chercher(/affiche/i)
  if (point) {
    await cliquerEn(point); await pause(900)
    const ouverte = await page.$$('.vy-affiche').then((l) => l.length > 0)
    await capture('07-affiche')
    await page.keyboard.press('Escape'); await pause(500)
    verdict(appareil, 'affiche : survol, clic, Échap', ouverte && (await page.$$('.vy-affiche')).length === 0)
  } else verdict(appareil, 'affiche : survol, clic, Échap', false, 'aucune affiche visée')

  e = await pousser(-(1 + e.u - 0.2), 4000) // retour au web, u ≈ 0.2
  point = await chercher(/projet/i)
  if (point) {
    await cliquerEn(point); await pause(900)
    const ouvert = (await page.getByText('Description du projet.').count()) > 0
    await capture('08-projet')
    await page.keyboard.press('Escape'); await pause(500)
    verdict(appareil, 'projet : survol, clic, Échap', ouvert && (await page.getByText('Description du projet.').count()) === 0)
  } else verdict(appareil, 'projet : survol, clic, Échap', false, 'aucun projet visé')

  // mobile : le glisser au doigt fait avancer le voyage
  if (mobile) {
    const cdp = await ctx.newCDPSession(page)
    const u0 = (await etat()).u
    const toucher = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: L / 2, y }] })
    await toucher('touchStart', H * 0.8)
    for (let k = 1; k <= 10; k++) { await toucher('touchMove', H * 0.8 - k * 40); await pause(16) }
    await toucher('touchEnd'); await pause(2500)
    const u1 = (await etat()).u
    verdict(appareil, 'glisser au doigt → on avance', u1 > u0 + 0.2, `u ${u0.toFixed(2)} → ${u1.toFixed(2)}`)
  }

  // 1. aucune erreur console sur tout le parcours
  verdict(appareil, 'aucune erreur console', erreurs.length === 0, erreurs.slice(0, 3).join(' | '))
  await ctx.close()
}

;(async () => {
  const navigateur = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  await scenario(navigateur, 'pc', { viewport: { width: 1440, height: 900 } })
  // sans WebGL 2 : la version lecture, jamais une page blanche
  {
    const sansGl2 = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
    const ctx = await sansGl2.newContext({ viewport: { width: 1280, height: 800 } })
    await ctx.route('**/firestore.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
    // un vieil appareil : WebGL 1 seulement
    await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === 'webgl2' ? null : g.call(this, t, ...a) } })
    const page = await ctx.newPage(); const err = []
    page.on('pageerror', (e) => err.push(e.message))
    await page.goto(URL_VOYAGE); await pause(6000)
    const lecture = (await page.$$('.pf-wrap')).length > 0, toile = (await page.$$('.vy-toile')).length > 0
    verdict('sans webgl2', 'repli sur la version lecture', lecture && !toile && err.length === 0, err.slice(0, 2).join(' | '))
    await sansGl2.close()
  }
  await scenario(navigateur, 'mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await navigateur.close()
  console.log(echecs ? `\n${echecs} contrôle(s) en échec` : '\nTout est OK')
  console.log('captures :', SORTIE)
  process.exit(echecs ? 1 : 0)
})()
