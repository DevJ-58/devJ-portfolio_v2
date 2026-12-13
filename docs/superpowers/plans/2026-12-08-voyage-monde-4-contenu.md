# Voyage — monde 4, le contenu : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter le monde 4 « le contenu » : une chute verticale en hélice dans un puits de téléphones qui jouent les TikTok de Fréjus ; au fond, l'écran d'un téléphone s'élargit jusqu'à devenir le monde suivant.

**Architecture :** nouveau monde `src/voyage/mondes/contenu.js` (contrat de monde existant, `activer` comme le montage), textures vidéo via `src/voyage/noyau/videos.js` (inchangé), boucles générées par `outils/voyage/boucles.sh` (nouvelle liste « contenu »), page `Voyage.jsx` qui l'insère en 4ᵉ position (le contenu ouvre sur le web tant que « Toi » n'existe pas).

**Tech stack :** Three.js 0.185, React 19, Vite, Vitest, Playwright, ffmpeg.

**Spec :** `docs/superpowers/specs/2026-12-08-voyage-mondes-3-5-design.md` et `docs/superpowers/specs/2026-12-08-voyage-portfolio-design.md` (§5 monde 4).

## Global Constraints
- Branche `claude/voyage-immersif` uniquement.
- Phrase « Je raconte. », numéro « 04 — Le contenu », côté droit.
- Pas de dégradés d'interface, pas de particules décoratives, pas de lueur blanche, jamais figé, vidéos muettes.
- Clair et sombre ; repli lecture inchangé.
- Boucles MP4 H.264 muettes 8 s, 480 px de large, 24 i/s, + vignette WebP, dans `public/asset/creations/videos/`.
- Continuité : dernière clé = porte-locale (0, 0, −1) regard −z ; première = entrée-locale (0, 0, −1) regard −z.
- La caméra s'oriente par `lookAt` (haut = +y) : aucun regard strictement vertical (composante horizontale du regard ≥ 1 sur 6 de descente).

## Review Focus
1. **Chute rapide (grand coup de molette)** → pas de retournement de caméra ni de saut, on traverse la porte proprement. Test : tâche 2 (regard jamais vertical sur 200 échantillons), tâche 4 (saut rapide).
2. **Vidéos** → au plus 4 en lecture dans le monde 4, aucune ailleurs (sauf le suivant vu par la porte), 0 onglet caché. Test : tâche 4.
3. **Portrait (mobile)** → la phrase ne masque pas l'action ; les téléphones restent lisibles. Test : tâche 4 (capture mobile).
4. **Vidéo introuvable** → vignette affichée, pas d'erreur. Test : tâche 4 (mock 404 déjà en place).
5. **Mode clair** → le puits change de teinte, les écrans gardent leur luminosité. Test : tâche 4 (capture clair).

---

### Task 1 : Boucles et données

**Files :** Modify `outils/voyage/boucles.sh` ; Create `src/voyage/donnees/contenusDepart.js`, `public/asset/creations/videos/<id>.mp4|.webp` ; Test `tests/voyage/contenus.test.js`.

**Produces :** `contenusDepart : Array<{ id, type: 'contenu', titre, contexte, annee: null, video, img, lien: 'https://www.tiktok.com/@_devj__' }>`.

| id | source `videos/` | titre | contexte |
|---|---|---|---|
| aov-ep3 | action-ou-verite-ep3-demande-en-attente.mp4 | Demande en attente | Action ou Vérité |
| aov-ep4 | action-ou-verite-ep4-le-rendez-vous.mp4 | Le rendez-vous | Action ou Vérité |
| aov-ep5 | action-ou-verite-ep5-l-interrogatoire.mp4 | L'interrogatoire | Action ou Vérité |
| aov-ep6 | action-ou-verite-ep6-les-temoins.mp4 | Les témoins | Action ou Vérité |
| aov-ep7 | action-ou-verite-ep7-le-chamboulement.mp4 | Le chamboulement | Action ou Vérité |
| aov-revanche | action-ou-verite-la-revanche.mp4 | La revanche | Action ou Vérité |
| aov-ne-scrolle-pas | action-ou-verite-ne-scrolle-pas.mp4 | Ne scrolle pas | Action ou Vérité |
| aov-esquive | action-ou-verite-roi-de-l-esquive.mp4 | Le roi de l'esquive | Action ou Vérité |
| axis-emmanuella | action-ou-verite-axis-emmanuella.mp4 | AXIS et Emmanuella | AXIS |
| axis-en-direct | axis-en-direct-mobile.mp4 | AXIS en direct | AXIS |

