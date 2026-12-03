-- LOCAL DISPOSABLE TEST DATABASE ONLY. Never apply to Supabase.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-000000000001','owner_test@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000002','dubler777@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000003','voice_verified@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000004','private_test@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000005','officer_test@accounts.example.com',now());
insert into squadron_access.owner_account(user_id) values('00000000-0000-0000-0000-000000000001');
do $$begin if (select count(*) from squadron_staff.personnel)<>94 then raise exception 'roster mismatch'; end if;end$$;
select set_config('test.commander',(select id::text from squadron_staff.personnel where nick='dubler777'),true);
select set_config('test.private',(select id::text from squadron_staff.personnel where nick='SHAMAN313'),true);
select set_config('test.officer',(select id::text from squadron_staff.personnel where nick='__ЧИЖ__'),true);
set local role anon;
do $$begin
 begin perform public.staff_list();raise exception 'guest got private data';exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin
 if jsonb_array_length(public.staff_my_access()->'grants')<>0 then raise exception 'same game nickname granted rights';end if;
 begin perform public.staff_list();raise exception 'unverified user got private data';exception when insufficient_privilege then null;end;
 begin perform public.staff_owner_data();raise exception 'unverified user got owner data';exception when insufficient_privilege then null;end;
 begin perform public.staff_set_grants(auth.uid(),array['read']);raise exception 'self promotion';exception when insufficient_privilege then null;end;
 begin perform public.staff_confirm(auth.uid(),current_setting('test.commander')::uuid,'FAKE');raise exception 'self confirmation';exception when insufficient_privilege then null;end;
 begin perform * from squadron_staff.records;raise exception 'direct table read';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
select set_config('test.code',public.staff_challenge()->>'code',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$begin
 begin perform public.staff_confirm('00000000-0000-0000-0000-000000000002',current_setting('test.commander')::uuid,current_setting('test.code'));raise exception 'wrong account accepted';exception when invalid_parameter_value then null;end;
 begin perform public.staff_confirm('00000000-0000-0000-0000-000000000003',current_setting('test.commander')::uuid,'WRONG');raise exception 'wrong code accepted';exception when invalid_parameter_value then null;end;
end$$;
select public.staff_confirm('00000000-0000-0000-0000-000000000003',current_setting('test.commander')::uuid,current_setting('test.code'));
do $$begin
 begin perform public.staff_confirm('00000000-0000-0000-0000-000000000003',current_setting('test.commander')::uuid,current_setting('test.code'));raise exception 'code replay';exception when invalid_parameter_value then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$begin
 if not (public.staff_my_access()->'grants' ? 'discipline') then raise exception 'confirmed commander has no grant';end if;
 if jsonb_array_length(public.staff_list())<>94 then raise exception 'roster read';end if;
end$$;
select set_config('test.ban',public.staff_add(current_setting('test.private')::uuid,'ban','test reason',null,now()+interval '1 day','Discord')->>'id',true);
select set_config('test.expired',public.staff_add(current_setting('test.private')::uuid,'mute','historical test',now()-interval '2 days',now()-interval '1 day','Discord')->>'id',true);
select set_config('test.note',public.staff_add(current_setting('test.private')::uuid,'note','test note')->>'id',true);
select public.staff_add(current_setting('test.private')::uuid,'comment','test comment',null,null,null,null,current_setting('test.note')::uuid);
select public.staff_add(current_setting('test.private')::uuid,'leave','test leave',null,now()+interval '3 days');
select public.staff_add(current_setting('test.private')::uuid,'exemption','test exemption',null,now()+interval '3 days');
select set_config('test.career',public.staff_add(current_setting('test.private')::uuid,'promote','test recommendation',null,null,null,'Сержант')->>'id',true);
select public.staff_close(current_setting('test.career')::uuid,'approved','test decision');
select public.staff_add(current_setting('test.private')::uuid,'review','test review');
select public.staff_add(current_setting('test.private')::uuid,'tag','test mark');
do $$begin
 if jsonb_array_length(public.staff_records(current_setting('test.private')::uuid))<>9 then raise exception 'dossier record count';end if;
 if jsonb_array_length(public.staff_expiry())<>1 then raise exception 'expiry missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.staff_records(null,true)) x where x->>'id'=current_setting('test.ban')) then raise exception 'active ban missing';end if;
 if exists(select 1 from jsonb_array_elements(public.staff_records(null,true)) x where x->>'id'=current_setting('test.expired')) then raise exception 'expired in active';end if;
end$$;
select public.staff_ack(current_setting('test.expired')::uuid);
do $$begin if jsonb_array_length(public.staff_expiry())<>0 then raise exception 'ack failed';end if;end$$;
select public.staff_close(current_setting('test.ban')::uuid,'revoked','test revocation');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
select set_config('test.code2',public.staff_challenge()->>'code',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',true);
select set_config('test.code3',public.staff_challenge()->>'code',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_confirm('00000000-0000-0000-0000-000000000004',current_setting('test.private')::uuid,current_setting('test.code2'));
select public.staff_confirm('00000000-0000-0000-0000-000000000005',current_setting('test.officer')::uuid,current_setting('test.code3'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
do $$begin
 if jsonb_array_length(public.staff_my_access()->'grants')<>0 then raise exception 'lower rank auto granted';end if;
 begin perform public.staff_list();raise exception 'lower rank read';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_set_grants('00000000-0000-0000-0000-000000000004',array['read','note']);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
select public.staff_add(current_setting('test.private')::uuid,'note','individual exception');
do $$begin
 begin perform public.staff_add(current_setting('test.private')::uuid,'ban','forged grant',null,null,'Discord');raise exception 'exception user ban';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',true);
do $$begin
 if not (public.staff_my_access()->'grants' ? 'discipline') then raise exception 'officer has no discipline';end if;
 begin perform public.staff_close(current_setting('test.expired')::uuid,'revoked','not mine');raise exception 'officer closed others record';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_set_grants('00000000-0000-0000-0000-000000000003','{}');
select public.staff_roster_update(current_setting('test.officer')::uuid,'__ЧИЖ__','Рядовой',true,'test rank change');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$begin
 begin perform public.staff_list();raise exception 'revoked account read';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',true);
do $$begin
 if jsonb_array_length(public.staff_my_access()->'grants')<>0 then raise exception 'demotion did not revoke';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_unlink('00000000-0000-0000-0000-000000000004','test unlink');
do $$begin if jsonb_array_length(public.staff_audit())<15 then raise exception 'audit missing';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
do $$begin if jsonb_array_length(public.staff_my_access()->'grants')<>0 then raise exception 'unlink failed';end if;end$$;
rollback;
\echo Officer Core: isolated SQL integration passed (identity, ranks, exceptions, records, expiry, audit, revocation).
