-- Account privileges 1.0; apply once to the dedicated Supabase project via SQL editor.
-- Owner is NOT automatically assigned. Bootstrap separately with the verified UUID.
-- No service_role or secret is required by the client.
begin;
create schema if not exists squadron_access;
revoke all on schema squadron_access from public, anon, authenticated;

create table if not exists squadron_access.owner_account (
 singleton boolean primary key default true check(singleton),
 user_id uuid not null unique references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
create table if not exists squadron_access.member_permissions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 permissions text[] not null,
 updated_at timestamptz not null default now()
);
create table if not exists squadron_access.permission_audit (
 id bigint generated always as identity primary key,
 actor_id uuid not null,
 target_id uuid not null,
 before_permissions text[] not null,
 after_permissions text[] not null,
 changed_at timestamptz not null default now()
);
alter table squadron_access.owner_account enable row level security;
alter table squadron_access.member_permissions enable row level security;
alter table squadron_access.permission_audit enable row level security;
revoke all on all tables in schema squadron_access from public, anon, authenticated;
revoke all on all sequences in schema squadron_access from public, anon, authenticated;

create or replace function squadron_access.default_permissions()
returns text[] language sql immutable set search_path = '' as $$
 select array['statistics','monitor','history','leaders','charts','csv','copy','journal','profile','archive','ranks','calendar','module-settings','personal-profile']::text[];
$$;
create or replace function squadron_access.is_account(p_user uuid)
returns boolean language sql stable set search_path = '' as $$
 select exists(select 1 from auth.users u where u.id=p_user and not coalesce(u.is_anonymous,false)
 and u.email ~ '^[a-z0-9_-]{3,24}@accounts[.]example[.]com$'
 and u.email_confirmed_at is not null);
$$;
create or replace function squadron_access.is_owner(p_user uuid)
returns boolean language sql stable set search_path = '' as $$
 select squadron_access.is_account(p_user) and exists(select 1 from squadron_access.owner_account o where o.user_id=p_user);
$$;
revoke all on function squadron_access.default_permissions() from public, anon, authenticated;
revoke all on function squadron_access.is_account(uuid) from public, anon, authenticated;
revoke all on function squadron_access.is_owner(uuid) from public, anon, authenticated;

-- Every exposed RPC validates the server-authenticated identity. No user metadata is trusted.
create or replace function public.squadron_my_access()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := auth.uid(); own boolean; perms text[];
begin
 if not squadron_access.is_account(who) then raise exception 'account required' using errcode='42501'; end if;
 own := squadron_access.is_owner(who);
 select m.permissions into perms from squadron_access.member_permissions m where m.user_id=who;
 return jsonb_build_object('role',case when own then 'owner' else 'member' end,
   'permissions',case when own then squadron_access.default_permissions() else coalesce(perms,squadron_access.default_permissions()) end);
end;
$$;

create or replace function public.squadron_list_accounts()
returns table(user_id uuid, nickname text, role text, permissions text[], registered_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501'; end if;
 return query select u.id,split_part(u.email,'@',1)::text,
   case when o.user_id is not null then 'owner'::text else 'member'::text end,
   case when o.user_id is not null then squadron_access.default_permissions() else coalesce(m.permissions,squadron_access.default_permissions()) end,
   u.created_at
 from auth.users u left join squadron_access.owner_account o on o.user_id=u.id
 left join squadron_access.member_permissions m on m.user_id=u.id
 where squadron_access.is_account(u.id) order by split_part(u.email,'@',1);
end;
$$;

create or replace function public.squadron_set_permissions(p_user uuid,p_permissions text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); permitted text[] := squadron_access.default_permissions(); before_list text[]; after_list text[];
begin
 if not squadron_access.is_owner(who) then raise exception 'owner required' using errcode='42501'; end if;
 if not squadron_access.is_account(p_user) or squadron_access.is_owner(p_user) then raise exception 'invalid target' using errcode='22023'; end if;
 if p_permissions is null or array_position(p_permissions,null) is not null or not p_permissions <@ permitted then
   raise exception 'unknown permission' using errcode='22023';
 end if;
 -- Serialize simultaneous edits, including first grant, for a given target.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select m.permissions into before_list from squadron_access.member_permissions m where m.user_id=p_user;
 before_list := coalesce(before_list,permitted);
 select coalesce(array_agg(p order by ord),'{}'::text[]) into after_list
 from unnest(permitted) with ordinality as x(p,ord) where p=any(p_permissions);
 if before_list is distinct from after_list then
   insert into squadron_access.member_permissions(user_id,permissions) values(p_user,after_list)
     on conflict(user_id) do update set permissions=excluded.permissions,updated_at=now();
   insert into squadron_access.permission_audit(actor_id,target_id,before_permissions,after_permissions)
     values(who,p_user,before_list,after_list);
 end if;
 return jsonb_build_object('permissions',after_list);
end;
$$;
revoke all on function public.squadron_my_access() from public, anon, authenticated;
revoke all on function public.squadron_list_accounts() from public, anon, authenticated;
revoke all on function public.squadron_set_permissions(uuid,text[]) from public, anon, authenticated;
grant execute on function public.squadron_my_access() to authenticated;
grant execute on function public.squadron_list_accounts() to authenticated;
grant execute on function public.squadron_set_permissions(uuid,text[]) to authenticated;
commit;
