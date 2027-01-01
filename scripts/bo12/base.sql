-- BO12 : choisir l'album Deezer d'une ligne à la main (mode admin). NON JOUÉ sur la base réelle : à jouer par le chat, avec l'accord de Luc.
-- Essayé sur un PostgreSQL local jetable : bash scripts/bo12/essai_sql.sh
--   p_deezer_album_id null : retire le choix (retour à la recherche automatique).
--   p_artiste / p_album null ou vides : noms inchangés.
-- L'unicité (annee, deezer_album_id) posée par BO8 refuse un album Deezer déjà pris par une autre ligne de la même année.
create or replace function public.choisir_album_deezer(p_code text, p_id bigint, p_deezer_album_id bigint, p_artiste text default null, p_album text default null)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not public.verifier_code(p_code) then raise exception 'code invalide'; end if;
  if p_deezer_album_id is not null and p_deezer_album_id <= 0 then raise exception 'identifiant invalide'; end if;
  update public.albums set
    deezer_album_id = p_deezer_album_id,
    artiste = coalesce(nullif(trim(p_artiste), ''), artiste),
    album = coalesce(nullif(trim(p_album), ''), album)
  where id = p_id and supprime_le is null;
  if not found then raise exception 'album introuvable'; end if;
end $$;
