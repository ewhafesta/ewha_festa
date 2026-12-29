-- Daily anonymous site visitors and per-notice views (Korea time).
begin;
create table public.festival_site_visitors (
 day date not null, visitor_hash text not null, primary key(day,visitor_hash)
);
create table public.festival_post_view_days (
 post_id bigint not null references public.posts(id) on delete cascade,
 day date not null, visitor_hash text not null, primary key(post_id,day,visitor_hash)
);
create index festival_post_view_days_day on public.festival_post_view_days(day);
create table public.festival_post_view_totals (
 post_id bigint primary key references public.posts(id) on delete cascade,
 views bigint not null default 0 check(views>=0)
);
alter table public.festival_site_visitors enable row level security;
alter table public.festival_post_view_days enable row level security;
alter table public.festival_post_view_totals enable row level security;
revoke all on public.festival_site_visitors, public.festival_post_view_days, public.festival_post_view_totals from public,anon,authenticated;
create function public.festival_record_visit(p_visitor uuid,p_post bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Seoul')::date; h text; n integer; visitors bigint; v bigint:=null;
begin
 if p_visitor is null then raise exception 'Visitor required'; end if;
 h:=encode(sha256(convert_to(p_visitor::text,'UTF8')),'hex');
 insert into public.festival_site_visitors(day,visitor_hash) values(d,h) on conflict do nothing;
 if p_post is not null and exists(select 1 from public.posts where id=p_post and published is true) then
  insert into public.festival_post_view_days(post_id,day,visitor_hash) values(p_post,d,h) on conflict do nothing;
  get diagnostics n = row_count;
  if n=1 then
   insert into public.festival_post_view_totals as t(post_id,views) values(p_post,1)
   on conflict(post_id) do update set views=t.views+1;
  end if;
  select coalesce(t.views,0) into v from public.festival_post_view_totals t where t.post_id=p_post;
  v:=coalesce(v,0);
 end if;
 delete from public.festival_site_visitors where day<d-1;
 delete from public.festival_post_view_days where day<d-1;
 select count(*) into visitors from public.festival_site_visitors where day=d;
 return jsonb_build_object('visitors',visitors,'views',v);
end $$;
create function public.festival_post_view_counts(p_ids bigint[])
returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(x.id::text,coalesce(t.views,0)),'{}'::jsonb)
 from public.posts x left join public.festival_post_view_totals t on t.post_id=x.id
 where x.published is true and cardinality(p_ids)<=100 and x.id=any(p_ids);
$$;
revoke all on function public.festival_record_visit(uuid,bigint), public.festival_post_view_counts(bigint[]) from public;
grant execute on function public.festival_record_visit(uuid,bigint), public.festival_post_view_counts(bigint[]) to anon,authenticated;
commit;
