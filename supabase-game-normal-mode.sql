-- OPTIONAL: run only when the user requests the real game after testing.
-- Reset test hits and restore normal building-specific campaign targets.
begin;
update public.festival_game_campaign set version=version+1,test_mode=false where id=1;
update public.festival_game_building_state set hits=0,goal=normal_goal;
commit;
