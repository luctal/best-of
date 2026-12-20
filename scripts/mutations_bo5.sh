#!/usr/bin/env bash
# BO5 : mutations de contrôle (recherche sur toutes les années). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
A=src/allTimeLogic.ts; T=src/rechercheAnnee.test.ts
m $A "s/\.replace\(\/œ\/g, 'oe'\)//" $T "ligature œ non remplacée"
m $A 's/y\.annee - x\.annee \|\| \(x\.rang/x.annee - y.annee || (x.rang/' $T "tri : années croissantes"
m $A 's/\(x\.rang \?\? Infinity\) - \(y\.rang \?\? Infinity\)/(y.rang ?? 0) - (x.rang ?? 0)/' $T "tri : rang inversé"
m $A 's/length >= MIN_RECHERCHE/length >= 1/' $T "1 caractère déclenche la recherche"
m $A 's/\.filter\(\(n\) => n > l\.note!\)/.filter((n) => n >= l.note!)/' $T "rang : ex aequo comptés comme meilleurs"
m $A 's/if \(l\.annee <= 2009\) rang/if (l.annee < 2009) rang/' $T "rang : 2009 calculé par la note"
m $A 's/mots\.every/mots.some/' $T "recherche : un seul mot suffit"
m $A 's/e\.annee > 2009 \&\& e\.note/e.annee > 2000 \&\& e.note/' $T "carte : note affichée avant 2010"
exit $R
