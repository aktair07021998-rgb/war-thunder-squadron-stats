-- Officer inbox 1.0; apply after 002. Additive migration; no existing data removed.
begin;
create table if not exists squadron_staff.inbox (
 user_id uuid not null references auth.users(id) on delete cascade,
 event_id bigint not null references squadron_staff.audit(id),
 read_at timestamptz,
 primary key(user_id,event_id)
);
alter table squadron_staff.inbox enable row level security;
revoke all on squadron_staff.inbox from public, anon, authenticated;
create index if not exists inbox_unread on squadron_staff.inbox(user_id,event_id desc) where read_at is null;
-- Recipients are determined at creation, not from a claimed nickname or client metadata.
create or replace function squadron_staff.deliver_inbox() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.action like 'add:%' or new.action like 'close:%' or new.action='roster' then
 insert into squadron_staff.inbox(user_id,event_id)
 select x.user_id,new.id from (
 select user_id from squadron_staff.links union select user_id from squadron_access.owner_account
 ) x where x.user_id<>new.actor and 'read'=any(squadron_staff.grants(x.user_id))
 on conflict do nothing;
 elsif new.action in ('confirm','grants') then
 -- Identity/permission changes are personal, never broadcast to the officer group.
 insert into squadron_staff.inbox(user_id,event_id)
 select x.user_id,new.id from squadron_staff.links x
 where x.user_id::text=new.detail->>'user_id' and x.user_id<>new.actor
 and 'read'=any(squadron_staff.grants(x.user_id)) on conflict do nothing;
 end if;
 return new;
end;$$;
revoke all on function squadron_staff.deliver_inbox() from public, anon, authenticated;
drop trigger if exists staff_deliver_inbox on squadron_staff.audit;
create trigger staff_deliver_inbox after insert on squadron_staff.audit for each row execute function squadron_staff.deliver_inbox();
create or replace function public.staff_inbox(p_unread boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return jsonb_build_object(
 'unread',(select count(*) from squadron_staff.inbox i where i.user_id=auth.uid() and i.read_at is null),
 'items',(select coalesce(jsonb_agg(to_jsonb(q) order by (q.read_at is null) desc,q.id desc),'[]') from (
 select a.id::text as id,a.action,a.author,a.created_at,a.person_id,p.nick,r.kind,i.read_at
 from squadron_staff.inbox i join squadron_staff.audit a on a.id=i.event_id
 left join squadron_staff.personnel p on p.id=a.person_id left join squadron_staff.records r on r.id=a.record_id
 where i.user_id=auth.uid() and (not p_unread or i.read_at is null)
 order by (i.read_at is null) desc,i.event_id desc limit 100
 ) q));
end;$$;
create or replace function public.staff_inbox_read(p_ids text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 perform squadron_staff.require('read');
 if p_ids is null or cardinality(p_ids)>100 or array_position(p_ids,null) is not null then raise exception 'invalid notification ids' using errcode='22023';end if;
 update squadron_staff.inbox i set read_at=now() where i.user_id=auth.uid() and i.read_at is null and i.event_id::text=any(p_ids);
 get diagnostics n=row_count;
 return jsonb_build_object('marked',n);
end;$$;
revoke all on function public.staff_inbox(boolean) from public, anon, authenticated;
revoke all on function public.staff_inbox_read(text[]) from public, anon, authenticated;
grant execute on function public.staff_inbox(boolean) to authenticated;
grant execute on function public.staff_inbox_read(text[]) to authenticated;
commit;
