-- Additive community board. Existing festival data and admin accounts are retained.
begin;
create schema if not exists festa_guard;
revoke all on schema festa_guard from public,anon,authenticated;
create table if not exists festa_guard.settings (id boolean primary key default true check(id), salt text not null);
insert into festa_guard.settings(id,salt) values(true,gen_random_uuid()::text||gen_random_uuid()::text) on conflict do nothing;
create table if not exists festa_guard.bans (ip_hash text primary key, created_at timestamptz not null default now());
create table if not exists public.festa_community_posts (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('lounge','live')),
 author_id uuid, ip_hash text not null,
 activities text[] not null default '{}',
 title text not null, description text not null default '',
 place text not null, place_detail text not null default '',
 meet_at timestamptz, capacity int,
 photo text not null,
 created_at timestamptz not null default now(),
 hidden_at timestamptz, closed boolean not null default false
);
create index if not exists festa_community_recent on public.festa_community_posts(kind,created_at desc);
create index if not exists festa_community_ip on public.festa_community_posts(ip_hash,created_at desc);
create table if not exists festa_guard.members (
 post_id uuid not null references public.festa_community_posts(id) on delete cascade,
 user_id uuid not null, primary key(post_id,user_id)
);
create table if not exists festa_guard.reports (
 post_id uuid not null references public.festa_community_posts(id) on delete cascade,
 reporter_hash text not null, created_at timestamptz not null default now(), primary key(post_id,reporter_hash)
);
alter table public.festa_community_posts enable row level security;
revoke all on public.festa_community_posts from public,anon,authenticated;
revoke all on all tables in schema festa_guard from public,anon,authenticated;

-- Only gateway-supplied address headers are available to PostgREST. Store a salted hash.
create or replace function festa_guard.ip_hash() returns text
language plpgsql stable security definer set search_path='' as $$
declare h jsonb; a text[]; ip text; addr inet; s text;
begin
 h:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 a:=string_to_array(h->>'x-forwarded-for',',');
 ip:=nullif(btrim(a[array_length(a,1)]),'');
 if ip is null then raise exception '네트워크 정보를 확인할 수 없어요.'; end if;
 begin addr:=ip::inet; exception when others then raise exception '네트워크 정보를 확인할 수 없어요.'; end;
 select salt into s from festa_guard.settings where id;
 return encode(sha256(convert_to(s||host(addr),'UTF8')),'hex');
end $$;
create or replace function festa_guard.student_id() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and lower(email) ~ '^[^@[:space:]]+@ewha[.]ac[.]kr$') then
  raise exception '이화 메일 인증을 먼저 완료해 주세요.' using errcode='42501';
 end if;
 return u;
end $$;
create or replace function festa_guard.allowed_ip() returns text
language plpgsql stable security definer set search_path='' as $$
declare h text:=festa_guard.ip_hash();
begin
 if exists(select 1 from festa_guard.bans where ip_hash=h) then
  raise exception '이 네트워크에서는 게시판 이용이 제한돼요.' using errcode='42501';
 end if;
 return h;
end $$;
create or replace function public.festa_community_create(
 p_kind text,p_activities text[],p_title text,p_description text,p_place text,p_detail text,
 p_meet_at timestamptz,p_capacity int,p_photo text,p_consent boolean
) returns uuid language plpgsql security definer set search_path='' as $$
declare h text:=festa_guard.allowed_ip(); u uuid; rid uuid; photo_bytes bytea;
begin
 if p_kind is null or p_kind not in ('lounge','live') or p_consent is distinct from true then
  raise exception '게시 및 권리 동의가 필요해요.';
 end if;
 if p_photo is null or length(p_photo)>400000 or length(p_photo)<100 or p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then
  raise exception '현장 사진을 다시 촬영해 주세요.';
 end if;
 begin photo_bytes:=decode(substr(p_photo,24),'base64'); exception when others then raise exception '사진 형식을 확인해 주세요.'; end;
 if substring(photo_bytes from 1 for 3)<>decode('ffd8ff','hex') then raise exception '사진 형식을 확인해 주세요.'; end if;
 if p_place is null or p_place not in ('정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞','박물관 앞','스포츠트랙','기타 교내 장소')
  or coalesce(char_length(btrim(p_detail)),0) not between 1 and 60 then raise exception '교내 장소와 상세 장소를 입력해 주세요.'; end if;
 if coalesce(char_length(btrim(p_title)),0) not between 1 and 30 or coalesce(char_length(btrim(p_description)),0) not between 1 and 100
   or coalesce(array_length(string_to_array(p_description,chr(10)),1),0)>2 then raise exception '제목과 설명을 확인해 주세요. 설명은 최대 2줄이에요.'; end if;
 if p_kind='lounge' then
  u:=festa_guard.student_id();
  if coalesce(cardinality(p_activities),0) not between 1 and 5 or not p_activities <@ array['공연 같이 보기','부스 같이 돌기','사진 찍기','먹거리 즐기기','축제 산책']::text[]
    or p_meet_at is null or p_meet_at<now()+interval '10 minutes' or p_meet_at>now()+interval '48 hours'
    or p_capacity is null or p_capacity not between 2 and 6 then raise exception '활동, 시간, 인원을 확인해 주세요.'; end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(h,0));
 if (select count(*) from public.festa_community_posts where ip_hash=h and created_at>now()-interval '1 hour')>=10 then
  raise exception '이 네트워크에서는 한 시간에 최대 10개까지 작성할 수 있어요.';
 end if;
 insert into public.festa_community_posts(kind,author_id,ip_hash,activities,title,description,place,place_detail,meet_at,capacity,photo)
 values(p_kind,u,h,coalesce(p_activities,'{}'),btrim(p_title),btrim(p_description),p_place,btrim(p_detail),
 case when p_kind='lounge' then p_meet_at end,case when p_kind='lounge' then p_capacity end,p_photo) returning id into rid;
 if u is not null then insert into festa_guard.members values(rid,u); end if;
 return rid;
