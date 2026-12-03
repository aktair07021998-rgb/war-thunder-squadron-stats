-- Officer inbox 1.1: existing recipients and read grants unchanged.
begin;
create or replace function public.staff_inbox(p_unread boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return jsonb_build_object(
 'unread',(select count(*) from squadron_staff.inbox i where i.user_id=auth.uid() and i.read_at is null),
 'items',(select coalesce(jsonb_agg(to_jsonb(q) order by (q.read_at is null) desc,q.id desc),'[]') from (
 select a.id::text as id,a.action,a.author,a.created_at,a.person_id,p.nick,r.kind,i.read_at,r.id as record_id,
 case when a.action like 'close:%' then a.detail->>'reason' when a.action like 'add:%' then r.body end as body,
 case when a.action like 'close:%' then r.author when r.kind='comment' then parent.author end as reply_to,
 case when a.action like 'close:%' then r.body when r.kind='comment' then parent.body end as context_body
 from squadron_staff.inbox i join squadron_staff.audit a on a.id=i.event_id
 left join squadron_staff.personnel p on p.id=a.person_id left join squadron_staff.records r on r.id=a.record_id and r.person_id=a.person_id
 left join squadron_staff.records parent on parent.id=r.parent_id and parent.person_id=r.person_id
 where i.user_id=auth.uid() and (not p_unread or i.read_at is null)
 order by (i.read_at is null) desc,i.event_id desc limit 100
 ) q));
end;$$;
revoke all on function public.staff_inbox(boolean) from public, anon, authenticated;
grant execute on function public.staff_inbox(boolean) to authenticated;
commit;
