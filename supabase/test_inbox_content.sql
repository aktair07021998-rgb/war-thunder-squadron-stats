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
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('test.record',public.staff_add(current_setting('test.target')::uuid,'note','Original full text')->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$declare x jsonb:=public.staff_inbox()->'items'->0;begin if x->>'body' is distinct from 'Original full text' or x->>'record_id' is distinct from current_setting('test.record') then raise exception 'missing notice content';end if;end$$;
select set_config('test.reply',public.staff_add(current_setting('test.target')::uuid,'comment','Full reply',p_parent=>current_setting('test.record')::uuid)->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$declare x jsonb:=public.staff_inbox()->'items'->0;begin if x->>'body' is distinct from 'Full reply' or x->>'context_body' is distinct from 'Original full text' or x->>'record_id' is distinct from current_setting('test.reply') or coalesce(x->>'reply_to','')='' then raise exception 'missing reply context';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
do $$begin begin perform public.staff_inbox();raise exception 'ordinary read';exception when insufficient_privilege then null;end;end$$;
rollback;
