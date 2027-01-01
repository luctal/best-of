#!/usr/bin/env bash
# BO10 : mutations de contrôle (bouton Deezer par appareil, ex aequo, clé de pochette, carte suivie). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
P=src/pochetteLogic.ts; T=src/lienDeezer.test.ts; A=src/allTimeLogic.ts; TA=src/allTimeLogic.test.ts
m $P "s/deezer:\/\/www\.deezer\.com/https:\/\/www.deezer.com/" $T "iPhone : lien https au lieu de deezer://"
m $P 's/deezer\.android\.app/deezer.app/' $T "mauvais paquet Android"
m $P 's/S\.browser_fallback_url=\$\{encodeURIComponent\(web\)\}/S.browser_fallback_url=${web}/' $T "repli Android non encodé"
m $P "s/nouvelOnglet: false \}\$/nouvelOnglet: true }/" $T "iPhone : nouvel onglet"
m $P "s/maxTouchPoints \?\? 0\) > 1/maxTouchPoints ?? 0) > 100/" $T "iPad déguisé en Mac non reconnu"
m $P "s/JSON\.stringify\(\[a\.id, a\.artiste, a\.album, a\.deezer_album_id\]\)/JSON.stringify([a.id, a.artiste, a.deezer_album_id])/" $T "clé sans le titre"
m $P "s/JSON\.stringify\(\[a\.id, a\.artiste, a\.album, a\.deezer_album_id\]\)/JSON.stringify([a.id, a.album, a.deezer_album_id])/" $T "clé sans l'artiste"
m $P "s/JSON\.stringify\(\[a\.id, a\.artiste, a\.album, a\.deezer_album_id\]\)/JSON.stringify([a.id, a.artiste, a.album])/" $T "clé sans l'identifiant Deezer"
m $P "s/return k >= 0 \? k :/return false ? k :/" $T "la carte ne suit plus l'album"
m $A "s/EPSILON_EX_AEQUO = 1e-6/EPSILON_EX_AEQUO = 0/" $TA "seuil d'ex aequo nul"
m $A "s/EPSILON_EX_AEQUO = 1e-6/EPSILON_EX_AEQUO = 1/" $TA "seuil d'ex aequo trop large"
m $A "s/n > v && !sontExAequo\(n, v\)/n > v/" $TA "rang sans la règle d'ex aequo"
m src/anneeLogic.ts "s/comparerValeurs\(a, b\)/a - b/" src/anneeLogic.test.ts "tri par note sans la règle d'ex aequo"
exit $R
