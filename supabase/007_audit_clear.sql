-- Clear the global officer journal view only, preserving immutable source events.
begin;
create table if not exists squadron_staff.audit_view_state (
 singleton boolean primary key default true check(singleton),
 through_id bigint not null default 0,
 cleared_at timestamptz not null default now(),
 cleared_by uuid not null
);
alter table squadron_staff.audit_view_state enable row level security;
revoke all on squadron_staff.audit_view_state from public,anon,authenticated;
create or replace function public.staff_audit_clear() returns jsonb
language plpgsql security definer set search_path='' as $$
declare cutoff bigint; old_cutoff bigint;
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 -- Serialize with audit inserts so no in-flight old event disappears silently.
 lock table squadron_staff.audit in share row exclusive mode;
 select coalesce(max(id),0) into cutoff from squadron_staff.audit;
 select coalesce((select through_id from squadron_staff.audit_view_state where singleton),0) into old_cutoff;
 insert into squadron_staff.audit_view_state(singleton,through_id,cleared_at,cleared_by)
 values(true,greatest(cutoff,old_cutoff),now(),auth.uid())
 on conflict(singleton) do update set through_id=greatest(squadron_staff.audit_view_state.through_id,excluded.through_id),cleared_at=excluded.cleared_at,cleared_by=excluded.cleared_by;
 return jsonb_build_object('through_id',cutoff);
end;$$;
create or replace function public.staff_audit(p_person uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');if p_person is null then perform squadron_staff.require('audit');end if;
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]') from (select a.*,p.nick from squadron_staff.audit a left join squadron_staff.personnel p on p.id=a.person_id where (p_person is not null or a.id>coalesce((select through_id from squadron_staff.audit_view_state where singleton),0)) and (p_person is null or a.person_id=p_person) and (p_person is null or a.action not in ('confirm','unlink','grants')) order by a.id desc limit 500) q);
end;$$;
revoke all on function public.staff_audit_clear() from public,anon,authenticated;
grant execute on function public.staff_audit_clear() to authenticated;
commit;
