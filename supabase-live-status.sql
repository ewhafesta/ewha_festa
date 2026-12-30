begin;
create table if not exists festa_guard.status_changes (
 post_id uuid not null references public.festa_community_posts(id) on delete cascade,
 token_hash text not null, ip_hash text not null, old_status text not null, new_status text not null,
 created_at timestamptz not null default now()
);
revoke all on festa_guard.status_changes from public,anon,authenticated;
create index if not exists festa_status_change_rate on festa_guard.status_changes(token_hash,created_at);
update public.festa_community_posts set live_status='완료' where kind='live' and live_status='종료';
create or replace function public.festa_live_create(p_title text,p_nickname text,p_description text,p_place text,p_status text,p_photos text[],p_consent boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare h text:=festa_guard.allowed_ip(); photo_item text; rid uuid;
begin
 if p_consent is distinct from true then raise exception '게시 권리 동의가 필요해요.'; end if;
 if coalesce(char_length(btrim(p_title)),0) not between 1 and 30
 or coalesce(char_length(btrim(p_nickname)),0) not between 1 and 20
 or coalesce(char_length(btrim(p_description)),0) not between 1 and 1000 then raise exception '제목, 닉네임, 내용을 확인해 주세요.'; end if;
 if p_place is null or p_place not in ('정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞','박물관 앞','스포츠트랙','기타 교내 장소')
 or p_status is null or p_status not in ('시작전','진행중','종료','완료') then raise exception '장소와 상태를 확인해 주세요.'; end if;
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
 values('live',h,btrim(p_title),btrim(p_nickname),btrim(p_description),p_place,'',case when p_status='종료' then '완료' else p_status end,coalesce(p_photos[1],''),coalesce(p_photos,'{}')) returning id into rid;
 return rid;
end $$;

create or replace function public.festa_live_set_status(p_id uuid,p_status text,p_token uuid)
returns text language plpgsql security definer set search_path='' as $$
declare ip text:=festa_guard.allowed_ip(); tok text:=festa_guard.token_hash(p_token); old text;
begin
 if p_status is null or p_status not in ('시작전','진행중','완료') then raise exception '상태를 확인해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(tok,0));
 if (select count(*) from festa_guard.status_changes where token_hash=tok and created_at>now()-interval '1 hour')>=30 then
  raise exception '상태 변경이 많아요. 잠시 후 다시 시도해 주세요.';
 end if;
 select live_status into old from public.festa_community_posts where id=p_id and kind='live' and hidden_at is null for update;
 if not found then raise exception '게시글이 없어요.'; end if;
 if old=p_status then return old; end if;
 update public.festa_community_posts set live_status=p_status where id=p_id;
 insert into festa_guard.status_changes(post_id,token_hash,ip_hash,old_status,new_status) values(p_id,tok,ip,old,p_status);
 return p_status;
end $$;
revoke all on function public.festa_live_set_status(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.festa_live_set_status(uuid,text,uuid) to anon,authenticated;
commit;
