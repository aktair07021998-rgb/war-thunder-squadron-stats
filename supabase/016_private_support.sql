-- 016: private developer support. Apply after 001_account_privileges.sql.
begin;
set local lock_timeout='5s';
create schema if not exists squadron_support;
revoke all on schema squadron_support from public, anon, authenticated;
create table if not exists squadron_support.threads(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete restrict,
 subject text not null check(char_length(subject) between 1 and 120),
 app_version text not null check(char_length(app_version)<=32),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(author_id<>owner_id)
);
create table if not exists squadron_support.messages(
 id bigint generated always as identity primary key,
 thread_id uuid not null references squadron_support.threads(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 4000),
 created_at timestamptz not null default now(), read_at timestamptz,
 check(sender_id<>recipient_id)
);
create index if not exists support_thread_author on squadron_support.threads(author_id,updated_at desc);
create index if not exists support_thread_owner on squadron_support.threads(owner_id,updated_at desc);
create index if not exists support_message_thread on squadron_support.messages(thread_id,id);
create index if not exists support_unread on squadron_support.messages(recipient_id,thread_id) where read_at is null;
alter table squadron_support.threads enable row level security;
alter table squadron_support.messages enable row level security;
revoke all on all tables in schema squadron_support from public,anon,authenticated;
revoke all on all sequences in schema squadron_support from public,anon,authenticated;

create table if not exists squadron_support.approvals(
 user_id uuid primary key references auth.users(id) on delete cascade,
 approved boolean not null default false,
 changed_by uuid not null references auth.users(id) on delete restrict,
 changed_at timestamptz not null default now()
);
alter table squadron_support.approvals enable row level security;
revoke all on squadron_support.approvals from public,anon,authenticated;
create or replace function squadron_support.is_approved(p_who uuid)
returns boolean language sql stable set search_path='' as $$
 select squadron_access.is_account(p_who) and (squadron_access.is_owner(p_who) or exists(select 1 from squadron_support.approvals a where a.user_id=p_who and a.approved));
$$;
revoke all on function squadron_support.is_approved(uuid) from public,anon,authenticated;
-- Serialize changes of permission and sends for each account.
create or replace function squadron_support.require_sender(p_who uuid)
returns void language plpgsql set search_path='' as $$
begin
 if not squadron_access.is_account(p_who) then raise exception 'account required' using errcode='42501';end if;
 if squadron_access.is_owner(p_who) then return;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('support-approval:'||p_who::text,0));
 if not squadron_support.is_approved(p_who) then raise exception 'developer approval required' using errcode='42501';end if;
end;$$;
revoke all on function squadron_support.require_sender(uuid) from public,anon,authenticated;
create or replace function public.support_accounts(p_query text default '',p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 if p_query is null or char_length(p_query)>64 or p_offset is null or p_offset<0 then raise exception 'invalid filter' using errcode='22023';end if;
 return jsonb_build_object('has_more',(select count(*)>p_offset::bigint+50 from auth.users u where squadron_access.is_account(u.id) and not squadron_access.is_owner(u.id) and strpos(split_part(u.email,'@',1),lower(trim(p_query)))>0),
 'accounts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.nickname,q.user_id),'[]'::jsonb) from (
 select u.id user_id,split_part(u.email,'@',1) nickname,coalesce(a.approved,false) approved,a.changed_at
 from auth.users u left join squadron_support.approvals a on a.user_id=u.id
 where squadron_access.is_account(u.id) and not squadron_access.is_owner(u.id) and strpos(split_part(u.email,'@',1),lower(trim(p_query)))>0
 order by split_part(u.email,'@',1),u.id offset p_offset limit 50) q));
end;$$;
create or replace function public.support_set_approval(p_user uuid,p_approved boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid();
begin
 if not squadron_access.is_owner(who) then raise exception 'owner required' using errcode='42501';end if;
 if not squadron_access.is_account(p_user) or squadron_access.is_owner(p_user) or p_approved is null then raise exception 'invalid account' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('support-approval:'||p_user::text,0));
 insert into squadron_support.approvals(user_id,approved,changed_by) values(p_user,p_approved,who)
 on conflict(user_id) do update set approved=excluded.approved,changed_by=excluded.changed_by,changed_at=now();
 return jsonb_build_object('approved',p_approved);
end;$$;
revoke all on function public.support_accounts(text,integer),public.support_set_approval(uuid,boolean) from public,anon,authenticated;
grant execute on function public.support_accounts(text,integer),public.support_set_approval(uuid,boolean) to authenticated;

create or replace function squadron_support.allowed(p_thread uuid,p_who uuid)
returns boolean language sql stable set search_path='' as $$
 select squadron_support.is_approved(p_who) and exists(
 select 1 from squadron_support.threads t where t.id=p_thread and
 (t.author_id=p_who or (t.owner_id=p_who and squadron_access.is_owner(p_who))));
$$;
revoke all on function squadron_support.allowed(uuid,uuid) from public,anon,authenticated;

