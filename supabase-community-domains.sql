-- Allow both Ewha email domains and descriptions up to 1,000 characters.
begin;
create or replace function festa_guard.student_id() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and lower(email) ~ '^[^@[:space:]]+@(ewha[.]ac[.]kr|ewhain[.]net)$') then
  raise exception '이화 메일 인증을 먼저 완료해 주세요.' using errcode='42501';
 end if;
 return u;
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
 if coalesce(char_length(btrim(p_title)),0) not between 1 and 30 or coalesce(char_length(btrim(p_description)),0) not between 1 and 1000 then raise exception '제목과 설명을 확인해 주세요. 설명은 최대 1,000자예요.'; end if;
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
create or replace function public.festa_community_mail_reserve(p_email text,p_ip text)
returns boolean language plpgsql security definer set search_path='' as $$
declare s text; e text; h text; addr inet;
begin
 if p_email is null or lower(p_email) !~ '^[^@[:space:]]+@(ewha[.]ac[.]kr|ewhain[.]net)$' or length(p_email)>254 then raise exception '이화 메일 주소를 확인해 주세요.'; end if;
 begin addr:=p_ip::inet; exception when others then raise exception '네트워크 정보를 확인할 수 없어요.'; end;
 if addr is null then raise exception '네트워크 정보를 확인할 수 없어요.'; end if;
 select salt into s from festa_guard.settings where id;
 e:=encode(sha256(convert_to(s||lower(p_email),'UTF8')),'hex');
 h:=encode(sha256(convert_to(s||host(addr),'UTF8')),'hex');
 perform pg_advisory_xact_lock(712904521);
 if exists(select 1 from festa_guard.bans where ip_hash=h) then raise exception '이 네트워크에서는 이용이 제한돼요.'; end if;
 if exists(select 1 from festa_guard.mail_requests where email_hash=e and created_at>now()-interval '60 seconds')
  or (select count(*) from festa_guard.mail_requests where email_hash=e and created_at>now()-interval '1 hour')>=5
  or (select count(*) from festa_guard.mail_requests where ip_hash=h and created_at>now()-interval '1 hour')>=20 then
  raise exception '인증번호 요청이 많아요. 잠시 후 다시 시도해 주세요.';
 end if;
 insert into festa_guard.mail_requests(email_hash,ip_hash) values(e,h);
 return true;
end $$;
commit;
