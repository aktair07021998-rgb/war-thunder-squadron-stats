\set ON_ERROR_STOP on
insert into auth.users(id,email,email_confirmed_at) values
 ('10000000-0000-0000-0000-000000000001','owner@accounts.example.com',now()),
 ('10000000-0000-0000-0000-000000000002','alice@accounts.example.com',now()),
 ('10000000-0000-0000-0000-000000000003','bob@accounts.example.com',now());
insert into squadron_access.owner_account(user_id) values('10000000-0000-0000-0000-000000000001');
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (public.support_list(0)->>'approved')::boolean then raise exception 'default approval';end if;
 begin perform public.support_create('Spam','unapproved','1.14.0');raise exception 'unapproved create succeeded';exception when insufficient_privilege then null;end;
 begin perform public.support_set_approval(auth.uid(),true);raise exception 'self approval succeeded';exception when insufficient_privilege then null;end;
 begin perform public.support_accounts('',0);raise exception 'account list leaked';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
select public.support_set_approval('10000000-0000-0000-0000-000000000002',true);
select public.support_set_approval('10000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
select set_config('test.thread',public.support_create('Ошибка','private body','1.14.0')->>'id',false);
do $$ begin if jsonb_array_length(public.support_list(0)->'threads')<>1 then raise exception 'sender list';end if;end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',false);
do $$ begin
 if jsonb_array_length(public.support_list(0)->'threads')<>0 then raise exception 'other user sees thread';end if;
 begin perform public.support_read(current_setting('test.thread')::uuid);raise exception 'unauthorized read succeeded';exception when insufficient_privilege then null;end;
 begin perform public.support_reply(current_setting('test.thread')::uuid,'intrusion');raise exception 'unauthorized reply succeeded';exception when insufficient_privilege then null;end;
 begin perform public.support_ack(current_setting('test.thread')::uuid,array[1::bigint]);raise exception 'unauthorized ack succeeded';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
do $$ begin if (public.support_list(0)->>'unread')::integer<>1 then raise exception 'owner unread';end if;end $$;
select public.support_ack(current_setting('test.thread')::uuid,array[1::bigint]);
select public.support_reply(current_setting('test.thread')::uuid,'owner reply');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (public.support_list(0)->>'unread')::integer<>1 or jsonb_array_length(public.support_read(current_setting('test.thread')::uuid)->'messages')<>2 then raise exception 'member reply';end if;
end $$;
select public.support_ack(current_setting('test.thread')::uuid,array[2::bigint]);
do $$ begin if (public.support_list(0)->>'unread')::integer<>0 then raise exception 'read sync';end if;end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
select public.support_set_approval('10000000-0000-0000-0000-000000000002',false);
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (public.support_list(0)->>'approved')::boolean or jsonb_array_length(public.support_list(0)->'threads')<>0 then raise exception 'revoked list';end if;
 begin perform public.support_reply(current_setting('test.thread')::uuid,'revoked spam');raise exception 'revoked reply succeeded';exception when insufficient_privilege then null;end;
 begin perform public.support_read(current_setting('test.thread')::uuid);raise exception 'revoked read succeeded';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.support_list(integer)','EXECUTE') or has_table_privilege('authenticated','squadron_support.messages','SELECT') then raise exception 'permissions';end if;
end $$;
