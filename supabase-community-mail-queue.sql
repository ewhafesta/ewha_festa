begin;
create table if not exists festa_guard.otp_mail_queue (
 id uuid primary key default gen_random_uuid(), email text,
 state text not null default 'queued' check(state in ('queued','sending','sent','failed')),
 attempts int not null default 0, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '10 minutes'
);
revoke all on festa_guard.otp_mail_queue from public,anon,authenticated;
create or replace function public.festa_otp_enqueue(p_email text,p_ip text)
returns uuid language plpgsql security definer set search_path='' as $$
declare id_out uuid;
begin
 perform public.festa_community_mail_reserve(p_email,p_ip);
 insert into festa_guard.otp_mail_queue(email) values(lower(p_email)) returning id into id_out;
 return id_out;
end $$;
create or replace function public.festa_otp_queue_status(p_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare s text;
begin
 select case when expires_at<now() and state<>'sent' then 'failed' else state end into s from festa_guard.otp_mail_queue where id=p_id;
 return coalesce(s,'failed');
end $$;
create or replace function public.festa_otp_queue_claim()
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 update festa_guard.otp_mail_queue set email=null,state='failed',updated_at=now()
 where expires_at<now() and state in ('queued','sending');
 with picked as (
  select id from festa_guard.otp_mail_queue where expires_at>now() and attempts<3
   and (state='queued' or (state='sending' and updated_at<now()-interval '2 minutes'))
  order by created_at limit 5 for update skip locked
 ), claimed as (
  update festa_guard.otp_mail_queue q set state='sending',attempts=q.attempts+1,updated_at=now()
  from picked where q.id=picked.id returning q.id,q.email
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'email',email)),'[]'::jsonb) into result from claimed;
 return result;
end $$;
create or replace function public.festa_otp_queue_finish(p_id uuid,p_sent boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update festa_guard.otp_mail_queue set
  state=case when p_sent then 'sent' when attempts>=3 then 'failed' else 'queued' end,
  email=case when p_sent or attempts>=3 then null else email end,updated_at=now()
 where id=p_id and state='sending';
 return found;
end $$;
revoke all on function public.festa_otp_enqueue(text,text),public.festa_otp_queue_status(uuid),
 public.festa_otp_queue_claim(),public.festa_otp_queue_finish(uuid,boolean) from public,anon,authenticated;
grant execute on function public.festa_otp_enqueue(text,text),public.festa_otp_queue_status(uuid),
 public.festa_otp_queue_claim(),public.festa_otp_queue_finish(uuid,boolean) to service_role;
commit;
