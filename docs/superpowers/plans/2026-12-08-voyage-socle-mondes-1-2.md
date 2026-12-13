# Voyage — socle et mondes 1-2 : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Livrer le premier jalon du voyage : la retouche du plongeon de /projets, le moteur (progression, trajectoires, portails, post-traitement), le monde « web » et le monde « design ». Le design se referme provisoirement sur le web, ce qui donne déjà une boucle complète, à valider par Fréjus avant les mondes 3 à 5.

**Architecture :** Un moteur Three.js « nu », sans React Three Fiber, comme /projets et le prototype. Il possède un renderer, une progression continue et bouclée, et une liste de mondes. Chaque monde est un module qui expose une scène, ses images clés de trajectoire et une porte de sortie. Le moteur rend le monde courant ; à travers la porte, il rend le monde suivant dans une texture vue en coordonnées écran ; il bascule de monde quand la caméra franchit le plan de la porte ; une passe finale ajoute le grain et l'aberration de couleur. La page React (`Voyage.jsx`) ne fait que monter le moteur, l'UI HTML rare et les panneaux de détail.

**Tech Stack :** React 19, Vite 8, three 0.185, zustand (thème), Firebase (lecture des projets via `usePortfolioData`), Vitest (nouveau, pour la logique pure), Playwright (déjà présent dans l'environnement) pour les vérifications visuelles.

**Spec :** `docs/superpowers/specs/2026-12-08-voyage-portfolio-design.md`

**Écarts assumés par rapport au spec §8** (laissés au constructeur ou prévus en repli par le spec) :
- **Pas de Theatre.js** : `@theatre/r3f@0.7.2` exige `@react-three/fiber@^8` (le projet est en 9), et Studio est un outil à la souris. On applique le repli prévu au spec : des trajectoires en images clés, interpolées en CatmullRom.
- **Three.js nu plutôt que R3F** : le contrôle manuel des cibles de rendu est plus simple, et c'est cohérent avec /projets et le prototype validé.

## Global Constraints

- Branche : `claude/voyage-immersif` uniquement. Ne rien fusionner dans main.
- Identité : logo `</DevJ>`, polices Fraunces, Space Mono et Inter. L'accent vient de `utiliserTheme` : `accentVif` pour le décor, `accent` pour le texte.
- Modes clair et sombre : l'UI HTML suit `mode` (store `utiliserTheme`). Chaque monde reçoit `clair` et l'applique à chaud, sans reconstruire la scène.
- **Pas de dégradés dans l'UI HTML/CSS.** Pas de particules décoratives. Pas de lueur à cœur blanc.
- **Aucun état statique** : à progression constante, quelque chose bouge toujours à l'écran (vérifié par un test visuel, tâche 9).
- Texte rare : une phrase par monde, à l'affichage seulement. Monde 1 : « Je construis. » (étiquette « 01 — Le web »). Monde 2 : « Je compose. » (étiquette « 02 — Le design »).
- Repli : `prefers-reduced-motion`, ou WebGL absent → l'actuel `PortfolioPage`.
- Tests sans toucher à la base de production : Firestore est simulé dans les scripts Playwright (`ctx.route(/firestore\.googleapis\.com/, …)`).
- Commits avec les lignes d'attribution de la session. Les vidéos de démo vont dans `videos/` (non versionné).

## Review Focus

1. **Défilement très rapide qui traverse la porte en une seule image** (la caméra saute de devant à loin derrière) → on doit quand même basculer dans le monde suivant, sans rester bloqué ni rendre le mauvais monde. Test : tâche 4 (`aFranchi` sur un segment qui saute le plan) et tâche 5 (`mondeCourant` piloté par la progression, pas par la position).
2. **Retour en arrière à travers une porte** (molette vers le haut) → on revient dans le monde précédent, à la bonne place. Test : tâche 5.
3. **Onglet caché puis réaffiché** (dt énorme) → pas de saut de caméra ni de passage de monde intempestif. Test : tâche 2 (`dt` borné).
4. **Projet ou affiche dont l'image ne charge pas** → une texture de secours avec le titre, pas un écran noir ni une erreur. Test : tâches 6 et 7 (URL invalide dans le mock).
5. **Redimensionnement ou rotation du téléphone en plein voyage** → les cibles de rendu et la résolution de la porte suivent ; pas d'image étirée dans la porte. Test : tâche 9 (redimensionnement pendant le script).

---

## Structure des fichiers

```
src/voyage/
  noyau/progression.js     progression continue, inertie, boucle (pur)
  noyau/trajectoire.js     images clés → position/regard (pur, THREE.Vector3)
  noyau/portail.js         porte : maillage + shader + franchissement + caméra de sortie
  noyau/postTraitement.js  passe finale : grain, aberration, choc
  noyau/textures.js        chargeur partagé + texture de secours titrée
  moteur.js                renderer, boucle, orchestration des mondes et des portes
  mondes/web.js            monde 1
  mondes/design.js         monde 2
  donnees/creationsDepart.js  les 20 affiches de départ (public/asset/creations)
src/pages/Voyage.jsx       page React : moteur + UI + panneaux
src/pages/voyage.css
tests/voyage/*.test.js     Vitest
outils/voyage/verifier.cjs Playwright (mock Firestore), captures + vidéo
```

---

### Task 1 : Ralentir le plongeon de /projets

**Files :**
- Modify : `src/composants/projets/ProjetsZootrope.jsx` (constante `DUREE_INTRO` vers la ligne 195, démarrage `S.debut`)

**Interfaces :** aucune.

Fréjus : « lorsque les projets se chargent, ça ne dure pas et on plonge directement, c'est trop rapide ».

- [ ] **Étape 1 :** passer `DUREE_INTRO` de `4.6` à `7.5` s.
- [ ] **Étape 2 :** démarrer l'horloge de l'intro (`S.debut`) seulement quand au moins 8 textures de projets sont chargées, ou après 2,5 s au plus tard. Pendant ce temps, le titre « Les Projets » est affiché avec le tunnel immobile qui tourne lentement (pas d'écran figé).
- [ ] **Étape 3 :** vérifier avec `node $SP/zt/arrivee.cjs` adapté (images extraites de la vidéo) : le titre reste au moins 2 s ; l'arrivée dans la salle a lieu entre 7 et 10 s après l'ouverture ; aucune erreur dans la console.
- [ ] **Étape 4 :** commit `Projets : plongeon plus lent, départ après le chargement des écrans`.

> Cette retouche concerne le site en ligne : la reporter aussi, par cherry-pick, sur `claude/exciting-carson-8p6uvm`, puis demander à Fréjus avant de fusionner dans main.

### Task 2 : Vitest + progression bouclée

**Files :**
- Modify : `package.json` (devDependency `vitest`, script `"test": "vitest run"`)
- Create : `src/voyage/noyau/progression.js`
- Test : `tests/voyage/progression.test.js`

**Interfaces :**
- Produces : `creerProgression({ longueur: number, inertie?: number = 6 })` → `{ pousser(delta: number): void, aller(valeur: number): void, avancer(dt: number): { pos: number, vitesse: number, tours: number }, get pos(): number }`.
  - `pos` est toujours dans `[0, longueur)` ; `tours` compte les boucles.
  - `dt` est borné à `0.05`.
  - `pousser` ajoute à la cible ; `aller` fixe la cible au plus court chemin modulo `longueur`.

- [ ] **Étape 1 : tests**
  - `avancer` converge vers la cible : après `pousser(1)` puis 200 × `avancer(1/60)`, `|pos - 1| < 1e-3`.
  - Boucle : `longueur: 3`, `pousser(3.5)` puis convergence → `pos ≈ 0.5` et `tours === 1`.
  - Arrière : `pousser(-0.25)` depuis 0 → `pos ≈ 2.75`.
  - `dt` borné : `avancer(10)` déplace autant que `avancer(0.05)` (même `pos` sur deux instances).
  - `vitesse` est positive en avançant et négative en reculant.
  - `aller(2.9)` depuis `pos = 0.1`, `longueur: 3` → on recule de 0.2 au lieu d'avancer de 2.8.
- [ ] **Étape 2 :** `npx vitest run tests/voyage/progression.test.js` → échec (module absent).
- [ ] **Étape 3 :** implémenter (lissage exponentiel `1 - exp(-inertie·dt)` sur une valeur non bouclée, `pos` = modulo positif).
- [ ] **Étape 4 :** tests verts.
- [ ] **Étape 5 :** commit `Voyage : progression continue bouclée (Vitest)`.

### Task 3 : Trajectoires en images clés

**Files :**
- Create : `src/voyage/noyau/trajectoire.js`
- Test : `tests/voyage/trajectoire.test.js`

**Interfaces :**
- Produces : `creerTrajectoire(cles: Array<{ u: number, pos: [x, y, z], regard: [x, y, z] }>)` → `{ echantillonner(u: number, sortie: { position: THREE.Vector3, regard: THREE.Vector3 }): void }`.
  - Les `u` vont de 0 à 1, triés.
  - Position et regard sont interpolés chacun par une `THREE.CatmullRomCurve3` de type `centripetal`, reparamétrée sur les `u` des clés (pas sur la longueur de la courbe).
  - En dehors de [0, 1], la valeur est bornée.

- [ ] **Étape 1 : tests**
  - `echantillonner(0)` = première clé, `echantillonner(1)` = dernière clé (à 1e-6 près).
  - Au `u` d'une clé intermédiaire, on retombe sur cette clé.
  - Continuité : sur 1000 échantillons, aucun saut de position > 5 % de la longueur totale entre deux échantillons voisins.
  - `u = -1` donne la même chose que 0, et `u = 2` la même chose que 1.
- [ ] **Étape 2 :** tests rouges.
- [ ] **Étape 3 :** implémenter : recherche du segment, `u` local, `getPoint` sur la courbe entre les paramètres des deux clés.
- [ ] **Étape 4 :** tests verts.
- [ ] **Étape 5 :** commit `Voyage : trajectoires en images clés`.

### Task 4 : Portail

**Files :**
- Create : `src/voyage/noyau/portail.js`
- Test : `tests/voyage/portail.test.js`

**Interfaces :**
- Produces :
  - `cameraDeSortie(camA: THREE.Camera, porte: THREE.Object3D, sortie: THREE.Object3D, camB: THREE.Camera): void` : `camB.matrixWorld = sortie.matrixWorld · porte.matrixWorld⁻¹ · camA.matrixWorld`, décomposée dans `camB.position` et `camB.quaternion`, avec la même projection.
  - `aFranchi(avant: THREE.Vector3, apres: THREE.Vector3, porte: THREE.Object3D, demiLargeur: number, demiHauteur: number): boolean` : vrai si le segment coupe le plan de la porte, de l'avant vers l'arrière (+z local → −z local), à l'intérieur du rectangle.
  - `creerMateriauPorte({ accent: THREE.Color })` → `THREE.ShaderMaterial`, avec les uniformes `tMonde`, `res` (pixels du tampon), `temps`, `approche` (0..1), `accent`. La surface est échantillonnée en `gl_FragCoord.xy / res`, avec une ondulation qui disparaît quand `approche → 1` et un cadre qui pulse à l'accent : reprendre `FRAG_PORTE` de `src/pages/VoyageProto.jsx`.

- [ ] **Étape 1 : tests**
  - **Porte et sortie identiques** : `camB` = `camA`.
  - **Sortie décalée de (0, 0, 14)** : `camB.position = camA.position + (0, 0, 14)`.
  - **Sortie tournée de π autour de Y** : un point à 1 m devant la porte se retrouve à 1 m devant la sortie, du côté de son +z local.
  - **`aFranchi`** :
    - vrai pour (0, 0, 1) → (0, 0, −1) ;
    - faux pour (0, 0, −1) → (0, 0, 1) ;
    - faux pour (5, 0, 1) → (5, 0, −1) avec une demi-largeur de 1.5 (passe à côté) ;
    - vrai pour (0, 0, 40) → (0, 0, −40) (saut en une seule image, Review Focus 1).
- [ ] **Étape 2 :** tests rouges.
- [ ] **Étape 3 :** implémenter ; le shader est repris du prototype.
- [ ] **Étape 4 :** tests verts.
- [ ] **Étape 5 :** commit `Voyage : portails (caméra de sortie, franchissement, matériau)`.

### Task 5 : Moteur et contrat des mondes

**Files :**
- Create : `src/voyage/moteur.js`, `src/voyage/noyau/postTraitement.js`, `src/voyage/noyau/textures.js`
- Test : `tests/voyage/moteur.test.js` (logique de découpage, sans WebGL)

**Interfaces :**
- Consumes : `creerProgression`, `creerTrajectoire`, `cameraDeSortie`, `creerMateriauPorte`.
- Produces :
  - **Contrat d'un monde** (objet renvoyé par `creerMondeX(ctx)`) :

    ```
    {
      nom: string,
      longueur: number,          // part de progression occupée (ex. 1)
      scene: THREE.Scene,
      cles: Array<cle>,          // pour creerTrajectoire, repère du monde
      porte: THREE.Mesh,         // porte de SORTIE, dans scene ; son material est fourni par le moteur
      entree: THREE.Object3D,    // repère d'arrivée, dans scene
      mettreAJour({ t, dt, u, approche, souris, camera, clair }): void,
      viser(raycaster): { type, donnee } | null,
      appliquerMode(clair: boolean): void,
      liberer(): void
    }
    ```

    `u` vaut 0..1 dans le monde. `approche` vaut 0..1 sur les 45 derniers % du monde.
  - `ctx` = `{ renderer, charger: (url, titre) => THREE.Texture, accent: string, clair: boolean, donnees }`.
  - `decouper(pos: number, mondes: Array<{ longueur }>)` → `{ index, u }` (pure, exportée pour les tests).
  - `creerMoteur({ toile, mondes: Array<(ctx) => Monde>, donnees, accent, clair, rappels: { surVise(cible | null), surClic(cible), surMonde(index, u) } })` → `{ pousser(delta), allerAuMonde(index), definirMode(clair), definirSouris(x, y), cliquer(), liberer() }`.
  - `textures.charger(url, titre)` renvoie tout de suite une texture de secours (canvas : titre en Fraunces sur le fond du monde), remplacée au chargement de l'image ; une erreur garde la texture de secours (Review Focus 4).
  - `postTraitement.creer(renderer)` → `{ rendre(texture, { temps, choc, vitesse }), redimensionner(w, h), liberer() }`. Reprendre `FRAG_FINAL` du prototype : grain permanent, aberration ∝ vitesse, choc au franchissement.

- [ ] **Étape 1 : tests de `decouper`**
  - mondes `[1, 1]` : `pos 0.5 → { index: 0, u: 0.5 }`, `pos 1.25 → { 1, 0.25 }`, `pos 1.999 → { 1, ≈1 }`.
  - le monde courant ne dépend que de `pos`. Un recul de 1.1 à 0.9 → `index 0` (Review Focus 2).
- [ ] **Étape 2 :** rouge, puis implémenter `decouper`, puis vert.
- [ ] **Étape 3 :** implémenter `creerMoteur`. À chaque image :
  - `progression.avancer(dt)` → `decouper` ;
  - trajectoire du monde courant → caméra ;
  - si `approche > 0` : `cameraDeSortie(cam, monde.porte, suivant.entree, camB)` et rendu du suivant dans la cible de la porte ;
  - rendu du monde courant dans la cible de scène ;
  - post-traitement.

  Le franchissement découle de `decouper`. Le choc est déclenché quand `index` change ; `aFranchi` ne sert qu'à vérifier que la trajectoire de chaque monde traverse bien sa porte (assertion en développement). Le monde suivant du dernier est le premier.

  Redimensionnement : cibles, `res` des portes, caméras (Review Focus 5). Visibilité de l'onglet : pause de la boucle sur `visibilitychange`.
- [ ] **Étape 4 :** `npm test` vert. Commit `Voyage : moteur et contrat des mondes`.

### Task 6 : Monde 1, le web

**Files :**
- Create : `src/voyage/mondes/web.js`

**Interfaces :**
- Consumes : contrat de monde (Task 5) ; `ctx.donnees.projets` (forme de `usePortfolioData` : `titre`, `img`, `type`, `desc`, `lien`, `status`).
- Produces : `creerMondeWeb(ctx)` ; `viser` → `{ type: 'projet', donnee: projet }`.

Reprendre la salle du prototype v2 (`src/pages/VoyageProto.jsx`) :
- mur circulaire R = 8, 20 colonnes et 4 rangées (12 colonnes sur mobile) ;
- chaque écran fait défiler son site (`offset.y` sinusoïdal sur la partie cachée) ;
- le mur tourne lentement, la silhouette est au centre, sol et anneau à l'accent ;
- la porte est au centre du mur (`PORTE_Z = -7.6`, 2.9 × 1.9) ;
- à l'approche, la salle s'éteint, les écrans proches s'écartent et la porte grandit ;
- survol : l'écran avance de 8 % et grossit de 16 % ;
- trajectoire : flânerie, puis course vers la porte, puis traversée ;
- mode clair : fond `#e9ecf2`, silhouette `#0f172a`, comme /projets.

- [ ] **Étape 1 :** implémenter.
- [ ] **Étape 2 :** vérification dans `outils/voyage/verifier.cjs` (créé à la tâche 9, ou un script temporaire ici) :
  - capture à `u = 0.2` : le mur est visible ;
  - capture au survol de l'écran central : l'étiquette du projet apparaît ;
  - capture à `u = 0.9` : la porte occupe plus d'un tiers de la largeur ;
  - mock avec une image invalide : texture de secours titrée visible, pas d'erreur console.
- [ ] **Étape 3 :** commit `Voyage : monde 1, le web`.

### Task 7 : Monde 2, le design, avec sa porte de papier

**Files :**
- Create : `src/voyage/mondes/design.js`, `src/voyage/donnees/creationsDepart.js`

**Interfaces :**
- Consumes : contrat de monde.
- Produces :
  - `creationsDepart` : `Array<{ id, type: 'affiche', titre, contexte, annee: null, img: '/asset/creations/<fichier>.webp' }>`, avec les 20 fichiers de `public/asset/creations/`.
    - Titres : « Chez Momo — Sinfra », « DevJ — Designer graphique », « Honodev — Solutions web », « AfriStay — Flyer », « Dev & UI/UX Designer », « AfriStay — Carte (verso) », « AfriStay — Carte (recto) », « AfriStay — Abonnements », « AfriStay — Ton hôtel… quoi ? », « AfriStay — Inscris ton hôtel », « AfriStay — Ton hôtel est où ? », « AfriStay — Trouvez l'hôtel », « AfriStay — Indépendance », « Ya Bon Prix — J-1 », « AfriStay — Facebook & TikTok », « AfriStay — Facebook & TikTok (2) », « AfriStay — Bon mois d'août », « Fréjus — Cadre Facebook », « AfriStay — Visibilité », « Ya Bon Prix × Picnic World ».
    - `contexte` : le client (Chez Momo, AfriStay, Ya Bon Prix, Honodev, DevJ).
  - `creerMondeDesign(ctx)` ; `viser` → `{ type: 'affiche', donnee }`.

Contenu du monde :
- galerie papier `#ece7de` (sombre : `#15130f` papier nuit, affiches éclairées) ;
- affiches suspendues à des fils, avec leur vrai ratio (aspect de l'image chargée) et une ombre portée ;
- balancement et lumière qui glisse : une bande plus claire qui traverse lentement chaque affiche, faite dans le shader de l'affiche (pas un dégradé d'UI) ;
- trajectoire : on avance en ondulant sur environ 46 unités ;
- **porte de sortie** : la dernière affiche, au centre du chemin, se déplie comme une porte de papier (pivot sur son bord gauche, rotation Y de 0 à −100° quand `approche` passe de 0.3 à 1). Derrière, la surface porte de `creerMateriauPorte` montre le monde suivant (provisoirement le web).

- [ ] **Étape 1 :** implémenter.
- [ ] **Étape 2 :** captures :
  - au milieu du monde : au moins 6 affiches visibles ;
  - au survol : l'affiche se tourne de face ;
  - à `approche = 0.8` : la porte est ouverte et on voit la salle d'écrans derrière ;
  - mock avec une URL d'affiche invalide : texture de secours.
- [ ] **Étape 3 :** commit `Voyage : monde 2, le design, porte de papier`.

### Task 8 : Page Voyage, UI rare et panneaux

**Files :**
- Create : `src/pages/Voyage.jsx`, `src/pages/voyage.css`
- Modify : `src/App.jsx` (`/portfolio` → `Voyage` chargé à la demande ; retirer la route `/voyage-proto`)
- Delete : `src/pages/VoyageProto.jsx`

**Interfaces :**
- Consumes : `creerMoteur`, `creerMondeWeb`, `creerMondeDesign`, `creationsDepart`, `usePortfolioData`, `utiliserTheme`, `ProjectDetailOverlay({ projet, categoryColor, onClose })`.

Contenu :
- **Repli** : `prefers-reduced-motion` ou pas de WebGL → `<PortfolioPage />`.
- **Entrées** :
  - molette → `pousser(deltaY · 0.0005)` (`passive: false`) ;
  - glisser tactile → `pousser(dy · 0.0018)` ;
  - flèches et Page suivante/précédente → ±0.15 ;
  - pointeur → `definirSouris` ;
  - clic sans glisser → `cliquer()`.
- **Phrase du monde** : d'après `surMonde(index, u)`, elle apparaît pour `u` entre 0.05 et 0.45 (montée et descente de 0.1). Grande Fraunces, en bas à gauche pour le monde 1 et en bas à droite pour le monde 2. Couleur selon le monde et le mode.
- **Barre discrète** en haut :
  - `</DevJ>` (retour à l'accueil `/`) ;
  - « Infos » : ouvre un panneau plein écran sobre qui reprend `APropos`, `Parcours`, `Competences` et `Contact` dans un conteneur qui défile, fond plein sans dégradé, fermeture par × ou Échap ;
  - bascule clair / sombre (`toggleMode`) ;
  - « Contact » : ouvre le même panneau, directement à la section contact.
- **Détails** :
  - clic sur un projet → `ProjectDetailOverlay` ;
  - clic sur une affiche → panneau image en grand (titre, contexte), fermeture par clic, Échap ou × ;
  - pendant qu'un panneau est ouvert, la molette ne pousse plus le voyage.
- **Étiquette au survol** qui suit le curseur, comme `.zt-etiquette` de /projets.

- [ ] **Étape 1 :** implémenter.
- [ ] **Étape 2 :** `npm run lint` sans erreur, `npm run build` OK.
- [ ] **Étape 3 :** commit `Voyage : page, UI rare, panneaux ; /portfolio devient le voyage`.

### Task 9 : Vérification complète et démonstration

**Files :**
- Create : `outils/voyage/verifier.cjs`

Script Playwright avec Firestore simulé (12 projets, `img: /asset/projets/*.webp`, plus un projet avec une image invalide). Sur PC 1440×900 et mobile 390×844 (tactile) :

- [ ] **Étape 1 :** vérifications automatiques, chacune affichée OK/KO :
  1. aucune erreur console ;
  2. **jamais figé** : deux captures prises à 600 ms d'écart, sans aucune entrée, diffèrent de plus de 0,5 % des pixels, au début de chaque monde ;
  3. **saut rapide** : `pousser(1.2)` en une fois → la phrase « Je compose. » apparaît (monde 2) ;
  4. **retour** : `pousser(-0.4)` depuis 1.1 → on revient dans le web ;
  5. **boucle** : `pousser(2)` → retour dans le web, `tours === 1` ;
  6. **redimensionnement** à 900×900 en plein passage : pas d'erreur, la porte n'est pas étirée (contrôle visuel sur la capture) ;
  7. **onglet caché** pendant 3 s puis réaffiché : pas de changement de monde ;
  8. **mode clair** basculé dans chaque monde : capture ;
  9. **survol puis clic** sur un projet et sur une affiche : les panneaux s'ouvrent et se ferment avec Échap.
- [ ] **Étape 2 :** vidéo de démonstration PC à vitesse réelle (accélérée si le moteur logiciel ralentit), rangée dans `videos/voyage-jalon-1.mp4`.
- [ ] **Étape 3 :** commit `Voyage : script de vérification`, push sur `claude/voyage-immersif`, puis montrer la vidéo et les captures (clair et sombre, mobile) à Fréjus pour valider le jalon avant les mondes 3 à 5.

---

## Après ce jalon (plans suivants, un par monde, après validation)

- Monde 3 (montage), monde 4 (contenu), monde 5 (toi) ; le design ouvre alors sur le montage et « Toi » ferme la boucle.
- Collection et admin « créations » (images et vidéos), avec vérification de Firebase Storage.
- Son. Version « lecture » allégée (copie de `Portfolio`). Qualité adaptative. Optimisation mobile.
