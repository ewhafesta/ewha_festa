-- Public festival lounge and editor-curated live board.
begin;
create table if not exists public.festa_lounge_posts (
 id uuid primary key default gen_random_uuid(),
 owner_hash bytea not null,
 nickname text not null check(char_length(btrim(nickname)) between 1 and 20),
 activity text not null check(activity in ('공연 같이 보기','부스 같이 돌기','사진 찍기','먹거리 즐기기','축제 산책')),
 place text not null check(place in ('정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞')),
 meet_at timestamptz not null,
 capacity int not null check(capacity between 2 and 6),
 state text not null default 'pending' check(state in ('pending','approved','rejected','closed')),
 created_at timestamptz not null default now()
);
create table if not exists public.festa_lounge_members (
 post_id uuid not null references public.festa_lounge_posts(id) on delete cascade,
 token_hash bytea not null, primary key(post_id,token_hash)
);
create table if not exists public.festa_lounge_reports (
 post_id uuid not null references public.festa_lounge_posts(id) on delete cascade,
 token_hash bytea not null, created_at timestamptz not null default now(), primary key(post_id,token_hash)
);
create table if not exists public.festa_live_updates (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(btrim(title)) between 1 and 100),
 category text not null check(category in ('공연','부스','먹거리','안내','기타')),
 message text not null check(char_length(btrim(message)) between 1 and 500),
 place text not null default '' check(char_length(place)<=100),
 status text not null check(status in ('진행 중','곧 시작','대기 안내','현장 안내','종료')),
 starts_at timestamptz not null, ends_at timestamptz not null,
 published boolean not null default false, updated_at timestamptz not null default now(),
 check(ends_at>starts_at)
);
alter table public.festa_lounge_posts enable row level security;
alter table public.festa_lounge_members enable row level security;
alter table public.festa_lounge_reports enable row level security;
alter table public.festa_live_updates enable row level security;
revoke all on public.festa_lounge_posts,public.festa_lounge_members,public.festa_lounge_reports,public.festa_live_updates from public,anon,authenticated;
grant select,insert,update,delete on public.festa_live_updates to authenticated;
grant select on public.festa_live_updates to anon;
create policy live_public_read on public.festa_live_updates for select to anon,authenticated using(published);
create policy live_admin on public.festa_live_updates for all to authenticated using((select public.is_festival_admin())) with check((select public.is_festival_admin()));

create or replace function public.festa_lounge_hash(p_token uuid)
returns bytea language sql immutable strict set search_path='' as $$
 select pg_catalog.sha256(pg_catalog.convert_to(p_token::text,'UTF8'))
$$;
create or replace function public.festa_lounge_create(p_token uuid,p_nickname text,p_activity text,p_place text,p_meet_at timestamptz,p_capacity int)
returns uuid language plpgsql security definer set search_path='' as $$
declare h bytea:=public.festa_lounge_hash(p_token); rid uuid;
begin
 if h is null or p_meet_at is null or p_meet_at<now()+interval '10 minutes' or p_meet_at>now()+interval '48 hours' then raise exception '10분 이후부터 48시간 이내의 시간을 선택해 주세요.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_token::text,0));
 if (select count(*) from public.festa_lounge_posts where owner_hash=h and created_at>now()-interval '1 hour')>=3 then raise exception '한 시간에 최대 3개까지 등록할 수 있어요.'; end if;
 insert into public.festa_lounge_posts(owner_hash,nickname,activity,place,meet_at,capacity)
 values(h,btrim(p_nickname),p_activity,p_place,p_meet_at,p_capacity) returning id into rid;
 insert into public.festa_lounge_members values(rid,h);
 return rid;