create or replace function public.support_create(p_subject text,p_body text,p_version text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); target uuid; tid uuid;
begin
 if not squadron_access.is_account(who) or squadron_access.is_owner(who) then raise exception 'member required' using errcode='42501';end if;
 perform squadron_support.require_sender(who);
 select o.user_id into target from squadron_access.owner_account o where squadron_access.is_owner(o.user_id);
 if target is null then raise exception 'developer unavailable' using errcode='55000';end if;
 if p_subject is null or char_length(trim(p_subject)) not between 1 and 120 or p_body is null or char_length(trim(p_body)) not between 1 and 4000 or p_version is null or char_length(p_version)>32 then raise exception 'invalid report' using errcode='22023';end if;
 insert into squadron_support.threads(author_id,owner_id,subject,app_version) values(who,target,trim(p_subject),p_version) returning id into tid;
 insert into squadron_support.messages(thread_id,sender_id,recipient_id,body) values(tid,who,target,trim(p_body));
 return jsonb_build_object('id',tid);
end;$$;
create or replace function public.support_list(p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who uuid:=auth.uid(); own boolean;
begin
 if not squadron_access.is_account(who) then raise exception 'account required' using errcode='42501';end if;
 if p_offset is null or p_offset<0 then raise exception 'invalid offset' using errcode='22023';end if;
 own:=squadron_access.is_owner(who);
 if not squadron_support.is_approved(who) then return jsonb_build_object('approved',false,'unread',0,'has_more',false,'threads','[]'::jsonb);end if;
 return jsonb_build_object('approved',true,'unread',(select count(*) from squadron_support.messages m join squadron_support.threads t on t.id=m.thread_id where m.recipient_id=who and m.read_at is null and (t.author_id=who or (own and t.owner_id=who))),
 'has_more',(select count(*)>p_offset::bigint+25 from squadron_support.threads t where t.author_id=who or (own and t.owner_id=who)),
 'threads',(select coalesce(jsonb_agg(to_jsonb(q) order by q.updated_at desc,q.id),'[]'::jsonb) from (
 select t.id,t.subject,t.app_version,t.updated_at,split_part(u.email,'@',1) author,
 (select count(*) from squadron_support.messages m where m.thread_id=t.id and m.recipient_id=who and m.read_at is null) unread
 from squadron_support.threads t join auth.users u on u.id=t.author_id
 where t.author_id=who or (own and t.owner_id=who) order by t.updated_at desc,t.id offset p_offset limit 25) q));
end;$$;
create or replace function public.support_read(p_thread uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who uuid:=auth.uid(); result jsonb;
begin
 if not squadron_support.allowed(p_thread,who) then raise exception 'access denied' using errcode='42501';end if;
 select jsonb_build_object('id',t.id,'subject',t.subject,'app_version',t.app_version,'messages',
 (select coalesce(jsonb_agg(jsonb_build_object('id',m.id::text,'body',m.body,'created_at',m.created_at,'read_at',m.read_at,'incoming',m.recipient_id=who,'author',case when m.sender_id=t.owner_id then 'Разработчик' else split_part(u.email,'@',1) end) order by m.id),'[]'::jsonb)
 from squadron_support.messages m join auth.users u on u.id=m.sender_id where m.thread_id=t.id)) into result
 from squadron_support.threads t where t.id=p_thread;
 return result;
end;$$;
create or replace function public.support_reply(p_thread uuid,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); t squadron_support.threads%rowtype; target uuid;
begin
 if not squadron_support.allowed(p_thread,who) then raise exception 'access denied' using errcode='42501';end if;
 perform squadron_support.require_sender(who);
 if p_body is null or char_length(trim(p_body)) not between 1 and 4000 then raise exception 'invalid message' using errcode='22023';end if;
 select * into strict t from squadron_support.threads where id=p_thread for update;
 if not squadron_access.is_owner(t.owner_id) then raise exception 'developer unavailable' using errcode='55000';end if;
 target:=case when who=t.owner_id then t.author_id else t.owner_id end;
 if not squadron_access.is_account(target) then raise exception 'recipient unavailable' using errcode='55000';end if;
 insert into squadron_support.messages(thread_id,sender_id,recipient_id,body) values(p_thread,who,target,trim(p_body));
 update squadron_support.threads set updated_at=clock_timestamp() where id=p_thread;
 return jsonb_build_object('id',p_thread);
end;$$;
create or replace function public.support_ack(p_thread uuid,p_ids bigint[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); n integer;
begin
 if not squadron_support.allowed(p_thread,who) then raise exception 'access denied' using errcode='42501';end if;
 if p_ids is null then raise exception 'invalid ids' using errcode='22023';end if;
 update squadron_support.messages set read_at=now() where thread_id=p_thread and recipient_id=who and id=any(p_ids) and read_at is null;
 get diagnostics n=row_count;return jsonb_build_object('marked',n);
end;$$;
revoke all on function public.support_create(text,text,text),public.support_list(integer),public.support_read(uuid),public.support_reply(uuid,text),public.support_ack(uuid,bigint[]) from public,anon,authenticated;
grant execute on function public.support_create(text,text,text),public.support_list(integer),public.support_read(uuid),public.support_reply(uuid,text),public.support_ack(uuid,bigint[]) to authenticated;
notify pgrst,'reload schema';
commit;
select to_regprocedure('public.support_list(integer)') is not null as support_ready,
 has_function_privilege('anon','public.support_list(integer)','EXECUTE') as guest_access,
 has_function_privilege('authenticated','public.support_create(text,text,text)','EXECUTE') as account_access;
