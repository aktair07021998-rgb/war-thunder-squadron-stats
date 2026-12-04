-- Stage 6: roster action feed and authorization race hardening.
-- Requires migrations 009, 010, 011. No changes to existing grant assignments.
begin;
set local lock_timeout='5s';
do $$
begin
 if to_regprocedure('public.roster_public()') is null
 or to_regprocedure('public.staff_roster_add(text,text,text)') is null
 or to_regprocedure('public.staff_roster_status(uuid,boolean,text)') is null
 or to_regprocedure('public.staff_actions()') is null
 then raise exception 'Roster Core: required migrations missing'; end if;
end $$;

create or replace function public.staff_roster_add(
 p_nick text, p_rank text, p_profile_url text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 n text := btrim(p_nick);
 new_id uuid;
 owner_access boolean;
begin
 if auth.uid() is null or not coalesce(squadron_access.is_account(auth.uid()),false)
 then raise exception 'account required' using errcode='42501'; end if;
 lock table squadron_staff.personnel, squadron_staff.aliases in share row exclusive mode;
 lock table squadron_staff.links in share row exclusive mode;
 perform squadron_staff.require('read');
 perform squadron_staff.require('roster-add');
 owner_access := coalesce(squadron_access.is_owner(auth.uid()),false);
 if not owner_access and not exists (
   select 1 from squadron_staff.links l
   join squadron_staff.personnel p on p.id=l.person_id
   where l.user_id=auth.uid() and p.active
   and p.rank in ('Офицер','Заместитель командира','Командир')
 ) then raise exception 'active verified officer required' using errcode='42501'; end if;
 if n is null or char_length(n) not between 1 and 64 or n ~ '[[:cntrl:]]'
 or p_rank is null or p_rank not in ('Рядовой','Сержант','Офицер','Заместитель командира','Командир')
 then raise exception 'invalid roster data' using errcode='22023'; end if;
 if not owner_access and p_rank <> 'Рядовой'
 then raise exception 'only owner can set higher ranks' using errcode='42501'; end if;
 if p_profile_url is distinct from squadron_staff.roster_profile_url(n)
 then raise exception 'profile does not match nickname' using errcode='22023'; end if;
 -- Serialize roster/alias writes including existing owner maintenance.

 if exists(select 1 from squadron_staff.personnel p where lower(normalize(btrim(p.nick),NFC))=lower(normalize(n,NFC)))
 or exists(select 1 from squadron_staff.aliases a where lower(normalize(btrim(a.nick),NFC))=lower(normalize(n,NFC)))
 then raise exception 'nickname already exists or belongs to archived member' using errcode='23505'; end if;
 insert into squadron_staff.personnel(nick,rank,active)
 values(n,p_rank,true) returning id into new_id;
 insert into squadron_staff.aliases(nick,person_id) values(n,new_id);
 perform squadron_staff.log('roster',new_id,null,jsonb_build_object(
 'operation','add','nick',n,'rank',p_rank,'active',true,'profile_url',p_profile_url,'reason','Ручное добавление участника'));
 return jsonb_build_object('id',new_id);
end $$;


revoke all on function public.staff_roster_add(text,text,text) from public,anon,authenticated;
grant execute on function public.staff_roster_add(text,text,text) to authenticated;

-- Preserve existing record feed fields; add roster events from the same audit.
-- Reasons are visible only to existing authorized staff readers, never guests.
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
 case when a.detail->>'operation' in ('add','archive','restore') then a.detail->>'operation'
 when a.detail->'before' is null or a.detail->'before'='null'::jsonb then 'add'
 when a.detail->'before'->>'active'='true' and a.detail->>'active'='false' then 'archive'
 when a.detail->'before'->>'active'='false' and a.detail->>'active'='true' then 'restore'
 else 'update' end
 from squadron_staff.audit a join squadron_staff.personnel p on p.id=a.person_id
 where a.action='roster'
 ) events order by created_at desc,event_id desc limit 500
 ) q);
end;$$;
revoke all on function public.staff_actions() from public,anon,authenticated;
grant execute on function public.staff_actions() to authenticated;
do $$
begin
 if has_function_privilege('anon','public.staff_actions()','EXECUTE')
 or not has_function_privilege('authenticated','public.staff_actions()','EXECUTE')
 or has_function_privilege('anon','public.staff_roster_add(text,text,text)','EXECUTE')
 then raise exception 'Roster Core: audit permissions failed'; end if;
end $$;
notify pgrst,'reload schema';
commit;
select to_regprocedure('public.staff_actions()') is not null as feed_exists,
 has_function_privilege('anon','public.staff_actions()','EXECUTE') as guest_can_read_feed,
 has_function_privilege('authenticated','public.staff_actions()','EXECUTE') as authenticated_rpc,
 (select count(*) from squadron_staff.audit where action='roster') as roster_events;
