-- Guest inquiries. No direct guest access to the underlying table.
begin;
create table public.festival_inquiries (
 id uuid primary key default gen_random_uuid(),
 code_hash text not null unique,
 question text not null check (char_length(question) between 1 and 4000),
 title text not null check (char_length(title) between 1 and 160),
 consent boolean not null check (consent),
 answer text check (char_length(answer) <= 8000),
 is_public boolean not null default false,
 created_at timestamptz not null default now(), answered_at timestamptz,
 check (not is_public or (consent and nullif(btrim(answer),'') is not null and answered_at is not null))
);
alter table public.festival_inquiries enable row level security;
revoke all on public.festival_inquiries from public, anon, authenticated;
create table public.festival_inquiry_limits (
 key_hash text primary key, window_start timestamptz not null, requests integer not null
);
alter table public.festival_inquiry_limits enable row level security;
revoke all on public.festival_inquiry_limits from public, anon, authenticated;
create table public.festival_inquiry_config (id integer primary key check(id=1), salt uuid not null default gen_random_uuid());
alter table public.festival_inquiry_config enable row level security;
revoke all on public.festival_inquiry_config from public, anon, authenticated;
insert into public.festival_inquiry_config(id) values(1);
create function public.festival_inquiry_submit(p_title text,p_question text,p_consent boolean)
returns text language plpgsql security definer set search_path='' as $$
declare code text; ip text; salt_value uuid; k text; n integer; ts timestamptz:=clock_timestamp();
begin
 if p_consent is distinct from true or char_length(btrim(coalesce(p_title,''))) not between 1 and 160
 or char_length(btrim(coalesce(p_question,''))) not between 1 and 4000 then raise exception 'Invalid inquiry'; end if;
 ip:=split_part(coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-forwarded-for',''),',',1);
 if btrim(ip)<>'' then
  select salt into salt_value from public.festival_inquiry_config where id=1;
  k:=encode(sha256(convert_to(btrim(ip)||salt_value::text,'UTF8')),'hex');
  insert into public.festival_inquiry_limits as l(key_hash,window_start,requests) values(k,ts,1)
  on conflict(key_hash) do update set
   window_start=case when l.window_start <= ts-interval '1 hour' then ts else l.window_start end,
   requests=case when l.window_start <= ts-interval '1 hour' then 1 else l.requests+1 end
  where l.window_start <= ts-interval '1 hour' or l.requests < 5 returning requests into n;
  if n is null then raise exception 'Too many inquiries'; end if;
  delete from public.festival_inquiry_limits where window_start < ts-interval '24 hours';
 end if;
 code:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into public.festival_inquiries(code_hash,title,question,consent)
 values(encode(sha256(convert_to(code,'UTF8')),'hex'),btrim(p_title),btrim(p_question),true);
 return code;
end $$;
create function public.festival_inquiry_lookup(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_code is null or p_code !~ '^[0-9a-f]{64}$' then return null; end if;
 select jsonb_build_object('title',title,'question',question,'answer',answer,'answered_at',answered_at,'is_public',is_public)
 into result from public.festival_inquiries where code_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex');
 return result;
end $$;
create function public.festival_inquiry_public()
returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.answered_at desc),'[]'::jsonb) from (
  select id,title,question,answer,answered_at from public.festival_inquiries
  where is_public and consent and answered_at is not null order by answered_at desc limit 100
 ) x;
$$;
create function public.festival_inquiry_admin_list()
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not coalesce((select public.is_festival_admin()),false) then raise exception 'Forbidden'; end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into result from (
  select id,title,question,answer,is_public,consent,created_at,answered_at from public.festival_inquiries order by created_at desc limit 500
 ) x;
 return result;
end $$;
create function public.festival_inquiry_answer(p_id uuid,p_answer text,p_public boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not coalesce((select public.is_festival_admin()),false) then raise exception 'Forbidden'; end if;
 if char_length(btrim(coalesce(p_answer,''))) not between 1 and 8000 or p_public is null then raise exception 'Invalid answer'; end if;
 update public.festival_inquiries set answer=btrim(p_answer),is_public=p_public,answered_at=now()
 where id=p_id and consent;
 return found;
end $$;
revoke all on function public.festival_inquiry_submit(text,text,boolean), public.festival_inquiry_lookup(text), public.festival_inquiry_public(), public.festival_inquiry_admin_list(), public.festival_inquiry_answer(uuid,text,boolean) from public;
grant execute on function public.festival_inquiry_submit(text,text,boolean), public.festival_inquiry_lookup(text), public.festival_inquiry_public() to anon,authenticated;
grant execute on function public.festival_inquiry_admin_list(), public.festival_inquiry_answer(uuid,text,boolean) to authenticated;
commit;
