#!/usr/bin/env bash
# Boucles muettes de 8 s (et leur vignette WebP) tirées des montages de Fréjus,
# pour les mondes « le montage » et « le contenu ».
# Usage : bash outils/voyage/boucles.sh [montage|contenu]   (sans argument : tout)
set -euo pipefail
cd "$(dirname "$0")/../.."
SORTIE=public/asset/creations/videos
mkdir -p "$SORTIE"

boucle() { # id source
  local id=$1 src=videos/$2
  local duree debut
  duree=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")
  debut=$(awk -v d="$duree" 'BEGIN { printf "%.2f", d * 0.2 }')
  ffmpeg -loglevel error -y -ss "$debut" -t 8 -i "$src" -an \
    -vf "scale=480:-2,fps=24" -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 30 -preset slow \
    -movflags +faststart "$SORTIE/$id.mp4"
  ffmpeg -loglevel error -y -ss 4 -i "$SORTIE/$id.mp4" -frames:v 1 -c:v libwebp -quality 80 "$SORTIE/$id.webp"
  echo "$id : $(du -h "$SORTIE/$id.mp4" | cut -f1)"
}

QUOI=${1:-tout}

if [ "$QUOI" != contenu ]; then
  boucle axis-presentation presentation-axis-tiktok-v3.mp4
  boucle axis-projets axis-presente-les-projets.mp4
  boucle aov-la-reponse action-ou-verite-ep10-la-reponse.mp4
  boucle aov-le-duel action-ou-verite-ep8-le-duel.mp4
  boucle aov-le-choix action-ou-verite-ep9-le-choix.mp4
  boucle aov-la-rencontre action-ou-verite-ep0-la-rencontre.mp4
  boucle airscan-ep1 airscan-ci-episode-1.mp4
fi

if [ "$QUOI" != montage ]; then
  boucle aov-ep3 action-ou-verite-ep3-demande-en-attente.mp4
  boucle aov-ep4 action-ou-verite-ep4-le-rendez-vous.mp4
  boucle aov-ep5 action-ou-verite-ep5-l-interrogatoire.mp4
  boucle aov-ep6 action-ou-verite-ep6-les-temoins.mp4
  boucle aov-ep7 action-ou-verite-ep7-le-chamboulement.mp4
  boucle aov-revanche action-ou-verite-la-revanche.mp4
  boucle aov-ne-scrolle-pas action-ou-verite-ne-scrolle-pas.mp4
  boucle aov-esquive action-ou-verite-roi-de-l-esquive.mp4
  boucle axis-emmanuella action-ou-verite-axis-emmanuella.mp4
  boucle axis-en-direct axis-en-direct-mobile.mp4
fi
