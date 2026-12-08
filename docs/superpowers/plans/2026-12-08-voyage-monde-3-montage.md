# Voyage — monde 3, le montage : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter au voyage le monde 3 « le montage » (salle sombre, timeline au sol, écrans qui jouent les montages de Fréjus, sortie en éclatement de pixels), entre le design et le retour au web.

**Architecture :** un nouveau fichier de monde `src/voyage/mondes/montage.js` respectant le contrat de monde existant (`{ nom, longueur, scene, cles, porte, entree, mettreAJour, viser, appliquerMode, liberer }`), des textures vidéo gérées par un petit module `src/voyage/noyau/videos.js`, des boucles vidéo de départ générées par un script ffmpeg, et la page `Voyage.jsx` qui l'insère en 3ᵉ position.

**Tech stack :** Three.js 0.185 (sans R3F), React 19, Vite, Vitest, Playwright, ffmpeg.

**Spec :** `docs/superpowers/specs/2026-12-08-voyage-mondes-3-5-design.md` (complément) et `docs/superpowers/specs/2026-12-08-voyage-portfolio-design.md` (§5 monde 3, §7).

## Global Constraints
- Branche `claude/voyage-immersif` uniquement.
- Phrase du monde : « Je monte. », numéro « 03 — Le montage ».
- Pas de dégradés d'interface, pas de particules décoratives, pas de lueur blanche, jamais d'état figé, pas de son (vidéos muettes).
- Clair et sombre ; repli lecture inchangé.
- Vidéos : MP4 H.264, muettes, courtes, dans `public/asset/creations/videos/`, une vignette WebP chacune ; une seule version par vidéo.
- Convention de continuité : dernière clé = porte-locale (0, 0, −1) regard −z ; première clé = entrée-locale (0, 0, −1) regard −z.

## Review Focus
1. **Vidéo qui ne se charge pas ou que le navigateur refuse de lire** (autoplay bloqué, iOS basse consommation) → la vignette (ou le titre) reste affichée, pas d'écran noir. Test : tâche 2 (URL invalide → texture de secours) et tâche 5 (mock d'une vidéo invalide).
2. **Beaucoup de vidéos en même temps** → seules les plus proches de la caméra jouent (au plus 4), les autres sont en pause. Test : tâche 2 (`plusProches`).
3. **Quitter le monde ou cacher l'onglet** → les vidéos s'arrêtent ; aucune ne joue hors du monde courant. Test : tâche 3 (`activer(false)` met tout en pause), tâche 5.
4. **Passage par l'éclatement en pixels en défilement très rapide** → bascule propre dans le web, sans cellules figées à l'écran au retour. Test : tâche 5 (saut rapide et retour).
5. **Mobile** → au toucher, la vidéo s'ouvre en grand avec `playsinline`, pas en plein écran natif forcé. Test : tâche 5 (scénario mobile).

---

### Task 1 : Boucles vidéo de départ et données

**Files :**
- Create : `outils/voyage/boucles.sh`, `src/voyage/donnees/montagesDepart.js`, `public/asset/creations/videos/*.mp4|*.webp`
- Test : `tests/voyage/montages.test.js`

**Interfaces :**
- Produces : `montagesDepart : Array<{ id, type: 'montage', titre, contexte, annee: null, video: '/asset/creations/videos/<id>.mp4', img: '/asset/creations/videos/<id>.webp', lien: 'https://www.tiktok.com/@_devj__' }>`.

Sources (une version chacune) et titres :
| id | source `videos/` | titre | contexte |
|---|---|---|---|
| `axis-presentation` | `presentation-axis-tiktok-v3.mp4` | « AXIS — Présentation » | AXIS |
| `axis-projets` | `axis-presente-les-projets.mp4` | « AXIS présente les projets » | AXIS |
| `aov-la-reponse` | `action-ou-verite-ep10-la-reponse.mp4` | « Action ou Vérité — La réponse » | Action ou Vérité |
| `aov-le-duel` | `action-ou-verite-ep8-le-duel.mp4` | « Action ou Vérité — Le duel » | Action ou Vérité |
| `aov-le-choix` | `action-ou-verite-ep9-le-choix.mp4` | « Action ou Vérité — Le choix » | Action ou Vérité |
| `aov-la-rencontre` | `action-ou-verite-ep0-la-rencontre.mp4` | « Action ou Vérité — La rencontre » | Action ou Vérité |
| `airscan-ep1` | `airscan-ci-episode-1.mp4` | « AirScan — Épisode 1 » | AirScan |

