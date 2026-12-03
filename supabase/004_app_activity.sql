-- Application activity; apply after 001 and 002. No credentials, URLs, IP, device fingerprints or record content.
begin;
create schema if not exists squadron_activity;
revoke all on schema squadron_activity from public,anon,authenticated;
create table if not exists squadron_activity.events(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 section text not null check(section in ('home','profile','roster','statistics','history','staff','inbox','dossier','staff-feed','staff-status','staff-audit','help','updates','owner','system','activity')),
 seen_at timestamptz not null default now()
);
create table if not exists squadron_activity.presence(
 user_id uuid primary key references auth.users(id) on delete cascade,
 section text not null, seen_at timestamptz not null
);
alter table squadron_activity.events enable row level security;
alter table squadron_activity.presence enable row level security;
revoke all on all tables in schema squadron_activity from public,anon,authenticated;
revoke all on all sequences in schema squadron_activity from public,anon,authenticated;
create index if not exists activity_events_user_time on squadron_activity.events(user_id,seen_at desc);
create index if not exists activity_events_time on squadron_activity.events(seen_at);
create or replace function public.app_activity_ping(p_section text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); prev squadron_activity.presence%rowtype;
begin
 if not squadron_access.is_account(u) then raise exception 'account required' using errcode='42501';end if;
 if p_section is null or p_section not in ('home','profile','roster','statistics','history','staff','inbox','dossier','staff-feed','staff-status','staff-audit','help','updates','owner','system','activity') then raise exception 'unknown section' using errcode='22023';end if;
 if p_section in ('owner','system','activity') and not squadron_access.is_owner(u) then raise exception 'owner required' using errcode='42501';end if;
 if p_section in ('staff','inbox','dossier','staff-feed','staff-status','staff-audit') then
 perform squadron_staff.require('read');
 if p_section='staff-audit' then perform squadron_staff.require('audit');end if;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,42));
 select * into prev from squadron_activity.presence where user_id=u;
 -- One event per section transition, at most one every two seconds per account.
 if prev.seen_at is not null and prev.seen_at>now()-interval '2 seconds' then return jsonb_build_object('ok',true);end if;
 if prev.seen_at is null or prev.section<>p_section or prev.seen_at<now()-interval '5 minutes' then
 insert into squadron_activity.events(user_id,section) values(u,p_section);
 end if;
 insert into squadron_activity.presence values(u,p_section,now()) on conflict(user_id) do update set section=excluded.section,seen_at=excluded.seen_at;
 -- Opportunistic bounded housekeeping: history is reported for 30 days only.
 delete from squadron_activity.events where seen_at<now()-interval '30 days';
 delete from squadron_activity.presence where seen_at<now()-interval '30 days';
 return jsonb_build_object('ok',true);
end;$$;
create or replace function public.app_activity_report(p_user uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 return jsonb_build_object(
 'accounts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.last_seen desc nulls last,q.nick),'[]') from (
 select u.id,split_part(u.email,'@',1) nick,u.last_sign_in_at last_login,
 case when p.seen_at>=now()-interval '30 days' then p.seen_at end last_seen,
 case when p.seen_at>=now()-interval '30 days' then p.section end section,
 coalesce(p.seen_at>=now()-interval '3 minutes',false) recent
 from auth.users u left join squadron_activity.presence p on p.user_id=u.id
 where squadron_access.is_account(u.id)) q),
 'events',(select coalesce(jsonb_agg(to_jsonb(q) order by q.seen_at desc,q.id desc),'[]') from (
 select e.id::text id,e.user_id,split_part(u.email,'@',1) nick,e.section,e.seen_at
 from squadron_activity.events e join auth.users u on u.id=e.user_id
 where e.seen_at>=now()-interval '30 days' and (p_user is null or e.user_id=p_user)
 order by e.seen_at desc,e.id desc limit 100) q));
end;$$;
revoke all on function public.app_activity_ping(text) from public,anon,authenticated;
revoke all on function public.app_activity_report(uuid) from public,anon,authenticated;
grant execute on function public.app_activity_ping(text) to authenticated;
grant execute on function public.app_activity_report(uuid) to authenticated;
commit;
