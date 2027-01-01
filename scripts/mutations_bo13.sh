#!/usr/bin/env bash
# BO13 : mutations de contrôle par le banc navigateur (390 px seulement). Chaque mutation : modification, build, banc d'une partie, restauration.
# Le serveur vite preview (port 5199) doit tourner ; variables PW_DIR, CHROME_BIN, SORTIE comme pour le banc. Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
mu() { # fichier, expression sed, partie du banc, description
  local F="$1" E="$2" PARTIE="$3" D="$4"
  if [ -n "$SEULE" ] && [[ "$D" != *"$SEULE"* ]]; then return; fi  # SEULE : ne jouer que la mutation dont la description contient ce texte
  cp "$F" "$F.orig"; sed -i -E "$E" "$F"
  if cmp -s "$F" "$F.orig"; then mv "$F.orig" "$F"; echo "MUTATION SANS EFFET : $D"; R=1; return; fi
  if ! npm run build >/dev/null 2>&1; then mv "$F.orig" "$F"; echo "MUTATION NON COMPILÉE (invalide) : $D"; R=1; return; fi
  LARGEUR=390 node scripts/bo13/banc.mjs "$PARTIE" >/dev/null 2>/tmp/x 2>"${SORTIE:-/tmp}/mut.err"; local C=$?
  mv "$F.orig" "$F"
  if [ $C -ne 0 ]; then echo "MORD | $D | $(grep -c '^KO' "${SORTIE:-/tmp}/mut.err") contrôles rouges"; else echo "NE MORD PAS | $D"; R=1; fi
}
P=src/pochettes.tsx; A=src/alltime.tsx
mu $P 's/onPointerCancel=\{annule\}/onPointerCancel={annule} onClick={() => admin \&\& surEdition?.(album.id)}/' geste "toucher la carte ouvre encore la modification"
mu $P 's/\{admin && surEdition && <button/{(admin || true) \&\& surEdition \&\& <button/' modifier "« Modifier » visible hors admin"
mu $P '/<a$/,/data-testid="lien-nom"/ s/href=\{lien\.href\}/href={lien.href + "x"}/' geste "le nom ouvre une mauvaise adresse"
mu $P 's/min-h-11 w-fit max-w-full flex-col/w-fit max-w-full flex-col/' geste "nom trop petit (moins de 44 px)"
mu $A 's/clavier=\{edition === null\}/clavier={true}/' modifier "flèches actives pendant la modification (All time)"
mu $A 's/setVersion\(\(v\) => v \+ 1\)/setVersion((v) => v + 0)/' edition "classement non rechargé après l'enregistrement"
mu $P 's/dernierI\.current = i$/dernierI.current = 0/' edition "position non mémorisée quand l'album disparaît du filtre"
mu $A 's/await chargerAlbum\(id\)/(id < 0 ? await chargerAlbum(id) : null)/' edition "ligne complète non lue par id"
npm run build >/dev/null 2>&1
exit $R