- [ ] **Étape 1 : test** `tests/voyage/montages.test.js` : chaque entrée a `type === 'montage'`, ses fichiers `public${video}` et `public${img}` existent, la vidéo pèse moins de 1,6 Mo ; les `id` sont uniques ; 7 entrées.
- [ ] **Étape 2 :** `npx vitest run tests/voyage/montages.test.js` → FAIL (module absent).
- [ ] **Étape 3 :** `boucles.sh` : pour chaque source, boucle de 8 s prise à 20 % de la durée, sans audio, largeur 480 (hauteur paire), H.264 `crf 30`, `-movflags +faststart` ; vignette WebP de l'image du milieu de la boucle. Lancer le script ; écrire `montagesDepart.js`.
- [ ] **Étape 4 :** test → PASS.
- [ ] **Étape 5 :** commit `Voyage : boucles de montage de départ`.

### Task 2 : Textures vidéo

**Files :**
- Create : `src/voyage/noyau/videos.js`
- Test : `tests/voyage/videos.test.js`

**Interfaces :**
- Consumes : `ctx.charger(url, titre)` (texture de secours titrée).
- Produces :
  - `plusProches(positions: Vector3[], point: Vector3, n: number) → Set<number>` (indices des n plus proches) ;
  - `creerVideos({ charger }) → { video(url, vignette, titre) → { texture: THREE.Texture, element: HTMLVideoElement|null, aspect: number }, jouer(indices: Set<number>), activer(actif: boolean), liberer() }`. Tant que la vidéo n'a pas de première image (`loadeddata`), `texture` est la vignette ; ensuite une `THREE.VideoTexture`. Erreur de chargement → la vignette reste.

- [ ] **Étape 1 : test** `plusProches` : 6 points sur une ligne, point de référence à l'origine, n = 4 → les 4 indices les plus proches ; n plus grand que la liste → tous ; liste vide → ensemble vide.
- [ ] **Étape 2 :** FAIL.
- [ ] **Étape 3 :** implémenter `videos.js` ; éléments vidéo `muted`, `loop`, `playsInline`, `preload = 'metadata'`, `crossOrigin = 'anonymous'` ; `jouer` appelle `play()` (promesse rejetée ignorée) sur les indices donnés et `pause()` sur les autres ; `activer(false)` met tout en pause.
- [ ] **Étape 4 :** PASS.
- [ ] **Étape 5 :** commit `Voyage : textures vidéo`.

### Task 3 : Monde 3, le montage

**Files :**
- Create : `src/voyage/mondes/montage.js`
- Test : `tests/voyage/montage.test.js`

