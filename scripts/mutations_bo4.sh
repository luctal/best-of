#!/usr/bin/env bash
# BO4 : mutations de contrôle (écran All time, cartes, versions écartées). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
A=src/allTimeLogic.ts; AT=src/allTimeLogic.test.ts
m $A 's/l\.rang_all_time > f\.top/l.rang_all_time >= f.top/' $AT "Top N : le rang N+... inclus à tort (>=)"
m $A 's/l\.annee < bas/l.annee <= bas/' $AT "période : borne basse exclue"
m $A 's/l\.annee > haut/l.annee >= haut/' $AT "période : borne haute exclue"
m $A 's/mots\.every/mots.some/' $AT "recherche : un seul mot suffit"
m $A 's/y\.annee - x\.annee/x.annee - y.annee/' $AT "répartition : années anciennes d'abord"
m $A 's/Math\.min\(affichees \+ PAS_TRANCHE, total\)/affichees + PAS_TRANCHE/' $AT "tranche : dépasse le total"
m $A 's/x\.rang_all_time - y\.rang_all_time \|\| x\.id - y\.id/x.id - y.id/' $AT "tri : ignore le rang"
m $A 's/n > 1 \? .s. : ../n > 1 ? "" : "s"/' $AT "total : pluriel inversé"
m $A "s/filtres === total \? mot\(total\)/filtres !== total ? mot(total)/" $AT "total : filtré non distingué"
m $A 's/if \(l\.note !== null\) s\.push/if (l.note === null) s.push/' $AT "carte All time : note inversée"
m src/anneeLogic.ts 's/a\.annee <= 2009\) \{/a.annee < 2009) {/' src/anneeLogic.test.ts "carte : 2009 traité comme récent"
m src/anneeLogic.ts 's/gras = false\) =>/gras = true) =>/' src/anneeLogic.test.ts "carte : tout en gras"
m src/anneeLogic.ts "s/\? \`\\\$\{a\.coeurs\} \/ \\\$\{a\.morceaux\} c/? \`\${a.coeurs} \/ \${a.coeurs} c/" src/anneeLogic.test.ts "carte : morceaux remplacés par les cœurs"
m src/exportLogic.ts 's/trierParRang\(lignes\)\.map/[...lignes].map/' src/exportLogic.test.ts "export All time : sans tri par rang"
m src/morceauxLogic.ts 's/if \(ecarterVersions && la/if (false \&\& ecarterVersions \&\& la/' src/morceauxLogic.test.ts "versions : jamais écartées"
m src/morceauxLogic.ts 's/ \&\& !re\.test\(albumDemande\)//' src/morceauxLogic.test.ts "versions : mot du titre demandé écarté aussi"
m src/morceauxLogic.ts 's/instrumentals\?/instrumentalx/' src/morceauxLogic.test.ts "versions : instrumental non repéré"
m src/morceauxLogic.ts 's/remix\(\?:es\|ed\)\?/remix/' src/morceauxLogic.test.ts "versions : remixes / remixed non repérés"
m src/morceauxLogic.ts 's/\\bkaraoke\\b/\\bkaraokex\\b/' src/morceauxLogic.test.ts "versions : karaoke non repéré"
m src/morceauxLogic.ts 's/\\bsped\[\\s-\]\+up\\b/\\bsped-upx\\b/' src/morceauxLogic.test.ts "versions : sped up non repéré"
exit $R
