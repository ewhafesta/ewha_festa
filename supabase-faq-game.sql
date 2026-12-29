-- EWHA FESTA FAQ and shared building game. Additive migration.
begin;
create table public.festival_faqs (
 id bigint generated always as identity primary key,
 type text not null default '상시', date date, title text not null check (char_length(title) between 1 and 200),
 body text not null default '', link text, link_label text, extra_links jsonb not null default '[]'::jsonb,
 published boolean not null default false, is_pinned boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.festival_faqs enable row level security;
revoke all on public.festival_faqs from public, anon, authenticated;
grant select on public.festival_faqs to anon, authenticated;
grant insert, update, delete on public.festival_faqs to authenticated;
grant usage, select on sequence public.festival_faqs_id_seq to authenticated;
create policy "Published FAQ read" on public.festival_faqs for select to anon, authenticated using (published);
create policy "Festival admins manage FAQ" on public.festival_faqs for all to authenticated
 using ((select public.is_festival_admin())) with check ((select public.is_festival_admin()));
create policy "Published FAQ media read" on storage.objects for select to anon, authenticated using (
 bucket_id = 'notice-media' and exists (
  select 1 from public.festival_faqs f where f.published and f.body like '<!--ewha-rich-text:v1-->%'
   and strpos(f.body, 'data-media-path="' || objects.name || '"') > 0
 ));
create table public.festival_game_state (
 id smallint primary key check (id=1), hits bigint not null default 0 check (hits>=0)
);
insert into public.festival_game_state(id,hits) values (1,0);
create table public.festival_game_sessions (
 session_id uuid primary key, seen_at timestamptz not null, last_hit_at timestamptz not null default '-infinity'
);
create index festival_game_sessions_seen on public.festival_game_sessions(seen_at);
alter table public.festival_game_state enable row level security;
alter table public.festival_game_sessions enable row level security;
revoke all on public.festival_game_state, public.festival_game_sessions from public, anon, authenticated;
create function public.festival_game_tick(p_session uuid, p_hit boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare ts timestamptz := clock_timestamp(); accepted boolean := false; total bigint; active_count bigint;
begin
 if p_session is null then raise exception 'Session required'; end if;
 insert into public.festival_game_sessions(session_id,seen_at) values(p_session,ts)
 on conflict(session_id) do update set seen_at=excluded.seen_at;
 if p_hit then
  update public.festival_game_sessions set last_hit_at=ts where session_id=p_session and last_hit_at <= ts - interval '120 milliseconds';
  accepted := found;
  if accepted then update public.festival_game_state set hits=hits+1 where id=1 returning hits into total; end if;
 end if;
 if total is null then select hits into total from public.festival_game_state where id=1; end if;
 if not p_hit then delete from public.festival_game_sessions where seen_at < ts - interval '10 minutes' and session_id<>p_session; end if;
 select count(*) into active_count from public.festival_game_sessions where seen_at > ts - interval '45 seconds';
 return jsonb_build_object('hits',total,'active',active_count,'accepted',accepted);
end $$;
revoke all on function public.festival_game_tick(uuid,boolean) from public;
grant execute on function public.festival_game_tick(uuid,boolean) to anon, authenticated;
commit;
