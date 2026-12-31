-- BO7 : contrôles en LECTURE SEULE autour du premier album de 2027 (base best-of). Rien ici n'écrit, ne change le schéma ni ne calcule de note.
-- Non exécuté pendant la mission : l'ordre de mission ne décrivait pas ce fichier ; son contenu est un choix de la session (à relire).
-- recalculer_annee(annee), fonction de la base appelée par l'appli après chaque enregistrement, n'est PAS appelée ici.

-- 1. Années présentes et nombre d'albums : 2027 apparaît dès le premier album enregistré avec cette année.
select annee, count(*) as albums from albums group by annee order by annee desc;

-- 2. Meilleur score par année (sert à l'aperçu de la note de l'écran Écoute) : une année sans ligne n'a pas de meilleur score.
select annee, meilleur_score from annees order by annee desc;

-- 3. Avant tout enregistrement de 2027 : aucun album de 2027 ne doit exister, et aucune année sans album ne doit avoir de meilleur score orphelin.
select a.annee as annee_sans_album from annees a where not exists (select 1 from albums b where b.annee = a.annee);

-- 4. Identifiants Deezer en double entre années (ajouter_album écrase la ligne de même identifiant, même d'une autre année : risque noté en BO6).
select deezer_album_id, count(*) as lignes, array_agg(annee order by annee) as annees
from albums where deezer_album_id is not null
group by deezer_album_id having count(*) > 1;