end $$;
create or replace function public.festa_lounge_list(p_token uuid,p_mine boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(q order by q.meet_at),'[]'::jsonb) from (
  select p.id,p.nickname,p.activity,p.place,p.meet_at,p.capacity,p.state,
   (select count(*) from public.festa_lounge_members m where m.post_id=p.id) as joined_count,
   p.owner_hash=public.festa_lounge_hash(p_token) as is_owner,
   exists(select 1 from public.festa_lounge_members m where m.post_id=p.id and m.token_hash=public.festa_lounge_hash(p_token)) as joined
  from public.festa_lounge_posts p
  where (p_mine and (p.owner_hash=public.festa_lounge_hash(p_token) or exists(select 1 from public.festa_lounge_members m where m.post_id=p.id and m.token_hash=public.festa_lounge_hash(p_token))))
    or (not p_mine and p.state='approved' and p.meet_at>now()-interval '15 minutes' and p.meet_at<=now()+interval '48 hours')
  order by p.meet_at limit 100
 ) q
$$;
create or replace function public.festa_lounge_join(p_id uuid,p_token uuid,p_join boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare p public.festa_lounge_posts%rowtype; h bytea:=public.festa_lounge_hash(p_token);
begin
 if h is null then raise exception '기기 정보를 확인해 주세요.'; end if;
 select * into p from public.festa_lounge_posts where id=p_id for update;
 if not found then raise exception '모집을 찾을 수 없어요.'; end if;
 if not p_join then
  if p.owner_hash=h then raise exception '모집자는 모집 종료를 이용해 주세요.'; end if;
  delete from public.festa_lounge_members where post_id=p_id and token_hash=h; return true;
 end if;
 if p.state<>'approved' or p.meet_at<=now() then raise exception '참여가 마감됐어요.'; end if;
 if exists(select 1 from public.festa_lounge_members where post_id=p_id and token_hash=h) then return true; end if;
 if (select count(*) from public.festa_lounge_members where post_id=p_id)>=p.capacity then raise exception '인원이 가득 찼어요.'; end if;
 insert into public.festa_lounge_members values(p_id,h); return true;
end $$;
create or replace function public.festa_lounge_close(p_id uuid,p_token uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.festa_lounge_posts set state='closed' where id=p_id and owner_hash=public.festa_lounge_hash(p_token);
 if not found then raise exception '모집 종료 권한이 없어요.'; end if; return true;
end $$;
create or replace function public.festa_lounge_report(p_id uuid,p_token uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or not exists(select 1 from public.festa_lounge_posts where id=p_id and state='approved') then raise exception '신고할 수 없는 모집이에요.'; end if;
 insert into public.festa_lounge_reports(post_id,token_hash) values(p_id,public.festa_lounge_hash(p_token)) on conflict do nothing;
 return true;
end $$;
create or replace function public.festa_lounge_moderate_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(q order by q.created_at desc),'[]'::jsonb) from
  (select p.id,p.nickname,p.activity,p.place,p.meet_at,p.capacity,p.state,p.created_at,
   (select count(*) from public.festa_lounge_reports r where r.post_id=p.id) reports
   from public.festa_lounge_posts p order by p.created_at desc limit 200) q);
end $$;
create or replace function public.festa_lounge_moderate(p_id uuid,p_state text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 if p_state not in ('approved','rejected','closed') then raise exception '상태를 확인해 주세요.'; end if;
 update public.festa_lounge_posts set state=p_state where id=p_id;
 if not found then raise exception '모집을 찾을 수 없어요.'; end if; return true;
end $$;
revoke all on function public.festa_lounge_hash(uuid),public.festa_lounge_create(uuid,text,text,text,timestamptz,int),public.festa_lounge_list(uuid,boolean),public.festa_lounge_join(uuid,uuid,boolean),public.festa_lounge_close(uuid,uuid),public.festa_lounge_report(uuid,uuid),public.festa_lounge_moderate_list(),public.festa_lounge_moderate(uuid,text) from public,anon,authenticated;
grant execute on function public.festa_lounge_create(uuid,text,text,text,timestamptz,int),public.festa_lounge_list(uuid,boolean),public.festa_lounge_join(uuid,uuid,boolean),public.festa_lounge_close(uuid,uuid),public.festa_lounge_report(uuid,uuid) to anon,authenticated;
grant execute on function public.festa_lounge_moderate_list(),public.festa_lounge_moderate(uuid,text) to authenticated;
commit;
