-- Local disposable test only.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-000000000001','owner_test@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000002','officer_test@accounts.example.com',now()),
 ('00000000-0000-0000-0000-000000000003','ordinary_test@accounts.example.com',now());
insert into squadron_access.owner_account(user_id) values('00000000-0000-0000-0000-000000000001');
insert into squadron_staff.links(user_id,person_id,confirmed_by)
 select '00000000-0000-0000-0000-000000000002',id,'00000000-0000-0000-0000-000000000001' from squadron_staff.personnel where nick='__ЧИЖ__';
select set_config('test.target',(select id::text from squadron_staff.personnel where nick='SHAMAN313'),true);
set local role anon;
do $$begin begin perform public.staff_actions();raise exception 'guest read';exception when insufficient_privilege then null;end;end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('test.ban',public.staff_add(current_setting('test.target')::uuid,'ban','initial reason',null,null,'Discord')->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
select public.staff_add(current_setting('test.target')::uuid,'comment','officer comment',null,null,null,null,current_setting('test.ban')::uuid);
do $$begin begin perform public.staff_audit();raise exception 'global audit leaked';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_close(current_setting('test.ban')::uuid,'revoked','removed by owner');
select public.staff_set_grants('00000000-0000-0000-0000-000000000002',array['read','comment']);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$declare a jsonb:=public.staff_actions();begin
 if jsonb_array_length(a)<>3 then raise exception 'missing events or private admin event leaked';end if;
 if not exists(select 1 from jsonb_array_elements(a) x where x->>'action'='close:revoked' and x->>'body'='removed by owner' and x->>'nick'='SHAMAN313' and (x->>'mine')::boolean=false) then raise exception 'missing close attribution';end if;
 if not exists(select 1 from jsonb_array_elements(a) x where x->>'action'='add:comment' and x->>'parent_kind'='ban' and (x->>'mine')::boolean=true and x->>'author'='officer_test') then raise exception 'comment attribution missing';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$begin begin perform public.staff_actions();raise exception 'ordinary read';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.staff_set_grants('00000000-0000-0000-0000-000000000002','{}');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin begin perform public.staff_actions();raise exception 'revoked reader';exception when insufficient_privilege then null;end;end$$;
rollback;
\echo Shared staff events: all authorized readers see add/comment/close, admin audit excluded.