- [ ] Test : 10 entrées, ids uniques, chaque `video`/`img` existe sous `public/`, type `contenu`. Le voir échouer.
- [ ] `boucles.sh contenu` génère les 10 ; données ; test vert ; commit `Voyage : boucles et données du contenu`.

### Task 2 : Le monde `contenu.js`

**Files :** Create `src/voyage/mondes/contenu.js` ; Test `tests/voyage/contenu.test.js`.

**Produces :** `creerMondeContenu(ctx)` → contrat de monde + `activer(bool)` ; `viser` → `{ type: 'contenu', donnee }`.

- Puits vertical (centre x = 0, z = −8), descente d'environ 45 unités ; téléphones (coque arrondie + écran vidéo 9:16) en hélice sur la paroi (rayon ≈ 3), tournés vers l'axe, qui oscillent doucement ; anneaux fins tous les 6 m pour sentir la chute.
- Caméra : avance au bord du puits, s'incline, descend en hélice en regardant les téléphones à venir, puis se redresse au fond face à un grand téléphone debout.
- Porte = plan 3.6 × 2.4 derrière l'écran de ce téléphone. `approche` 0.3 → 0.9 : l'écran vidéo s'élargit jusqu'à la taille de la porte et s'efface, les deux moitiés de la coque s'écartent.
- Couleurs : sombre `#0a0d18` ; clair `#e8ecf4`.
- Survol : le téléphone visé avance de 0.3 vers l'axe, les autres baissent à 60 %.
- [ ] Tests (sur le modèle de `montage.test.js`) : contrat ; fin porte-locale (0, 0, −1) regard −z ; début entrée-locale ; **regard jamais vertical** (200 échantillons : |horizontal| ≥ 0.15 × |vertical|). Les voir échouer.
- [ ] Implémenter ; `npx vitest run` vert ; commit `Voyage : monde 4, le contenu`.

### Task 3 : Page

**Files :** Modify `src/pages/Voyage.jsx`, `src/pages/voyage.css`.
- `MONDES` + contenu (« Je raconte. », « 04 — Le contenu », droite) ; `ETIQUETTES.contenu` → [contexte || 'TikTok', 'Voir la vidéo'] ; clic → même panneau vidéo que le montage (lien « Voir sur TikTok ↗ ») ; phrase `.vy-phrase--m3` : encre claire en sombre, encre foncée en clair, italique.
- [ ] lint sans nouvelle erreur, build OK ; commit `Voyage : le contenu dans la page`.

### Task 4 : Vérification et démonstration

**Files :** Modify `outils/voyage/verifier.cjs`, `outils/voyage/demo.cjs`.
- Verifier : longueur totale 4 → boucle `pousser(3)` depuis le design ; saut vers monde 4 (« Je raconte. ») ; jamais figé (monde 4) ; ≤ 4 vidéos ; onglet caché → 0 ; clic sur un contenu → panneau, Échap.
- Démo `jalon-3` : montage (fin) → éclatement → contenu (chute, survol, clair) → écran qui s'élargit → web. Vidéo `videos/voyage-jalon-3.mp4`.
- [ ] `node outils/voyage/verifier.cjs` → « Tout est OK » ; démo envoyée à Fréjus ; commit `Voyage : vérification du monde 4`, push.
