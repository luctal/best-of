#!/usr/bin/env bash
# BO12 partie 2 : mutations de contrôle. Logique pure : vitest ; écrans : banc navigateur à 390 px (un scénario à la fois, variable CAS).
# Le serveur vite preview (port 5199) doit tourner ; variables PW_DIR, CHROME_BIN, SORTIE. À lancer sous ~/ops/jeton_lourd.sh. Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
SORTIE=${SORTIE:-/tmp}
mu() { # type (t = vitest, b = banc), fichier, expression sed, scénario du banc, description
  local TYPE="$1" F="$2" E="$3" CAS="$4" D="$5"
  if [ -n "$SEULE" ] && [[ "$D" != *"$SEULE"* ]]; then return; fi
  cp "$F" "$F.orig"; sed -i -E "$E" "$F"
  if cmp -s "$F" "$F.orig"; then mv "$F.orig" "$F"; echo "MUTATION SANS EFFET : $D"; R=1; return; fi
  local C
  if [ "$TYPE" = t ]; then
    npx vitest run src/choixPochetteLogic.test.ts >"$SORTIE/mut.out" 2>&1; C=$?
    mv "$F.orig" "$F"
    if [ $C -ne 0 ]; then echo "MORD | $D | tests rouges : $(grep -c '✗\|×\|FAIL' "$SORTIE/mut.out")"; else echo "NE MORD PAS | $D"; R=1; fi
  else
    if ! npm run build >/dev/null 2>&1; then mv "$F.orig" "$F"; echo "MUTATION NON COMPILÉE (invalide) : $D"; R=1; return; fi
    LARGEUR=390 CAS="$CAS" node scripts/bo12/banc.mjs choix >/dev/null 2>"$SORTIE/mut.err"; C=$?
    mv "$F.orig" "$F"
    if [ $C -ne 0 ]; then echo "MORD | $D | $(grep -c '^KO' "$SORTIE/mut.err") contrôles rouges"; else echo "NE MORD PAS | $D"; R=1; fi
  fi
}
L=src/choixPochetteLogic.ts; C=src/choixPochette.tsx; P=src/pochettes.tsx; D=src/deezer.ts; N=src/annee.tsx
mu t $L 's/LANGUE = .\(\?:\[a-z\]\{2\}\(\?:-\[a-z\]\{2\}\)\?\/\)\?./LANGUE = ""/' - "lien avec langue (/fr/) non reconnu"
mu t $L 's/r\.annee === \(anneeClassement as number\) - 1/r.annee === (anneeClassement as number) - 2/' - "année d'avant mal calculée (2006-2010)"
mu t $L 's/max: 2010/max: 2011/' - "plage 2006-2010 étendue à 2011"
mu t $L 's/p_id: id,/p_id: id + 1,/' - "mauvaise ligne envoyée à la base"
mu t $L 's/l\.annee === moi\.annee &&/true \&\&/' - "doublon cherché dans toutes les années"
mu t $L 's/\(album \?\? ..\)\.trim\(\) === ..$/(album ?? "").trim() !== ""/' - "case « corriger le nom » inversée"
mu t $L "s/'va', //" - "VA non reconnu comme artiste collectif"
mu t $L "s/HOTES_COURTS = \['link.deezer.com', 'deezer.page.link'\]/HOTES_COURTS = ['link.deezer.com']/" - "deezer.page.link non reconnu"
mu t $L "s/ajoute\(a, 'artiste seul'\)\$/ajoute(a, 'artiste seul'); ajoute('x', 'titre seul')/" - "repli ajouté en trop"
mu b $P 's/\{admin && surChoix && \(/{surChoix \&\& (/' I "« Choisir la pochette » visible hors admin"
mu b $C 's/if \(doublon\) \{ setMessage/if (false) { setMessage/' E "doublon non bloqué à la validation"
mu b $C 's/const noms = corriger \? \{ artiste: cand\.artiste, album: cand\.titre \} : null/const noms = { artiste: cand.artiste, album: cand.titre }/' D "nom corrigé même case décochée"
mu b $C 's/setCorriger\(corrigerNomParDefaut\(ligne\.album\)\)/setCorriger(false)/' C "case non cochée quand le titre manque"
mu b $C 's/localStorage\.removeItem\(CLE_CHOIX_EN_COURS\)/0/' A "fenêtre jamais oubliée après la fin"
mu b $C 's/api\.choisirAlbumDeezer\(ligne\.id, null, null\)/api.choisirAlbumDeezer(ligne.id, ligne.deezer_album_id, null)/' F "retrait du choix sans effet"
mu b $N 's/setChoix\(\{ id: c\.id, origine: .carte. \}\) \}/void 0 }/' M "fenêtre non rouverte après rechargement"
mu b $D 's/enParallele\(ids, 4,/enParallele(ids, 40,/' O "fiches lues plus de quatre à la fois"
mu b $D 's/taille = 20\)/taille = 40)/' O "plus de 20 résultats d'un coup"
mu b $C 's/await api\.choisirAlbumDeezer\(ligne\.id, cand\.id, noms\)/await api.choisirAlbumDeezer(ligne.id, cand.id + 1, noms)/' A "mauvais album envoyé"
npm run build >/dev/null 2>&1
exit $R
