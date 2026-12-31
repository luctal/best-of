begin;

create or replace function public.recalculer_annee(p_code text, p_annee integer)
returns numeric language plpgsql security definer set search_path to '' as $$
declare v_reel numeric; v_prec numeric; v_suiv numeric; v_ref numeric;
begin
  if not public.verifier_code(p_code) then raise exception 'code invalide'; end if;

  select ceil(max(score) * 100) / 100 into v_reel from public.albums
   where annee = p_annee and supprime_le is null
     and format_source in ('2022', '2023-2026', 'appli') and score > 0;

  if v_reel is null then
    delete from public.annees where annee = p_annee and p_annee >= 2027;
  else
    insert into public.annees (annee, meilleur_score) values (p_annee, v_reel)
    on conflict (annee) do update set meilleur_score = excluded.meilleur_score;

    select meilleur_score into v_prec from public.annees where annee = p_annee - 1;
    v_ref := case when p_annee >= 2027 then greatest(v_reel, coalesce(v_prec, 0)) else v_reel end;
    update public.albums set note = score * 20 / v_ref
     where annee = p_annee and supprime_le is null
       and format_source in ('2022', '2023-2026', 'appli') and score is not null;
  end if;

  -- L'année suivante dépend de celle-ci (à partir de 2027).
  if p_annee + 1 >= 2027 then
    select meilleur_score into v_suiv from public.annees where annee = p_annee + 1;
    if v_suiv is not null then
      update public.albums set note = score * 20 / greatest(v_suiv, coalesce(v_reel, 0))
       where annee = p_annee + 1 and supprime_le is null
         and format_source in ('2022', '2023-2026', 'appli') and score is not null;
    end if;
  end if;
  return v_reel;
end $$;

drop index public.albums_deezer_unique;
create unique index albums_deezer_unique on public.albums (annee, deezer_album_id) where deezer_album_id is not null;

create or replace function public.ajouter_album(p_code text, p_annee integer, p_artiste text, p_album text, p_deezer_album_id bigint, p_coeurs integer, p_morceaux integer, p_score numeric, p_note numeric, p_date_ecoute date, p_a_verifier boolean default false)
returns bigint language plpgsql security definer set search_path to '' as $$
declare v_id bigint;
begin
  if not public.verifier_code(p_code) then raise exception 'code invalide'; end if;
  if p_deezer_album_id is not null then
    select id into v_id from public.albums where deezer_album_id = p_deezer_album_id and annee = p_annee;
  end if;
  if v_id is not null then
    update public.albums set artiste = p_artiste, album = p_album, coeurs = p_coeurs,
      morceaux = p_morceaux, score = p_score, note = p_note, date_ecoute = p_date_ecoute,
      a_verifier = p_a_verifier, supprime_le = null
    where id = v_id;
    return v_id;
  end if;
  insert into public.albums (annee, artiste, album, deezer_album_id, coeurs, morceaux, score, note, date_ecoute, a_verifier)
  values (p_annee, p_artiste, p_album, p_deezer_album_id, p_coeurs, p_morceaux, p_score, p_note, p_date_ecoute, p_a_verifier)
  returning id into v_id;
  return v_id;
end $$;

commit;
