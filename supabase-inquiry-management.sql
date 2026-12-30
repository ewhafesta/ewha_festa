-- Inquiry management, attachments and pinned entries. Run once.
begin;
alter table public.festival_inquiries add column if not exists answer_media jsonb not null default '[]'::jsonb check (jsonb_typeof(answer_media)='array'), add column if not exists is_pinned boolean not null default false, add column if not exists deleted_at timestamptz;
create or replace function public.festival_inquiry_lookup(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_code is null or p_code !~ '^[0-9a-f]{64}$' then return null; end if;
 select jsonb_build_object('title',title,'question',question,'answer',answer,'answered_at',answered_at,'is_public',is_public,'answer_media',answer_media)
 into result from public.festival_inquiries where code_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex') and deleted_at is null;
 return result;
end $$;
create or replace function public.festival_inquiry_public() returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) - 'created_at' order by x.is_pinned desc,x.created_at desc,x.id desc), '[]'::jsonb) from (
  select id,title,question,answer,answered_at,answer_media,is_pinned,created_at from public.festival_inquiries
  where is_public and consent and answered_at is not null and deleted_at is null
  order by is_pinned desc,created_at desc,id desc limit 500
 ) x;
$$;
create or replace function public.festival_inquiry_admin_list() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not coalesce((select public.is_festival_admin()),false) then raise exception 'Forbidden'; end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.number),'[]'::jsonb) into result from (
  select id,title,question,answer,is_public,consent,created_at,answered_at,answer_media,is_pinned,deleted_at,
   row_number() over(order by created_at,id) as number from public.festival_inquiries
 ) x;
 return result;
end $$;
create or replace function public.festival_inquiry_answer_media(p_id uuid,p_answer text,p_public boolean,p_pinned boolean,p_media jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare path text;
begin
 if not coalesce((select public.is_festival_admin()),false) then raise exception 'Forbidden'; end if;
 if char_length(btrim(coalesce(p_answer,''))) not between 1 and 8000 or p_public is null or p_pinned is null or p_media is null or jsonb_typeof(p_media)<>'array' or jsonb_array_length(p_media)>4 then raise exception 'Invalid answer'; end if;
 for path in select jsonb_array_elements_text(p_media) loop
  if path !~ '^notices/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$' or not exists(select 1 from storage.objects where bucket_id='notice-media' and name=path) then raise exception 'Invalid image'; end if;
 end loop;
 update public.festival_inquiries set answer=btrim(p_answer),is_public=p_public,is_pinned=p_public and p_pinned,answer_media=p_media,answered_at=coalesce(answered_at,now()) where id=p_id and consent and deleted_at is null;
 return found;
end $$;
create or replace function public.festival_inquiry_trash(p_id uuid,p_restore boolean default false) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not coalesce((select public.is_festival_admin()),false) then raise exception 'Forbidden'; end if;
 if p_restore then update public.festival_inquiries set deleted_at=null where id=p_id and deleted_at is not null;
 else update public.festival_inquiries set deleted_at=now(),is_public=false,is_pinned=false where id=p_id and deleted_at is null; end if;
 return found;
end $$;
create or replace function public.festival_inquiry_media_is_public(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.festival_inquiries where is_public and consent and deleted_at is null and answered_at is not null and answer_media ? p_path);
$$;
create policy "Published inquiry media read" on storage.objects for select to anon,authenticated using (bucket_id='notice-media' and public.festival_inquiry_media_is_public(name));
create or replace function public.festival_inquiry_mail_claim(p_id uuid,p_kind text) returns jsonb language plpgsql security definer set search_path='' as $$
declare job uuid; recipient text;
begin
 if p_kind not in ('admin','guest') or not exists(select 1 from public.festival_inquiries where id=p_id and deleted_at is null) then return null; end if;
 if p_kind='guest' then select email into recipient from public.festival_inquiry_contacts where inquiry_id=p_id; if recipient is null then return null; end if; end if;
 update public.festival_inquiry_mail_jobs set state='sending',attempts=attempts+1,updated_at=now()
 where inquiry_id=p_id and kind=p_kind and attempts<5 and (state in ('pending','failed') or (state='sending' and updated_at<now()-interval '5 minutes')) returning id into job;
 if job is null then return null; end if;
 return jsonb_build_object('job',job,'email',recipient);
end $$;
revoke all on function public.festival_inquiry_answer_media(uuid,text,boolean,boolean,jsonb),public.festival_inquiry_trash(uuid,boolean) from public,anon;
grant execute on function public.festival_inquiry_answer_media(uuid,text,boolean,boolean,jsonb),public.festival_inquiry_trash(uuid,boolean) to authenticated;
revoke all on function public.festival_inquiry_media_is_public(text) from public;
grant execute on function public.festival_inquiry_media_is_public(text) to anon,authenticated;
revoke all on function public.festival_inquiry_mail_claim(uuid,text) from public,anon,authenticated;
grant execute on function public.festival_inquiry_mail_claim(uuid,text) to service_role;
grant execute on function public.festival_inquiry_lookup(text) to service_role;
commit;
