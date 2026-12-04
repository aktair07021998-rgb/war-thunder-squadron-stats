-- Roster Core: permanent deletion, no archive workflow.
-- Apply after 012. Back up before applying. This migration itself deletes NO participants.
begin;
set local lock_timeout='5s';
do $$
begin
 if to_regprocedure('public.staff_roster_status(uuid,boolean,text)') is null
 or to_regclass('squadron_staff.inbox') is null
 or to_regclass('squadron_staff.read_expiry') is null
 then raise exception 'Required schema not found'; end if;
end $$;
create or replace function public.staff_roster_delete(p_person uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target squadron_staff.personnel%rowtype;
 why text:=btrim(p_reason);
 owner_access boolean;
begin
 if auth.uid() is null or not coalesce(squadron_access.is_account(auth.uid()),false)
 then raise exception 'account required' using errcode='42501';end if;
 if p_person is null or why is null or char_length(why) not between 1 and 2000
 then raise exception 'invalid person or reason' using errcode='22023';end if;
 lock table squadron_staff.personnel,squadron_staff.aliases in share row exclusive mode;
 lock table squadron_staff.links in share row exclusive mode;
 perform squadron_staff.require('read');
 perform squadron_staff.require('roster-status');
 owner_access:=coalesce(squadron_access.is_owner(auth.uid()),false);
 if not owner_access and not exists(
 select 1 from squadron_staff.links l join squadron_staff.personnel p on p.id=l.person_id
 where l.user_id=auth.uid() and p.active and p.rank in ('Офицер','Заместитель командира','Командир'))
 then raise exception 'active verified officer required' using errcode='42501';end if;
 select * into target from squadron_staff.personnel where id=p_person for update;
 if not found then raise exception 'unknown person' using errcode='22023';end if;
 if exists(select 1 from squadron_staff.links l where l.person_id=p_person
 and (l.user_id=auth.uid() or squadron_access.is_owner(l.user_id)))
 then raise exception 'protected identity' using errcode='42501';end if;
 if not owner_access and target.rank not in ('Рядовой','Сержант')
 then raise exception 'only owner can manage senior ranks' using errcode='42501';end if;
 -- Preserve auth account; remove identity link and dossier, not historical GitHub snapshots.
 -- Foreign keys fail the entire transaction closed if an unforeseen dependent record exists.
 lock table squadron_staff.records in share row exclusive mode;
 lock table squadron_staff.audit in share row exclusive mode;
 delete from squadron_staff.read_expiry where record_id in (select id from squadron_staff.records where person_id=p_person);
 delete from squadron_staff.inbox where event_id in (select id from squadron_staff.audit where person_id=p_person);
 delete from squadron_staff.records where person_id=p_person;
 delete from squadron_staff.links where person_id=p_person;
 delete from squadron_staff.aliases where person_id=p_person;
 delete from squadron_staff.personnel where id=p_person;
 -- Remove old dossier audit details; retain a single deletion event with no live dossier link.
 delete from squadron_staff.audit where person_id=p_person;
 perform squadron_staff.log('roster',null,null,jsonb_build_object('operation','delete','nick',target.nick,'rank',target.rank,'reason',why));
 return jsonb_build_object('id',p_person,'deleted',true);
end $$;
revoke all on function public.staff_roster_delete(uuid,text) from public,anon,authenticated;
grant execute on function public.staff_roster_delete(uuid,text) to authenticated;
-- Disable the superseded archive/restore RPC. Existing owner maintenance RPC is unchanged for stable compatibility.
revoke execute on function public.staff_roster_status(uuid,boolean,text) from public,anon,authenticated;
create or replace function public.staff_actions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.event_id desc),'[]'::jsonb) from (
 select * from (
 select a.id event_id,a.created_at,a.action,a.author,p.nick,r.person_id,r.id record_id,r.kind,
 case when a.action like 'close:%' then a.detail->>'reason' else r.body end body,
 r.platform,r.target_rank,r.starts_at,r.ends_at,
 case when r.kind='comment' then parent.kind end parent_kind,
 case when r.kind='comment' then parent.author end parent_author,
 (a.actor=auth.uid()) mine,null::text operation
 from squadron_staff.audit a
 join squadron_staff.records r on r.id=a.record_id and r.person_id=a.person_id
 join squadron_staff.personnel p on p.id=r.person_id
 left join squadron_staff.records parent on parent.id=r.parent_id
 where a.action='add:'||r.kind or a.action in ('close:revoked','close:approved','close:rejected','close:withdrawn','close:closed')
 union all
 select a.id,a.created_at,a.action,a.author,coalesce(a.detail->>'nick',p.nick),a.person_id,
 null::uuid,'roster'::text,a.detail->>'reason',null::text,null::text,null::timestamptz,null::timestamptz,
 null::text,null::text,(a.actor=auth.uid()),
 case when a.detail->>'operation' in ('add','archive','restore','delete') then a.detail->>'operation'
 when a.detail->'before' is null or a.detail->'before'='null'::jsonb then 'add'
 when a.detail->'before'->>'active'='true' and a.detail->>'active'='false' then 'archive'
 when a.detail->'before'->>'active'='false' and a.detail->>'active'='true' then 'restore'
 else 'update' end
 from squadron_staff.audit a left join squadron_staff.personnel p on p.id=a.person_id
 where a.action='roster' and (p.id is not null or a.detail->>'operation'='delete')
 ) events order by created_at desc,event_id desc limit 500
 ) q);
end;$$;
revoke all on function public.staff_actions() from public,anon,authenticated;
grant execute on function public.staff_actions() to authenticated;

notify pgrst,'reload schema';
commit;
select to_regprocedure('public.staff_roster_delete(uuid,text)') is not null as rpc_exists,
has_function_privilege('anon','public.staff_roster_delete(uuid,text)','EXECUTE') as anonymous_can_delete,
has_function_privilege('authenticated','public.staff_roster_delete(uuid,text)','EXECUTE') as authenticated_rpc,
has_function_privilege('authenticated','public.staff_roster_status(uuid,boolean,text)','EXECUTE') as old_archive_rpc;
