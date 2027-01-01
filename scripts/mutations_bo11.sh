#!/usr/bin/env bash
# BO11 : mutations de contrôle (cartes All time, filtre replié, mémoire bornée, écran Année). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
A=src/allTimeLogic.ts; TA=src/allTimeLogic.test.ts; P=src/pochetteLogic.ts; TP=src/pochetteLogic.test.ts
m $A 's/numero: `n\\u00b0 \$\{l\.rang_all_time\}`/numero: `n\\u00b0 ${l.id}`/' $TA "numéro = id au lieu du rang général"
m $A 's/deezer_album_id: idsDeezer\.get\(l\.id\) \?\? null/deezer_album_id: null/' $TA "identifiant Deezer non rapproché"
m $A 's/rouge: estRouge\(l\.note\)/rouge: false/' $TA "jamais rouge"
m $A 's/marques: marques\(l\), rouge/marques: [], rouge/' $TA "marques perdues"
m $A 's/f\.de !== null \|\| f\.a !== null \|\| f\.recherche\.trim\(\) !== ..$/f.de !== null || f.a !== null/' $TA "recherche non comptée comme filtre actif"
m $A 's/=> f\.de !== null \|\|/=> f.top !== '"'"'tout'"'"' || f.de !== null ||/' $TA "Top compté comme filtre actif"
m $P 's/RAYON_MEMOIRE = 12/RAYON_MEMOIRE = 5000/' $TP "mémoire non bornée"
m $P 's/if \(cles\.every\(\(k\) => gardes\.has\(k\)\)\) return m/if (false) return m/' $TP "élagage recrée toujours l'objet (boucle de rendu)"
m $P 's/for \(const k of cles\) if \(gardes\.has\(k\)\)/for (const k of cles) if (!gardes.has(k))/' $TP "élagage garde le mauvais côté"
m src/anneeLogic.ts 's/texteRangSur\(a\.rang, total\) : texteNumero/texteNumero(a.rang) : texteNumero/' src/anneeLogic.test.ts "Année : total du numéro perdu"
exit $R
