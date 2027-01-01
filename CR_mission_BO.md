# CR mission BO

## Mission BO2b

### Réponses de Luc (prises en compte)
Q1 a (l'entier de 2021 = cœurs). Q2 à Q7 : reco, développées :
- Q2 : 2021 a pour format « 2021 » (artiste, album, cœurs, date) ; morceaux, score et note vides, a_verifier = false.
- Q3 : 2022, note vide (pas de calcul).
- Q4 : 2022, a_verifier = true seulement si morceaux ou score manque alors que cœurs > 0 (110 lignes) ; les 20 lignes à 0 cœur ne sont pas signalées.
- Q5 : meilleurs.csv seulement pour 2023 à 2026.
- Q6 : 2012 suit la disposition de 2011.
- Q7 : dates 2011-2012 : mois et année pris dans la date, 1er du mois.
Le CR reste uniquement dans ce fichier (rien sur S3 ni AWS ; copie S3 supprimée, attente arrêtée).

### Résultat

Fait : scripts/import/importer.py (relançable : `python3 scripts/import/importer.py chemin.xlsx`, dépendance openpyxl), test_importer.py (15 tests verts), mutation.sh (4 mutants tués), albums.csv (4 175 lignes), meilleurs.csv, .gitignore (*.xlsx, *.xls). Valeurs en cache présentes : pas de LibreOffice.

| onglet | non vides | produites | a_verifier | ignorées sans artiste | verdict |
|---|---|---|---|---|---|
| 2006 | 69 | 69 | 0 | 0 | ok |
| 2007 | 75 | 75 | 0 | 0 | ok |
| 2008 | 118 | 118 | 84 | 0 | ok |
| 2009 | 140 | 140 | 71 | 0 | ok |
| 2010 | 186 | 186 | 51 | 0 | ok |
| 2011 | 227 | 227 | 79 | 0 | ok |
| 2012 | 247 | 247 | 60 | 0 | ok |
| 2013 | 279 | 279 | 80 | 0 | ok |
| 2014 | 222 | 222 | 113 | 0 | ok |
| 2015 | 205 | 205 | 78 | 0 | ok |
| 2016 | 277 | 277 | 91 | 0 | ok |
| 2017 | 237 | 237 | 70 | 0 | ok |
| 2018 | 256 | 256 | 62 | 0 | ok |
| 2019 | 248 | 248 | 78 | 0 | ok |
| 2020 | 193 | 193 | 92 | 0 | ok |
| 2021 | 230 | 230 | 0 | 0 | ok |
| 2022 | 252 | 252 | 110 | 0 | ok |
| 2023 | 236 | 236 | 0 | 1 | ok |
| 2024 | 215 | 215 | 1 | 0 | ok |
| 2025 | 157 | 157 | 0 | 0 | ok |
| 2026 | 106 | 106 | 0 | 0 | ok |
| global 2010-2020 |  |  |  |  | non importé (compilation) |

Les deux nombres (non vides / produites) sont égaux pour chaque onglet importé. « Non vides » = lignes de données avec un artiste, en-tête de ligne 1 exclu pour 2010-2020. L'onglet « global 2010-2020 » n'est pas importé. L'onglet 2023 contient une ligne parasite sans artiste (ligne 65535), ignorée.

| Contrôle | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Weezer 2026 | Weezer ; Weezer (Gold Album) ; 8 ; 10 ; 1,268 ; 2026-08-01 ; 15,65 | Weezer ; Weezer (Gold Album) ; 8 ; 10 ; 1.2679 ; 2026-08-01 ; 15.6533 | ok |
| The Coral 2026 | note 19,94 ; meilleurs 2026 = 1,62 | 19.9431 ; 1.62 | ok |
| meilleurs.csv | 2023 à 2026 | 1.59 ; 1.59 ; 1.62 ; 1.62 | ok |

Choix à connaître :
- Séparateur décimal du CSV : le point. Score et note gardent toute la précision du cache.
- rang_historique rempli seulement pour 2006 à 2009 (ordre de l'ordre de mission) ; vide pour 2010-2026.
- a_verifier élevé en 2008-2009 (155 lignes) et 2010-2020 (jusqu'à 113 par onglet) : ce sont les albums listés sans nombres, sans note ou sans mois dans le classeur (fin de liste non notée). Règle appliquée à la lettre : valeur manquante attendue = true.
- Texte « 09-sept » (15 lignes de 2011) : mois sept, année absente : année de l'onglet (2011-09-01), a_verifier = true, `annee_deduite` dans donnees_brutes. À confirmer par Luc.
- 2024, Lambrini Girls : date absente, a_verifier = true.
- Dates 2011-2012 : jour = mois dans le classeur ; le mois retenu est celui de la date (Q7 a).

Non prouvé : le mois d'écoute réel de 2011-2012 ; l'année de « 09-sept ».

Prochain geste : relecture de Luc, puis insertion en base par le chat, puis push.

## Mission BO2c

Écrit : Vite, React, TypeScript, Tailwind par tokens, Vitest, supabase-js, exceljs (chargé à la demande), comme hitster. Logique dans *Logic.ts (calcul, écoute, année, export, admin), rendu dans les .tsx, appels impurs dans deezer.ts, donnees.ts, adminApi.ts, exporter.ts. Workflow GitHub Pages (base /best-of/), icône et manifeste, scripts/controle_secrets.sh. Aucun écrit en base, aucune écriture Deezer, aucun push ; le code admin n'est dans aucun fichier.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Vitest | vert | 67 tests, 9 fichiers | OK |
| Mutations | une mordante par jeu | 14 mutations, toutes mordent (scripts/mutations_bo2c.sh : score, note, meilleur score, date d'écoute, regroupement, filtre déjà en base, colonnes, tri, rouge, export, admin) | OK |
| npm run build | sans erreur ni avertissement | 0 | OK |
| Contrôle secrets | OK | rien trouvé | OK |
| 390 et 1100 px, Année 2026 | 106 albums ; The Coral en tête 19,94 ; Weezer (Gold Album) 8 / 10 / 15,65 en rouge ; Phoebe Bridgers 6,72 pas en rouge | identique ; règle du rouge juste sur les 106 lignes | OK |
| Année 2006 | 69 albums, ordre du rang, Beirut premier | identique | OK |
| Écoute (Deezer réel, bouchon) | 752 titres, environ 8 600 cœurs | 752 titres, 8 605 cœurs | OK |
| Weezer 989348601 | « déjà en base (même nom) », grisé, non coché | identique | OK |
| Export (relu par exceljs) | onglet 2026 = 106 lignes, Weezer en rouge, The Coral 19,94 | 21 onglets (2006 à 2026), 106 lignes, Weezer police FF86193F et 15,65 numérique, The Coral 19,94, Phoebe sans couleur, mois en vraie date | OK |
| Défilement horizontal, boutons | aucun ; >= 44 px | aucun défilement, aucun élément sous 44 px (Année et Écoute, 390 et 1100) | OK |
| Enregistrement (bouchon) | ajouter_album puis recalculer_annee, bilan, rappel | identique, 1 enregistré, rappel Deezer affiché | OK |

Aperçus de l'écran Écoute (chiffres rendus, sans attendu, meilleur score non connu pour une année absente de la base) :
- Alabama Shakes, I Must Be Dreaming : 2 cœurs, 11 morceaux, score 0,29, note 3,63, août 2026, pas en base.
- Erykah Badu, Before The World Blows : 2 cœurs, 15 morceaux, score 0,23, note 2,83, août 2026, pas en base ; écart signalé : 16 titres sur Deezer.

Choix à connaître :
- Colonnes par année (et non par format_source) : 2006-2007 rang ; 2008-2009 rang, adorés, pas mal ; 2010-2020 artiste, album, note, mois ; 2021 cœurs ; 2022 et après cœurs, morceaux, note. Une année mélange rarement les formats, donc équivalent.
- Ligne rouge : texte et fond en tokens (bordeaux, rose), pas de rouge pur dans la charte. Dans l'Excel, police bordeaux.
- Mode admin : on tape sur une ligne pour la modifier ou la supprimer (confirmation dans la fenêtre), pour tenir en 390 px sans colonne de boutons.
- exceljs pèse 929 ko : chargé à la demande ; limite d'avertissement de Vite relevée à 1200 ko pour ce seul fichier.
- Année proposée dans Écoute : celle de release_date de Deezer ; vide si Deezer ne répond pas (album non enregistrable tant que l'année manque).
- Icône : le disque de hitster, repris tel quel.

Non prouvé : l'enregistrement réel et les modifications/suppressions en base (bouchon seulement, par ordre) ; la fenêtre de modification admin n'est pas passée au banc navigateur (tests de la validation seulement) ; le workflow GitHub Pages (jamais lancé, pas de push) ; le recalcul réel par recalculer_annee.

Prochain geste : relecture de Luc, git push, activation de Pages (source : GitHub Actions), puis première saisie réelle du code admin sur l'appareil.

## Mission BO2c — corrections

| Correction | Mesuré | Verdict |
|---|---|---|
| 1. Écran Écoute : année proposée = année en cours (heure de Paris) au moment de l'enregistrement, modifiable ; plus de release_date (la fiche Deezer ne sert plus qu'à nb_tracks) | test anneeEnCours (dont bascule du 31 décembre) ; mutation « fuseau UTC au lieu de Paris » mord ; banc 390 et 1100 px : année proposée 2026 | OK |
| 2. Export : note > 10 en police FF0000 ; l'écran garde les tokens | test relu par exceljs (FFFF0000) ; mutation « bordeaux au lieu du rouge vif » mord ; banc : Weezer FFFF0000, Phoebe sans couleur | OK |
| Tests, mutations | 69 tests verts ; 16 mutations, toutes mordent | OK |
| Build, secrets | build sans erreur ni avertissement ; contrôle secrets : rien trouvé | OK |
| Banc complet | 390 et 1100 px, aucun KO (752 titres, 8 605 cœurs, Weezer grisé, 106 albums, export 106 lignes) | OK |

Non prouvé : inchangé (écritures réelles en base, fenêtre de modification au banc, workflow Pages).
Note : le test de l'année dépend de la date de l'horloge seulement par les dates passées explicitement ; le banc compare à l'année de la machine.

## Mission BO2d

Écran Écoute : les albums déjà en base (même deezer_album_id, ou même artiste + titre normalisés) sont masqués par défaut. Sous le compteur « n albums à traiter » (hors masqués) : « n albums déjà en base masqués » et un bouton « Afficher » / « Masquer » qui les réaffiche grisés, non cochés. Après « Enregistrer », les albums enregistrés disparaissent tout de suite (masqués ou affichés). Logique pure dans ecouteLogic.ts (partagerAlbums, albumsAffiches, libelleMasques), rendu dans ecoute.tsx. Lecture seule en base, enregistrement par bouchon.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Vitest | vert | 73 tests | OK |
| Mutations | une mordante pour le masquage | 18 mutations, toutes mordent (dont « déjà en base non masqués » : 3 tests rouges, et « enregistrés toujours listés » : 1 test rouge) | OK |
| npm run build | sans avertissement | 0 avertissement | OK |
| Contrôle secrets | OK | rien trouvé (52 fichiers) | OK |
| 390 et 1100 px, par défaut | Weezer et Alabama Shakes masqués ; compteur = lignes | 56 à traiter, 56 lignes, 3 masqués ; Weezer et Alabama Shakes absents | OK |
| « Afficher » | masqués visibles, grisés, non cochés | Weezer « déjà en base (même nom) », grisé, non coché ; Alabama Shakes « déjà en base » (par identifiant), grisé ; 59 lignes, compteur inchangé | OK |
| « Masquer » | Weezer de nouveau absent | 0 | OK |
| Après enregistrement (bouchon) | album disparu, compteur -1 | présent = 0, 55 à traiter (avant 56) | OK |
| Défilement horizontal, boutons | aucun ; >= 44 px | aucun, aucun | OK |
| Année 2026 : nombre d'albums | 106 (critère de BO2c) | 107 | écart expliqué |

Écart : la base compte maintenant 107 albums en 2026 (106 à la mission BO2c). Alabama Shakes, I Must Be Dreaming, est désormais en base avec son identifiant Deezer (masqué par identifiant) : l'écart vient d'un enregistrement fait hors mission, pas du code. L'export a donc 107 lignes. Le critère « 106 » de BO2c n'est pas un critère de BO2d.

Non prouvé : l'enregistrement réel (bouchon seulement) ; après un enregistrement réel, l'appli recharge la base (surChange) : l'album reste masqué par la liste locale, puis par la base.

Prochain geste : relecture de Luc, git push.

## Mission BO2e

Icônes remplacées dans public/ depuis ~/icones-bo.zip (décompressé hors dépôt) : icone.svg, icone-192.png, icone-512.png, icone-512-maskable.png, apple-touch-icon.png (mêmes noms). icone-maskable.svg non copié dans public/. Manifeste : seul theme_color change, #2D4E28 -> #86193F.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Fichiers | 5 remplacés, mêmes noms | 192x192, 512x512, 512x512 maskable, 180x180 PNG + svg ; icone-maskable.svg absent de public/ | OK |
| Manifeste | theme_color #86193F, reste inchangé | identique | OK |
| Vitest | vert | 73 tests ; un test lisait theme_color = token vert-sombre : #86193F est le token bordeaux, test aligné sur bordeaux | OK |
| Build | sans avertissement | 0 | OK |
| Contrôle secrets | OK | rien trouvé (52 fichiers) | OK |

À connaître : la balise theme-color de index.html reste #2D4E28 (hors ordre, son test inchangé) ; elle ne sera plus identique au manifeste. À décider par Luc.
Non prouvé : rendu des icônes sur téléphone (installation de la page).

Prochain geste : relecture de Luc, git push.

## Mission BO2e bis

Balise meta theme-color de index.html : #2D4E28 -> #86193F, identique au manifeste (token bordeaux) ; son test aligné sur le token bordeaux.

| Critère | Mesuré | Verdict |
|---|---|---|
| Vitest | 73 tests verts | OK |
| Build | 0 avertissement | OK |
| Contrôle secrets | rien trouvé (52 fichiers) | OK |

Non prouvé : rendu de la barre du navigateur sur téléphone.

Prochain geste : relecture de Luc, git push.

cd ~/best-of && git push

## Mission BO2f

Écran Écoute : bouton « Actualiser » en haut (44 px), cœurs relus avant chaque enregistrement. Logique pure dans ecouteLogic.ts (preparerEnregistrement, changementsCoeurs, libelleChangement, selectionConservee, libelleMiseAJour) ; lecture réseau dans deezer.ts (lireEcoute). « Actualiser » relit playlist et cœurs, ne relit que les fiches d'albums nouvelles, garde les cases cochées des albums encore présents, affiche « Lecture de Deezer en cours… » (bouton inactif) puis « Mis à jour à HH:MM » (heure de Paris). « Enregistrer la sélection » relit d'abord Deezer et enregistre les valeurs relues ; un changement est dit au bilan (« Jonathan Bree : 2 → 5 cœurs ») ; Deezer injoignable : rien enregistré, « Connexion à Deezer impossible, réessaie. » ; un album coché disparu de la playlist n'est jamais enregistré (échec signalé). Lignes Jonathan Bree et Dynamite Shakers en base : non touchées.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Vitest | vert | 81 tests (73 + 8) | OK |
| Mutations (scripts/mutations_bo2f.sh) | mordantes | 4 sur 4 : cœurs périmés gardés (2 tests rouges), Deezer injoignable ignoré (1), changement signalé à tort (4), cases perdues (1) | OK |
| npm run build | sans avertissement | 0 | OK |
| Contrôle secrets | OK | rien trouvé (52 fichiers) | OK |
| Banc 390 et 1100 px (scripts/bo2f/banc.mjs, Deezer réel, cœurs modifiés au vol, bouchon) | « Actualiser » relit, nombre de titres et de cœurs affiché | 752 titres, 8611 -> 8612 cœurs, cible Dalí « Horse » 0 -> 1 cœur, case gardée, « Mis à jour à HH:MM » | OK |
| Banc : pendant la lecture | « Lecture de Deezer en cours… », bouton inactif | oui, aux deux largeurs | OK |
| Banc : enregistrement | le bouchon reçoit les cœurs relus | reçu 1 (affiché 0), bilan « Dalí : 0 → 1 cœur » | OK |
| Banc : Deezer coupé à l'enregistrement | message, aucun appel bouchon | message exact, appels 2 -> 2 | OK |
| Banc : ergonomie | pas de défilement horizontal, boutons >= 44 px | 390/390 et 1100/1100, aucun bouton plus petit | OK |

Version à autre identifiant (scripts/bo2f/mesure_versions.mjs, lecture seule, sans correction) : sur les deux albums de Luc, aucun cœur ne porte sur une autre version ; Jonathan Bree, Don't Call It Love (album 962304461) : 17 titres, 5 cœurs comptés par identifiant ; Dynamite Shakers, MARILYN (album 1017145631) : 14 titres, 4 cœurs. Deezer donne bien 5 et 4 aujourd'hui : la cause est la lecture unique à l'ouverture, pas le comptage. Le cas existe pourtant ailleurs : 7 cœurs sur 8 611 portent sur un titre de la playlist sous un autre identifiant (autre album). Exemple mesuré : Laura Cahen, « Fusées » : cœur sur le titre 3036012691 (album 653837601), titre en playlist 3958682631 (album 960787671) ; idem « Les astres », « Partout », « Quitter la ville », « La maison ». Ces cœurs ne sont pas comptés pour l'album de la playlist. Non corrigé.

Non prouvé : un vrai cœur posé dans l'appli Deezer (au banc, les cœurs sont modifiés au vol par interception) ; l'enregistrement réel (bouchon seulement). Aucun push, rien sur S3 ni AWS.

Prochain geste : relecture de Luc, git push.

cd ~/best-of && git push

## Mission BO3

A. Écran Écoute : un titre de la playlist compte comme aimé si son identifiant est dans les cœurs, ou si un cœur porte sur un titre de même artiste et de même titre normalisés (normaliserNom). Un titre compte une fois, quel que soit le nombre de cœurs correspondants (l'identifiant l'emporte sur la version). deezer.ts garde id, titre et artiste de chaque cœur ; logique pure dans ecouteLogic.ts (titresAimes, coeurDepuisDeezer, libelleAutreVersion ; AlbumEcoute.autreVersion). Même règle à l'ouverture, à Actualiser et à la relecture avant enregistrement (une seule fonction). Aperçu : « 7 cœurs (dont 7 sur une autre version) ». Autre choix : un cœur peut servir à deux titres de la playlist de même artiste et même titre (doublon en playlist) ; non mesuré, aucun cas aujourd'hui.
B. scripts/bo3/morceaux_2022.mjs (lecture seule, clé publique, Deezer sans clé) écrit scripts/bo3/morceaux_2022.csv ; choix dans src/morceauxLogic.ts. Pour importer le .ts depuis Node : tsconfig allowImportingTsExtensions + import './calculLogic.ts' dans ecouteLogic.ts.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Vitest | vert | 101 tests (81 + 9 A + 11 B) | OK |
| Mutations A (mutations_bo3.sh) | mordantes | 3 sur 3 (artiste non comparé, jamais apparié, id étiqueté version) | OK |
| Mutations B (mutations_bo3b.sh) | mordantes | 4 sur 4 (record_type, deluxe, plusieurs exacts dits sûrs, voisin sur un seul champ) | OK |
| Build | sans avertissement | 0 | OK |
| Contrôle secrets | OK | rien trouvé (57 fichiers) | OK |
| Banc 390 et 1100 px (scripts/bo3/banc.mjs, Deezer réel, bouchon) | Laura Cahen 960787671 : cœurs de l'autre version + mention | 7 cœurs (dont 7 sur une autre version), 15 morceaux ; mention sur 1 album, absente des 50 autres ; envoi bouchon coeurs=7 ; pas de défilement horizontal | OK |
| Mesure A (scripts/bo3/mesure_coeurs.mjs) | Laura Cahen avant / après | 0 -> 7 ; playlist 752 titres, 8 619 cœurs, 59 albums | OK |
| Albums dont le compte change | liste | 1 : Laura Cahen - Side by side (960787671) 0 -> 7 sur 15 morceaux | OK |
| B : lignes du CSV | 130 | 130 (ids uniques) | OK |
| B : confiance | décompte | sur 79, choix 31, approche 7, introuvable 13 | OK |
| B : coeurs > nb_tracks | signalé | 0 ligne | OK |

Écart à noter : l'ordre annonçait 7 cœurs sur 5 titres cités (Fusées, Les astres, Partout, Quitter la ville, La maison) ; les 7 sont tous sur cet album, qui passe à score 0,80 (7 cœurs / 15 morceaux), note 9,90 au banc.

B, 5 exemples « sur » : 3335 Destroyer, LABYRINTHITIS -> 280059782 (10) ; 3336 Lykke Li, EYEYE -> 301851757 (8) ; 3339 Julia Jacklin, PRE PLEASURE -> 307835537 (10) ; 3341 Tristesse contemporaine, United -> 575431461 (11) ; 3342 Arctic Monkeys, The Car -> 364187517 (10).
B, « approche » (7) : 3334 Charlotte Adigéry, Bolis Pupul / Topical Dancer -> 261188792 (13, artiste Charlotte Adigéry) ; 3353 Alt-J / Dream -> 903774982 « The Dream » (12) ; 3355 Curren$y, The Alchemist / Continuance -> 294081552 (13, artiste Curren$y) ; 3398 Roc Marciano, The Alchemist / The Elephant Man's Bones -> 345325987 (14) ; 3426 Fred Pallem & Le Sacre Du Tympan / "X" -> 323364027 (10, artiste Fred Pallem) ; 3441 Dawn Richard and Spencer Zahn / Pigments -> 820083431 (11, artiste Dawn Richard) ; 3456 Sam Cohen / Slow Fawn -> 675802421 « Slow Fawn Music No. 1 » (9).
B, « introuvable » (13) : 3337 Perfume Genious / Ugly Season ; 3350 Mitski / Laurel Hel ; 3361 The Stroopies / Levity ; 3372 C'mon Tigre / Scenario ; 3374 Bill Callahan / REALITY ; 3377 La Fille d'à Côté / Comment j'ai fui la campagne… ; 3385 Gustav / Audio Drag for Ego Slobs ; 3394 Ghost Woman / Ghost Woman ; 3409 VA / Sowal Diabi ; 3424 СОЮЗ / Force of the Wind ; 3453 Esmerine / Everything Was  Forever Until It Was Not More ; 3455 Black Midi / Black Fire ; 3459 Endure / Special Interest. Plusieurs semblent des fautes de saisie en base (« Perfume Genious », « Laurel Hel », double espace) : à relire par Luc.

Non prouvé : 31 « choix » non relus un à un (règle appliquée mécaniquement) ; un vrai cœur posé dans l'appli ; l'enregistrement réel (bouchon seulement). Aucune écriture en base, rien sur S3 ni AWS, aucun push.

Prochain geste : relecture de Luc (CSV, 7 approche, 13 introuvables), puis écritures en base par le chat ; git push.

cd ~/best-of && git push

## Mission BO3 bis

Relance de scripts/bo3/morceaux_2022.mjs (lecture seule, aucune écriture en base) après correction des noms en base : 16 albums 2022 encore sans morceaux (130 avant). Le script accepte maintenant un fichier de sortie en argument ; sortie dans scripts/bo3/morceaux_2022_bis.csv, morceaux_2022.csv inchangé.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Lignes | albums 2022 sans morceaux | 16 | OK |
| Confiance | décompte | sur 4, choix 3, approche 1, introuvable 8 | OK |
| coeurs > nb_tracks | signalé | 0 ligne | OK |
| morceaux_2022.csv | non écrasé | inchangé (git) | OK |

Les 16 lignes (id ; artiste ; album ; cœurs ; deezer_album_id ; titre Deezer ; nb_tracks ; confiance) :
- 3337 ; Perfume Genius ; Ugly Season ; 5 ; 322187757 ; Ugly Season ; 10 ; sur
- 3349 ; Lady Wray ; Piece of Me ; 4 ; 367468327 ; Piece Of Me (Instrumentals) ; 11 ; choix
- 3350 ; Mitski ; Laurel Hell ; 4 ; 264172502 ; Laurel Hell ; 11 ; sur
- 3361 ; The Stroopies ; Levity ; 4 ; introuvable
- 3372 ; C'mon Tigre ; Scenario ; 4 ; introuvable
- 3374 ; Bill Callahan ; REALITY ; 4 ; introuvable
- 3377 ; La Fille d'à Côté ; Comment j'ai fui la campagne avec une fille que j'ai trouvée sur la route ; 4 ; introuvable
- 3385 ; Gustav ; Audio Drag for Ego Slobs ; 3 ; introuvable
- 3394 ; Ghost Woman ; Ghost Woman ; 3 ; introuvable
- 3409 ; VA ; Sowal Diabi ; 2 ; introuvable
- 3424 ; СОЮЗ ; Force of the Wind ; 2 ; introuvable
- 3437 ; Kathryn Joseph ; for you who are the wronged ; 1 ; 495817691 ; for you who are the wronged (Lomond Campbell Remixes) ; 5 ; choix
- 3453 ; Esmerine ; Everything Was Forever Until It Was No More ; 0 ; 314259037 ; Everything Was Forever Until It Was No More ; 9 ; sur
- 3455 ; Black Midi ; Hellfire ; 0 ; 329841197 ; Hellfire ; 10 ; sur
- 3456 ; Sam Cohen ; Slow Fawn ; 0 ; 675802421 ; Slow Fawn Music No. 1 ; 9 ; approche
- 3459 ; Special Interest ; Endure ; 0 ; 502169661 ; Endure (Remixed) ; 6 ; choix

Non prouvé : les 3 « choix » (3349, 3437, 3459) ont retenu une édition remix ou instrumentale, parce que la règle n'écarte que deluxe / expanded / bonus ; leur nb_tracks est probablement celui de l'édition, pas de l'album d'origine : à relire par Luc. Aucune écriture en base, rien sur S3 ni AWS, aucun push.

Prochain geste : relecture de Luc, puis écritures en base par le chat ; git push.

## Mission BO4

Écran « All time » (A), affichage sur téléphone (C), morceaux de 2021 (B). Aucune écriture en base, aucun push, rien sur S3 ni AWS, aucun .xlsx dans le dépôt. Commits : 24d4346 (B), 895ee17 (A et C).

### A. Écran « All time »
Page #all-time (lien direct, bouton retour, onglet « All time » à côté d'« Année »), lecture de la vue par donnees.ts (pages de 1 000, ordre rang puis id), logique dans allTimeLogic.ts, rendu par tranches de 200 avec « Afficher la suite », en-tête collant, filtres Tout / Top 50 / Top 100, période, recherche, répartition par année, onglet « All time » dans l'export (dernier onglet, six colonnes : rang, artiste, album, année, note, centile).

Banc scripts/bo4/banc.mjs (base réelle en lecture, 390 et 1100 px, 77 contrôles, tous OK). Captures et résultats complets : ~/bench_bo4/ (hors dépôt, 1,7 Mo).

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Ouverture directe #all-time | première tranche visible | 390 px : 4,2 s ; 1100 px : 3,1 s sur serveur de développement (dont lecture de la vue 1,2 à 1,4 s) ; build de production : 1,5 à 1,9 s (3 mesures par largeur) | OK |
| Total par défaut | 3 225 | 3 225 (390 et 1100) | OK |
| Première tranche | 200 lignes | 200 | OK |
| Classement atteignable | dernière ligne visible | 3 225 lignes après 16 clics, dernière visible | OK |
| Top 50 | au moins 50 lignes, 1re Vampire Weekend « Father of The Bride » 2019 99,97 | 51 lignes (ex aequo), 1re conforme | OK |
| The Coral « 388 » | provisoire | marque « provisoire » | OK |
| 2006-2009 | toutes approx. | toutes marquées, 0 sans marque | OK |
| Période 2022-2026 | ces années seulement | répartition 2026 à 2022, 888 lignes, somme de la répartition = 888 | OK |
| Recherche Weezer | Weezer seulement | 9 lignes, 0 autre | OK |
| Export | onglet « All time », autant de lignes que la vue | 3 225 lignes + en-tête, dernier onglet, 1re ligne rang 1 Vampire Weekend, 21 onglets par année inchangés | OK |
| Retour du navigateur | All time, Année, retour = All time | #all-time retrouvé | OK |
| Défilement horizontal, boutons | aucun ; >= 44 px | aucun ; aucune commande sous 44 px | OK |

### C. Affichage sur téléphone
Sous 640 px : une carte par album (ligne 1 « Artiste — Album », ligne 2 selon le format de l'année, note en gras), menu « Trier par » + « Sens », règle du rouge conservée (carte entière en bordeaux), marques conservées. À partir de 640 px : tableau, colonnes de chiffres étroites (96 px, 112 px dès 1024 px), en-têtes en texte plus petit sous 1024 px et sans chevauchement. En-tête de page : Exporter et Admin dans un même bloc qui passe à la ligne.

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| Mots coupés, 20 premières cartes de 2026 et de All time | aucun | aucun à 360 et 390 px | OK |
| Forme des cartes | « 11 / 11 cœurs · 19,94 · juil. 2026 » ; All time « n° 1 · 2019 · centile 99,97 · note 18,70 » | conforme | OK |
| Carte rouge | note > 10 en bordeaux | couleur différente de la carte normale | OK |
| Tri téléphone | artiste croissant / décroissant, note décroissante | conforme | OK |
| En-têtes à 1100 px (et 700 px) | aucun chevauchement, textes entiers | colonnes contiguës, aucun texte coupé ; artiste et album 256 px contre 112 px pour les chiffres | OK |
| Défilement horizontal à 360, 390, 700, 1100 px | aucun | aucun (Année et All time) | OK |
| Boutons Admin et Exporter | sans débordement, 44 px | 360 et 390 : Exporter sous les onglets, Admin à côté ; 700 et 1100 : tout sur une ligne | OK |

Captures : ~/bench_bo4/annee_360.png, annee_390.png, annee_700.png, annee_1100.png (+ _tri), alltime_390_haut.png, alltime_1100_haut.png, alltime_1100_defile.png, alltime_*_weezer.png, alltime_*_c.png.

### B. Morceaux de 2021
scripts/bo3/morceaux_2022.mjs prend maintenant un fichier et une année en arguments (`node scripts/bo3/morceaux_2022.mjs [fichier.csv] [annee] [--ancienne-regle]`). Les éditions dont le titre Deezer contient instrumental, remix / remixes / remixed, live, acoustic, karaoke, sped up, deluxe, expanded ou bonus sont écartées (une ligne « édition écartée : titre (mot) » dans la remarque) ; si c'est la seule trouvée, la ligne est « introuvable ». Choix de lecture : un mot qui figure dans le titre demandé n'écarte pas (un album qui s'appelle « Live Forever » reste valable).

| Critère | Attendu | Mesuré | Verdict |
|---|---|---|---|
| morceaux_2021.csv | 230 lignes | 230 lignes, 230 id uniques | OK |
| Confiance | décompte | sur 156, choix 31, approche 19, introuvable 24 | OK |
| Version écartée retenue | aucune | 0 (41 remarques « édition écartée ») | OK |
| coeurs > nb_tracks | signalé | 0 ligne | OK |
| 2022, règle BO3 (`--ancienne-regle`) | inchangé | 12 lignes, les 8 « introuvable » et les 4 autres identiques à morceaux_2022_bis.csv ; les 4 lignes absentes (3337, 3350, 3453, 3455) ont été écrites en base depuis BO3 bis | OK |
| 2022, règle BO4 | pièges BO3 corrigés | Lady Wray : 12 morceaux, sur ; Kathryn Joseph : 11, sur ; Special Interest : 11, sur | OK |
| Fichiers 2022 du dépôt | non touchés | git : inchangés | OK |

5 exemples « sur » (id ; artiste ; album ; nb_tracks ; cœurs) :
- 2980 ; Misophone ; And so Sinks the Sun on a Burning Sea ; 11 ; 9
- 2981 ; Francis Lung ; Miracle ; 13 ; 9
- 2982 ; Iosonouncane ; IRA ; 17 ; 9
- 2983 ; Kunzite ; Visuals ; 14 ; 9
- 2985 ; E.VAX ; E.VAX ; 12 ; 9

Lignes « approche » (19 ; id ; artiste ; album ; cœurs ; titre Deezer ; artiste Deezer ; nb_tracks) :
- 2999 ; Sufjan Stevens & Angelo de Augustine ; A Beginner's Mind ; 8 ; A Beginner's Mind ; Sufjan Stevens ; 14
- 3012 ; Apollo Brown, Che Noir ; As God Intended ; 7 ; As God Intended ; Apollo Brown ; 14
- 3026 ; Nick Cave, Warren Ellis ; CARNAGE ; 6 ; CARNAGE ; Nick Cave ; 8 (écarté : Australian Carnage Live)
- 3029 ; MAGENTA ; Monogramme ; 6 ; Monogramme ; Magenta Club ; 16
- 3032 ; L'Orange, Namir Blade ; Imaginary Everything ; 6 ; Imaginary Everything ; L'Orange ; 13
- 3058 ; Clara Luciani ; Coeur ; 5 ; Coeur Encore ; Clara Luciani ; 15
- 3072 ; Bruno Mars, Anderson .Paak, Silk Sonic ; An Evening With Silk Sonic ; 5 ; idem ; Bruno Mars ; 10
- 3098 ; Neil Young & the Crazy Horse ; Barn ; 4 ; Barn ; Neil Young ; 10
- 3099 ; James Yorkston, The Second Hand Orchestra ; The Wide, Wide River ; 3 ; idem ; James Yorkston ; 8
- 3126 ; Dodos ; Grizzly Peak ; 3 ; Grizzly Peak ; The Dodos ; 10
- 3148 ; Barbagallo, Baptiste W. Hamon ; Barbaghamon ; 2 ; Barbaghamon ; Barbagallo ; 7
- 3150 ; Bill Callahan, Bonnie 'Prince' Billy ; Blind Date Party ; 2 ; idem ; Bill Callahan ; 19
- 3152 ; 21 Savage, Metro Boomin ; SAVAGE MODE II ; 1 ; idem ; 21 Savage ; 15
- 3153 ; Denzel Curry, Kenny Beats ; UNLOCKED ; 1 ; UNLOCKED 1.5 ; Denzel Curry ; 8 (écarté : UNLOCKED Instrumental)
- 3170 ; RICHARD DAWSON, Circle ; Henki ; 1 ; Henki ; RICHARD DAWSON ; 7
- 3171 ; Big Boi, Sleepy Brown ; Big Sleepover ; 1 ; idem ; Big Boi ; 15
- 3174 ; Stove God Cooks, Roc Marciano ; Reasonable Drought ; 0 ; idem ; Stove God Cooks ; 12
- 3185 ; Zo! Tall Black Guy ; Abstractions ; 0 ; Abstractions ; Zo! ; 9 (écarté : Deluxe)
- 3191 ; Joao Donato, Ali Shaheed Muhammad, Adrian Younge ; João Donato JID007 ; 0 ; idem ; João Donato ; 9

Lignes « introuvable » (24 ; id ; artiste ; album ; cœurs) :
2984 Emily Loizeau, Silent, 9 ; 2989 Apollo Brown, Stalley, Blacklight, 9 ; 2990 Philippe Cohen Solal, Mike Lindsay, Adam Glover, Outside, 8 ; 2991 La Femme, Paradigme, 8 ; 3004 Lana Del Rey, Blue Banister, 8 ; 3006 Julie Armanet, Brûler le Feu, 8 ; 3016 TORRES, Thistier, 7 ; 3025 VA, Record Kicks Funk Sides Vol. 2, 6 ; 3031 Le SuperHomard, Maxwell Farrington, Once, 6 ; 3033 NOV3L, Non Fiction, 6 ; 3034 Jaromil Sabor, Mout Vision, 6 ; 3054 E.R. Jurken, I Stand Corrected, 5 ; 3067 The Liminanas & Laurent Garnier, De Pellicula, 5 ; 3078 Rats On Rafts, Excerpts From Chapter 3, 4 ; 3081 Jay-Jay Johansson, Rorschach Test, 4 ; 3095 Neil Francis, Changes, 4 ; 3111 VA, Vinyl Junkie Thangs, 3 ; 3114 VA, Bills & Aches & Blues, 3 ; 3138 Son Lux, Tomorrow III, 2 ; 3140 Il est Vilaine, Les Mystère de Lorient, 2 ; 3143 Perturbator, Lustful Sacraments, 2 ; 3196 Venus, Upper Wild, 0 ; 3208 Gustav, Audio Drag for Ego Slobs, 0 ; 3209 Earl Sweetshirt, SICK!, 3.

### Contrôles
| Contrôle | Résultat |
|---|---|
| Tests Vitest | 144 verts (11 fichiers) |
| Mutations | scripts/mutations_bo4.sh : 20 sur 20 mordent (après renforcement de 3 tests qui ne mordaient pas : tri par rang, 2009 traité comme récent, morceaux affichés) ; mutations_bo3b.sh : 4 sur 4 mordent |
| Build | `npm run build` sans avertissement |
| Secrets | controle_secrets.sh : rien trouvé |

Non prouvé : la « première tranche » mesurée inclut la lecture complète de la vue (3 225 lignes en 4 pages), car l'écran charge tout avant d'afficher ; les temps de production viennent de vite preview en local, pas de GitHub Pages. Les 31 « choix » et 19 « approche » de 2021 restent à relire par Luc avant écriture en base (ex. 3058 Coeur / Coeur Encore, 3153 UNLOCKED / UNLOCKED 1.5, 3029 MAGENTA / Magenta Club). Les anciens bancs bo2c, bo2f et bo3 visaient le tableau à 390 px et ne sont plus valables sur téléphone (cartes).

Prochain geste : relecture de Luc, écritures en base par le chat (morceaux 2021 et 2022 restants), puis git push.

cd ~/best-of && git push

## Mission BO5

Recherche artiste / album sur l'écran Année (niveau B). Aucune écriture en base, aucun geste C, aucun push. Dépôt ~/best-of, main : le dernier commit au départ était f606cc3 (BO4), aucun autre commit depuis. Identité git : luctal. Commit : 37e38e6. Section sans « Pièges connus » propre : les trois pièges de l'ordre ont été traités (voir ci-dessous).

### Lecture (étape 1)
- L'écran Année ne charge qu'une année (`chargerAnnee`) ; la recherche All time filtre en mémoire la vue `classement_all_time` (3 225 lignes), sans rang par année.
- Choix : une lecture dédiée de la table `albums` (colonnes id, annee, artiste, album, note, rang_historique, a_verifier ; 4 175 lignes, 5 pages de 1 000), lancée à la première frappe, gardée en mémoire (`chargerIndexRecherche`). Rang dans l'année : rang_historique pour 2006-2009 ; ensuite rang par note décroissante, ex aequo au même rang ; sans note, pas de rang.
- Les marques « provisoire » et « approx. » n'existent que dans la vue All time, pas dans `albums` : les résultats portent « à vérifier » comme l'écran Année.

### Logique et écran
- allTimeLogic.ts : `motsRecherche`, `texteRecherche`, `contientTousLesMots` (partagés : `filtrer` d'All time les utilise, aucun changement visible), `rechercheActive` (≥ 2 caractères), `construireIndex`, `rechercher` (année décroissante, rang, id), `detailCarteRecherche`.
- annee.tsx : zone « Rechercher un artiste ou un album » sous le choix de l'année, bouton « Effacer », délai de frappe 200 ms, résultats à la place du classement (« 9 albums » en haut ; cartes sous 640 px, tableau au-dessus ; rouge si note > 10 ; « Aucun album trouvé »). Toucher un résultat : ouvre l'année, efface la recherche, fait défiler jusqu'à l'album et le surligne 4 s. Changer d'année par la liste efface aussi la recherche. Un caractère : pas de recherche, classement affiché.
- Deux défauts trouvés par les tests et le banc, corrigés : (1) `simplifier` ne décomposait pas « œ » : « coeur » ne trouvait pas « Cœur » (désormais œ → oe, æ → ae, aussi pour la recherche d'All time) ; (2) le surlignage ne s'éteignait jamais (minuteur annulé par le rendu suivant), désormais dans un effet à part.
- Constat : en base, l'album de Clara Luciani 2021 s'écrit « Coeur » (sans ligature). « coeur » et « cœur » le trouvent tous deux.

### Banc (scripts/bo5/banc.mjs, base réelle en lecture, vite preview, 360 / 390 / 1100 px)
Résultats complets : ~/bench_bo5/resultats.md ; captures : ~/bench_bo5/*.png (hors dépôt, 784 Ko). 57 contrôles, tous OK.

Requête de référence : `GET /rest/v1/albums?select=id,annee,artiste,album&artiste=ilike.*weezer*` (et la même avec `or=(artiste.ilike.*weezer*,album.ilike.*weezer*)`).

| Critère | Attendu | Mesuré (360 / 390 / 1100) | Verdict |
|---|---|---|---|
| « weezer » : nombre | 9 (lignes de la base dont l'artiste contient weezer ; 9 aussi avec l'album) | 9 / 9 / 9, mêmes identifiants que la base | OK |
| « weezer » : années | décroissantes | 2026, 2022, 2019, 2017, 2016, 2015, 2014, 2010, 2008 | OK |
| « coeur » | Clara Luciani 2021 | trouvé aux 3 largeurs ; « CŒUR » aussi | OK |
| Artiste de 2006-2007 | trouvé | Beirut : 2007 rang 6 (et 2006) | OK |
| Toucher un résultat d'une autre année (Weezer 2008) | année 2008 ouverte, album visible et surligné, recherche vidée | oui aux 3 largeurs ; surlignage éteint ensuite | OK |
| Effacer | retour au classement de l'année d'avant | année 2026, 138 albums, mêmes premières lignes | OK |
| Aucun résultat / 1 caractère | « Aucun album trouvé » / classement | conforme | OK |
| Rouge si note > 10 | cohérent | 8 rouges sur 9 (2008 sans note), 0 incohérence | OK |
| Mots coupés (cartes), défilement horizontal, cibles ≥ 44 px | aucun / aucun / aucune plus petite | aucun / aucun / aucune | OK |
| Temps frappe → résultats | mesure | 1re recherche : 1 505 à 1 669 ms (dont 200 ms de délai ; lecture de l'index et affichage ≈ 1,0 à 1,1 s) ; suivantes : 271 à 428 ms (dont 200 ms de délai) | mesuré |

### Contrôles
| Contrôle | Résultat |
|---|---|
| Tests Vitest | 155 verts (12 fichiers), dont 11 nouveaux (rechercheAnnee.test.ts) |
| Mutations | scripts/mutations_bo5.sh : 8 sur 8 mordent (un test de rang 2009 renforcé après une mutation qui ne mordait pas) ; mutations_bo4.sh : toutes mordent encore |
| Build | `npm run build` sans avertissement |
| Secrets | controle_secrets.sh : rien trouvé |

Non prouvé : temps mesurés sur vite preview en local, pas sur GitHub Pages ; la première recherche attend la lecture de 4 175 lignes (≈ 1 s) : on pourrait lire l'index dès l'ouverture de l'écran si Luc préfère (hors consigne, non fait). Aucun essai en mode admin (édition d'une ligne depuis le classement, inchangée).

Prochain geste : relecture de Luc, puis git push.

cd ~/best-of && git push

## Mission BO6

Numéro de classement et mode « Pochettes » (niveau B). Aucun geste C, aucun push. Dépôt ~/best-of, main : dernier commit au départ f3572e1, aucun commit étranger depuis. LOURD (bancs navigateur).

### ARRÊT — raison 4 (imprévu) : le jeton de travaux lourds est resté tenu par d'autres séries (code 75, 2 essais de 300 s et 200 s)
Rien n'a été lancé hors file. Fait : étapes 1, 2, 4 et une partie de l'étape 3. Reste : 8 parties du banc (liste, rapide, coupe, recherche, admin, mise_en_page, pochettes) à jouer sous jeton, puis mutations, build final, CR final. BO7 (pasted pendant BO6) attend la fin de BO6.

| Fait | Mesuré | Verdict |
|---|---|---|
| Image Deezer | `/album/ID/image?size=big` : 302 puis image/jpeg, s'affiche directement dans `<img>` ; recherche d'album en JSONP | OK |
| Rang (allTimeLogic.calculerRangs, partagé avec la recherche) | 2006-2009 rang_historique ; 2021 cœurs décroissants ; autres notes ; ex aequo 1, 2, 2, 4 | OK |
| Vitest | 193 tests + 18 titres = tous verts ; export Excel inchangé (colonnesExport / triExport) | OK |
| Banc « parcours » (2006, 2010, 2021, 2026) | ordre et numéros identiques à la base pour les 69 / 186 / 230 / 140 albums ; ex aequo 0 / 47 / 220 / 59 tous visités ; non classés (2010 : 51) à la fin | OK |
| Banc « geste » 360 et 390 px | n° 1, gauche → 2e, 3e, droite → retour ; petit geste, vertical, diagonale : rien ; bornes : résiste (26 px) ; boutons 44 px ; mode retenu ; changement d'année → n° 1 ; sans localStorage ; reduced-motion : sans transition ; 140 ms sinon ; PC : flèches, saisie sans effet, souris | OK (tous) |
| Titres 2006-2010 (`scripts/bo6/titres_2006_2010.csv`, 588 lignes, lecture seule) | 2006 : 28 unique / 27 plusieurs / 14 introuvable ; 2007 : 38 / 24 / 13 ; 2008 : 55 / 41 / 22 ; 2009 : 54 / 60 / 26 ; 2010 : 85 / 61 / 40 | à relire par Luc |

Remarques : en 2021 (rang par cœurs) 220 albums sont à égalité avec un autre. Flèche droite = suivant, gauche = précédent (choix d'usage). Les premiers essais (vitest complet, build) ont été lancés sans jeton (3 s et 2 s) avant que je relise PL192 ; les bancs, eux, passent par le jeton. Remplir `deezer_album_id` ne changerait la détection « déjà en base » de l'écran Écoute que par ce champ, non relu dans cette passe : à vérifier à la reprise.
Non prouvé : parties du banc non jouées ci-dessus ; ressenti du geste sur téléphone réel.

## ÉTAT BO6 — 2026-12-31 16:48 Paris
STATUT : en pause, jeton de travaux lourds tenu par d'autres séries
ATTEND : le jeton (`~/ops/jeton_lourd.sh --etat`) ; rien de Luc
GESTE DE LUC : aucun
PROCHAIN POINT : rejouer `node scripts/bo6/banc.mjs liste rapide coupe recherche admin mise_en_page pochettes` sous jeton, mutations, build, CR final ; puis BO7
FENÊTRE : garder

cd ~/best-of && git push

## Mission BO6 — suite et clôture (31/12/2026 18:15 Paris)
GO de Luc reçu dans la session (« GO BO6, suite »). Décisions notées : flèche droite = suivant, gauche = précédent (validé) ; aucune écriture en base, aucun push, BO7 non commencée. Jeton PL192 : pris plusieurs fois après des codes 75 (jusqu'à 5 essais de 540 s), rendu à chaque fois.

### Banc (scripts/bo6/banc.mjs, base réelle en lecture, Deezer réel, gestes tactiles CDP ; captures et résultats hors dépôt : ~/bench_bo6/, 41 Mo)
| Partie | Mesuré | Verdict |
|---|---|---|
| parcours 2006 / 2010 / 2021 / 2026 | ordre et numéros identiques à la base (69 / 186 / 230 / 140 albums) ; ex aequo 0 / 47 / 220 / 59, tous visités ; 51 « non classé » en 2010, à la fin | OK |
| geste 360 et 390 | n° 1 ; gauche → 2e, 3e ; droite → retour ; petit geste, vertical, diagonale : rien ; bornes : la carte résiste (26 px) ; boutons 44 px ; mode retenu ; année changée → n° 1 ; sans localStorage ; reduced-motion sans transition, 140 ms sinon ; PC : flèches, saisie sans effet, souris | OK |
| liste (cartes 360/390, tableau 1100) | numéro conforme sur chaque carte et ligne de 2006, 2009, 2015, 2021, 2026 ; inchangé en triant par artiste ; colonne Rang première et triable ; pas de « rang N » répété en 2006-2009 ; mots coupés / défilement horizontal : aucun | OK (57) |
| balayages rapides 2026 et 2024 | image = album affiché (Deezer vérifié : Opus Kink, Los Campesinos!) ; 0 incohérence observée par MutationObserver ; un balayage pendant l'animation est ignoré (un geste = un album : 10 balayages → 5 albums) | OK |
| Deezer coupé 2024 et 2026 | image neutre avec le nom de l'artiste, navigation geste / clavier / bouton intacte, panne non mémorisée | OK |
| recherche en mode Pochettes | Weezer 2008 : année 2008 ouverte, bon album (id 220, n° 76 sur 118) ; même année : bon album ; recherche BO5 en Liste : 9 résultats comme la base | OK |
| admin (simulé : verifier_code seul, tout autre rpc refusé) 390 et 1100 | balayage et petit geste n'ouvrent pas la modification ; toucher la carte l'ouvre ; 0 écriture | OK (un rouge au 1er passage à 1100 : fenêtre anti-clic de 400 ms trop longue, ramenée à 200 ms, rejoué vert) |
| mise en page 360 / 390 / 1100 (n° 1 et 3 plus longs noms de 2026, 2015, 2006) | à 390 × 800 la page tient sans défiler ; défilement horizontal, mots coupés, cibles < 44 px : aucun | OK (72) après un rouge : 3 noms très longs dépassaient de 13 px, pochette réduite de 34 vh à 30 vh |

### Pochettes : 30 premiers de 2011, 2016, 2021, 2024
La comparaison artiste / album utilise `normaliserNom` : casse, accents, ponctuation (« & » = « and ») et mentions entre parenthèses ou crochets sont ignorés. **Oui.** Premier passage : cette règle donnait la pochette de « Weezer (Blue Album) » à « Weezer (White Album) » et celle d'un « (3rd Street DJ Mix) » à Moby. Correctif (pochetteLogic.mentionsCompatibles, testé, mutation qui mord) : on ignore toujours la mention, sauf si les deux titres en portent et qu'elles diffèrent, ou si Deezer en ajoute une qui n'est pas une édition (deluxe, expanded, remaster, bonus, anniversary, edition, reissue). Une édition deluxe seule reste acceptée. Après correctif : 0 pochette douteuse (contrôle par la fiche Deezer de chaque image).

| Année | Trouvées | Refus (cause) |
|---|---|---|
| 2011 | 23 / 30 | n°2 Hassaan Mackey & Apollo Brown « Daily Bread », n°4 Rapture « In The Grace Of Your Love », n°6 Danger Mouse & Daniele Luppi « Rome », n°12 Kanye West & Jay-Z « Watch The Throne » : même titre mais artiste Deezer différent (crédit d'artistes ou ordre) ; n°9 Wugazi « 13 Chambers » : Deezer ne renvoie rien ; n°22 Vaccines : seule l'édition « (B-Sides) » existe, mention différente ; n°25 Chilly Gonzales « The Unspeakable » : titre Deezer « The Unspeakable Chilly Gonzales » |
| 2016 | 26 / 30 | n°6 Oscar « Cut & Paste » : Deezer « Cut and Paste » avec artiste voisin ; n°10 Young Thug « No, My Name is JEFFERY » : rien chez Deezer ; n°15 Aldous Harding « Aldous Hardling » : faute de frappe dans la base (Deezer : Aldous Harding) ; n°26 The Trash Can Sinatras : Deezer écrit « Trashcan Sinatras », titre non trouvé |
| 2021 | 23 / 30 | n°1 Emily Loizeau « Silent » et n°11 La Femme « Paradigme » (Deezer : Paradigmes), Lana Del Rey « Blue Banister » (Deezer : Banisters) : titre de la base différent ; n°1 Apollo Brown, Stalley « Blacklight » et n°11 Cohen Solal / Lindsay / Glover « Outside » : rien chez Deezer ; n°11 Sufjan Stevens & Angelo de Augustine « A Beginner's Mind » : artiste voisin ; n°11 « Julie Armanet » : faute de frappe (Juliette Armanet) |
| 2024 | 25 / 30 | n°2 « Royel Ortis » (Deezer : Royel Otis) : faute de frappe ; n°3 Jungle Jack « Jugle des Illusions Vol2 » : faute de frappe dans le titre ; n°4 Waxahatchee « Right Back To It » : Deezer ne liste que « Tigers Blood » ; n°6 Awon & Phoniks : artiste voisin ; n°10 « Supreme Dump Legend : Soul Cook Saga — Cookin Soul… » : artiste mal découpé dans la base |
Total : 97 trouvées sur 120 (81 %). Aucun refus n'affiche une autre pochette : l'image neutre porte le nom de l'artiste et de l'album. Détail : scripts/bo6/cause_refus.mjs ; pistes (non faites) : accepter l'inversion des artistes d'un crédit commun, corriger les fautes de frappe en base (Luc).

### Titres 2006-2010 (partie D)
scripts/bo6/titres_2006_2010.csv, 588 lignes, lecture seule. Par année : unique / plusieurs / introuvable = 2006 : 28 / 27 / 14 ; 2007 : 38 / 24 / 13 ; 2008 : 55 / 41 / 22 ; 2009 : 54 / 60 / 26 ; 2010 : 85 / 61 / 40. 59 lignes signalent une variante de nom d'artiste. Un album complet passe avant un EP. À relire par Luc avant écriture en base (a_verifier = true). Un « plusieurs » propose le plus ancien de la fenêtre : jamais à écrire sans relecture.

### À corriger avant toute écriture des identifiants (décision du chat, rien corrigé dans BO6)
Remplir `deezer_album_id` change la détection « déjà en base » de l'écran Écoute, et `ajouter_album` écrase la ligne existante de même identifiant, même d'une autre année. À traiter dans une série à part avant d'écrire des identifiants.

### Contrôles
| Contrôle | Résultat |
|---|---|
| Vitest | 215 verts (14 fichiers), dont 55 nouveaux (rang, ordre, geste, pochettes, titres) |
| Mutations | scripts/mutations_bo6.sh : 19 sur 19 mordent (rang 2021, ex aequo, ordre, seuil du geste, bornes, sens, résistance, 4 pochettes, mentions White / Blue, flèches, fenêtre de date, singles, live) ; deux mutations mal écrites au 1er passage corrigées ; sources restaurées |
| Build | `npm run build` sans avertissement |
| Secrets | controle_secrets.sh : rien trouvé (87 fichiers) |
| Export Excel | inchangé (colonnesExport / triExport, tests existants verts) |

Non prouvé : ressenti du geste sur le vrai téléphone (Luc l'essaie après le push) ; temps de réponse de Deezer en production ; les parties geste / parcours / liste / rapide / coupe / recherche ont été jouées avant le correctif des mentions et de la taille de la pochette (sans effet sur elles) ; Deezer peut changer ses catalogues d'un jour à l'autre (les 97 sur 120 sont un instantané du 31/12/2026).

Copies retirées / gardées : aucune copie ~/wt (travail dans ~/best-of, hors file PL154) ; ~/bench_bo6 (41 Mo, captures et cache Deezer) gardé hors dépôt.

## ÉTAT BO6 — 2026-12-31 18:15 Paris
STATUT : terminée (code, bancs, mutations, build), commits locaux, rien poussé
ATTEND : Luc relit la liste des titres (CSV), essaie le geste sur son téléphone, puis pousse
GESTE DE LUC : `cd ~/best-of && git push`
PROCHAIN POINT : BO7 (année = année de l'ajout dans la playlist), non commencée
FENÊTRE : fermer

cd ~/best-of && git push

## Mission BO7

L'année d'un album = l'année de son ajout dans la playlist (niveau B). GO de Luc dans la session (« GO BO7 »), après le push de BO6 (8ecdc20 : aucun autre commit depuis f3572e1 que ceux de BO6). Aucune écriture en base, aucun changement de schéma, aucun push. LOURD (bancs sous jeton, plusieurs codes 75 puis jeton pris).

### Fait
- `anneeProposee(album, maintenant)` (ecouteLogic.ts, logique pure) : année de `moisEcoute` (AAAA-MM-01, premier ajout du titre le plus ancien, heure de Paris, calcul de BO2 inchangé) ; date absente : `anneeEnCours` (règle actuelle) ; commentaire de `anneeEnCours` mis à jour. Champ « Année » toujours modifiable à la main.
- Écran Écoute : l'année par défaut de l'édition vient de `anneeProposee` ; chaque album de la liste affiche « année N » dans l'aperçu, sans le cocher.
- Aperçu de la note : `meilleurDeLAnnee(meilleurs, année saisie)` (nouvelle fonction pure, utilisée pour l'aperçu et pour la ligne enregistrée) : le meilleur score est celui de l'année de l'album, pas de l'année en cours.
- Écran Année : après l'enregistrement d'un premier album d'une année plus récente, cette année devient l'année ouverte (App.tsx : plus récente année connue). Au chargement, c'était déjà la plus récente.
- Contrôles en lecture seule : `scripts/bo7/recalculer_annee.sql` (voir note), `scripts/bo7/anciens_ajouts.mjs`.

### Tests (heure de Paris) : tous verts, 224 (9 nouveaux : src/anneeEcoute.test.ts)
| Cas | Mesuré | Verdict |
|---|---|---|
| ajout le 31/12/2026 à 23 h 59 | 2026 | OK |
| ajout le 01/01/2027 à 0 h 01 (encore le 31/12 en UTC) | 2027 | OK |
| ajout le 28/12/2026, enregistré le 05/01/2027 | 2026 (l'ancienne règle donnait 2027) | OK |
| titres à cheval sur 2026 et 2027, dans les deux ordres de lecture | 2026 (premier ajout) | OK |
| date absente | année en cours de Paris (2026 à 23 h 30 UTC le 31/12 = minuit passé à Paris : 2027) | OK |
| meilleur score | celui de l'année saisie ; année sans album : aucun ; la note change avec l'année | OK |
Mutations (scripts/mutations_bo7.sh) : 6 sur 6 mordent : fuseau de la date d'ajout (UTC), plus récent au lieu du plus ancien, source = horloge au lieu de la date d'ajout, repli figé, fuseau du repli, meilleur score figé sur 2026.

### Banc (scripts/bo7/banc.mjs, 390 et 1100 px, horloge fixée au 05/01/2027 12:00 Paris ; playlist, cœurs, fiches Deezer et table annees simulés ; rpc simulées : verifier_code, ajouter_album, recalculer_annee ; base réelle lue pour le reste ; captures ~/bench_bo7/) : 30 contrôles, tous OK
| Contrôle | Mesuré | Verdict |
|---|---|---|
| album de décembre (20/12/2026) / de janvier (03/01/2027) | année 2026 / 2027, visible sans cocher | OK |
| à cheval (02/01 et 30/12) ; 01/01/2027 00:01 ; 31/12/2026 23:59 ; sans date | 2026 ; 2027 ; 2026 ; 2027 | OK |
| note de l'aperçu | décembre : 1,90 (meilleur score 2026 = 5) ; janvier : 19,81 (2027 sans album : l'album est son propre meilleur) ; même fiche saisie en 2027 : 19,81 | OK |
| enregistrement simulé du premier album de 2027 | p_annee 2027, date_ecoute 2027-01-01, deezer_album_id 9002, recalculer_annee(2027) seul | OK |
| écran Année ensuite | 2027 en tête de la liste des années et ouvert par défaut, 1 album | OK |
| écriture | aucun appel non simulé ; ajouter_album intercepté, jamais envoyé | OK |
Un premier passage a donné 2 rouges (390 et 1100 px) : c'était l'attente du banc (j'avais supposé un meilleur score de 2027 avant tout album de 2027) ; l'appli était juste ; attente corrigée, rejoué vert.

### Albums de la playlist non enregistrés dont l'ajout date de 2025 ou avant
**Aucun.** Playlist lue en direct (462 titres, 41 albums), 39 albums à traiter, tous ajoutés en 2026 (`node scripts/bo7/anciens_ajouts.mjs`, lecture seule). Rien à trancher.

### Contrôles
| Contrôle | Résultat |
|---|---|
| Vitest | 224 verts (15 fichiers) |
| Build | `npm run build` sans avertissement |
| Secrets | controle_secrets.sh : rien trouvé (89 fichiers) |

### Note sur le fichier SQL
L'ordre de mission que j'ai reçu ne décrivait pas `scripts/bo7/recalculer_annee.sql`. Je l'ai écrit comme quatre requêtes de contrôle en lecture seule (années et nombre d'albums, meilleur score par année, années orphelines, doublons de deezer_album_id entre années). Il n'appelle pas `recalculer_annee` et n'a pas été exécuté. Si Luc attendait autre chose (par exemple l'appel de recalculer_annee pour 2027), c'est à redire : cela écrit en base, donc hors de cette mission.

Non prouvé : la fonction de la base `recalculer_annee(2027)` sur une vraie année neuve (simulée au banc) ; l'écriture réelle de `ajouter_album` pour 2027 ; le comportement avec la vraie horloge du 1er janvier. Rappel BO6 (à corriger avant toute écriture des identifiants) : `ajouter_album` écrase la ligne de même `deezer_album_id`, même d'une autre année ; l'écran Écoute enregistre déjà cet identifiant : un album de décembre 2026 déjà en base sous le même identifiant serait écrasé par un enregistrement de 2027.

Copies retirées / gardées : aucune copie ~/wt ; ~/bench_bo7 gardé hors dépôt.

## ÉTAT BO7 — 2026-12-31 18:58 Paris
STATUT : terminée (code, tests, mutations, banc, build), commit local, rien poussé
ATTEND : Luc relit puis pousse ; décide si le SQL correspond à ce qu'il voulait
GESTE DE LUC : `cd ~/best-of && git push`
PROCHAIN POINT : série à part avant d'écrire des identifiants Deezer (écrasement par ajouter_album)
FENÊTRE : fermer

cd ~/best-of && git push


# Mission BO8 — référence provisoire en début d'année (niveau B)

Début de mission 2026-12-31 19:03 UTC · LOURD (tests, build, banc sous `jeton_lourd.sh` ; code 75 reçu plusieurs fois, réessayé). HEAD au départ : a3e29ec (BO7). Aucun commit entre BO7 et BO8. Aucune écriture en base, aucun push, SQL non exécuté sur la vraie base.

## Fait
- `referenceDeLAnnee(meilleurs, annee)` (calculLogic.ts) : avant 2027 = réel ; dès 2027 = max(réel, réel de l'année précédente), valeur absente ignorée. Utilisée aux 4 endroits : aperçu et enregistrement (ecoute.tsx), modification de ligne (annee.tsx), `messageMeilleur`.
- `annees` garde toujours le vrai meilleur score ; `recalculer_annee` rend le réel (null si l'année est vidée, géré côté appli).
- Message « Nouveau meilleur score » seulement si la RÉFÉRENCE change (en 2027, un album sous 1,70 n'affiche rien).
- Écran Année 2027+ : ligne « Notes provisoires : calculées sur le meilleur score de 2026 (1,70) » tant que la référence vient de l'année précédente.
- Écoute « déjà en base » : détection inchangée ; si réaffiché, dit dans quelle année (« déjà en base en 2026 »).
- Modification d'année vers une année où le même id Deezer existe : message clair « Cet album est déjà enregistré en 2027 : modifie ou supprime l'autre ligne. » (contrôle avant envoi + traduction de `albums_deezer_unique`).
- `scripts/bo8/base.sql` : SQL de l'ordre, recopié tel quel, NON exécuté sur la vraie base.

## Résultats (mesuré / attendu / verdict)
| Contrôle | Attendu | Mesuré | Verdict |
|---|---|---|---|
| tsc | propre | propre | OK |
| vitest complet | tout vert | 16 fichiers, 246 tests passés | OK |
| 6 cœurs / 10 titres seul en 2027 | note 11,19 (réf. 1,70) | 11,19 | OK |
| album 2027 à 1,75 | réf. 1,75, notes recalculées | idem | OK |
| 2028 | part du réel 2027 même sous 1,70 | idem | OK |
| 2026 et avant | inchangé | inchangé | OK |
| année sans valeur | comportement actuel | idem | OK |
| mutations (scripts/mutations_bo8.sh) | 12/12 mordues | 12/12 | OK |
| PostgreSQL jetable (scripts/bo8/essai_sql.sh, schéma simulé) | tout vert | « TOUT EST VERT » (pas de surcharge, code invalide refusé, réel 2026 1,70, 2027 réel gardé, 2028 sur réel 2027, dernier album retiré → null, id nul = nouvelle ligne, index unique refuse le doublon) | OK |
| banc navigateur 390 et 1100 px, horloge 05/01/2027 (A : 6/10 seul ; B : 20/20 > 1,70 ; C : déjà en base ; D : changement d'année en collision) | aperçu = note après enregistrement simulé ; « Notes provisoires » en 2027 sous 1,70, absente au-dessus et en 2026 | 34 OK, 0 KO (captures ~/bench_bo8/) | OK |
| build | sans avertissement | « built », aucun avertissement | OK |
| contrôle secrets | vide | « rien trouvé (94 fichiers) » | OK |

Note banc : une première passe montrait B en rouge ; cause = données du banc (12 cœurs impossibles sur 10 titres), pas l'appli. Album remis à 20 titres / 20 cœurs (score 1,82, référence 1,83 arrondie au centième).

## Défauts et risques du SQL (à lire avant toute application)
1. `create or replace function ajouter_album` doit avoir EXACTEMENT la signature existante, sinon une surcharge est créée en silence : vérifier par \df sur la vraie base avant (non lue ici).
2. L'INSERT d'ajouter_album ne renseigne pas `format_source`, alors que le recalcul filtre `format_source in ('2022','2023-2026','appli')` : les nouvelles lignes ne sont recalculées que si le défaut de la colonne est 'appli' (à vérifier).
3. `modifier_album` n'est pas dans le SQL : un changement d'année sur un id existant donne une violation d'unicité brute côté serveur ; l'appli la prévient et la traduit.
4. La ligne `annees` n'est supprimée que pour les années ≥ 2027 (ligne périmée gardée avant 2027 = comportement existant).
5. Ordre appli / SQL : nouvelle appli + ancien SQL → seules les notes 2027 ne sont pas provisoires tant que le SQL n'est pas passé, rien ne casse ; nouveau SQL + ancienne appli → l'ancienne appli ne fait `Number(null)` que si une année est vidée (jamais depuis Écoute) ; signature d'ajouter_album inchangée. Ordre conseillé : SQL puis appli, ou l'inverse, sans casse dans les deux cas.
6. L'index `albums_deezer_unique` est remplacé par (annee, deezer_album_id) : un id peut alors exister dans plusieurs années, voulu.

## Non prouvé
- Vraie base jamais touchée ni lue : signatures réelles, défaut de `format_source`, contenu réel de `annees` non vérifiés.
- Essai SQL sur schéma simulé, pas sur la copie de la vraie base.
- Aucun essai réel d'écriture en production.

Copies retirées / gardées : aucune copie ~/wt créée ; ~/best-of gardé (modifications locales, commit local BO8 non poussé) ; ~/bench_bo8 et le PostgreSQL jetable (supprimé par trap) hors dépôt.

## ÉTAT BO8 — 2026-12-31 20:03 Paris
STATUT : code BO8 terminé et commité en local, SQL écrit non exécuté
ATTEND : relecture du chat (SQL à appliquer par un geste C distinct, puis push)
GESTE DE LUC : relire ce CR et `scripts/bo8/base.sql` dans le chat ; ne pas pousser avant
PROCHAIN POINT : après relecture, GO pour le SQL (vérifier signature et format_source avant) puis push
FENÊTRE : garder

Ne pas pousser avant la relecture du chat


# Mission BO9 — logo Deezer sur la carte du mode Pochettes (niveau B)

Début 2026-12-31 20:05 UTC · LOURD (build, banc, tests sous `jeton_lourd.sh` ; code 75 reçu deux fois, réessayé). HEAD au départ : 1c6baa6 (BO8), aucun commit depuis. Aucune écriture en base, aucun push, aucun geste C.

## Fait
- `lienDeezer(artiste, album, id)` (pochetteLogic.ts, pur) : id > 0 entier → `https://www.deezer.com/album/ID`, « Écouter sur Deezer » ; sinon `https://www.deezer.com/search/<texte encodé>`, « Chercher sur Deezer » (artiste + album, artiste seul sans titre).
- pochettes.tsx : l'identifiant est gardé à part de l'image (`identifiants`, 0 = rien de sûr). Lien = `album.deezer_album_id ?? identifiants[album.id]`, calculé à chaque rendu depuis l'album affiché : il suit donc toujours l'album, et une image refusée (onError) ne le fait pas perdre. Aucune nouvelle recherche Deezer. Pendant le chargement, Deezer coupé, rien de sûr : lien de recherche, remplacé dès que l'id est connu.
- Vrai `<a>` `target="_blank" rel="noopener noreferrer"`, pas de lien deezer://. Placé à droite, à la hauteur du numéro (position absolue dans la ligne du numéro : aucune hauteur ajoutée, numéro centré), zone 45×44 px, `aria-label` + `title` = libellé.
- Balayage parti du logo : le geste de la carte continue (pas d'arrêt du pointerdown) et la capture du pointeur annule le clic ; en plus, un clic dans les 200 ms après un balayage est annulé (`preventDefault`). Le clic sur le logo ne remonte pas à la carte (`stopPropagation`) : pas de fenêtre de modification en admin.

## Logo : fichier officiel NON obtenu — bouton texte « Deezer »
Pages consultées : developers.deezer.com/guidelines/logo (renvoie vers deezerbrand.com), deezerbrand.com (page sans fichier téléchargeable sans JavaScript), brand.deezer.com (injoignable). Je n'ai trouvé aucune adresse directe d'un fichier de logo officiel, et je n'ai pas redessiné le logo ni pris le favicon à sa place. Conformément à l'ordre : bouton texte « Deezer » (petit, souligné, couleur de la carte, lisible sur la carte rouge). À décider : Luc dépose le fichier officiel dans public/ et je le branche (une ligne), sans autre changement.
Remarque : les règles de Deezer demandent un logo clairement visible pour les applis qui utilisent son API ; à garder en tête pour la suite.

## Résultats (mesuré / attendu / verdict)
| Contrôle | Attendu | Mesuré | Verdict |
|---|---|---|---|
| tests lienDeezer (id base/trouvé, 0, sans titre, &, /, accents, guillemets, ?, #) | verts | 4 tests, tous passés | OK |
| mutations (scripts/mutations_bo9.sh) | 6/6 mordues | 6/6 (id 0, encodage, mot vide, adresse, libellé, non entier) | OK |
| suite complète | verte | 17 fichiers, 250 tests passés ; tsc propre | OK |
| build | sans avertissement | aucun | OK |
| contrôle secrets | vide | « rien trouvé (100 fichiers) » | OK |
| banc 360, 390 et 1100 px (scripts/bo9/banc.mjs ; gestes tactiles CDP ; ouverture interceptée) | tous les contrôles ci-dessous | 56 OK, 0 KO | OK |
| 2026 avec id de la base | /album/1111 | idem, ouvert idem | OK |
| 2024 trouvé par recherche | /album/3333 | idem | OK |
| sans pochette (rien de sûr) | recherche « artiste album », « Chercher sur Deezer » | idem | OK |
| 2006 sans titre | recherche artiste seul, « & / ü » encodés | idem | OK |
| balayage parti du logo | album suivant, rien ouvert, pas de fenêtre | OK aux 3 largeurs tactiles et 360/390 | OK |
| toucher le logo en admin | ouvre Deezer, pas de fenêtre, même album ; toucher la carte ouvre toujours la fenêtre | OK | OK |
| dix balayages puis toucher | ouverture = lien de l'album affiché | OK | OK |
| image refusée (onError) | lien /album/ID gardé (base et trouvé) | OK | OK |
| Deezer coupé | lien de recherche | OK | OK |
| emplacement | à droite, même hauteur que le numéro, numéro centré, écart au texte > 0, zone ≥ 44 px | 360 : écart 41 px ; 390 : 56 px ; 1100 : 65 px ; 45×44 px | OK |
| 390 × 800 | carte sans défiler | hauteur de page 800 / 800 (juste, sans dépassement) | OK |
| défilement horizontal, mots coupés | aucun | aucun | OK |
Captures : ~/bench_bo9/ (bo9_360_carte_id.png, bo9_390_2006.png, bo9_*_admin.png). À 360 px le logo tient sur le côté, pas d'autre place à proposer.

## Non prouvé
- L'ouverture dans l'appli Deezer sur le vrai téléphone (le banc intercepte l'ouverture du lien) : Luc l'essaie après le push.
- Le banc simule Deezer (recherche, image) et les listes d'albums 2026/2024/2006 ; les vrais identifiants et réponses de Deezer ne sont pas rejoués.

Copies retirées / gardées : aucune copie ~/wt créée ; ~/best-of gardé (commit local BO9, non poussé) ; ~/bench_bo9 hors dépôt.

## ÉTAT BO9 — 2026-12-31 21:05 Paris
STATUT : code BO9 terminé et commité en local ; logo officiel non obtenu (bouton texte « Deezer »)
ATTEND : relecture du chat ; fichier officiel du logo si Luc le veut
GESTE DE LUC : relire ce CR ; déposer le fichier de logo officiel dans public/ (facultatif) ; ne pas pousser avant
PROCHAIN POINT : après relecture, push par Luc, puis essai sur le vrai téléphone (ouverture dans l'appli Deezer)
FENÊTRE : garder

## Mission BO10 — 2027-01-01
Niveau B, aucun geste C, aucun dépôt S3, aucun push. Travail dans /home/ubuntu/perso seulement (dépôt perso/best-of cloné : il n'existait pas ; outils du banc perso/outils ; captures perso/bench_bo10).
Dernier commit connu du chat : 33de5ad (BO9) ; c'est bien le HEAD du clone, aucun commit suivant. Identité git : luctal.
Hors de perso, avec l'accord de Luc donné dans la session : ~/ops/jeton_lourd.sh (tenu par d'autres séries, attentes de 2 à 9 min) et l'exécution du Chromium installé dans ~/.cache/ms-playwright (rien n'y est écrit).
Lecture seule sur le réseau : api.deezer.com (recherche « The Sophs »), base Supabase (albums 2026, vue classement_all_time) avec la clé publique du dépôt.

### Ce qui a été fait
- Bouton Deezer par appareil (pochetteLogic.ts : `detecterAppareil`, `lienDeezer(artiste, album, id, appareil)`, fonction pure) : iPhone et iPad (y compris iPad qui se présente comme un Mac avec écran tactile) `deezer://www.deezer.com/album/ID`, même fenêtre, sans target ; Android `intent://…#Intent;scheme=deezer;package=deezer.android.app;S.browser_fallback_url=<https encodée>;end`, sans target ; ordinateur : https dans un nouvel onglet. Même règle pour la recherche (`/search/TEXTE` encodé). Le paquet `deezer.android.app` est celui que je connais de Deezer ; non vérifié sur un téléphone (voir « Non prouvé »).
- Pochette et lien liés à l'album ET à ses données : clé `cleAlbum` = (id, artiste, titre, deezer_album_id). Si l'une change : ancienne pochette et ancien lien disparaissent, image neutre + lien de recherche au nouveau nom, recherche relancée. Réponse en retard : elle s'écrit sous l'ancienne clé, jamais affichée sous la nouvelle. Rien de changé : pas de nouvelle recherche.
- La carte reste sur l'album corrigé (`indiceSuivi` : la carte suit l'id de l'album quand l'ordre change).
- Ex aequo : `sontExAequo` / `comparerValeurs` dans allTimeLogic.ts (écart < 0,000001), utilisée par le rang (`calculerRangs`, donc aussi la recherche) et par le tri de la liste (`trier`, colonne note) ; `ordreClassement` (donc Pochettes) suit le rang. Une seule règle, partagée.
- Dehors, non touché : écriture en base, push, règle de choix des pochettes.

### Mesures (mesuré / attendu / verdict)
| contrôle | attendu | mesuré | verdict |
|---|---|---|---|
| tests (npx vitest run, sous jeton) | tous verts | 17 fichiers, 265 tests passés | OK |
| build (npm run build = tsc + vite build) | sans avertissement | aucun avertissement | OK |
| contrôle secrets | vide | « rien trouvé (103 fichiers) » | OK |
| mutations (scripts/mutations_bo10.sh, 13) | toutes mordent | 13 / 13 MORD (https au lieu de deezer://, mauvais paquet, repli non encodé, nouvel onglet sur iPhone, iPad-Mac non reconnu, clé sans titre / sans artiste / sans identifiant, carte qui ne suit plus, seuil 0, seuil 1, rang sans règle, tri sans règle) | OK |
| notes 18.6458022642483906 et …882 | même rang | rangs [1,1,1,1] | OK |
| notes 18,64 et 18,65 | rangs différents | [2, 1] | OK |
| écart juste sous / au-dessus de 1e-6 | ex aequo / pas ex aequo | [1,1] / [1,2] | OK |
| titre, artiste, identifiant changés ; rien changé | nouvelle recherche / aucune | clés différentes / clé identique | OK |
| banc navigateur (scripts/bo10/banc.mjs, 390 et 1100 px, Deezer et enregistrement simulés) | tous les contrôles | 36 OK, 0 KO | OK |
| iPhone 390, iPad (faux Mac tactile) 1100, Android 390, ordinateur 1100 : adresse du bouton et adresse demandée au toucher (album de la base, trouvé, recherche « The Sophs gold star » encodée) | deezer:// / deezer:// / intent:// / https _blank | exactement celles des tests ; target absent sauf ordinateur | OK |
| balayage parti du bouton (iPhone, Android 390) | album suivant, rien ouvert | album 9102, 0 ouverture | OK |
| correction « gold star » → « goldstar » depuis la carte (admin, iPhone 390 et ordinateur 1100), sans quitter l'écran | pochette + /album/4071, carte sur le même album (pas n° 1) | image présente, lien 4071 (forme de l'appareil), album 9103 même indice 2, titre goldstar | OK |
| même essai avec réponse en retard de l'ancien nom (id 7777) | jamais affichée | lien reste /album/4071 | OK |
| Deezer réel : requête ciblée artist:"The Sophs" album:"goldstar" | — | aucune réponse | info |
| Deezer réel : « The Sophs goldstar » et « The Sophs gold star » | un album trouvé | 922568711 « GOLDSTAR » de The Sophs (10 pistes) ; le choix de l'appli (`choisirPochette`) le retient (test ajouté) | OK |
| 2026 base réelle en lecture, code de l'appli : 4071 à 4074 | même numéro | avant correctif 3, 4, 4, 4 ; après : 3, 3, 3, 3 ; ordre 4071, 4072, 4073, 4074 | OK |
Captures : perso/bench_bo10/ (bo10_iphone_390.png, bo10_android_390.png, bo10_ipad_1100.png, bo10_ordinateur_1100.png, bo10_correction_*.png).

### All time : même écart, à décider par Luc (rien changé en base)
La vue classement_all_time compare les notes brutes : 4071 (note …906) a le rang all time 12 ; 4072, 4073, 4074 (note …882) ont le rang 24. Les quatre sont donc séparés sur la page All time (centiles 99,61 et 99,11), alors qu'ils sont ex aequo dans l'année. L'appli ne recalcule rien (elle affiche le rang de la vue) : la correction est dans la vue ou dans la note enregistrée (arrondi), donc en base : hors de cette mission. Cause probable : la note de 4071 a été réécrite par le navigateur avec un écart infime. À arbitrer par Luc (arrondir la note à l'enregistrement, ou comparer avec la même tolérance dans la vue).

### Non prouvé
- L'ouverture réelle dans l'appli Deezer du téléphone (iPhone, Android) : le banc intercepte l'adresse demandée ; Luc l'essaie après le push. Le nom de paquet Android et le comportement de repli d'un intent:// dans une appli installée (mode standalone) ne sont pas rejoués.
- Le banc simule Deezer et l'enregistrement ; le vrai modifier_album n'est pas rejoué. La base garde son deezer_album_id : si l'identifiant de l'id 4071 y est faux ou rempli, le lien suit la base, pas la recherche.
- Un iPad qui demande un site « mobile » (UA iPad) est reconnu ; un iPad sans écran tactile déclaré ne l'est pas.

Copies retirées / gardées : aucune copie ~/wt ; perso/best-of (commit local BO10, non poussé), perso/outils (playwright-core, hors dépôt), perso/bench_bo10 (captures) gardés.

## ÉTAT BO10 — 2027-01-01
STATUT : code BO10 terminé et commité en local ; rien poussé
ATTEND : relecture du chat
GESTE DE LUC : relire ce CR ; décider pour la vue All time ; push par Luc après relecture, puis essai sur le vrai téléphone
PROCHAIN POINT : après relecture, push, puis essai de l'ouverture dans l'appli Deezer (iPhone, Android)
FENÊTRE : garder

## Mission BO11 — 2027-01-01
Niveau B, aucun geste C, aucun dépôt S3, aucun push. Travail dans /home/ubuntu/perso seulement (perso/best-of, perso/outils, captures perso/bench_bo11). Identité git : luctal.
Commits lus : HEAD au départ = 9040bfa (BO10, local, non poussé ; BO10 terminée, relecture du chat encore attendue). Aucun autre commit depuis 33de5ad. BO11 s'appuie donc sur BO10 non poussée : le push de BO10 doit précéder ou accompagner celui de BO11.
Hors de perso, accord de Luc déjà donné dans la session : ~/ops/jeton_lourd.sh et exécution du Chromium de ~/.cache/ms-playwright. Lecture seule sur le réseau : base Supabase (clé publique du dépôt) et api.deezer.com.

### Ce qui a été fait
- Carte indépendante de l'écran Année : `Pochettes` reçoit maintenant des `ItemCarte` (numéro en texte, infos, marques, rouge, à vérifier, id Deezer). Deux adaptateurs purs : `itemsAnnee` (anneeLogic.ts, « n° r sur total » inchangé) et `itemsAllTime` (allTimeLogic.ts, « n° 12 », sans total). Aucun code de carte copié.
- All time : boutons « Liste » / « Pochettes » sous le titre, même apparence ; choix retenu sur l'appareil sous une clé à part (`bestof.mode-alltime`, celui de l'écran Année reste `bestof.mode-annee`) ; défaut Liste. La liste (tableau et cartes) ne change pas.
- Carte All time : pochette, n° du classement général (rang_all_time), artiste, album, année, centile, note en gras, marques « provisoire » / « approx. », bouton Deezer (formes BO10 par appareil), rouge si note > 10 (mode Pochettes seulement). Départ au n° 1 ; ex aequo = même numéro, tous dans le parcours ; pas de modification d'album.
- Identifiant Deezer : rapproché par id depuis `legers` (déjà chargé par App.tsx), aucune lecture de plus, vue et base inchangées.
- Filtres : Top 50/100, période et recherche s'appliquent aux pochettes ; le numéro reste celui du général ; changer un filtre remonte au premier album filtré (`key` sur les filtres) ; filtre sans résultat : message actuel ; Liste ⇄ Pochettes garde les filtres.
- Téléphone, mode Pochettes : période et recherche derrière un bouton « Filtres » (« Filtres (actif) » si période ou recherche posée, jamais pour le Top) ; « Afficher la suite » et la répartition masquées (aussi sur grand écran : sans objet en Pochettes) ; phrase d'explication masquée sur téléphone pour que la carte tienne.
- 3 240 albums : une seule carte dans la page ; pochettes et identifiants gardés en mémoire = ±12 albums autour de la carte (`elaguer`, `clesAGarder`) ; chargement inchangé (affichée, deux suivantes, précédente) ; table des pannes purgée. Le cache sur l'appareil ne garde que des identifiants.
- Dehors, non touché : écriture en base, vue, export Excel, push.

### Mesures (mesuré / attendu / verdict)
| contrôle | attendu | mesuré | verdict |
|---|---|---|---|
| tests (sous jeton) | tous verts | 17 fichiers, 274 tests passés (9 de plus que BO10) | OK |
| build | sans avertissement | aucun | OK |
| contrôle secrets | vide | « rien trouvé (107 fichiers) » | OK |
| mutations (scripts/mutations_bo11.sh, 10) | toutes mordent | 10 / 10 MORD (numéro = id, id Deezer non rapproché, jamais rouge, marques perdues, recherche non comptée filtre actif, Top compté filtre actif, mémoire non bornée, élagage qui recrée l'objet, élagage à l'envers, total perdu sur Année) ; 2 mutations mal écrites au premier passage corrigées et rejouées | OK |
| banc All time (scripts/bo11/banc.mjs, 360 / 390 / 1100 px, base réelle en lecture, Deezer simulé) | tous les contrôles | 89 OK, 0 KO | OK |
| ouverture | n° 1, id 2539 (Vampire Weekend) | n° 1, id 2539, aux 3 largeurs ; Précédent désactivé | OK |
| ordre des 50 premiers | identique à la vue | 51 albums (ex aequo au 50 inclus) dans l'ordre, id et numéro, aux 3 largeurs | OK |
| ex aequo | n° 6 : tous visités | 2 albums au n° 6 (ids 3913 et 4070), les deux visités, même numéro | OK |
| Top 50 | 51 albums, premier n° 1, borne haute | 51 ; parcours complet ; Suivant désactivé au dernier (n° 49 ; le rang 50 est vacant à cause des ex aequo) | OK |
| changer de filtre | retour au premier | Top 100 depuis le 51e : indice 0, n° 1 | OK |
| période 2010-2015 | 924 albums, numéros du général | 924 ; premier n° 3 (id 816) ; 12 premiers dans l'ordre de la vue ; bouton « Filtres (actif) » sur téléphone | OK |
| recherche « weezer » | 9 albums, ordre de la vue | 9 ; n° 38, 48, 151, 255, 255, 562, 589, 778, 2071 ; borne haute | OK |
| retour à la liste | mêmes filtres | « weezer », 9 albums, 9 lignes, aux 3 largeurs | OK |
| filtre sans résultat | message actuel | « Aucun album pour ce filtre. », pas de carte | OK |
| choix retenu | All time seul | bestof.mode-alltime = pochettes, mode-annee absent | OK |
| balayage (360, 390, tactile) | gauche = suivant, droite = remonter | album A → B → A | OK |
| bouton Deezer (simulé) | forme BO10 de l'appareil | album de la base : album/996382351 ; sans identifiant : recherche « Vampire Weekend Father of The Bride » ; android intent://, iphone deezer://, ordinateur https _blank ; toucher = adresse demandée, carte inchangée | OK |
| Deezer coupé | la navigation continue | image neutre, liens identiques, aucun blocage | OK |
| 390 × 800 (et 360) | carte entière visible sans défiler, filtres repliés | bas des boutons à 785 px, page 800 / 800 ; période, suite et répartition absentes | OK |
| mise en page | aucun défilement horizontal, mot coupé, cible < 44 px | 390/390 ; aucun texte qui dépasse ; 13 cibles vérifiées ≥ 44 px | OK |
| aucune écriture | aucun appel rpc | 0 | OK |
| Deezer réel, 50 premiers | au moins 7 absentes | 38 pochettes, 12 absentes | OK |
| écran Année : banc BO6 | vert | 206 OK, 0 KO (après mise à jour de la règle d'ex aequo du banc, voir ci-dessous) | OK |
| écran Année : bancs BO9 et BO10 | verts | BO9 56 OK, BO10 36 OK, 0 KO | OK |
Captures : /home/ubuntu/perso/bench_bo11/ (bo11_390_800.png, bo11_360_800.png, bo11_*_carte.png, bo11_*_filtres_ouverts.png, bo11_*_deezer_*.png) ; détail des 50 : bo11_reel_50.json.

### Pochettes des 50 premiers (Deezer réel)
38 trouvées (1 par l'identifiant de la base, 37 par la recherche), 12 absentes :
- 7 sans titre en base (aucune recherche possible) : n° 11 Mansfield Tya, 13 Fleet Foxes, 14 Puggy, 18 Chris Garneau, 21 Beirut, 35 Stuck In The Sound, 40 Santogold ;
- 5 avec titre, aucun album jugé sûr : n° 4 Fontaines DC — Dogrel (Deezer écrit « Fontaines D.C. », album 86258482 existe) ; n° 16 Apollo Brown and Guilty Simpson — Dice Game et n° 36 Wiley — Godfather (rien sur Deezer) ; n° 38 Weezer — Teal Album (Deezer : « Weezer (Teal Album) », 85310172 : refusé par la règle de mentions) ; n° 48 Weezer — SZNZ (Deezer : quatre albums « SZNZ: Autumn / Winter / Spring / Summer », aucun ne porte le titre seul). Causes lues à la main sur Deezer après le banc ; la règle de choix n'a pas été touchée (hors périmètre).

### À savoir
- Le banc BO6 (écran Année) calculait ses rangs attendus sans la tolérance d'ex aequo de BO10 : 8 KO (les ids 4071-4074 de 2026, maintenant tous n° 3). Ce n'est pas un défaut de BO11 ; le banc a été mis à jour (écart < 0,000001 = ex aequo, scripts/bo6/banc.mjs) et rejoué : 0 KO.
- La page All time garde le défaut de la vue signalé au CR BO10 (4071 au n° 12, 4072-4074 au n° 24) : les cartes affichent le rang de la vue, donc ces quatre albums ont encore deux numéros différents en Pochettes. Décision de Luc attendue (voir BO10).
- Des « Tout / Top 50 / Top 100 » déjà visibles sur téléphone : le bouton « Filtres » n'indique pas un Top (voulu).

### Non prouvé
- Marques « provisoire » / « approx. » : couvertes par les tests de logique ; aucune des 50 premières n'en porte, le banc ne les voit donc pas dans l'interface.
- Mémoire sur un vrai parcours de plusieurs centaines de cartes : bornée par test, pas mesurée dans le navigateur (le banc parcourt 51 cartes au plus de suite).
- L'ouverture réelle de l'appli Deezer sur téléphone (comme BO10) ; le banc intercepte l'adresse.
- Deezer réel mesuré à 1100 px seulement ; ce sont les mêmes appels aux trois largeurs.

Copies retirées / gardées : aucune copie ~/wt ; perso/best-of (commits locaux BO10, BO11, non poussés), perso/outils, perso/bench_bo10, perso/bench_bo11 gardés.

## ÉTAT BO11 — 2027-01-01
STATUT : code BO11 terminé et commité en local ; rien poussé
ATTEND : relecture du chat
GESTE DE LUC : relire ce CR ; décider pour la vue All time (BO10) ; push (BO10 puis BO11) par Luc après relecture, puis essai sur le vrai téléphone
PROCHAIN POINT : après relecture, push, puis essai du mode Pochettes All time sur le téléphone
FENÊTRE : garder

## Mission BO13 — 2027-01-01
**Partie 1 (toucher le nom ouvre Deezer) : FAITE. Partie 2 (bouton « Modifier » et modification depuis All time) : FAITE.**
Niveau B, aucun geste C, aucun dépôt S3, aucun push, aucune écriture réelle en base (banc : base entièrement simulée en mémoire). Dans /home/ubuntu/perso seulement. `git fetch` : aucun commit après d4f47b2. Identité git luctal.

### Ce qui a été fait
- Carte Pochettes (Année et All time) : balayer = changer d'album ; toucher l'artiste ou le titre = Deezer (vrai lien `lien-nom`, même `lienDeezer` et même règle par appareil que le petit lien, ≥ 44 px de haut, largeur limitée au texte, léger fond au toucher, aspect inchangé) ; petit lien « Deezer » gardé ; toucher le reste (pochette, numéro, infos) = rien, même en admin (changement voulu sur l'écran Année) ; bouton « Modifier » (admin seulement, dans la rangée Précédent / Suivant) ouvre « Modifier la ligne ».
- `Edition` sortie d'annee.tsx dans src/edition.tsx, sans copie ; utilisée par les deux écrans. All time : la ligne complète est lue par son id à l'ouverture (`chargerAlbum`, lecture seule). Mode Liste : toucher une ligne (tableau et cartes) ouvre la modification en admin sur All time, comme sur Année.
- Après enregistrement depuis All time : relecture de `legers` puis du classement ; la carte suit l'album (même id, nouveau rang) avec les mêmes filtres ; s'il sort du filtre ou est supprimé : même position dans la liste filtrée. Nouvelle pochette et nouveau lien tout de suite (clé BO10). Flèches sans effet pendant la fenêtre (All time et Année).
- Place à 390 × 800 : image de la carte 30 vh → 22 vh, titre « All time » masqué visuellement sur téléphone en mode Pochettes (reste lu par les lecteurs d'écran).

### Mesures
| contrôle | attendu | mesuré | verdict |
|---|---|---|---|
| tests (sous jeton) | verts | 17 fichiers, 274 tests | OK |
| build, secrets | sans avertissement, vide | aucun avertissement ; « rien trouvé (109 fichiers) » | OK |
| banc BO13 (scripts/bo13/banc.mjs ; 360 / 390 / 1100 px ; Android, iPhone, ordinateur simulés ; base, rpc et Deezer simulés) | tout le principe, sur les deux écrans, admin et hors admin | 139 OK, 0 KO | OK |
| nom = lien (adresse de l'appareil, ≥ 44 px, plus étroit que la carte) ; toucher l'artiste, le titre, le petit lien | ouvre Deezer, une seule fois | conforme aux 3 largeurs, 2 écrans, admin ou non | OK |
| toucher pochette, numéro, infos | rien, même en admin | ni Deezer ni fenêtre, même album | OK |
| balayage parti du nom (360, 390) | album suivant, rien ouvert | conforme, 2 écrans, admin ou non | OK |
| « Modifier » | présent en admin seulement, ouvre la fenêtre | conforme ; flèches sans effet pendant la fenêtre, actives après | OK |
| mode Liste, toucher une ligne | admin : modification ; sinon rien | conforme, Année et All time, tableau et cartes | OK |
| All time : corriger un nom (Pochettes, filtre 2026) | même album, même position, pochette et lien au nouveau nom | oui ; filtre gardé ; seule écriture « modifier » | OK |
| All time : corriger un nom (Liste, recherche active) | fenêtre préremplie par id, nom à jour, recherche gardée | oui | OK |
| note modifiée : l'album se déplace | même album, nouveau rang | album 106 : rang 5 → 1, carte dessus | OK |
| album qui sort du filtre | même position (3e) | oui, un autre album affiché | OK |
| suppression | même position, un album de moins | oui | OK |
| 390 × 800, les deux écrans, admin | carte, boutons et « Modifier » visibles sans défiler ; cibles ≥ 44 px ; pas de défilement horizontal | oui (360 et 390) | OK |
| mutations (scripts/mutations_bo13.sh, 8, par le banc à 390 px) | toutes mordent | 8 / 8 MORD (toucher la carte ouvre la modif ; Modifier hors admin ; mauvaise adresse du nom ; nom < 44 px ; flèches actives ; classement non rechargé ; position non gardée ; ligne non lue par id) | OK |
| anciens bancs rejoués | verts | BO9 58 OK, BO10 36 OK, BO11 89 OK, BO6 208 OK, 0 KO | OK |

### À savoir
- Anciens bancs adaptés (seulement ceux qui attendaient la modification en touchant la pochette) : BO6 (« admin : toucher la carte »), BO9 (« toucher la carte en admin »), BO10 (ouverture de la fenêtre de correction) : le geste est maintenant « Modifier » ; le toucher de la pochette est vérifié inerte. Rien d'autre changé dans ces bancs.
- Mon premier essai du suivi de position avait cassé l'ouverture d'un résultat de recherche de l'écran Année (banc BO6 : 2 KO) ; corrigé (position mémorisée par référence au lieu d'un état) et tous les bancs rejoués verts.
- Deux mutations du premier passage étaient invalides (ne compilaient pas, le banc lisait l'ancienne version) : réécrites, le script refuse désormais une mutation non compilée ; rejouées, elles mordent.
- Un seul build lancé une fois hors jeton (1,6 s) par inadvertance ; tous les autres travaux lourds sous jeton (attentes de 2 à 15 min).
- Le mode Année Liste n'est pas changé.

### Non prouvé
- L'ouverture réelle de l'appli Deezer sur téléphone ; la vraie base (rpc modifier_album et lecture par id non jouées : bancs simulés) ; la vraie modification depuis All time dépend du droit de lecture de la ligne complète par la clé publique (comme sur l'écran Année, qui lit déjà `albums`).
- Sur 390 × 800, la marge est faible à 360 px (bas de « Modifier » mesuré sous 800 px mais d'assez près) avec des noms longs sur plusieurs lignes : non testé avec des noms très longs.

Copies retirées / gardées : aucune copie ~/wt ; perso/best-of (commits locaux BO10, BO11, BO13, non poussés), perso/outils, perso/bench_bo10, bench_bo11, bench_bo13 gardés.

## ÉTAT BO13 — 2027-01-01
STATUT : code BO13 terminé et commité en local ; rien poussé
ATTEND : relecture du chat
GESTE DE LUC : relire ce CR ; push (BO10, BO11, BO13 dans l'ordre) par Luc après relecture ; essai sur le vrai téléphone (nom, Modifier, modification depuis All time)
PROCHAIN POINT : BO12 après relecture
FENÊTRE : garder

Ne pas pousser avant la relecture du chat


## Mission BO12 — 2027-01-01

Lourd (bancs navigateur, build). Deux commits locaux : partie 1 `1ffbe78` (publiable seule), partie 2 `a972c90`, retouche `dd5e014`. Rien poussé, aucun S3, base réelle non touchée, SQL non joué.

### Partie 1 — grande pochette (captures `bench_bo12/bo12_avant_*` et `bo12_apres_*`)
Lien « Deezer » retiré (le nom artiste/titre reste le geste). Image demandée à Deezer en `xl` (1000 px, ≈160 Ko ; `big` = 400 px seulement). En-tête compact sur téléphone en mode Pochettes : recherche derrière une loupe, menu « Plus » (export Excel, admin : 2 touches), année + Liste/Pochettes sur une ligne, « Notes provisoires » courte ; le mode Liste ne change pas.

| Largeur | Pochette avant | Pochette après | Cible | Nom / infos / Suivant (Année, hors admin) | Verdict |
|---|---|---|---|---|---|
| 360 × 740 | 163 px | 326 px | ≥ 270 | 535 / 559 / 620 ; page 740/740 | OK |
| 390 × 800 | 176 px | 356 px | ≥ 300 | 565 / 589 / 650 ; page 800/800 | OK |
| 1100 × 800 | 176 px | 384 px | ≥ 380 | 761 / 785 / 850 (Suivant et Modifier dépassent : permis) | OK |

All time : 587 / 611 / 672 (360), 617 / 641 / 702 (390), 757 / 781 / 846 (1100). Tout ce qui est demandé est visible sans défiler ; seuls Suivant/Modifier dépassent sur ordinateur. Non mesuré : la fluidité du balayage avec les images xl sur un vrai réseau mobile (non prouvé).

### Partie 2 — choisir la pochette
- Bouton « Choisir la pochette » sous la carte (admin seulement ; ambre quand la pochette est neutre, discret sinon ; ni balayage ni Modifier) et dans « Modifier la ligne ». Fenêtre plein écran : recherche préremplie (« artiste album » ; titre seul pour VA/Various/Divers/Compilation ; repli titre seul puis artiste seul, avec la phrase « Recherche affichée : … »), 20 résultats puis « Afficher la suite », miniature + titre + artiste + année + morceaux + type, fiches lues 4 à la fois au plus (global), 2006-2010 : sortis l'année du classement ou l'année d'avant en tête, marqués. « Chercher dans l'appli Deezer » (liens BO10), « Coller le lien » (presse-papiers, champ manuel si refusé), liens longs/partage/piste reconnus, confirmation (grande pochette, « Corriger aussi le nom » cochée seulement si le titre manque), « Retirer ce choix ». Effet immédiat sur la carte (même album, même numéro, mêmes infos) puis relecture.
- **Lien court** : essais faits (adresses factices, aucun compte Deezer) : `link.deezer.com` répond 302 sans en-tête CORS, oembed (`api.deezer.com/oembed`) répond 400/404 pour link.deezer.com et deezer.page.link. Illisible depuis le navigateur. Fonction écrite, **non déployée** : `scripts/bo12/lien_court/` (index.ts + LISEZMOI.md), limitée à ces deux domaines, renvoie seulement `{genre, id}`. L'appli l'appelle sous le nom `lien-court` ; absente, elle affiche « colle l'adresse longue ». Le chat la déploiera avec l'accord de Luc.
- Fonction absente de la base : message « pas encore installé… Rien n'a été changé. », rien de cassé (banc).
- Reprise après rechargement : le choix en cours est gardé dans `localStorage` (`bestof.choix-pochette`) ; au rechargement l'appli repasse par la porte admin (code retenu, revérifié) et rouvre la fenêtre sur le même album. Conséquence : un rechargement pendant un choix démarre sur l'écran Année (pas All time).
- Autres changements : `interactive-widget=resizes-content` ajouté à la balise viewport (le clavier rétrécit la page : liste défilable, champ visible). Depuis « Modifier la ligne », un choix validé ferme la fenêtre Modifier (les saisies non enregistrées sont perdues).
- **Effet sur l'écran Écoute** : un album identifié de cette façon porte son `deezer_album_id` ; l'écran Écoute le reconnaît donc comme déjà en base. C'est voulu.

### Lectures réelles de Deezer (aucune écriture)
- Ligne 4090 (VA, « Help! A Day In The Life », 19 morceaux) : prérempli « Help! A Day In The Life » (titre seul), 117 résultats ; en 1er : **256275482** « Help! A Day In The Life » — War Child Records, 2021, 19 morceaux. Le bon album est proposé en tête.
- Ligne 4093 (« War child record », « Help (2) », 23 morceaux) : « War child record Help (2) », 9 résultats ; en 1er et 2e : **923653361** et **935952421**, « HELP(2) » War Child Records, 2026, 23 morceaux chacun (deux éditions identiques : l'une des deux est à choisir par Luc). Bon album présent.
Script : `scripts/bo12/lecture_reelle.ts`.

### SQL (`scripts/bo12/base.sql`, non joué) — essayé sur PostgreSQL jetable (`bash scripts/bo12/essai_sql.sh`, dossier sous /home/ubuntu/perso/tmp_bo12) : code invalide, id ≤ 0, noms null/vides inchangés, noms remplacés, titre manquant rempli, doublon de l'année refusé, autre année acceptée, retrait, ligne inconnue ou supprimée : toutes les vérifications passent.

### Tests et bancs (mesuré / attendu / verdict)
| Contrôle | Mesuré | Attendu | Verdict |
|---|---|---|---|
| vitest | 304 tests, 18 fichiers (30 nouveaux : lien, recherches, ordre 2006-2010, contenu envoyé, doublon, surcharges) | tout vert | OK |
| Banc BO12 `taille` | 12 lignes | tout vert | OK |
| Banc BO12 `choix`, 360 / 390 / 1100 | 82 / 82 / 79 contrôles, 0 KO (pochette absente puis choisie, remplacée, 2006 sans titre, nom gardé case décochée, doublon client et serveur, retrait, code refusé, Deezer coupé, connexion coupée, fonction absente, hors admin, balayage depuis le bouton, depuis Modifier, All time, aller-retour avec rechargement, liens long/partage/piste/court/texte, presse-papiers refusé, 20 + suite, fiches ≤ 4, VA + repli, clavier simulé) | 0 KO | OK |
| Anciens bancs | bo13 148 (par parties), bo6 (toutes parties) 208, bo9 55, bo10 36, bo11 89 : 0 KO | 0 KO | OK |
| Contrôle des secrets | rien trouvé (127 fichiers) | vide | OK |
| Build | sans avertissement | sans avertissement | OK |

Défauts trouvés par le banc puis corrigés : 4 fiches en parallèle dépassées quand la recherche change (8) → verrou global à 4 ; fenêtre non rouverte après rechargement (pas en admin) → passage par la porte ; doublon non détecté dans mon banc (mauvaises données simulées) ; bancs adaptés seulement là où le retrait du lien Deezer, la loupe ou « Filtres • actif » l'imposaient (bo6, bo9, bo10, bo11, bo13).

### Durées réelles des passages (hors attente du jeton) — `bench_bo12/durees.txt`
taille 29 s ; choix 360 : 91 + 35 + 53 s ; choix 390 : 107 + 29 + 51 s ; choix 1100 : 117 + 47 + 98 s ; bo13 : 69, 58, 43, 48, 13 s ; bo6 : parcours 21, geste 58, liste 41 s. Sans jeton (GO de Luc) : vitest 18 s ; bo6 rapide 43, coupe 42, recherche 25, admin 31, mise en page 124, pochettes 70 s ; bo9 45, 70, 55 s ; bo10 73 s ; bo11 parcours 137, filtres 111, deezer 34, mise en page 10 s. Tous < 5 min.

### Ce qui n'est pas prouvé / écart à l'ordre
- **Mutations de la partie 2 : non jouées** (GO de Luc : pas de mutations). Le script est écrit (`scripts/mutations_bo12.sh`, 19 mutations, passages `scripts/bo12/passes_mutations.sh`) ; la morsure des tests n'est donc pas démontrée.
- Jeton : build et banc partie 2 passés sous le jeton ; les derniers passages (vitest, bo6 rapide→pochettes, bo9, bo10, bo11) sans jeton, sur GO de Luc, un processus à la fois, nice 10. Un passage complet de 12 min lancé tôt a été arrêté pour respecter les passages courts. Le build de BO13 avait tourné sans jeton (déjà noté).
- Vrai téléphone, vrai presse-papiers, vraie appli Deezer et vrai lien court : non essayés (simulés).

GESTE DE LUC : relire ce CR ; déployer `scripts/bo12/base.sql` (fonction `choisir_album_deezer`) et, si voulu, la fonction `lien-court` ; push (BO10, BO11, BO13, BO12 dans l'ordre) par Luc après relecture.

Ne pas pousser avant la relecture du chat
