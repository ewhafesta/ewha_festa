begin;
create table if not exists festa_guard.mail_requests (
 email_hash text not null, ip_hash text not null, created_at timestamptz not null default now()
);
revoke all on festa_guard.mail_requests from public,anon,authenticated;
create index if not exists festa_mail_email_time on festa_guard.mail_requests(email_hash,created_at);
create index if not exists festa_mail_ip_time on festa_guard.mail_requests(ip_hash,created_at);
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
revoke all on function public.festa_community_mail_reserve(text,text) from public,anon,authenticated;
grant execute on function public.festa_community_mail_reserve(text,text) to service_role;
create or replace function public.festa_community_network_ready()
returns boolean language plpgsql stable security definer set search_path='' as $$
begin perform festa_guard.ip_hash(); return true; exception when others then return false; end $$;
revoke all on function public.festa_community_network_ready() from public;
grant execute on function public.festa_community_network_ready() to anon,authenticated;
commit;
