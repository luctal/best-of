#!/usr/bin/env bash
# BO8 : mutations de contrôle (référence provisoire, message, doublons). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
C=src/calculLogic.ts; E=src/ecouteLogic.ts; A=src/adminLogic.ts; T=src/referenceAnnee.test.ts
m $C 's/PREMIERE_ANNEE_PROVISOIRE = 2027/PREMIERE_ANNEE_PROVISOIRE = 2026/' $T "borne : référence héritée dès 2026"
m $C 's/PREMIERE_ANNEE_PROVISOIRE = 2027/PREMIERE_ANNEE_PROVISOIRE = 2028/' $T "borne : référence héritée seulement dès 2028"
m $C 's/return Math\.max\(reel \?\? 0, precedent \?\? 0\)/return Math.min(reel ?? 0, precedent ?? 0)/' $T "maximum remplacé par minimum"
m $C 's/const precedent = meilleurs\[annee - 1\] \?\? null\n  if \(reel === null && precedent === null\)/XX/;/export function referenceDeLAnnee/,/^}/ s/annee - 1/annee - 2/' $T "année précédente : N-2 au lieu de N-1"
m $C 's/return reel === null \|\| precedent > reel \?/return reel === null || precedent >= reel ?/' $T "provisoire aussi à égalité"
m $C 's/if \(reel === null\) delete copie\[annee\]/if (false) delete copie[annee]/' $T "année vidée gardée dans les meilleurs"
m $C 's/if \(annee < PREMIERE_ANNEE_PROVISOIRE\) return reel$/if (annee < 1) return reel/' $T "2026 et avant hérités"
m $E 's/if \(avant !== null && Math\.abs\(avant - apres\) < 1e-9\) return null/if (false) return null/' $T "message affiché même si la référence ne change pas"
m $E 's/if \(apres === null\) return null/if (apres === null) return "x"/' $T "message quand l'année est vide"
m $E "s/const base = deja === 'id' \? 'déjà en base' : 'déjà en base \(même nom\)'/const base = 'déjà en base'/" $T "libellé : même nom non distingué"
m $A 's/l\.annee === annee \&\& l\.deezer_album_id/l.annee !== annee \&\& l.deezer_album_id/' $T "doublon : mauvaise année"
m $A 's/l\.id !== ligne\.id \&\& //' $T "doublon : la ligne se bloque elle-même"
exit $R