end $$;
create or replace function public.festa_community_list(p_kind text,p_page int default 0,p_mine boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(q order by q.created_at desc,q.id desc),'[]'::jsonb) from (
  select p.id,p.kind,p.activities,p.title,p.description,p.place,p.place_detail,p.meet_at,p.capacity,p.photo,p.created_at,p.closed,
   coalesce(p.author_id=auth.uid(),false) as is_owner,
   (select count(*) from festa_guard.members m where m.post_id=p.id) as joined_count,
   exists(select 1 from festa_guard.members m where m.post_id=p.id and m.user_id=auth.uid()) as joined
  from public.festa_community_posts p
  where p.kind=p_kind and p.hidden_at is null and
   (not p_mine or p.author_id=auth.uid() or exists(select 1 from festa_guard.members m where m.post_id=p.id and m.user_id=auth.uid()))
  order by p.created_at desc,p.id desc limit 11 offset greatest(0,least(coalesce(p_page,0),10000))*10
 ) q
$$;
create or replace function public.festa_community_join(p_id uuid,p_join boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=festa_guard.student_id(); p public.festa_community_posts%rowtype;
begin
 perform festa_guard.allowed_ip();
 select * into p from public.festa_community_posts where id=p_id for update;
 if not found or p.kind<>'lounge' or p.hidden_at is not null or p.closed or p.meet_at<=now() then raise exception '참여가 마감됐어요.'; end if;
 if p.author_id=u then raise exception '모집자는 참여 상태를 변경할 수 없어요.'; end if;
 if not p_join then delete from festa_guard.members where post_id=p_id and user_id=u; return true; end if;
 if exists(select 1 from festa_guard.members where post_id=p_id and user_id=u) then return true; end if;
 if (select count(*) from festa_guard.members where post_id=p_id)>=p.capacity then raise exception '인원이 가득 찼어요.'; end if;
 insert into festa_guard.members values(p_id,u); return true;
end $$;
create or replace function public.festa_community_close(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.festa_community_posts set closed=true where id=p_id and author_id=festa_guard.student_id();
 if not found then raise exception '권한이 없어요.'; end if; return true;
end $$;
create or replace function public.festa_community_report(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare h text:=festa_guard.allowed_ip();
begin
 if not exists(select 1 from public.festa_community_posts where id=p_id and hidden_at is null) then raise exception '게시글이 없어요.'; end if;
 insert into festa_guard.reports(post_id,reporter_hash) values(p_id,h) on conflict do nothing; return true;
end $$;
create or replace function public.festa_community_admin_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(q order by q.created_at desc),'[]'::jsonb) from (
  select p.id,p.kind,p.title,p.description,p.place,p.place_detail,p.photo,p.created_at,p.hidden_at,
   exists(select 1 from festa_guard.bans b where b.ip_hash=p.ip_hash) as banned,
   (select count(*) from festa_guard.reports r where r.post_id=p.id) as reports
  from public.festa_community_posts p order by p.created_at desc limit 100
 ) q);
end $$;
create or replace function public.festa_community_moderate(p_id uuid,p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare h text;
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 select ip_hash into h from public.festa_community_posts where id=p_id;
 if not found then raise exception '게시글이 없어요.'; end if;
 if p_action='hide' then update public.festa_community_posts set hidden_at=now() where id=p_id;
 elsif p_action='restore' then update public.festa_community_posts set hidden_at=null where id=p_id;
 elsif p_action='ban' then insert into festa_guard.bans(ip_hash) values(h) on conflict do nothing;
 elsif p_action='unban' then delete from festa_guard.bans where ip_hash=h;
 else raise exception '작업을 확인해 주세요.'; end if;
 return true;
end $$;
revoke all on all functions in schema festa_guard from public,anon,authenticated;
revoke all on function public.festa_community_create(text,text[],text,text,text,text,timestamptz,int,text,boolean),
 public.festa_community_list(text,int,boolean),public.festa_community_join(uuid,boolean),
 public.festa_community_close(uuid),public.festa_community_report(uuid),public.festa_community_admin_list(),
 public.festa_community_moderate(uuid,text) from public,anon,authenticated;
grant execute on function public.festa_community_create(text,text[],text,text,text,text,timestamptz,int,text,boolean),
 public.festa_community_list(text,int,boolean),public.festa_community_join(uuid,boolean),
 public.festa_community_close(uuid),public.festa_community_report(uuid) to anon,authenticated;
grant execute on function public.festa_community_admin_list(),public.festa_community_moderate(uuid,text) to authenticated;
-- Retire the old unverified posting route. Existing records remain intact.
revoke execute on function public.festa_lounge_create(uuid,text,text,text,timestamptz,int),
 public.festa_lounge_join(uuid,uuid,boolean),public.festa_lounge_close(uuid,uuid),public.festa_lounge_report(uuid,uuid)
 from public,anon,authenticated;
commit;
