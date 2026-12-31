#!/usr/bin/env bash
# BO9 : mutations de contrôle du lien Deezer. Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
P=src/pochetteLogic.ts; T=src/lienDeezer.test.ts
m $P 's/idAlbum > 0\)/idAlbum >= 0)/' $T "identifiant 0 (rien de sûr) traité comme un album"
m $P 's/return \{ href: `https:\/\/www\.deezer\.com\/search\/\$\{encodeURIComponent\(texte\)\}`/return { href: `https:\/\/www.deezer.com\/search\/${texte}`/' $T "recherche non encodée"
m $P 's/\.filter\(Boolean\)\s*$/.filter(() => true)/;/export function lienDeezer/,/^}/ s/\.filter\(Boolean\)/.filter(() => true)/' $T "sans titre : mot vide gardé"
m $P 's/www\.deezer\.com\/album\/\$\{idAlbum\}/www.deezer.com\/albums\/${idAlbum}/' $T "mauvaise adresse d'album"
m $P "s/libelle: 'Chercher sur Deezer'/libelle: 'Écouter sur Deezer'/" $T "libellé de recherche identique à celui de l'album"
m $P 's/Number\.isInteger\(idAlbum\) && //' $T "identifiant non entier accepté"
exit $R
