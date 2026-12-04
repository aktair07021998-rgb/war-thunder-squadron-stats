-- Roster Core 1.0 / stage 5. Apply after 009 and 010.
-- The historical GitHub roster is already public. This endpoint publishes
-- ONLY active in-game nickname, rank and official profile URL. No internal IDs,
-- archived members, accounts, officer grants, reasons, audit or personal files.
begin;
set local lock_timeout='5s';
do $$
begin
 if to_regprocedure('public.staff_roster_status(uuid,boolean,text)') is null
 or to_regclass('squadron_staff.personnel') is null
 or not exists(select 1 from pg_catalog.pg_attribute
 where attrelid='squadron_staff.personnel'::regclass
 and attname='profile_url' and attgenerated='s' and not attisdropped)
 then raise exception 'Roster Core: migrations 009 and 010 required'; end if;
 if exists(select 1 from squadron_staff.personnel where active
 group by lower(normalize(btrim(nick),NFC)) having count(*)>1)
 then raise exception 'Roster Core: duplicate active nicknames; reconcile before activation'; end if;
end $$;

create or replace function public.roster_public()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('schema',1,'members',
 coalesce(jsonb_agg(jsonb_build_object('nick',p.nick,'rank',p.rank,'profile_url',p.profile_url) order by p.nick),'[]'::jsonb))
 from squadron_staff.personnel p where p.active;
$$;
revoke all on function public.roster_public() from public,anon,authenticated;
grant execute on function public.roster_public() to anon,authenticated;

do $$
declare payload jsonb:=public.roster_public();
begin
 if jsonb_typeof(payload->'members') is distinct from 'array'
 or jsonb_array_length(payload->'members') <> (select count(*) from squadron_staff.personnel where active)
 or exists(select 1 from jsonb_array_elements(payload->'members') as x(v)
 where jsonb_typeof(v) <> 'object' or not (v ?& array['nick','rank','profile_url'])
 or (v - array['nick','rank','profile_url']) <> '{}'::jsonb)
 or not has_function_privilege('anon','public.roster_public()','EXECUTE')
 or not has_function_privilege('authenticated','public.roster_public()','EXECUTE')
 or has_table_privilege('anon','squadron_staff.personnel','SELECT')
 or has_table_privilege('authenticated','squadron_staff.personnel','SELECT')
 then raise exception 'Roster Core: public projection validation failed';end if;
end $$;
notify pgrst,'reload schema';
commit;

select to_regprocedure('public.roster_public()') is not null as rpc_exists,
has_function_privilege('anon','public.roster_public()','EXECUTE') as guest_can_read,
has_table_privilege('anon','squadron_staff.personnel','SELECT') as guest_can_read_private_table,
jsonb_array_length(public.roster_public()->'members') as active_members;
