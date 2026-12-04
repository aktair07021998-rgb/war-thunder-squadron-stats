-- Safe live verification after 013–015. Run as project administrator in SQL Editor.
-- Only a unique temporary participant is touched. All test rows and read states
-- are reverted by the inner exception block, even if the outer statement commits.
-- Identity sequence numbers can advance; no real roster rows are changed.
do $$
declare
 owner_id uuid;
 officer_id uuid;
 actor_id uuid;
 test_nick text:='Roster_SQL_Test_'||replace(gen_random_uuid()::text,'-','');
 test_id uuid;
 add_event bigint;
 delete_event bigint;
 expected_count integer;
 actual_count integer;
 payload jsonb;
 check_officer boolean:=false;
begin
 select user_id into owner_id from squadron_access.owner_account
 where squadron_access.is_account(user_id) limit 1;
 if owner_id is null then raise exception 'No active owner found';end if;
 select l.user_id into officer_id from squadron_staff.links l
 join squadron_staff.personnel p on p.id=l.person_id
 where p.active and p.rank in ('Офицер','Заместитель командира','Командир')
 and not squadron_access.is_owner(l.user_id)
 and array['read','roster-add','roster-status']::text[] <@ squadron_staff.grants(l.user_id)
 limit 1;
 actor_id:=coalesce(officer_id,owner_id);
 check_officer:=officer_id is not null;
 begin
  perform set_config('request.jwt.claim.sub',actor_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor_id,'role','authenticated')::text,true);
  if auth.uid() is distinct from actor_id then raise exception 'Test identity not set';end if;
  if check_officer then
   begin
    perform public.staff_roster_add(test_nick,'Офицер',squadron_staff.roster_profile_url(test_nick));
    raise exception 'Officer was allowed to appoint officer';
   exception when insufficient_privilege then null;
   end;
  end if;
  test_id:=(public.staff_roster_add(test_nick,'Рядовой',squadron_staff.roster_profile_url(test_nick))->>'id')::uuid;
  if not exists(select 1 from squadron_staff.personnel where id=test_id and active and rank='Рядовой') then raise exception 'Add failed';end if;
  select id into add_event from squadron_staff.audit where person_id=test_id and detail->>'operation'='add';
  select count(*) into expected_count from (
   select l.user_id from squadron_staff.links l join squadron_staff.personnel p on p.id=l.person_id
   where p.active and p.rank in ('Офицер','Заместитель командира','Командир')
   union select user_id from squadron_access.owner_account
  ) recipients where 'read'=any(squadron_staff.grants(user_id));
  select count(*) into actual_count from squadron_staff.inbox where event_id=add_event;
  if add_event is null or actual_count<>expected_count or not exists(select 1 from squadron_staff.inbox where event_id=add_event and user_id=owner_id) then raise exception 'Add notification recipient check failed';end if;
  perform public.staff_roster_promote(test_id,'Rollback test');
  if not exists(select 1 from squadron_staff.personnel where id=test_id and rank='Сержант') then raise exception 'Promotion failed';end if;
  perform public.staff_roster_delete(test_id,'Rollback test');
  if exists(select 1 from squadron_staff.personnel where id=test_id) or exists(select 1 from squadron_staff.aliases where person_id=test_id) then raise exception 'Deletion failed';end if;
  select id into delete_event from squadron_staff.audit where action='roster' and detail->>'operation'='delete' and detail->>'nick'=test_nick;
  select count(*) into actual_count from squadron_staff.inbox where event_id=delete_event;
  if delete_event is null or actual_count<>expected_count then raise exception 'Delete notification recipient check failed';end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  payload:=public.staff_inbox(true);
  if not exists(select 1 from jsonb_array_elements(payload->'items') x where x->>'id'=delete_event::text and x->>'operation'='delete' and x->>'nick'=test_nick and x->>'body'='Rollback test' and x->>'rank'='Сержант' and x->>'person_id' is null) then raise exception 'Delete notification content failed';end if;
  perform public.staff_inbox_read(array[delete_event::text]);
  if not exists(select 1 from squadron_staff.inbox where event_id=delete_event and user_id=owner_id and read_at is not null) or exists(select 1 from squadron_staff.inbox where event_id=delete_event and user_id<>owner_id and read_at is not null) then raise exception 'Independent read state failed';end if;
  test_id:=(public.staff_roster_add(test_nick,'Сержант',squadron_staff.roster_profile_url(test_nick))->>'id')::uuid;
  if not exists(select 1 from squadron_staff.personnel where id=test_id and rank='Сержант') then raise exception 'Re-add failed';end if;
  raise exception using errcode='ZX001',message='Rollback verified test changes';
 exception when sqlstate 'ZX001' then
  raise notice 'All checks passed; test changes rolled back. Officer role checked: %; recipients: %',check_officer,expected_count;
 end;
 if exists(select 1 from squadron_staff.personnel where nick=test_nick) or exists(select 1 from squadron_staff.audit where detail->>'nick'=test_nick) then raise exception 'Rollback check failed';end if;
end $$;
select true as rollback_test_passed, (select count(*) from squadron_staff.personnel where active) as active_members;
