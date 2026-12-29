-- EWHA FESTA: Independent shared building goals, selectable stages.
-- The user requested a RESET to zero for a 10-click public test. Running this file resets every building.
begin;
create table if not exists public.festival_game_building_state (
 building_id smallint primary key check(building_id between 1 and 14),
 hits bigint not null default 0 check(hits>=0),
 goal bigint not null check(goal>0 and hits<=goal),
 normal_goal bigint not null check(normal_goal>0)
);
create table if not exists public.festival_game_campaign (
 id smallint primary key check(id=1),
 version bigint not null default 1 check(version>0),
 test_mode boolean not null default true
);
alter table public.festival_game_building_state enable row level security;
alter table public.festival_game_campaign enable row level security;
revoke all on public.festival_game_building_state, public.festival_game_campaign from public, anon, authenticated;
insert into public.festival_game_building_state (building_id,hits,goal,normal_goal) values
 (1,0,10,10000),(2,0,10,15000),(3,0,10,8500),(4,0,10,11000),(5,0,10,8000),
 (6,0,10,11000),(7,0,10,12000),(8,0,10,10500),(9,0,10,8500),(10,0,10,12000),
 (11,0,10,7500),(12,0,10,8500),(13,0,10,6500),(14,0,10,12000)
 on conflict (building_id) do update set hits=0,goal=excluded.goal,normal_goal=excluded.normal_goal;
insert into public.festival_game_campaign(id,version,test_mode) values(1,1,true)
 on conflict(id) do update set version=public.festival_game_campaign.version+1,test_mode=true;
-- Reset requested obsolete aggregate. Old cached clients are read-only below.
update public.festival_game_state set hits=0 where id=1;

create or replace function public.festival_game_building_tick(p_session uuid,p_building integer default null,p_hit boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ts timestamptz:=clock_timestamp(); eligible boolean:=false; accepted boolean:=false; active_count bigint; snapshot jsonb; cfg public.festival_game_campaign%rowtype;
begin
 if p_session is null then raise exception 'Session required'; end if;
 if p_hit and (p_building is null or p_building<1 or p_building>14) then raise exception 'Invalid building'; end if;
 -- Share-lock the campaign so administrative resets and live clicks cannot interleave.
 select * into cfg from public.festival_game_campaign where id=1 for share;
 insert into public.festival_game_sessions(session_id,seen_at) values(p_session,ts)
 on conflict(session_id) do update set seen_at=excluded.seen_at;
 if p_hit then
  update public.festival_game_sessions set last_hit_at=ts where session_id=p_session and last_hit_at<=ts-interval '120 milliseconds';
  eligible:=found;
  if eligible then
   update public.festival_game_building_state set hits=hits+1 where building_id=p_building and hits<goal;
   accepted:=found;
  end if;
 end if;
 if not p_hit then delete from public.festival_game_sessions where seen_at<ts-interval '10 minutes' and session_id<>p_session; end if;
 select count(*) into active_count from public.festival_game_sessions where seen_at>ts-interval '45 seconds';
 select jsonb_agg(jsonb_build_object('id',building_id,'hits',hits,'goal',goal) order by building_id) into snapshot from public.festival_game_building_state;
 return jsonb_build_object('buildings',snapshot,'active',active_count,'accepted',accepted,'version',cfg.version,'test_mode',cfg.test_mode);
end $$;
revoke all on function public.festival_game_building_tick(uuid,integer,boolean) from public;
grant execute on function public.festival_game_building_tick(uuid,integer,boolean) to anon,authenticated;
-- Keep legacy readers functional while preventing outdated cached pages from recording hits into
-- the obsolete aggregate or the wrong building.
create or replace function public.festival_game_tick(p_session uuid,p_hit boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; total bigint; total_goal bigint;
begin
 result:=public.festival_game_building_tick(p_session,null,false);
 select coalesce(sum(hits),0),coalesce(sum(goal),0) into total,total_goal from public.festival_game_building_state;
 return jsonb_build_object('hits',total,'active',result->'active','accepted',false,'goal',total_goal,'cleared',total>=total_goal);
end $$;
revoke all on function public.festival_game_tick(uuid,boolean) from public;
grant execute on function public.festival_game_tick(uuid,boolean) to anon,authenticated;
commit;
