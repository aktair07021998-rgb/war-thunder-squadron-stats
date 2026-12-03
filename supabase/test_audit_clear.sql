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
select set_config('test.record',public.staff_add(current_setting('test.target')::uuid,'note','Keep this note')->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin begin perform public.staff_audit_clear();raise exception 'nonowner clear';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_audit_clear();
do $$begin if jsonb_array_length(public.staff_audit())<>0 then raise exception 'journal not cleared';end if;if jsonb_array_length(public.staff_audit(current_setting('test.target')::uuid))<>1 then raise exception 'dossier history lost';end if;if jsonb_array_length(public.staff_actions())<>1 then raise exception 'action feed lost';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin if (public.staff_inbox()->>'unread')::int<>1 then raise exception 'notification lost';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_add(current_setting('test.target')::uuid,'note','New journal event');
do $$begin if jsonb_array_length(public.staff_audit())<>1 then raise exception 'new event missing';end if;end$$;
rollback;
