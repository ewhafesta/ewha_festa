-- Upgrade the shared campus comic game. Retain the existing total and permissions.
-- 13 stages, 129000 total accepted clicks. Stop at ALL CLEAR; do not reset prior clicks.
begin;
create or replace function public.festival_game_tick(p_session uuid, p_hit boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare ts timestamptz := clock_timestamp(); eligible boolean := false; accepted boolean := false; total bigint; active_count bigint;
begin
 if p_session is null then raise exception 'Session required'; end if;
 insert into public.festival_game_sessions(session_id,seen_at) values(p_session,ts)
 on conflict(session_id) do update set seen_at=excluded.seen_at;
 if p_hit then
  update public.festival_game_sessions set last_hit_at=ts where session_id=p_session and last_hit_at <= ts - interval '120 milliseconds';
  eligible := found;
  if eligible then
   update public.festival_game_state set hits=hits+1 where id=1 and hits<129000 returning hits into total;
   accepted := found;
  end if;
 end if;
 if total is null then select hits into total from public.festival_game_state where id=1; end if;
 if not p_hit then delete from public.festival_game_sessions where seen_at < ts - interval '10 minutes' and session_id<>p_session; end if;
 select count(*) into active_count from public.festival_game_sessions where seen_at > ts - interval '45 seconds';
 return jsonb_build_object('hits',total,'active',active_count,'accepted',accepted,'goal',129000,'cleared',total>=129000);
end $$;
revoke all on function public.festival_game_tick(uuid,boolean) from public;
grant execute on function public.festival_game_tick(uuid,boolean) to anon, authenticated;
commit;
