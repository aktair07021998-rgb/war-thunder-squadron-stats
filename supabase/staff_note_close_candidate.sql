-- Candidate based on migration 008. Verify live staff_close definition before applying; do not overwrite later changes.
begin;
create or replace function public.staff_close(p_record uuid,p_status text,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r squadron_staff.records%rowtype;
begin
 perform squadron_staff.require('read');
 if p_reason is null or char_length(trim(p_reason)) not between 1 and 2000 then raise exception 'reason required' using errcode='22023';end if;
 select * into r from squadron_staff.records where id=p_record for update;
 if not found or r.status<>'open' then raise exception 'not open' using errcode='22023';end if;
 if exists(select 1 from squadron_staff.links where user_id=auth.uid() and person_id=r.person_id) and not (r.kind='leave' and r.actor=auth.uid() and p_status='closed') then raise exception 'self action forbidden' using errcode='42501';end if;
 if r.kind in ('warning','ban','mute') then
 if p_status is distinct from 'revoked' then raise exception 'invalid transition' using errcode='22023';end if;
 if not ('revoke-any'=any(squadron_staff.grants(auth.uid()))) then perform squadron_staff.require('revoke-own');if r.actor<>auth.uid() then raise exception 'not your record' using errcode='42501';end if;end if;
 elsif r.kind in ('promote','demote','exclude') then
 if p_status is null or p_status not in ('approved','rejected','withdrawn') then raise exception 'invalid transition' using errcode='22023';end if;
 if p_status='withdrawn' and r.actor=auth.uid() then perform squadron_staff.require('career');else perform squadron_staff.require('career-decide');end if;
 elsif r.kind='note' then
 if p_status is distinct from 'closed' then raise exception 'invalid transition' using errcode='22023';end if;
 perform squadron_staff.require('note');
 if r.actor<>auth.uid() and not squadron_access.is_owner(auth.uid()) and not ('revoke-any'=any(squadron_staff.grants(auth.uid()))) then raise exception 'not your record' using errcode='42501';end if;
 elsif r.kind in ('review','leave','exemption','tag') then
 if p_status is distinct from 'closed' then raise exception 'invalid transition' using errcode='22023';end if;
 perform squadron_staff.require(r.kind);
 else raise exception 'record cannot be closed' using errcode='22023';end if;
 update squadron_staff.records set status=p_status where id=p_record;
 perform squadron_staff.log('close:'||p_status,r.person_id,r.id,jsonb_build_object('before',r.status,'reason',p_reason));
 return jsonb_build_object('status',p_status);
end;$$;
revoke all on function public.staff_close(uuid,text,text) from public, anon, authenticated;
grant execute on function public.staff_close(uuid,text,text) to authenticated;
commit;
