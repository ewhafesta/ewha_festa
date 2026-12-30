-- Additive migration: public event gallery and committee calendar.
begin;
create table public.festival_events (
  id bigint generated always as identity primary key,
  title text not null check (char_length(trim(title)) between 1 and 200),
  event_type text not null default '프로모션' check (event_type in ('프로모션','푸드트럭','팝업','기타')),
  description text not null default '' check (char_length(description)<=20000),
  cover_path text not null check (cover_path ~ '^events/[0-9a-f-]{36}\.(jpg|png|webp|gif)$'),
  start_date date, end_date date,
  location text not null default '' check (char_length(location)<=200),
  link text check (link is null or (char_length(link)<=2048 and link ~ '^https?://')),
  calendar_visible boolean not null default false,
  color text not null default '#c65383' check (color ~ '^#[0-9a-fA-F]{6}$'),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date is null or (start_date is not null and end_date>=start_date)),
  check (not calendar_visible or start_date is not null)
);
create table public.festival_calendar (
  id bigint generated always as identity primary key,
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check(category in ('festival','event','committee')),
  start_date date not null,
  end_date date not null,
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  location text not null default '' check (char_length(location)<=200),
  description text not null default '' check (char_length(description)<=5000),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date>=start_date)
);
create index festival_events_published_date_idx on public.festival_events (published,created_at desc,id desc);
create index festival_calendar_date_idx on public.festival_calendar (published,start_date,end_date);
alter table public.festival_events enable row level security;
alter table public.festival_calendar enable row level security;
revoke all on public.festival_events,public.festival_calendar from public,anon,authenticated;
grant select on public.festival_events,public.festival_calendar to anon,authenticated;
grant insert,update,delete on public.festival_events,public.festival_calendar to authenticated;
grant usage,select on sequence public.festival_events_id_seq,public.festival_calendar_id_seq to authenticated;
create policy "Published events read" on public.festival_events for select to anon,authenticated using (published);
create policy "Festival admin events" on public.festival_events for all to authenticated using ((select public.is_festival_admin())) with check ((select public.is_festival_admin()));
create policy "Published calendar read" on public.festival_calendar for select to anon,authenticated using (published);
create policy "Festival admin calendar" on public.festival_calendar for all to authenticated using ((select public.is_festival_admin())) with check ((select public.is_festival_admin()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('festival-event-images','festival-event-images',false,10485760,array['image/jpeg','image/png','image/webp','image/gif']);
create policy "Published event cover read" on storage.objects for select to anon,authenticated using (
 bucket_id='festival-event-images' and exists(select 1 from public.festival_events e where e.published and e.cover_path=objects.name)
);
create policy "Festival admin event covers" on storage.objects for all to authenticated using (
 bucket_id='festival-event-images' and (select public.is_festival_admin())
) with check (bucket_id='festival-event-images' and (select public.is_festival_admin()) and name ~ '^events/[0-9a-f-]{36}\.(jpg|png|webp|gif)$');
commit;
