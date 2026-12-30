begin;
alter table public.festa_community_posts add column if not exists nickname text not null default '익명';
alter table public.festa_community_posts add column if not exists live_status text not null default '진행중';
alter table public.festa_community_posts add column if not exists photos text[] not null default '{}';
update public.festa_community_posts set photos=array[photo] where kind='live' and photo<>'' and cardinality(photos)=0;
create table if not exists festa_guard.likes (
 post_id uuid not null references public.festa_community_posts(id) on delete cascade,
 token_hash text not null, ip_hash text, created_at timestamptz not null default now(), primary key(post_id,token_hash)
);
create table if not exists festa_guard.comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.festa_community_posts(id) on delete cascade,
 parent_id uuid references festa_guard.comments(id) on delete cascade,
 nickname text not null, body text not null, ip_hash text not null,
 created_at timestamptz not null default now(), hidden_at timestamptz
);
create index if not exists festa_comments_post on festa_guard.comments(post_id,parent_id,created_at);
revoke all on festa_guard.likes,festa_guard.comments from public,anon,authenticated;
create or replace function festa_guard.token_hash(p_token uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare s text;
begin
 if p_token is null then raise exception '브라우저 정보를 확인해 주세요.'; end if;
 select salt into s from festa_guard.settings where id;
 return encode(sha256(convert_to(s||p_token::text,'UTF8')),'hex');
end $$;
create or replace function public.festa_live_create(p_title text,p_nickname text,p_description text,p_place text,p_status text,p_photos text[],p_consent boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare h text:=festa_guard.allowed_ip(); photo_item text; rid uuid;
begin
 if p_consent is distinct from true then raise exception '게시 권리 동의가 필요해요.'; end if;
 if coalesce(char_length(btrim(p_title)),0) not between 1 and 30
 or coalesce(char_length(btrim(p_nickname)),0) not between 1 and 20
 or coalesce(char_length(btrim(p_description)),0) not between 1 and 1000 then raise exception '제목, 닉네임, 내용을 확인해 주세요.'; end if;
 if p_place is null or p_place not in ('정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞','박물관 앞','스포츠트랙','기타 교내 장소')
 or p_status is null or p_status not in ('시작전','진행중','종료') then raise exception '장소와 상태를 확인해 주세요.'; end if;
 if coalesce(cardinality(p_photos),0)>2 then raise exception '사진은 최대 2장이에요.'; end if;
 foreach photo_item in array coalesce(p_photos,'{}') loop
  if photo_item is null or length(photo_item)>400000 or length(photo_item)<100 or photo_item !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then raise exception '사진 형식을 확인해 주세요.'; end if;
  begin
   if substring(decode(substr(photo_item,24),'base64') from 1 for 3)<>decode('ffd8ff','hex') then raise exception '사진 형식을 확인해 주세요.'; end if;
  exception when others then raise exception '사진 형식을 확인해 주세요.'; end;
 end loop;
 perform pg_advisory_xact_lock(hashtextextended(h,0));
 if (select count(*) from public.festa_community_posts where ip_hash=h and created_at>now()-interval '1 hour')>=10 then raise exception '한 시간에 최대 10개까지 등록할 수 있어요.'; end if;
 insert into public.festa_community_posts(kind,ip_hash,title,nickname,description,place,place_detail,live_status,photo,photos)
 values('live',h,btrim(p_title),btrim(p_nickname),btrim(p_description),p_place,'',p_status,coalesce(p_photos[1],''),coalesce(p_photos,'{}')) returning id into rid;
 return rid;
end $$;
create or replace function public.festa_live_list(p_page int,p_place text,p_status text,p_search text,p_token uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(q order by q.created_at desc,q.id desc),'[]'::jsonb) from (
  select p.id,p.title,p.nickname,p.description,p.place,p.live_status,p.photos,p.created_at,
   (select count(*) from festa_guard.likes l where l.post_id=p.id) likes,
   (select count(*) from festa_guard.comments c where c.post_id=p.id and c.hidden_at is null) comments,
   exists(select 1 from festa_guard.likes l where l.post_id=p.id and l.token_hash=festa_guard.token_hash(p_token)) liked
  from public.festa_community_posts p where p.kind='live' and p.hidden_at is null
  and (coalesce(p_place,'')='' or p.place=p_place)
  and (coalesce(p_status,'')='' or p.live_status=p_status)
  and (coalesce(btrim(p_search),'')='' or strpos(lower(concat_ws(' ',p.title,p.nickname,p.description,p.place)),lower(btrim(p_search)))>0)
  order by p.created_at desc,p.id desc limit 11 offset greatest(0,least(coalesce(p_page,0),10000))*10
 ) q
$$;
create or replace function public.festa_live_like(p_id uuid,p_token uuid,p_like boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare h text:=festa_guard.token_hash(p_token); ip text:=festa_guard.allowed_ip();
begin
 perform pg_advisory_xact_lock(hashtextextended(ip,0));
 if not exists(select 1 from public.festa_community_posts where id=p_id and kind='live' and hidden_at is null) then raise exception '게시글이 없어요.'; end if;
 if p_like then
  if (select count(*) from festa_guard.likes where ip_hash=ip and created_at>now()-interval '1 hour')>=30 then raise exception '좋아요 요청이 많아요. 잠시 후 다시 시도해 주세요.'; end if;
  insert into festa_guard.likes(post_id,token_hash,ip_hash) values(p_id,h,ip) on conflict do nothing;
 else delete from festa_guard.likes where post_id=p_id and token_hash=h; end if;
 return true;
end $$;
create or replace function public.festa_live_comment_create(p_id uuid,p_parent uuid,p_nickname text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare h text:=festa_guard.allowed_ip(); rid uuid;
begin
 if not exists(select 1 from public.festa_community_posts where id=p_id and kind='live' and hidden_at is null) then raise exception '게시글이 없어요.'; end if;
 if p_parent is not null and not exists(select 1 from festa_guard.comments where id=p_parent and post_id=p_id and parent_id is null and hidden_at is null) then raise exception '답글 대상을 확인해 주세요.'; end if;
 if coalesce(char_length(btrim(p_nickname)),0) not between 1 and 20 or coalesce(char_length(btrim(p_body)),0) not between 1 and 1000 then raise exception '닉네임과 내용을 확인해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(h,0));
 if (select count(*) from festa_guard.comments where ip_hash=h and created_at>now()-interval '1 hour')>=30 then raise exception '댓글 작성이 많아요. 잠시 후 다시 시도해 주세요.'; end if;
 insert into festa_guard.comments(post_id,parent_id,nickname,body,ip_hash) values(p_id,p_parent,btrim(p_nickname),btrim(p_body),h) returning id into rid;
 return rid;
end $$;
create or replace function public.festa_live_comments(p_id uuid,p_parent uuid,p_page int)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(q order by q.created_at,q.id),'[]'::jsonb) from (
  select c.id,c.parent_id,c.nickname,c.body,c.created_at,
   (select count(*) from festa_guard.comments r where r.parent_id=c.id and r.hidden_at is null) replies
  from festa_guard.comments c join public.festa_community_posts p on p.id=c.post_id
  where c.post_id=p_id and c.parent_id is not distinct from p_parent and c.hidden_at is null and p.hidden_at is null
  and (p_parent is null or exists(select 1 from festa_guard.comments root where root.id=p_parent and root.hidden_at is null))
  order by c.created_at,c.id limit 11 offset greatest(0,least(coalesce(p_page,0),10000))*10
 ) q
$$;
create or replace function public.festa_live_comment_admin_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(q order by q.created_at desc),'[]'::jsonb) from (
  select c.id,c.post_id,c.parent_id,c.nickname,c.body,c.created_at,c.hidden_at,
   exists(select 1 from festa_guard.bans b where b.ip_hash=c.ip_hash) banned
  from festa_guard.comments c order by c.created_at desc limit 100
 ) q);
end $$;
create or replace function public.festa_live_comment_moderate(p_id uuid,p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare h text;
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 select ip_hash into h from festa_guard.comments where id=p_id;
 if not found then raise exception '댓글이 없어요.'; end if;
 if p_action='hide' then update festa_guard.comments set hidden_at=now() where id=p_id;
 elsif p_action='restore' then update festa_guard.comments set hidden_at=null where id=p_id;
 elsif p_action='ban' then insert into festa_guard.bans(ip_hash) values(h) on conflict do nothing;
 elsif p_action='unban' then delete from festa_guard.bans where ip_hash=h;
 else raise exception '작업을 확인해 주세요.'; end if;
 return true;
end $$;
create or replace function public.festa_community_admin_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.is_festival_admin(),false) then raise exception '권한이 없어요.' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(q order by q.created_at desc),'[]'::jsonb) from (
  select p.id,p.kind,p.title,p.description,p.place,p.place_detail,p.photo,p.photos,p.nickname,p.live_status,p.created_at,p.hidden_at,
   exists(select 1 from festa_guard.bans b where b.ip_hash=p.ip_hash) as banned,
   (select count(*) from festa_guard.reports r where r.post_id=p.id) as reports
  from public.festa_community_posts p order by p.created_at desc limit 100
 ) q);
end $$;

revoke all on function festa_guard.token_hash(uuid) from public,anon,authenticated;
revoke all on function public.festa_live_create(text,text,text,text,text,text[],boolean),
 public.festa_live_list(int,text,text,text,uuid),public.festa_live_like(uuid,uuid,boolean),
 public.festa_live_comment_create(uuid,uuid,text,text),public.festa_live_comments(uuid,uuid,int),
 public.festa_live_comment_admin_list(),public.festa_live_comment_moderate(uuid,text) from public,anon,authenticated;
grant execute on function public.festa_live_create(text,text,text,text,text,text[],boolean),
 public.festa_live_list(int,text,text,text,uuid),public.festa_live_like(uuid,uuid,boolean),
 public.festa_live_comment_create(uuid,uuid,text,text),public.festa_live_comments(uuid,uuid,int) to anon,authenticated;
grant execute on function public.festa_live_comment_admin_list(),public.festa_live_comment_moderate(uuid,text) to authenticated;
commit;
