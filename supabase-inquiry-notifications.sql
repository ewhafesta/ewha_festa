-- Private inquiry email notification support. Run after supabase-inquiries.sql.
begin;
create extension if not exists pg_net with schema extensions;
create function public.festival_inquiry_mail_wake(p_id uuid,p_kind text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform net.http_post(url:='https://rmjwvfbhtesmhgmsgzeg.supabase.co/functions/v1/inquiry-notify',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('action','wake','id',p_id,'kind',p_kind));
exception when others then null;
end $$;
revoke all on function public.festival_inquiry_mail_wake(uuid,text) from public,anon,authenticated;
create table public.festival_inquiry_contacts (
 inquiry_id uuid primary key references public.festival_inquiries(id) on delete cascade,
 email text not null check (char_length(email)<=254), consent_at timestamptz not null default now()
);
create table public.festival_inquiry_mail_jobs (
 id uuid primary key default gen_random_uuid(), inquiry_id uuid not null references public.festival_inquiries(id) on delete cascade,
 kind text not null check(kind in ('admin','guest')), state text not null default 'pending' check(state in ('pending','sending','sent','failed')),
 attempts integer not null default 0, updated_at timestamptz not null default now(), unique(inquiry_id,kind)
);
alter table public.festival_inquiry_contacts enable row level security;
alter table public.festival_inquiry_mail_jobs enable row level security;
revoke all on public.festival_inquiry_contacts,public.festival_inquiry_mail_jobs from public,anon,authenticated;
grant select on public.festival_inquiry_mail_jobs to service_role;
create function public.festival_inquiry_mail_events() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.festival_inquiry_mail_jobs(inquiry_id,kind) values(new.id,'admin') on conflict do nothing;
  perform public.festival_inquiry_mail_wake(new.id,'admin');
 elsif new.answer is not null and old.answer is null and exists(select 1 from public.festival_inquiry_contacts where inquiry_id=new.id) then
  insert into public.festival_inquiry_mail_jobs(inquiry_id,kind) values(new.id,'guest') on conflict do nothing;
  perform public.festival_inquiry_mail_wake(new.id,'guest');
 end if;
 return new;
end $$;
revoke all on function public.festival_inquiry_mail_events() from public,anon,authenticated;
create trigger festival_inquiry_mail_event after insert or update of answer on public.festival_inquiries
 for each row execute function public.festival_inquiry_mail_events();
create or replace function public.festival_inquiry_mail_register(p_code text,p_email text,p_consent boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if p_code is null or p_code !~ '^[0-9a-f]{64}$' then return null; end if;
 select id into target from public.festival_inquiries where code_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex');
 if target is null then return null; end if;
 if p_email is not null and btrim(p_email)<>'' then
  if p_consent is distinct from true or char_length(btrim(p_email))>254 or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Invalid email consent'; end if;
  if exists(select 1 from public.festival_inquiry_mail_jobs where inquiry_id=target and kind='guest' and state='sent') then raise exception 'Notification already sent'; end if;
  insert into public.festival_inquiry_contacts(inquiry_id,email) values(target,btrim(p_email)) on conflict do nothing;
  if exists(select 1 from public.festival_inquiries where id=target and answer is not null) then
   insert into public.festival_inquiry_mail_jobs(inquiry_id,kind) values(target,'guest') on conflict do nothing;
  end if;
 end if;
 return target;
end $$;
create function public.festival_inquiry_mail_claim(p_id uuid,p_kind text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare job uuid; recipient text;
begin
 if p_kind not in ('admin','guest') then return null; end if;
 if p_kind='guest' then select email into recipient from public.festival_inquiry_contacts where inquiry_id=p_id; if recipient is null then return null; end if; end if;
 update public.festival_inquiry_mail_jobs set state='sending',attempts=attempts+1,updated_at=now()
 where inquiry_id=p_id and kind=p_kind and attempts<5 and (state in ('pending','failed') or (state='sending' and updated_at<now()-interval '5 minutes'))
 returning id into job;
 if job is null then return null; end if;
 return jsonb_build_object('job',job,'email',recipient);
end $$;
create function public.festival_inquiry_mail_finish(p_job uuid,p_sent boolean)
returns void language plpgsql security definer set search_path='' as $$
declare target uuid; k text;
begin
 update public.festival_inquiry_mail_jobs set state=case when p_sent then 'sent' else 'failed' end,updated_at=now()
 where id=p_job and state='sending' returning inquiry_id,kind into target,k;
 if p_sent and k='guest' then delete from public.festival_inquiry_contacts where inquiry_id=target; end if;
end $$;
revoke all on function public.festival_inquiry_mail_register(text,text,boolean),public.festival_inquiry_mail_claim(uuid,text),public.festival_inquiry_mail_finish(uuid,boolean) from public,anon,authenticated;
grant execute on function public.festival_inquiry_mail_register(text,text,boolean),public.festival_inquiry_mail_claim(uuid,text),public.festival_inquiry_mail_finish(uuid,boolean) to service_role;
commit;

-- Retry only recent unsent notifications, with a maximum of five delivery attempts.
begin;
create extension if not exists pg_cron with schema pg_catalog;
create function public.festival_inquiry_wake_pending() returns void language plpgsql security definer set search_path='' as $$
declare j record;
begin
 for j in select inquiry_id,kind from public.festival_inquiry_mail_jobs where attempts<5 and updated_at>now()-interval '1 day' and updated_at<now()-interval '10 minutes' and state in ('pending','failed','sending') order by updated_at limit 20 loop
  perform public.festival_inquiry_mail_wake(j.inquiry_id,j.kind);
 end loop;
end $$;
revoke all on function public.festival_inquiry_wake_pending() from public,anon,authenticated;
select cron.schedule('festival-inquiry-mail-retry','*/10 * * * *','select public.festival_inquiry_wake_pending()');
commit;
