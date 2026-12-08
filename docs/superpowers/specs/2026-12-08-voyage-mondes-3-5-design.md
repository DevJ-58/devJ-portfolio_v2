# Voyage — mondes 3 à 5 (complément au spec)

Complément de `2026-12-08-voyage-portfolio-design.md` (§5 mondes 3 à 5, §7 créations),
validé par Fréjus le 8/12 après le jalon 1 (mondes web et design).

## Intention
Compléter la boucle du voyage : le montage, le contenu, puis « Toi », qui ramène
à la salle d'écrans. Même exigence que le jalon 1 : jamais figé, passages sans
coupure, clair et sombre, repli lecture.

## Décisions
- **Ordre et validation** : un monde à la fois (3, puis 4, puis 5) ; vidéo de
  démonstration après chacun ; le suivant seulement avec l'accord de Fréjus.
- **Phrases** : monde 3 « Je monte. » ; monde 4 « Je raconte. » ; monde 5
  « Et toi ? » avec un bouton « Parlons de ton projet » (ouvre le panneau contact).
- **Sources vidéo de départ** (en attendant la collection « créations ») : les
  montages présents dans `videos/` — Action ou Vérité (épisodes finaux),
  AirScan épisode 1, présentation AXIS v3, AXIS présente les projets. Une seule
  version par vidéo. Boucles courtes muettes, MP4 H.264 légères, rangées dans
  `public/asset/creations/videos/`, avec une vignette WebP chacune.
- **Toi** : photos détourées existantes (`public/asset/2026010323251463.png`,
  `2026010323253284.png`) + avatar AXIS existant ; clic sur AXIS → /experience.
- **Architecture** : chaque monde est un fichier de `src/voyage/mondes/` qui
  respecte le contrat de monde existant ; moteur, portes et page restent ;
  le monde 2 ouvre sur le monde 3 dès que celui-ci existe.

## Approches considérées
1. Les trois mondes d'un coup — plus rapide, mais contraire à la validation
   monde par monde voulue par Fréjus. Écartée.
2. **Un monde à la fois sur le moteur existant** — retenue.
3. Vidéos en iframes TikTok — lourdes, pas de contrôle de boucle ni de texture 3D. Écartée.

## Laissé au constructeur
Valeurs fines, durée des boucles, disposition exacte des écrans et téléphones,
déclinaison clair/sombre, chargement paresseux des vidéos.

## Anti-objectifs (rappel)
Pas de dégradés d'interface, pas de particules décoratives, pas de lueur blanche,
pas d'état figé, pas de son forcé.
