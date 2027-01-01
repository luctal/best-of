-- BO12 : essai de scripts/bo12/base.sql sur un PostgreSQL LOCAL jetable (jamais la base réelle). Schéma maquette (colonnes utiles, verifier_code, unicité par année de BO8).
create table public.albums (id bigserial primary key, annee integer not null, artiste text not null, album text, deezer_album_id bigint, coeurs integer, morceaux integer,
  score numeric, note numeric, date_ecoute date, supprime_le timestamptz);
create unique index albums_deezer_unique on public.albums (annee, deezer_album_id) where deezer_album_id is not null;
create function public.verifier_code(p text) returns boolean language sql as $$ select p = 'ok' $$;
insert into public.albums (id, annee, artiste, album, deezer_album_id, coeurs, morceaux, score, note, date_ecoute) values
  (4090, 2026, 'VA', 'Help! A Day In The Life', null, 5, 19, 1.2, 14.1, '2026-03-01'),
  (4093, 2026, 'War child record', 'Help (2)', null, 3, 23, 0.9, 10.2, '2026-03-02'),
  (5001, 2006, 'Beirut', null, null, 2, 12, 0.5, 7.0, '2006-05-05'),
  (5002, 2025, 'Autre', 'Autre album', 777, 2, 12, 0.5, 7.0, '2025-05-05'),
  (5003, 2026, 'Supprimé', 'Supprimé', null, 1, 1, 0.1, 1.0, null);
update public.albums set supprime_le = now() where id = 5003;

\i scripts/bo12/base.sql

\echo == une seule fonction, sans surcharge ==
do $$ begin
  assert (select count(*) from pg_proc where proname = 'choisir_album_deezer' and pronamespace = 'public'::regnamespace) = 1, 'surcharge créée';
  assert (select prosecdef from pg_proc where proname = 'choisir_album_deezer') , 'pas security definer';
end $$;

\echo == code invalide : refusé, rien écrit ==
do $$ begin
  begin perform public.choisir_album_deezer('non', 4090, 111, 'X', 'Y'); assert false, 'code invalide accepté'; exception when raise_exception then assert sqlerrm = 'code invalide', sqlerrm; end;
  assert (select deezer_album_id from public.albums where id = 4090) is null, 'écrit malgré le refus';
  assert (select artiste from public.albums where id = 4090) = 'VA', 'nom changé malgré le refus';
end $$;

\echo == identifiant <= 0 refusé ==
do $$ begin
  begin perform public.choisir_album_deezer('ok', 4090, 0); assert false, '0 accepté'; exception when raise_exception then assert sqlerrm = 'identifiant invalide', sqlerrm; end;
  begin perform public.choisir_album_deezer('ok', 4090, -5); assert false, '-5 accepté'; exception when raise_exception then assert sqlerrm = 'identifiant invalide', sqlerrm; end;
  assert (select deezer_album_id from public.albums where id = 4090) is null, 'écrit malgré le refus';
end $$;

\echo == noms null : seul l identifiant change, tout le reste intact ==
do $$ begin
  perform public.choisir_album_deezer('ok', 4090, 1111);
  assert (select deezer_album_id from public.albums where id = 4090) = 1111, 'id';
  assert (select artiste from public.albums where id = 4090) = 'VA', 'artiste inchangé';
  assert (select album from public.albums where id = 4090) = 'Help! A Day In The Life', 'album inchangé';
  assert (select (coeurs, morceaux, score, note, date_ecoute, annee) from public.albums where id = 4090) = row(5, 19, 1.2, 14.1, '2026-03-01'::date, 2026), 'autres colonnes changées';
end $$;

\echo == noms vides ou espaces : inchangés ==
do $$ begin
  perform public.choisir_album_deezer('ok', 4090, 1111, '   ', '');
  assert (select artiste from public.albums where id = 4090) = 'VA' and (select album from public.albums where id = 4090) = 'Help! A Day In The Life', 'noms vides ont écrasé';
end $$;

\echo == noms donnés : remplacés, sans espaces autour ==
do $$ begin
  perform public.choisir_album_deezer('ok', 4090, 1111, ' Various Artists ', ' Help! A Day In The Life (Deluxe) ');
  assert (select artiste from public.albums where id = 4090) = 'Various Artists', 'artiste';
  assert (select album from public.albums where id = 4090) = 'Help! A Day In The Life (Deluxe)', 'album';
end $$;

\echo == titre manquant (2006) : le titre se remplit ==
do $$ begin
  perform public.choisir_album_deezer('ok', 5001, 2222, 'Beirut', 'Gulag Orkestar');
  assert (select album from public.albums where id = 5001) = 'Gulag Orkestar', 'titre rempli';
  assert (select deezer_album_id from public.albums where id = 5001) = 2222, 'id';
end $$;

\echo == même album Deezer, même année, autre ligne : refusé par l unicité, rien changé ==
do $$ begin
  begin perform public.choisir_album_deezer('ok', 4093, 1111, 'Z', 'Z'); assert false, 'doublon accepté'; exception when unique_violation then null; end;
  assert (select deezer_album_id from public.albums where id = 4093) is null, 'écrit malgré le doublon';
  assert (select artiste from public.albums where id = 4093) = 'War child record', 'nom changé malgré le doublon';
end $$;

\echo == même album Deezer dans une autre année : accepté ==
do $$ begin
  perform public.choisir_album_deezer('ok', 5001, 777);
  assert (select deezer_album_id from public.albums where id = 5001) = 777, 'autre année refusée à tort';
end $$;

\echo == retirer le choix : null, noms inchangés ==
do $$ begin
  perform public.choisir_album_deezer('ok', 4090, null);
  assert (select deezer_album_id from public.albums where id = 4090) is null, 'pas retiré';
  assert (select artiste from public.albums where id = 4090) = 'Various Artists', 'nom touché par le retrait';
end $$;

\echo == ligne inconnue ou supprimée : album introuvable, rien écrit ==
do $$ begin
  begin perform public.choisir_album_deezer('ok', 999999, 5); assert false, 'inconnue acceptée'; exception when raise_exception then assert sqlerrm = 'album introuvable', sqlerrm; end;
  begin perform public.choisir_album_deezer('ok', 5003, 5); assert false, 'supprimée acceptée'; exception when raise_exception then assert sqlerrm = 'album introuvable', sqlerrm; end;
  assert (select deezer_album_id from public.albums where id = 5003) is null, 'supprimée modifiée';
end $$;

\echo == les lignes non visées ne bougent pas ==
do $$ begin
  assert (select deezer_album_id from public.albums where id = 5002) = 777 and (select artiste from public.albums where id = 5002) = 'Autre', 'ligne voisine touchée';
  assert (select deezer_album_id from public.albums where id = 4093) is null, 'ligne voisine touchée (4093)';
end $$;
\echo OK : toutes les vérifications passent
