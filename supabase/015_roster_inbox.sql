-- Apply after 013 and 014. No roster or notification rows are changed by installation.
begin;
set local lock_timeout='5s';
do $$
begin
 if to_regprocedure('public.staff_roster_delete(uuid,text)') is null
 or to_regprocedure('public.staff_roster_promote(uuid,text)') is null
 or not exists(select 1 from pg_catalog.pg_trigger where tgrelid='squadron_staff.audit'::regclass and tgname='staff_deliver_inbox' and tgenabled in ('O','A'))
 then raise exception 'Roster Core: install 013 and 014 first; inbox trigger required'; end if;
end $$;
create or replace function squadron_staff.deliver_inbox() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.action='roster' and new.detail->>'operation' in ('add','delete') then
 -- All currently authorized officers plus the owner, including the author.
 -- Unique inbox key ensures exactly one notification per account/event.
 insert into squadron_staff.inbox(user_id,event_id)
 select x.user_id,new.id from (
 select l.user_id from squadron_staff.links l
 join squadron_staff.personnel p on p.id=l.person_id
 where p.active and p.rank in ('Офицер','Заместитель командира','Командир')
 union select user_id from squadron_access.owner_account
 ) x where 'read'=any(squadron_staff.grants(x.user_id))
 on conflict do nothing;
 elsif new.action like 'add:%' or new.action like 'close:%' or new.action='roster' then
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

create or replace function public.staff_inbox(p_unread boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return jsonb_build_object(
 'unread',(select count(*) from squadron_staff.inbox i where i.user_id=auth.uid() and i.read_at is null),
 'items',(select coalesce(jsonb_agg(to_jsonb(q) order by (q.read_at is null) desc,q.id desc),'[]') from (
 select a.id::text as id,a.action,a.author,a.created_at,a.person_id,case when a.action='roster' then coalesce(a.detail->>'nick',p.nick) else p.nick end as nick,case when a.action='roster' then 'roster' else r.kind end as kind,i.read_at,r.id as record_id,
 case when a.action='roster' then a.detail->>'operation' end as operation,
 case when a.action='roster' then a.detail->>'rank' end as rank,
 case when a.action='roster' then coalesce(a.detail->>'reason','Изменение состава') when a.action like 'close:%' then a.detail->>'reason' when a.action like 'add:%' then r.body end as body,
 case when a.action like 'close:%' then r.author when r.kind='comment' then parent.author end as reply_to,
 case when a.action like 'close:%' then r.body when r.kind='comment' then parent.body end as context_body
 from squadron_staff.inbox i join squadron_staff.audit a on a.id=i.event_id
 left join squadron_staff.personnel p on p.id=a.person_id left join squadron_staff.records r on r.id=a.record_id and r.person_id=a.person_id
 left join squadron_staff.records parent on parent.id=r.parent_id and parent.person_id=r.person_id
 where i.user_id=auth.uid() and (not p_unread or i.read_at is null)
 order by (i.read_at is null) desc,i.event_id desc limit 100
 ) q));
end;$$;
revoke all on function public.staff_inbox(boolean) from public, anon, authenticated;
grant execute on function public.staff_inbox(boolean) to authenticated;

do $$
begin
 if has_function_privilege('anon','public.staff_inbox(boolean)','EXECUTE') or not has_function_privilege('authenticated','public.staff_inbox(boolean)','EXECUTE')
 or has_table_privilege('anon','squadron_staff.inbox','SELECT') or has_table_privilege('authenticated','squadron_staff.inbox','SELECT')
 then raise exception 'Roster inbox privileges failed'; end if;
end $$;
notify pgrst,'reload schema';
commit;
select to_regprocedure('public.staff_inbox(boolean)') is not null as inbox_exists,
exists(select 1 from pg_catalog.pg_trigger where tgrelid='squadron_staff.audit'::regclass and tgname='staff_deliver_inbox' and tgenabled in ('O','A')) as trigger_enabled,
has_function_privilege('anon','public.staff_inbox(boolean)','EXECUTE') as guest_can_read,
has_function_privilege('authenticated','public.staff_inbox(boolean)','EXECUTE') as authenticated_rpc;
