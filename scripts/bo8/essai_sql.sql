-- BO8 : essai de scripts/bo8/base.sql sur un PostgreSQL LOCAL jetable (jamais la base réelle). Schéma reconstitué à partir de l'ordre de mission :
-- les colonnes, la fonction verifier_code et les anciennes fonctions sont des maquettes ; la vraie base n'a pas pu être lue (rien ne l'expose en lecture publique).
create table public.albums (id bigserial primary key, annee integer not null, artiste text not null, album text, deezer_album_id bigint, coeurs integer, morceaux integer,
  score numeric, note numeric, date_ecoute date, a_verifier boolean not null default false, supprime_le timestamptz, format_source text not null default 'appli');
create table public.annees (annee integer primary key, meilleur_score numeric);
create unique index albums_deezer_unique on public.albums (deezer_album_id) where deezer_album_id is not null;
create function public.verifier_code(p text) returns boolean language sql as $$ select p = 'ok' $$;
-- anciennes versions (maquettes) : même signature que la nouvelle ajouter_album
create function public.ajouter_album(p_code text, p_annee integer, p_artiste text, p_album text, p_deezer_album_id bigint, p_coeurs integer, p_morceaux integer, p_score numeric, p_note numeric, p_date_ecoute date, p_a_verifier boolean default false)
returns bigint language sql as $$ select 0::bigint $$;
create function public.recalculer_annee(p_code text, p_annee integer) returns numeric language sql as $$ select 0::numeric $$;
-- données de 2026 : meilleur score réel 1,6954 -> 1,70
insert into public.albums (annee, artiste, album, deezer_album_id, score, note) values
  (2026, 'A', 'a', 1, 1.6954, null), (2026, 'B', 'b', 2, 0.8, null), (2026, 'C', 'c', 3, 1.2, null);
insert into public.annees values (2025, 1.62), (2026, 1.70);

\i scripts/bo8/base.sql

\echo == une seule ajouter_album et une seule recalculer_annee (pas de surcharge) ==
do $$ begin
  assert (select count(*) from pg_proc where proname = 'ajouter_album' and pronamespace = 'public'::regnamespace) = 1, 'ajouter_album : surcharge créée';
  assert (select count(*) from pg_proc where proname = 'recalculer_annee' and pronamespace = 'public'::regnamespace) = 1, 'recalculer_annee : surcharge créée';
end $$;

\echo == code invalide refusé ==
do $$ begin
  begin perform public.recalculer_annee('non', 2026); assert false, 'code invalide accepté'; exception when raise_exception then null; end;
  begin perform public.ajouter_album('non', 2026, 'x', 'y', null, 1, 1, 1, 1, null); assert false, 'code invalide accepté'; exception when raise_exception then null; end;
end $$;

\echo == 2026 : réel 1,70, notes sur 1,70, inchangé dans son principe ==
do $$ declare r numeric; begin
  r := public.recalculer_annee('ok', 2026);
  assert r = 1.70, '2026 réel ' || r;
  assert (select meilleur_score from public.annees where annee = 2026) = 1.70, 'annees 2026';
  assert (select round(note, 4) from public.albums where deezer_album_id = 1) = round(1.6954 * 20 / 1.70, 4), 'note 2026';
end $$;

\echo == 2027 : premier album sous 1,70 : réel 0,96 gardé en table, note sur 1,70 ==
do $$ declare id1 bigint; r numeric; begin
  id1 := public.ajouter_album('ok', 2027, 'N', 'n', 7, 6, 10, 0.9509, 11.19, '2027-01-01');
  r := public.recalculer_annee('ok', 2027);
  assert r = 0.96, '2027 réel ' || r;
  assert (select meilleur_score from public.annees where annee = 2027) = 0.96, 'annees 2027 doit rester le réel';
  assert (select round(note, 2) from public.albums where id = id1) = 11.19, 'note 11,19 : ' || (select note from public.albums where id = id1);
end $$;

\echo == 2027 : un album à 1,7501 : réel 1,76, notes de 2027 recalculées sur 1,76 ==
do $$ declare r numeric; begin
  perform public.ajouter_album('ok', 2027, 'M', 'm', 8, 12, 10, 1.7501, 1, '2027-02-01');
  r := public.recalculer_annee('ok', 2027);
  assert r = 1.76, '2027 réel ' || r;
  assert (select round(note, 4) from public.albums where deezer_album_id = 7 and annee = 2027) = round(0.9509 * 20 / 1.76, 4), 'note recalculée';
end $$;

\echo == 2028 part du réel de 2027 (1,76), pas de 1,70 ; puis 2027 retombe : 2028 suit ==
do $$ declare r numeric; begin
  perform public.ajouter_album('ok', 2028, 'P', 'p', 9, 5, 10, 0.5, 1, '2028-01-01');
  r := public.recalculer_annee('ok', 2028);
  assert r = 0.50, '2028 réel ' || r;
  assert (select meilleur_score from public.annees where annee = 2028) = 0.50, 'annees 2028 réel';
  assert (select round(note, 4) from public.albums where annee = 2028) = round(0.5 * 20 / 1.76, 4), 'note 2028 sur le réel de 2027';
  -- on retire l'album à 1,7501 de 2027 : le réel de 2027 tombe à 0,96 ; 2028 doit être recalculée par le recalcul de 2027
  update public.albums set supprime_le = now() where deezer_album_id = 8;
  r := public.recalculer_annee('ok', 2027);
  assert r = 0.96, '2027 réel après retrait ' || r;
  assert (select round(note, 4) from public.albums where annee = 2028) = round(0.5 * 20 / 0.96, 4), 'note 2028 : référence = max(réel 2028 0,50 ; réel 2027 0,96)';
