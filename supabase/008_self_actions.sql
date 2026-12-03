-- Self-action policy: leave and replies allowed, no self discipline or career actions.
begin;
create or replace function public.staff_add(p_person uuid,p_kind text,p_body text,p_starts timestamptz default null,p_ends timestamptz default null,p_platform text default null,p_target_rank text default null,p_parent uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare g text; i uuid; s timestamptz:=coalesce(p_starts,now());
begin
 perform squadron_staff.require('read');
 if p_kind not in ('leave','comment') and exists(select 1 from squadron_staff.links where user_id=auth.uid() and person_id=p_person) then raise exception 'self action forbidden' using errcode='42501';end if;
 g:=case p_kind when 'note' then 'note' when 'comment' then 'comment' when 'warning' then 'discipline' when 'ban' then 'discipline' when 'mute' then 'discipline' when 'review' then 'review' when 'leave' then 'leave' when 'exemption' then 'exemption' when 'promote' then 'career' when 'demote' then 'career' when 'exclude' then 'career' when 'tag' then 'tag' else null end;
 if g is null then raise exception 'invalid kind' using errcode='22023';end if;perform squadron_staff.require(g);
 if not exists(select 1 from squadron_staff.personnel where id=p_person) or p_body is null or char_length(trim(p_body)) not between 1 and 2000 then raise exception 'invalid record' using errcode='22023';end if;
 if p_ends is not null and p_ends<=s then raise exception 'invalid end date' using errcode='22023';end if;
 if p_kind in ('leave','exemption') and p_ends is null then raise exception 'end date required' using errcode='22023';end if;
 if p_kind in ('ban','mute') and (p_platform is null or p_platform not in ('Discord','War Thunder','Другое')) then raise exception 'platform required' using errcode='22023';end if;
 if p_kind in ('promote','demote') and (p_target_rank is null or p_target_rank not in ('Рядовой','Сержант','Офицер','Заместитель командира','Командир')) then raise exception 'rank required' using errcode='22023';end if;
 if p_kind in ('promote','demote') and not exists(select 1 from squadron_staff.personnel p where p.id=p_person and case when p_kind='promote' then array_position(array['Рядовой','Сержант','Офицер','Заместитель командира','Командир']::text[],p_target_rank)>array_position(array['Рядовой','Сержант','Офицер','Заместитель командира','Командир']::text[],p.rank) else array_position(array['Рядовой','Сержант','Офицер','Заместитель командира','Командир']::text[],p_target_rank)<array_position(array['Рядовой','Сержант','Офицер','Заместитель командира','Командир']::text[],p.rank) end) then raise exception 'rank direction invalid' using errcode='22023';end if;
 if p_kind='comment' and (p_parent is null or not exists(select 1 from squadron_staff.records where id=p_parent and person_id=p_person)) then raise exception 'comment target required' using errcode='22023';end if;
 if p_kind<>'comment' and p_parent is not null then raise exception 'invalid parent' using errcode='22023';end if;
 insert into squadron_staff.records(person_id,kind,body,actor,author,starts_at,ends_at,platform,target_rank,parent_id) values(p_person,p_kind,trim(p_body),auth.uid(),squadron_staff.author(auth.uid()),s,p_ends,p_platform,p_target_rank,p_parent) returning id into i;
 perform squadron_staff.log('add:'||p_kind,p_person,i,jsonb_build_object('kind',p_kind,'ends_at',p_ends));
 return jsonb_build_object('id',i);
end;$$;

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
 elsif r.kind in ('review','leave','exemption','tag') then
 if p_status is distinct from 'closed' then raise exception 'invalid transition' using errcode='22023';end if;
 perform squadron_staff.require(r.kind);
 else raise exception 'record cannot be closed' using errcode='22023';end if;
 update squadron_staff.records set status=p_status where id=p_record;
 perform squadron_staff.log('close:'||p_status,r.person_id,r.id,jsonb_build_object('before',r.status,'reason',p_reason));
 return jsonb_build_object('status',p_status);
end;$$;
commit;
