#!/usr/bin/env bash
# BO6 : mutations de contrôle (rang, ordre, geste, pochettes, titres). Sortie 0 = toutes mordent.
cd "$(dirname "$0")/.." || exit 2
R=0
m() { bash scripts/mutation.sh "$@" || R=1; }
A=src/allTimeLogic.ts; AL=src/anneeLogic.ts; AT=src/anneeLogic.test.ts; P=src/pochetteLogic.ts; PT=src/pochetteLogic.test.ts; TL=src/titresLogic.ts; TT=src/titresLogic.test.ts
m $A 's/l\.annee === ANNEE_PAR_COEURS \? l\.coeurs : l\.note/l.note/' $AT "2021 classé par la note (absente) au lieu des cœurs"
m $A 's/ANNEE_PAR_COEURS = 2021/ANNEE_PAR_COEURS = 2020/' $AT "année des cœurs décalée"
m $A 's/\.filter\(\(n\) => n > v\)/.filter((n) => n >= v)/' $AT "rang : ex aequo comptés devant"
m $AL 's/\(x\.rang \?\? Infinity\) - \(y\.rang \?\? Infinity\)/(y.rang ?? 0) - (x.rang ?? 0)/' $AT "ordre du classement inversé"
m $AL 's/ \|\| x\.id - y\.id\)$/)/' $AT "ex aequo sans départage par id (ordre instable)"
m $AL "s/(rang === null \? )'non classé'/\1'-'/" $AT "non classé sans texte"
m $P 's/const seuil = Math\.max\(SEUIL_MIN_PX, g\.largeur \* SEUIL_RELATIF\)/const seuil = 1/' $PT "seuil du geste supprimé"
m $P 's/if \(Math\.abs\(g\.dy\) >= ax\) return/if (Math.abs(g.dy) > 9999) return/' $PT "geste vertical accepté"
m $P "s/g\.dx < 0\) return g\.indice < g\.total - 1/g.dx < 0) return g.indice < g.total/" $PT "borne du dernier album franchie"
m $P "s/return g\.indice > 0 \? 'precedent'/return g.indice > -1 ? 'precedent'/" $PT "borne du n° 1 franchie"
m $P "s/if \(g\.dx < 0\) return/if (g.dx > 0) return/" $PT "sens du geste inversé"
m $P 's/return borne \? dx \* FACTEUR_RESISTANCE : dx/return dx/' $PT "pas de résistance aux bornes"
m $P "s/\[indice, indice \+ 1, indice \+ 2, indice - 1\]/[indice, indice + 1, indice + 2, indice + 3, indice - 1]/" $PT "cinq pochettes chargées au lieu de quatre"
m $P "s/c\.confiance === 'sur' \|\| c\.confiance === 'choix'/c.confiance !== 'introuvable'/" $PT "pochette « approchée » acceptée"
m $P "s/if \(a\.length > 0\) return .*/if (a.length > 0) return true/" $PT "mentions différentes ignorées (White / Blue Album)"
m $P "s/key === 'ArrowRight'\) return 'suivant'/key === 'ArrowRight') return 'precedent'/" $PT "flèche droite inversée"
m $P "s/\['INPUT', 'TEXTAREA', 'SELECT'\]/[]/" $PT "flèches actives pendant la saisie"
m $TL 's/a === annee \|\| a === annee - 1/a === annee/' $TT "fenêtre sans l'année d'avant"
m $TL "s/if \(a\.recordType === 'single'\) return 'single'/if (false) return 'single'/" $TT "singles non écartés"
m $TL "s/const MOTS_ECARTES = new Set\(\['instrumental', 'remix', 'live', 'karaoke', 'sped up'\]\)/const MOTS_ECARTES = new Set(['karaoke'])/" $TT "live et remix non écartés"
exit $R
