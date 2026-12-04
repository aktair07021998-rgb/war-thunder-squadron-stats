-- Roster Core 1.0 / stage 3. Apply AFTER 009, in one transaction.
-- No deletion or statistics collection. Existing personnel IDs are preserved.
begin;
set local lock_timeout='5s';

do $$
declare
 prev_all text[]:=array['read','note','comment','discipline','revoke-own','revoke-any','review','leave','exemption','career','career-decide','rank','tag','audit','roster-add'];
 prev_off text[]:=array['read','note','comment','discipline','revoke-own','review','leave','career','tag','roster-add'];
begin
 if to_regprocedure('public.staff_roster_add(text,text,text)') is null
 or to_regclass('squadron_staff.personnel') is null
 or to_regclass('squadron_staff.links') is null
 or not coalesce(squadron_staff.all_grants() in (prev_all,array_append(prev_all,'roster-status')),false)
 or not coalesce(squadron_staff.defaults('Офицер') in (prev_off,array_append(prev_off,'roster-status')),false)
 then raise exception 'Roster Core: migration 009 missing or unexpected grants'; end if;
end $$;

create or replace function squadron_staff.all_grants()
returns text[] language sql immutable set search_path='' as $$
 select array['read','note','comment','discipline','revoke-own','revoke-any','review','leave','exemption','career','career-decide','rank','tag','audit','roster-add','roster-status']::text[];
$$;
create or replace function squadron_staff.defaults(p_rank text)
returns text[] language sql immutable set search_path='' as $$
 select case when p_rank in ('Командир','Заместитель командира') then squadron_staff.all_grants()
 when p_rank='Офицер' then array['read','note','comment','discipline','revoke-own','review','leave','career','tag','roster-add','roster-status']::text[]
 else '{}'::text[] end;
$$;

create or replace function public.staff_roster_status(
 p_person uuid,p_active boolean,p_reason text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 target squadron_staff.personnel%rowtype;
 why text:=btrim(p_reason);
 owner_access boolean;
begin
 if auth.uid() is null or not coalesce(squadron_access.is_account(auth.uid()),false)
 then raise exception 'account required' using errcode='42501';end if;
 if p_person is null or p_active is null or why is null or char_length(why) not between 1 and 2000
 then raise exception 'invalid status or reason' using errcode='22023';end if;
 -- Lock before checking rank and grants so a concurrent roster change cannot
 -- invalidate authorization. The owner update uses personnel before links too.
 lock table squadron_staff.personnel in share row exclusive mode;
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
 if target.active=p_active then raise exception 'status already changed' using errcode='22023';end if;
 update squadron_staff.personnel set active=p_active where id=p_person;
 -- Neither archive nor restoration grants staff privileges automatically.
 update squadron_staff.links set custom_grants='{}'::text[] where person_id=p_person;
 perform squadron_staff.log('roster',p_person,null,jsonb_build_object(
 'operation',case when p_active then 'restore' else 'archive' end,
 'before',to_jsonb(target),'nick',target.nick,'rank',target.rank,'active',p_active,'reason',why));
 return jsonb_build_object('id',p_person,'active',p_active);
end $$;

revoke all on function public.staff_roster_status(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.staff_roster_status(uuid,boolean,text) to authenticated;
revoke all on function squadron_staff.all_grants() from public,anon,authenticated;
revoke all on function squadron_staff.defaults(text) from public,anon,authenticated;

do $$
begin
 if not ('roster-status'=any(squadron_staff.defaults('Офицер')))
 or 'roster-status'=any(squadron_staff.defaults('Рядовой'))
 or 'roster-status'=any(squadron_staff.defaults('Сержант'))
 or has_function_privilege('anon','public.staff_roster_status(uuid,boolean,text)','EXECUTE')
 or not has_function_privilege('authenticated','public.staff_roster_status(uuid,boolean,text)','EXECUTE')
 then raise exception 'Roster Core: grant verification failed';end if;
end $$;
notify pgrst,'reload schema';
commit;

select to_regprocedure('public.staff_roster_status(uuid,boolean,text)') is not null as rpc_exists,
has_function_privilege('anon','public.staff_roster_status(uuid,boolean,text)','EXECUTE') as anonymous_can_change,
has_function_privilege('authenticated','public.staff_roster_status(uuid,boolean,text)','EXECUTE') as authenticated_rpc;
