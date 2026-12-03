-- Local disposable test only.
begin;
insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values
 ('00000000-0000-0000-0000-000000000001','owner_test@accounts.example.com',now(),now()),
 ('00000000-0000-0000-0000-000000000002','member_test@accounts.example.com',now(),now()),
 ('00000000-0000-0000-0000-000000000003','other_test@accounts.example.com',now(),now());
insert into squadron_access.owner_account(user_id) values('00000000-0000-0000-0000-000000000001');
set local role anon;
do $$begin begin perform public.app_activity_ping('home');raise exception 'guest write';exception when insufficient_privilege then null;end;end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
select public.app_activity_ping('roster');
select public.app_activity_ping('roster');
do $$begin
 begin perform public.app_activity_report();raise exception 'member report';exception when insufficient_privilege then null;end;
 begin perform public.app_activity_ping('owner');raise exception 'false owner section';exception when insufficient_privilege then null;end;
 begin perform public.app_activity_ping('dossier');raise exception 'false staff section';exception when insufficient_privilege then null;end;
 begin perform public.app_activity_ping('secret text');raise exception 'arbitrary text';exception when invalid_parameter_value then null;end;
 begin perform * from squadron_activity.events;raise exception 'direct read';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$declare r jsonb:=public.app_activity_report();begin
 if jsonb_array_length(r->'accounts')<>3 or jsonb_array_length(r->'events')<>1 or r->'events'->0->>'section'<>'roster' then raise exception 'bad report or duplicate';end if;
 if jsonb_array_length(public.app_activity_report('00000000-0000-0000-0000-000000000003')->'events')<>0 then raise exception 'bad filter';end if;
end$$;
rollback;
\echo Activity: owner only report, authenticated account attribution, section allowlist and deduplication.
