-- Archive historical dossier records without deleting their contents or audit trail.
begin;
alter table squadron_staff.records add column if not exists archived_at timestamptz;
alter table squadron_staff.records add column if not exists archived_by uuid;
create or replace function public.staff_history_archive(p_person uuid,p_records uuid[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r squadron_staff.records%rowtype; g text; n integer:=0; ids jsonb;
begin
 perform squadron_staff.require('read');
 if p_person is null then raise exception 'person required' using errcode='22023';end if;
 if p_records is not null then
  if cardinality(p_records)>500 or cardinality(p_records)=0 or array_position(p_records,null) is not null then raise exception 'invalid selection' using errcode='22023';end if;
  if exists(select 1 from squadron_staff.links where user_id=auth.uid() and person_id=p_person) then raise exception 'self action forbidden' using errcode='42501';end if;
  for r in select * from squadron_staff.records where person_id=p_person and id=any(p_records) order by id for update loop
   if r.archived_at is not null then raise exception 'already archived' using errcode='22023';end if;
   if not (r.kind='comment' or r.status<>'open' or (r.ends_at is not null and r.ends_at<=now())) then raise exception 'active record cannot be archived' using errcode='22023';end if;
   if not squadron_access.is_owner(auth.uid()) then
    g:=case when r.kind in ('warning','ban','mute') then 'discipline' when r.kind in ('promote','demote','exclude','rank') then 'career' else r.kind end;
    perform squadron_staff.require(g);
    if r.actor is distinct from auth.uid() and not coalesce('revoke-any'=any(squadron_staff.grants(auth.uid())),false) then raise exception 'not your record' using errcode='42501';end if;
   end if;
   update squadron_staff.records set archived_at=now(),archived_by=auth.uid() where id=r.id;
   perform squadron_staff.log('archive:record',p_person,r.id,jsonb_build_object('kind',r.kind,'status',r.status));
   n:=n+1;
  end loop;
  if n<>cardinality(p_records) then raise exception 'record selection changed' using errcode='22023';end if;
 end if;
 select coalesce(jsonb_agg(id),'[]'::jsonb) into ids from squadron_staff.records where person_id=p_person and archived_at is not null;
 return jsonb_build_object('archived',ids,'count',n);
end;$$;
revoke all on function public.staff_history_archive(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.staff_history_archive(uuid,uuid[]) to authenticated;
commit;
