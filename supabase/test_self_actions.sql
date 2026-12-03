-- LOCAL DISPOSABLE TEST DATABASE ONLY.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-000000000001','owner_test@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000002','officer_one@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000003','officer_two@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000004','ordinary_one@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000005','officer_fake@accounts.example.com',now());
insert into squadron_access.owner_account(user_id) values('00000000-0000-0000-0000-000000000001');
insert into squadron_staff.links(user_id,person_id,confirmed_by)
select u.id,p.id,'00000000-0000-0000-0000-000000000001' from auth.users u join squadron_staff.personnel p on p.nick=case u.email when 'officer_one@accounts.example.com' then 'dubler777' when 'officer_two@accounts.example.com' then '__ЧИЖ__' when 'ordinary_one@accounts.example.com' then 'SHAMAN313' end;
select set_config('test.target',(select id::text from squadron_staff.personnel where nick='SHAMAN313'),true);
select set_config('test.self',(select person_id::text from squadron_staff.links where user_id='00000000-0000-0000-0000-000000000002'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('test.warning',public.staff_add(current_setting('test.self')::uuid,'warning','Other officer warning')->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$declare k text;begin
 foreach k in array array['note','warning','ban','mute','review','exemption','promote','demote','exclude','tag'] loop
 begin perform public.staff_add(current_setting('test.self')::uuid,k,'Blocked');raise exception 'self action accepted: %',k;exception when insufficient_privilege then null;end;
 end loop;
 begin perform public.staff_close(current_setting('test.warning')::uuid,'revoked','Blocked');raise exception 'self close accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('test.leave',public.staff_add(current_setting('test.self')::uuid,'leave','Own leave',p_ends=>now()+interval '1 day')->>'id',true);
select public.staff_close(current_setting('test.leave')::uuid,'closed','Returned');
select public.staff_add(current_setting('test.self')::uuid,'comment','Reply to warning',p_parent=>current_setting('test.warning')::uuid);
select public.staff_add(current_setting('test.target')::uuid,'warning','Other player warning');
rollback;
