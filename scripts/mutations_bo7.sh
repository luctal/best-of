#!/usr/bin/env bash
# BO7 : mutations de contrôle (année proposée = année du premier ajout, heure de Paris). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
C=src/calculLogic.ts; E=src/ecouteLogic.ts; T=src/anneeEcoute.test.ts
m $C "/month: '2-digit'/ s/Europe\/Paris/UTC/" $T "fuseau : UTC au lieu de Paris pour la date d'ajout"
m $C 's/new Date\(Math\.min\(\.\.\.t\) \* 1000\)/new Date(Math.max(...t) * 1000)/' $T "date d'ajout : le plus récent au lieu du plus ancien"
m $E 's/return m \? Number\(m\[1\]\) : anneeEnCours\(maintenant\)/return anneeEnCours(maintenant)/' $T "source de l'année : l'horloge au lieu de la date d'ajout"
m $E 's/return m \? Number\(m\[1\]\) : anneeEnCours\(maintenant\)/return m ? Number(m[1]) : 2026/' $T "repli : année fixe au lieu de l'année en cours"
m $E "/export function anneeEnCours/,/^}/ s/Europe\/Paris/UTC/" $T "fuseau du repli : UTC au lieu de Paris"
m $E 's/\(meilleurs\[annee\] \?\? null\)/(meilleurs[2026] ?? null)/' $T "meilleur score : toujours celui de 2026"
exit $R
