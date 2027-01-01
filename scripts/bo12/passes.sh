#!/usr/bin/env bash
# BO12 : bancs et mutations en passages courts (< 5 min), UN PASSAGE PAR PRISE DE JETON : le jeton est rendu après chaque passage, puis 40 s de pause
# laissent passer les séries qui attendent avant de le reprendre. La durée réelle de chaque passage (hors attente) est écrite dans $R/durees.txt.
# Usage : bash scripts/bo12/passes.sh [filtre]   (filtre : ne joue que les passages dont le nom contient ce texte)
cd "$(dirname "$0")/../.." || exit 2
R=${R:-/home/ubuntu/perso/bench_bo12}
export PW_DIR=/home/ubuntu/perso/outils CHROME_BIN=/home/ubuntu/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome SORTIE=$R
: > "$R/durees.txt"
passe() { # nom, commande
  local N="$1" CMD="$2"
  if [ -n "$1" ] && [ -n "$FILTRE" ] && [[ "$N" != *"$FILTRE"* ]]; then return; fi
  local C
  for essai in 1 2 3 4 5 6 7 8; do
    ~/ops/jeton_lourd.sh --attente-max 540 nice -n 10 bash -c "T0=\$(date +%s); $CMD > '$R/p_$N.out' 2> '$R/p_$N.err'; C=\$?; echo \"$N \$(( \$(date +%s) - T0 )) s code \$C\" >> '$R/durees.txt'; exit \$C"
    C=$?
    [ $C -ne 75 ] && break
  done
  echo "$N | code $C | ok $(grep -ac '^ok' "$R/p_$N.err") ko $(grep -ac '^KO' "$R/p_$N.err")" >> "$R/resume.txt"
  sleep 40
}
FILTRE="$1"
: > "$R/resume.txt"
passe taille "node scripts/bo12/banc.mjs taille"
for W in 360 390 1100; do
  passe "choix1_$W" "LARGEUR=$W CAS=A,B,C,D,E,E2 node scripts/bo12/banc.mjs choix"
  passe "choix2_$W" "LARGEUR=$W CAS=F,G,H,H2,T,I,J node scripts/bo12/banc.mjs choix"
  passe "choix3_$W" "LARGEUR=$W CAS=K,L,M,N,O,P,Q node scripts/bo12/banc.mjs choix"
done
for P in geste modifier edition alltime page; do passe "bo13_$P" "node scripts/bo13/banc.mjs $P"; done
for P in parcours geste liste rapide coupe recherche admin mise_en_page pochettes; do passe "bo6_$P" "node scripts/bo6/banc.mjs $P"; done
for W in 360 390 1100; do passe "bo9_$W" "LARGEUR=$W node scripts/bo9/banc.mjs"; done
passe bo10 "node scripts/bo10/banc.mjs"
for P in parcours filtres deezer mise_en_page; do passe "bo11_$P" "node scripts/bo11/banc.mjs $P"; done