**Interfaces :**
- Consumes : contrat de monde ; `creerVideos`, `plusProches` ; `ctx.donnees.montages` (sinon `montagesDepart`).
- Produces : `creerMondeMontage(ctx)` ; `viser` → `{ type: 'montage', donnee }` ; une méthode supplémentaire `activer(actif)` appelée par le moteur quand le monde devient (ou cesse d'être) le monde courant.

Contenu :
- salle sombre (`#07060a` ; clair : `#e7e4ee`) ;
- une timeline au sol le long de x : une bande avec des clips colorés (rectangles aux couleurs de l'accent et de deux teintes neutres) et une tête de lecture verticale qui avance en continu ;
- de part et d'autre, à des profondeurs variées, les écrans vidéo à leur vrai ratio (vertical 9:16 ou 16:9), avec un cadre fin ;
- au-dessus, deux bandes de pellicule (texture canvas avec perforations) qui défilent lentement ;
- caméra : mouvement latéral le long de la timeline (x de 0 à environ 30), légèrement en hauteur, regard vers les écrans, puis virage vers la porte ;
- survol : l'écran s'avance de 0,35 et s'éclaire, les autres baissent à 60 % ;
- **sortie** : le dernier écran, de face au bout de la timeline, est la porte ; un `InstancedMesh` de 48 × 27 cellules qui échantillonnent la vidéo recouvre la porte ; quand `approche` passe de 0,35 à 1, les cellules se détachent vers la caméra et s'écartent avec un léger retard aléatoire, en tournant et en s'effaçant, et révèlent la porte (monde suivant) derrière ;
- `activer(true)` lance les 4 vidéos les plus proches à chaque image (`plusProches`), `activer(false)` les arrête.

- [ ] **Étape 1 : test** (contrat, sans WebGL) : `creerMondeMontage` avec un `ctx` factice (`charger` renvoie une `THREE.Texture`, `donnees.montages` = 3 entrées) renvoie un objet dont `porte` est un `Mesh` à `PlaneGeometry`, `entree` un `Object3D`, `cles[0].u === 0`, `cles.at(-1).u === 1` ; la dernière clé est à (0, 0, −1) dans le repère de la porte ; `nom === 'montage'`.
- [ ] **Étape 2 :** FAIL.
- [ ] **Étape 3 :** implémenter (les éléments vidéo ne sont créés que si `document` existe ; en test, `creerVideos` reçoit un environnement sans DOM et renvoie des vignettes).
- [ ] **Étape 4 :** PASS ; `npx vitest run` complet vert.
- [ ] **Étape 5 :** le moteur appelle `monde.activer?.(true)` à l'entrée d'un monde et `activer?.(false)` à la sortie et au `visibilitychange` caché ; test dans `tests/voyage/moteur.test.js` si le moteur expose une fonction pure pour ce changement, sinon vérification tâche 5.
- [ ] **Étape 6 :** commit `Voyage : monde 3, le montage`.

### Task 4 : Page

**Files :**
- Modify : `src/pages/Voyage.jsx`, `src/pages/voyage.css`

- `MONDES` : web, design, **montage** (phrase « Je monte. », « 03 — Le montage », côté gauche).
- Clic sur un montage → panneau vidéo en grand : `<video src autoplay muted loop playsInline controls>`, titre, contexte, lien « Voir sur TikTok » (`lien`, nouvel onglet) ; fermeture par clic hors vidéo, Échap ou ×.
- Couleur de la phrase du monde 3 : l'accent en sombre comme en clair.

- [ ] **Étape 1 :** implémenter.
- [ ] **Étape 2 :** `npm run lint` sans nouvelle erreur, `npm run build` OK.
- [ ] **Étape 3 :** commit `Voyage : le montage dans la page`.

### Task 5 : Vérification et démonstration

**Files :** Modify `outils/voyage/verifier.cjs`, `outils/voyage/demo.cjs`.

- [ ] **Étape 1 :** adapter le script aux 3 mondes : saut rapide `pousser(2.2)` → monde 3 et « Je monte. » ; retour `pousser(-0.4)` → monde 2 ; boucle `pousser(3)` → `tours === 1` ; jamais figé au début du monde 3 ; au plus 4 vidéos en lecture (`document.querySelectorAll('video')` dont `!paused`) dans le monde 3, et 0 dans les mondes 1 et 2 ; onglet caché → 0 vidéo en lecture ; clic sur un montage → panneau vidéo, Échap le ferme ; mock d'une vidéo invalide (`/asset/creations/videos/nexiste-pas.mp4`) → pas d'erreur console, vignette visible.
- [ ] **Étape 2 :** `node outils/voyage/verifier.cjs` → « Tout est OK » (PC, mobile, sans WebGL 2).
- [ ] **Étape 3 :** vidéo de démonstration `videos/voyage-jalon-2.mp4` (design → montage → éclatement → web), copie allégée envoyée à Fréjus avec captures clair/sombre/mobile.
- [ ] **Étape 4 :** commit `Voyage : vérification du monde 3`, push.