end $$;

\echo == modification de 2026 : 2027 (qui dépend de 2026) est recalculée ==
do $$ begin
  perform public.ajouter_album('ok', 2026, 'Z', 'z', 11, 20, 10, 1.7501, 1, '2026-12-01');
  perform public.recalculer_annee('ok', 2026);
  assert (select meilleur_score from public.annees where annee = 2026) = 1.76, 'annees 2026';
  assert (select round(note, 4) from public.albums where annee = 2027 and deezer_album_id = 7) = round(0.9509 * 20 / 1.76, 4), 'note 2027 suit le nouveau réel de 2026';
end $$;

\echo == dernier album d une année retiré : retour null, ligne de annees retirée (2027 et après) ==
do $$ declare r numeric; begin
  update public.albums set supprime_le = now() where annee = 2028;
  r := public.recalculer_annee('ok', 2028);
  assert r is null, '2028 devrait renvoyer null : ' || coalesce(r::text, 'null');
  assert not exists (select 1 from public.annees where annee = 2028), 'annees 2028 doit disparaître';
  update public.albums set supprime_le = now() where annee = 2027;
  r := public.recalculer_annee('ok', 2027);
  assert r is null and not exists (select 1 from public.annees where annee = 2027), '2027 vide';
end $$;

\echo == année d avant 2027 sans album : null, ligne annees gardée ==
do $$ declare r numeric; begin
  r := public.recalculer_annee('ok', 2024);
  assert r is null, '2024 : null attendu';
  r := public.recalculer_annee('ok', 2025);
  assert r is null and exists (select 1 from public.annees where annee = 2025), '2025 : la ligne annees d avant 2027 reste';
end $$;

\echo == ajouter_album : même album dans une autre année = nouvelle ligne ; même année = mise à jour, ligne ressuscitée ==
do $$ declare a bigint; b bigint; c bigint; d bigint; begin
  a := public.ajouter_album('ok', 2026, 'Q', 'q', 500, 1, 1, 1, 1, '2026-05-01');
  b := public.ajouter_album('ok', 2027, 'Q', 'q', 500, 2, 2, 2, 2, '2027-01-01');
  assert a <> b, 'une nouvelle ligne attendue pour l autre année';
  assert (select count(*) from public.albums where deezer_album_id = 500) = 2, 'deux lignes';
  assert (select coeurs from public.albums where id = a) = 1, 'l ancienne ligne ne doit pas être écrasée';
  c := public.ajouter_album('ok', 2027, 'Q2', 'q2', 500, 3, 3, 3, 3, '2027-02-01');
  assert c = b and (select count(*) from public.albums where deezer_album_id = 500) = 2, 'même année : même ligne mise à jour';
  assert (select artiste from public.albums where id = b) = 'Q2' and (select coeurs from public.albums where id = a) = 1, 'mise à jour de la bonne ligne';
  update public.albums set supprime_le = now() where id = b;
  d := public.ajouter_album('ok', 2027, 'Q3', 'q3', 500, 4, 4, 4, 4, '2027-03-01');
  assert d = b and (select supprime_le from public.albums where id = b) is null, 'ligne supprimée ressuscitée';
  d := public.ajouter_album('ok', 2026, 'sans id 1', 'x', null, 1, 1, 1, 1, null);
  c := public.ajouter_album('ok', 2026, 'sans id 1', 'x', null, 1, 1, 1, 1, null);
  assert d <> c, 'sans identifiant : toujours une nouvelle ligne (comportement inchangé)';
end $$;

\echo == index unique (annee, deezer_album_id) : un doublon direct est refusé, une autre année passe ==
do $$ begin
  begin
    insert into public.albums (annee, artiste, deezer_album_id) values (2026, 'dup', 500);
    assert false, 'doublon accepté';
  exception when unique_violation then
    assert sqlerrm like '%albums_deezer_unique%', 'nom de l index : ' || sqlerrm;
  end;
  insert into public.albums (annee, artiste, deezer_album_id) values (2030, 'ok', 500);
end $$;

\echo == changement d année par UPDATE (modifier_album) vers une année où l identifiant existe : unique_violation nommant l index ==
do $$ declare a bigint; begin
  select id into a from public.albums where annee = 2030 and deezer_album_id = 500;
  begin update public.albums set annee = 2026 where id = a; assert false, 'changement accepté';
  exception when unique_violation then assert sqlerrm like '%albums_deezer_unique%', 'message : ' || sqlerrm; end;
end $$;
\echo == TOUT EST VERT ==
