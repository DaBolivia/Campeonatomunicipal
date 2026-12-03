begin;
create table public.teams (
 id uuid primary key default gen_random_uuid(), name text not null check(trim(name)<>''), series text not null check(series in ('A','B')), image text not null default '', unique(series,name)
);
create table public.players (
 id uuid primary key default gen_random_uuid(), team_id uuid not null references public.teams, name text not null check(trim(name)<>''), position text not null, shirt int not null check(shirt between 1 and 99), image text not null default '', unique(team_id,shirt)
);
create table public.matches (
 id uuid primary key default gen_random_uuid(), home_id uuid not null references public.teams, away_id uuid not null references public.teams,
 round int not null check(round>0), kickoff timestamptz not null, venue text not null check(trim(venue)<>''),
 status text not null check(status in ('Agendado','Ao Vivo','Encerrado')), home_score int not null check(home_score>=0), away_score int not null check(away_score>=0),
 version int not null default 1, check(home_id<>away_id)
);
create table public.events (
 id uuid primary key default gen_random_uuid(), match_id uuid not null references public.matches on delete cascade, player_id uuid not null references public.players,
 kind text not null check(kind in ('Gol','Assistência','Cartão Amarelo','Cartão Vermelho','Falta')), minute int not null check(minute between 0 and 150)
);
create index on public.events(match_id);
create index on public.events(player_id);
create index on public.matches(kickoff);
create table public.banners (
 id uuid primary key default gen_random_uuid(), name text not null, tier text not null check(tier in ('Master','Intermediário','Apoio')), image text not null, url text not null check(url ~* '^https?://'), active boolean not null default true
);
create table public.notices (
 id uuid primary key default gen_random_uuid(), title text not null, body text not null, url text not null default ''
);
-- Organizer permission is assigned exclusively via trusted Auth administration.
create function public.is_organizer() returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(auth.jwt()->'app_metadata'->>'role' = 'organizer',false)
$$;
do $$
declare t text;
begin
 foreach t in array array['teams','players','matches','events','banners','notices'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to anon,authenticated',t);
 execute format('create policy public_read on public.%I for select to anon,authenticated using (%s)',t,case when t='banners' then 'active or public.is_organizer()' else 'true' end);
 if t not in ('matches','events') then
 execute format('grant insert,update,delete on public.%I to authenticated',t);
 execute format('create policy organizer_write on public.%I for all to authenticated using (public.is_organizer()) with check(public.is_organizer())',t);
 end if;
 end loop;
end $$;
-- Preserve historical roster/series membership when editing a club or player.
create function public.protect_membership() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_table_name='teams' then
  if new.series<>old.series and exists(select 1 from matches where old.id in(home_id,away_id)) then raise exception 'Clube com partidas registradas não pode trocar de série'; end if;
 else
  if new.team_id<>old.team_id and exists(select 1 from events where player_id=old.id) then raise exception 'Atleta com eventos registrados não pode trocar de clube'; end if;
 end if;
 return new;
end $$;
create trigger team_membership before update on public.teams for each row execute function public.protect_membership();
create trigger player_membership before update on public.players for each row execute function public.protect_membership();

-- Atomic score sheet replacement, with optimistic locking and idempotent event totals.
create function public.save_sheet(game jsonb, plays jsonb, expected_version int) returns void
language plpgsql security definer set search_path='' as $$
declare m public.matches; old_version int; hseries text; aseries text;
begin
 if not public.is_organizer() then raise exception 'Acesso restrito'; end if;
 m:=jsonb_populate_record(null::public.matches,game);
 perform 1 from public.teams where id in(m.home_id,m.away_id) order by id for update;
 select series into hseries from public.teams where id=m.home_id;
 select series into aseries from public.teams where id=m.away_id;
 if hseries is distinct from aseries then raise exception 'Clubes de séries diferentes'; end if;
 select version into old_version from public.matches where id=m.id for update;
 if coalesce(old_version,0) is distinct from expected_version then raise exception 'Partida alterada. Reabra a súmula.'; end if;
 if m.status='Agendado' and (jsonb_array_length(plays)>0 or m.home_score+m.away_score<>0) then raise exception 'Partida agendada deve estar zerada'; end if;
 perform 1 from public.players where id in(select (x->>'player_id')::uuid from jsonb_array_elements(plays) x) order by id for update;
 if exists(select 1 from jsonb_array_elements(plays) x left join public.players p on p.id=(x->>'player_id')::uuid where p.id is null or p.team_id not in (m.home_id,m.away_id)) then raise exception 'Atleta fora da partida'; end if;
 if old_version is null then
 insert into public.matches values(m.id,m.home_id,m.away_id,m.round,m.kickoff,m.venue,m.status,m.home_score,m.away_score,1);
 else
 update public.matches set home_id=m.home_id,away_id=m.away_id,round=m.round,kickoff=m.kickoff,venue=m.venue,status=m.status,home_score=m.home_score,away_score=m.away_score,version=old_version+1 where id=m.id;
 end if;
 delete from public.events where match_id=m.id;
 insert into public.events(match_id,player_id,kind,minute) select m.id,(x->>'player_id')::uuid,x->>'kind',(x->>'minute')::int from jsonb_array_elements(plays) x;
end $$;
revoke all on function public.save_sheet(jsonb,jsonb,int) from public,anon;
grant execute on function public.save_sheet(jsonb,jsonb,int) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('league-media','league-media',true,3145728,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy league_media_insert on storage.objects for insert to authenticated with check(bucket_id='league-media' and public.is_organizer());
create function public.league_data() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'teams',coalesce((select jsonb_agg(t order by name) from public.teams t),'[]'),
 'players',coalesce((select jsonb_agg(t order by name) from public.players t),'[]'),
 'matches',coalesce((select jsonb_agg(t order by kickoff) from public.matches t),'[]'),
 'events',coalesce((select jsonb_agg(t order by minute) from public.events t),'[]'),
 'banners',coalesce((select jsonb_agg(t order by name desc) from public.banners t),'[]'),
 'notices',coalesce((select jsonb_agg(t order by title) from public.notices t),'[]'))
$$;
grant execute on function public.league_data() to anon,authenticated;
commit;
