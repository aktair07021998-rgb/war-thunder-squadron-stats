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
set local role anon;
do $$begin begin perform public.staff_inbox();raise exception 'guest read';exception when insufficient_privilege then null;end;end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('test.record',public.staff_add(current_setting('test.target')::uuid,'warning','test warning')->>'id',true);
do $$begin if (public.staff_inbox()->>'unread')::int<>0 then raise exception 'own action notified';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin if (public.staff_inbox()->>'unread')::int<>1 then raise exception 'first officer missing';end if;end$$;
select set_config('test.event',public.staff_inbox()->'items'->0->>'id',true);
select public.staff_inbox_read(array[current_setting('test.event')]);
do $$begin if (public.staff_inbox()->>'unread')::int<>0 or jsonb_array_length(public.staff_inbox()->'items')<>1 then raise exception 'read state';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$begin if (public.staff_inbox()->>'unread')::int<>1 then raise exception 'read not independent';end if;begin perform * from squadron_staff.inbox;raise exception 'direct table read';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
do $$begin begin perform public.staff_inbox();raise exception 'ordinary read';exception when insufficient_privilege then null;end;begin perform public.staff_inbox_read(array[current_setting('test.event')]);raise exception 'ordinary ack';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',true);
do $$begin begin perform public.staff_inbox();raise exception 'unverified read';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_close(current_setting('test.record')::uuid,'revoked','test close');
select public.staff_set_grants('00000000-0000-0000-0000-000000000002',array['read','note']);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin if (public.staff_inbox()->>'unread')::int<>2 then raise exception 'close or targeted grants missing';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$begin if (public.staff_inbox()->>'unread')::int<>2 then raise exception 'private grants leaked';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_set_grants('00000000-0000-0000-0000-000000000002','{}');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin begin perform public.staff_inbox();raise exception 'revoked read';exception when insufficient_privilege then null;end;end$$;
rollback;
\echo Officer inbox: delivery, per-account read status, targeted permissions, denied guest/ordinary/unverified/revoked access.
