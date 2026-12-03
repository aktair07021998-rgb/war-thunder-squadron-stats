-- Shared staff action feed. Apply after 002. Read-only, no changes to existing records or grants.
begin;
create or replace function public.staff_actions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.event_id desc),'[]'::jsonb) from (
 select a.id event_id,a.created_at,a.action,a.author,p.nick,r.person_id,r.id record_id,r.kind,
 case when a.action like 'close:%' then a.detail->>'reason' else r.body end body,
 r.platform,r.target_rank,r.starts_at,r.ends_at,
 case when r.kind='comment' then parent.kind end parent_kind,
 case when r.kind='comment' then parent.author end parent_author,
 (a.actor=auth.uid()) mine
 from squadron_staff.audit a
 join squadron_staff.records r on r.id=a.record_id and r.person_id=a.person_id
 join squadron_staff.personnel p on p.id=r.person_id
 left join squadron_staff.records parent on parent.id=r.parent_id
 where a.action='add:'||r.kind or a.action in ('close:revoked','close:approved','close:rejected','close:withdrawn','close:closed')
 order by a.created_at desc,a.id desc limit 500
 ) q);
end;$$;
revoke all on function public.staff_actions() from public,anon,authenticated;
grant execute on function public.staff_actions() to authenticated;
commit;
