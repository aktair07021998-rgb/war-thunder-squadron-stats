-- Apply after 013. No existing ranks are changed by this migration.
begin;
set local lock_timeout='5s';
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
 if not owner_access and p_rank not in ('Рядовой','Сержант')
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


create or replace function public.staff_roster_promote(p_person uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target squadron_staff.personnel%rowtype;
 why text:=btrim(p_reason);
 owner_access boolean;
begin
 if auth.uid() is null or not coalesce(squadron_access.is_account(auth.uid()),false) then raise exception 'account required' using errcode='42501';end if;
 if p_person is null or why is null or char_length(why) not between 1 and 2000 then raise exception 'invalid person or reason' using errcode='22023';end if;
 lock table squadron_staff.personnel in share row exclusive mode;
 lock table squadron_staff.links in share row exclusive mode;
 perform squadron_staff.require('read');
 perform squadron_staff.require('roster-add');
 owner_access:=coalesce(squadron_access.is_owner(auth.uid()),false);
 if not owner_access and not exists(select 1 from squadron_staff.links l join squadron_staff.personnel p on p.id=l.person_id where l.user_id=auth.uid() and p.active and p.rank in ('Офицер','Заместитель командира','Командир')) then raise exception 'active verified officer required' using errcode='42501';end if;
 select * into target from squadron_staff.personnel where id=p_person for update;
 if not found or not target.active or target.rank<>'Рядовой' then raise exception 'only active private can be promoted' using errcode='22023';end if;
 if exists(select 1 from squadron_staff.links l where l.person_id=p_person and (l.user_id=auth.uid() or squadron_access.is_owner(l.user_id))) then raise exception 'protected identity' using errcode='42501';end if;
 update squadron_staff.personnel set rank='Сержант' where id=p_person;
 update squadron_staff.links set custom_grants='{}'::text[] where person_id=p_person;
 insert into squadron_staff.records(person_id,kind,body,actor,author,target_rank,status) values(p_person,'rank','Рядовой → Сержант: '||why,auth.uid(),squadron_staff.author(auth.uid()),'Сержант','closed');
 perform squadron_staff.log('roster',p_person,null,jsonb_build_object('operation','update','nick',target.nick,'rank','Сержант','active',true,'reason','Рядовой → Сержант: '||why));
 return jsonb_build_object('id',p_person,'rank','Сержант');
end $$;
revoke all on function public.staff_roster_promote(uuid,text) from public,anon,authenticated;
grant execute on function public.staff_roster_promote(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
select to_regprocedure('public.staff_roster_promote(uuid,text)') is not null as rpc_exists,
has_function_privilege('anon','public.staff_roster_promote(uuid,text)','EXECUTE') as anonymous_can_promote,
has_function_privilege('authenticated','public.staff_roster_promote(uuid,text)','EXECUTE') as authenticated_rpc;
