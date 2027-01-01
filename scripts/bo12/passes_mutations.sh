#!/usr/bin/env bash
# BO12 : une mutation = un passage = une prise de jeton (construction + banc ou tests), puis 40 s de pause. Durées dans $R/durees_mut.txt.
cd "$(dirname "$0")/../.." || exit 2
R=${R:-/home/ubuntu/perso/bench_bo12}
export PW_DIR=/home/ubuntu/perso/outils CHROME_BIN=/home/ubuntu/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome SORTIE=$R
: > "$R/durees_mut.txt"; : > "$R/resume_mut.txt"
grep '^mu ' scripts/mutations_bo12.sh | sed -E 's/.*"([^"]+)"$/\1/' | while IFS= read -r D; do
  for essai in 1 2 3 4 5 6 7 8; do
    SEULE="$D" ~/ops/jeton_lourd.sh --attente-max 540 nice -n 10 bash -c 'T0=$(date +%s); bash scripts/mutations_bo12.sh > "$0" 2>&1; C=$?; echo "$1 $(( $(date +%s) - T0 )) s" >> "$2"; exit $C' "$R/mut_tmp.out" "$D" "$R/durees_mut.txt"
    C=$?; [ $C -ne 75 ] && break
  done
  grep -E "^(MORD|NE MORD|MUTATION)" "$R/mut_tmp.out" >> "$R/resume_mut.txt"
  sleep 40
done
