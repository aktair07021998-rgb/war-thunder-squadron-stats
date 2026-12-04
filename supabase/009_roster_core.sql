-- Roster Core 1.0 / stage 2
-- Candidate based on accounts-development/supabase/001,002,003-008.
-- Apply only to the existing dedicated project after taking a backup.
-- No data collection, no test players, no deletions.
begin;
set local lock_timeout = '5s';

-- Fail closed if server schema or current grant definitions differ.
do $$
declare
 old_all text[] := array['read','note','comment','discipline','revoke-own','revoke-any','review','leave','exemption','career','career-decide','rank','tag','audit'];
 old_officer text[] := array['read','note','comment','discipline','revoke-own','review','leave','career','tag'];
begin
 if to_regclass('squadron_staff.personnel') is null
 or to_regclass('squadron_staff.aliases') is null
 or to_regclass('squadron_staff.links') is null
 or to_regprocedure('squadron_staff.log(text,uuid,uuid,jsonb)') is null
 or to_regprocedure('squadron_staff.require(text)') is null
 or to_regprocedure('squadron_access.is_owner(uuid)') is null
 or to_regprocedure('squadron_access.is_account(uuid)') is null
 or to_regprocedure('squadron_staff.all_grants()') is null
 or to_regprocedure('squadron_staff.defaults(text)') is null
 or to_regprocedure('squadron_staff.grants(uuid)') is null
 then raise exception 'Roster Core: required existing schema is missing'; end if;
 if not coalesce(squadron_staff.all_grants() in (old_all, array_append(old_all,'roster-add')),false)
 or not coalesce(squadron_staff.defaults('Офицер') in (old_officer,array_append(old_officer,'roster-add')),false)
 then raise exception 'Roster Core: current grants differ; review before migration'; end if;
end $$;

-- Deterministic UTF-8 URL encoding compatible with encodeURIComponent.
create or replace function squadron_staff.roster_profile_url(p_nick text)
returns text language plpgsql immutable strict set search_path='' as $$
declare
 bytes bytea := convert_to(p_nick,'UTF8');
 out_url text := 'https://warthunder.com/ru/community/userinfo/?nick=';
 b integer;
 i integer;
begin
 for i in 0..length(bytes)-1 loop
   b := get_byte(bytes,i);
   if b between 65 and 90 or b between 97 and 122 or b between 48 and 57
      or b in (45,95,46,33,126,42,39,40,41) then
     out_url := out_url || chr(b);
   else
     out_url := out_url || '%' || upper(lpad(to_hex(b),2,'0'));
   end if;
 end loop;
 return out_url;
end $$;
revoke all on function squadron_staff.roster_profile_url(text) from public, anon, authenticated;

-- Generated link stays consistent even if the existing owner changes a nickname.
alter table squadron_staff.personnel
 add column if not exists profile_url text
 generated always as (squadron_staff.roster_profile_url(nick)) stored;

do $$
begin
 if not exists(select 1 from pg_catalog.pg_attribute
 where attrelid='squadron_staff.personnel'::regclass
 and attname='profile_url' and attgenerated='s' and not attisdropped)
 then raise exception 'Roster Core: conflicting profile_url column'; end if;
 if exists(select 1 from squadron_staff.personnel
 where profile_url is distinct from squadron_staff.roster_profile_url(nick))
 then raise exception 'Roster Core: conflicting profile URLs'; end if;
end $$;

-- Extend known privileges, retain existing custom_grants arrays unchanged.
create or replace function squadron_staff.all_grants()
returns text[] language sql immutable set search_path='' as $$
 select array['read','note','comment','discipline','revoke-own','revoke-any','review','leave','exemption','career','career-decide','rank','tag','audit','roster-add']::text[];
$$;
create or replace function squadron_staff.defaults(p_rank text)
returns text[] language sql immutable set search_path='' as $$
 select case when p_rank in ('Командир','Заместитель командира') then squadron_staff.all_grants()
 when p_rank='Офицер' then array['read','note','comment','discipline','revoke-own','review','leave','career','tag','roster-add']::text[]
 else '{}'::text[] end;
$$;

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
 lock table squadron_staff.personnel, squadron_staff.aliases in share row exclusive mode;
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

revoke all on function public.staff_roster_add(text,text,text) from public, anon, authenticated;
grant execute on function public.staff_roster_add(text,text,text) to authenticated;
revoke all on function squadron_staff.all_grants() from public, anon, authenticated;
revoke all on function squadron_staff.defaults(text) from public, anon, authenticated;

-- Verify without modifying any members.
do $$
begin
 if squadron_staff.roster_profile_url('Игрок #1@psn') <>
 'https://warthunder.com/ru/community/userinfo/?nick=%D0%98%D0%B3%D1%80%D0%BE%D0%BA%20%231%40psn'
 then raise exception 'Roster Core: URL encoding failed'; end if;
 if not ('roster-add'=any(squadron_staff.defaults('Офицер')))
 or 'roster-add'=any(squadron_staff.defaults('Рядовой'))
 or 'roster-add'=any(squadron_staff.defaults('Сержант'))
 or has_function_privilege('anon','public.staff_roster_add(text,text,text)','EXECUTE')
 or not has_function_privilege('authenticated','public.staff_roster_add(text,text,text)','EXECUTE')
 then raise exception 'Roster Core: grant verification failed'; end if;
end $$;
notify pgrst, 'reload schema';
commit;

-- Expected: rpc_exists = true, anonymous_can_add = false, authenticated_rpc = true.
select to_regprocedure('public.staff_roster_add(text,text,text)') is not null as rpc_exists,
 has_function_privilege('anon','public.staff_roster_add(text,text,text)','EXECUTE') as anonymous_can_add,
 has_function_privilege('authenticated','public.staff_roster_add(text,text,text)','EXECUTE') as authenticated_rpc;
