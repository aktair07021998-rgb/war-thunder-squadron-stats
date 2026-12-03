-- Officer Core 1.0; apply after 001_account_privileges.sql.
-- No automatic linking by nickname. Only current owner may verify a live challenge.
begin;
create schema if not exists squadron_staff;
revoke all on schema squadron_staff from public, anon, authenticated;
create table if not exists squadron_staff.personnel (
 id uuid primary key default gen_random_uuid(), nick text not null unique,
 rank text not null check(rank in ('Рядовой','Сержант','Офицер','Заместитель командира','Командир')),
 active boolean not null default true
);
create table if not exists squadron_staff.aliases (
 nick text primary key, person_id uuid not null references squadron_staff.personnel(id)
);
create table if not exists squadron_staff.links (
 user_id uuid primary key references auth.users(id) on delete cascade,
 person_id uuid not null unique references squadron_staff.personnel(id),
 confirmed_by uuid not null, confirmed_at timestamptz not null default now(),
 custom_grants text[] -- null = default for current trusted roster rank; empty = deny all
);
create table if not exists squadron_staff.challenges (
 user_id uuid primary key references auth.users(id) on delete cascade,
 code text not null unique, expires_at timestamptz not null
);
create table if not exists squadron_staff.records (
 id uuid primary key default gen_random_uuid(), person_id uuid not null references squadron_staff.personnel(id),
 kind text not null check(kind in ('note','comment','warning','ban','mute','review','leave','exemption','promote','demote','exclude','rank','tag')),
 body text not null check(char_length(body) between 1 and 2000),
 actor uuid not null, author text not null, created_at timestamptz not null default now(),
 starts_at timestamptz not null default now(), ends_at timestamptz,
 platform text, target_rank text, parent_id uuid references squadron_staff.records(id),
 status text not null default 'open' check(status in ('open','revoked','approved','rejected','withdrawn','closed')),
 check(ends_at is null or ends_at>starts_at)
);
create table if not exists squadron_staff.audit (
 id bigint generated always as identity primary key, actor uuid not null,
 author text not null, action text not null, person_id uuid, record_id uuid,
 detail jsonb not null, created_at timestamptz not null default now()
);
create table if not exists squadron_staff.read_expiry (
 user_id uuid references auth.users(id) on delete cascade, record_id uuid references squadron_staff.records(id),
 primary key(user_id,record_id)
);
alter table squadron_staff.personnel enable row level security;
alter table squadron_staff.aliases enable row level security;
alter table squadron_staff.links enable row level security;
alter table squadron_staff.challenges enable row level security;
alter table squadron_staff.records enable row level security;
alter table squadron_staff.audit enable row level security;
alter table squadron_staff.read_expiry enable row level security;
revoke all on all tables in schema squadron_staff from public, anon, authenticated;
revoke all on all sequences in schema squadron_staff from public, anon, authenticated;
-- Trusted initial roster: 2026-12-01, exact current main CSV snapshot, never imported from a browser.
insert into squadron_staff.personnel(nick,rank) values
 ('SHAMAN313','Рядовой'),
 ('Сержант Килрой','Сержант'),
 ('samrim','Сержант'),
 ('Edward91','Сержант'),
 ('Суслик1200','Сержант'),
 ('__OXOTHuK___','Рядовой'),
 ('_GREM_','Рядовой'),
 ('Stalker_one','Сержант'),
 ('Главный актёр','Рядовой'),
 ('Kevin_Best','Сержант'),
 ('dubler777','Командир'),
 ('Harley1200','Рядовой'),
 ('Sool_Andrey','Сержант'),
 ('vartanoff77by','Рядовой'),
 ('Altair0702','Офицер'),
 ('KalinaDM101','Рядовой'),
 ('LAST_TANGO','Рядовой'),
 ('warthogboy09','Рядовой'),
 ('A1GL34','Рядовой'),
 ('Velebor','Рядовой'),
 ('__ЧИЖ__','Офицер'),
 ('makssud_ru','Рядовой'),
 ('Spectorkek','Рядовой'),
 ('CXK114514','Рядовой'),
 ('_DonStrapon_','Офицер'),
 ('AliasMatch','Рядовой'),
 ('CR4ZY-_-GAMER_24@psn','Рядовой'),
 ('Да_KaK_ТаК','Рядовой'),
 ('ilia007best@psn','Рядовой'),
 ('Генштаб України','Рядовой'),
 ('МАНЬЯК СБ','Сержант'),
 ('Romulus55','Рядовой'),
 ('ВОЕВОДА НКВД','Рядовой'),
 ('Shadem','Рядовой'),
 ('НЕВСКИЙ','Рядовой'),
 ('i_eldar_1985','Рядовой'),
 ('Агент','Рядовой'),
 ('Госдэп','Рядовой'),
 ('BLaCk_FiRe777','Рядовой'),
 ('СHЕBA','Рядовой'),
 ('_МИХАИЛ_64RUS_','Рядовой'),
 ('spraycontrol','Рядовой'),
 ('_I_IMP_I_','Рядовой'),
 ('Mehi_','Рядовой'),
 ('Selfvsself','Офицер'),
 ('_3MEU_x22_','Рядовой'),
 ('SUETA','Рядовой'),
 ('Vasily-Ivanovich@psn','Рядовой'),
 ('조선인민혁명군','Рядовой'),
 ('Гвардеец_СССР','Рядовой'),
 ('FENNEFOX','Рядовой'),
 ('DeH41k','Рядовой'),
 ('Cockashka','Рядовой'),
 ('Лещ под Пивом','Рядовой'),
 ('proMLGpro','Рядовой'),
 ('Рома_Лысый','Рядовой'),
 ('КАЛИБР 10','Рядовой'),
 ('Kepkozavr','Рядовой'),
 ('HARDLINE','Рядовой'),
 ('zvaigzdzius','Рядовой'),
 ('Barash101','Рядовой'),
 ('Big Sis Moon','Рядовой'),
 ('Джонибунгало_1','Рядовой'),
 ('Elbrus_3','Рядовой'),
 ('FastLaneR','Рядовой'),
 ('aleksgamer1','Рядовой'),
 ('Shovrik','Рядовой'),
 ('Evil_Copral','Рядовой'),
 ('GSlime999','Рядовой'),
 ('Особо опасный','Заместитель командира'),
 ('Демотиватор','Рядовой'),
 ('Мастер Травли','Рядовой'),
 ('Y0TA','Рядовой'),
 ('_SHURIMAN_','Рядовой'),
 ('-_Nikolleone_-','Рядовой'),
 ('Alpha84','Рядовой'),
 ('A_l_o_n_e','Рядовой'),
 ('COJIUCT','Рядовой'),
 ('乂НАТУРАЛ乂','Рядовой'),
 ('Бучеслав_K2ников','Рядовой'),
 ('Огурчик_Рикк','Рядовой'),
 ('magi4ap','Рядовой'),
 ('灬灬亗 ФЕРЗЬ 亗灬灬','Рядовой'),
 ('Sl1pkn0t_fan','Рядовой'),
 ('Pappy-willi','Рядовой'),
 ('Docent47Rus','Рядовой'),
 ('DimaShavaev','Рядовой'),
 ('_I_MaX_I_','Рядовой'),
 ('Сын Кеофокса','Рядовой'),
 ('zhorka_korSar','Рядовой'),
 ('SEREGA#18','Рядовой'),
 ('X--------X','Рядовой'),
 ('HansGutenberg','Рядовой'),
 ('KazakhDispatch','Рядовой')
on conflict(nick) do nothing;
insert into squadron_staff.aliases(nick,person_id) select nick,id from squadron_staff.personnel on conflict(nick) do nothing;
create or replace function squadron_staff.all_grants() returns text[] language sql immutable set search_path='' as $$
 select array['read','note','comment','discipline','revoke-own','revoke-any','review','leave','exemption','career','career-decide','rank','tag','audit']::text[];
$$;
create or replace function squadron_staff.defaults(p_rank text) returns text[] language sql immutable set search_path='' as $$
 select case when p_rank in ('Командир','Заместитель командира') then squadron_staff.all_grants()
 when p_rank='Офицер' then array['read','note','comment','discipline','revoke-own','review','leave','career','tag']::text[] else '{}'::text[] end;
$$;
create or replace function squadron_staff.grants(p_user uuid) returns text[] language sql stable set search_path='' as $$
 select case when not squadron_access.is_account(p_user) then '{}'::text[]
 when squadron_access.is_owner(p_user) then squadron_staff.all_grants()
 else coalesce((select coalesce(l.custom_grants,squadron_staff.defaults(p.rank)) from squadron_staff.links l join squadron_staff.personnel p on p.id=l.person_id where l.user_id=p_user and p.active),'{}'::text[]) end;
$$;
create or replace function squadron_staff.require(p_grant text) returns void language plpgsql stable set search_path='' as $$
begin
 if not (p_grant=any(squadron_staff.grants(auth.uid()))) then raise exception 'staff permission required' using errcode='42501';end if;
end;$$;
create or replace function squadron_staff.author(p_user uuid) returns text language sql stable set search_path='' as $$
 select coalesce((select split_part(email,'@',1) from auth.users where id=p_user),'unknown');
$$;
create or replace function squadron_staff.log(p_action text,p_person uuid,p_record uuid,p_detail jsonb) returns void language sql set search_path='' as $$
 insert into squadron_staff.audit(actor,author,action,person_id,record_id,detail) values(auth.uid(),squadron_staff.author(auth.uid()),p_action,p_person,p_record,p_detail);
$$;
create or replace function public.staff_my_access() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not squadron_access.is_account(auth.uid()) then raise exception 'account required' using errcode='42501';end if;
 return jsonb_build_object('owner',squadron_access.is_owner(auth.uid()),'grants',squadron_staff.grants(auth.uid()),'link',(select jsonb_build_object('person_id',p.id,'nick',p.nick,'rank',p.rank,'active',p.active) from squadron_staff.links l join squadron_staff.personnel p on p.id=l.person_id where l.user_id=auth.uid()));
end;$$;
create or replace function public.staff_challenge() returns jsonb language plpgsql security definer set search_path='' as $$
declare c text; e timestamptz; 
begin
 if not squadron_access.is_account(auth.uid()) then raise exception 'account required' using errcode='42501';end if;
 -- A live code proves control of this exact account. It is not a password or access token.
 c:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));e:=now()+interval '10 minutes';
 insert into squadron_staff.challenges(user_id,code,expires_at) values(auth.uid(),c,e) on conflict(user_id) do update set code=excluded.code,expires_at=excluded.expires_at;
 return jsonb_build_object('code',c,'expires_at',e);
end;$$;
create or replace function public.staff_owner_data() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 return jsonb_build_object('personnel',(select coalesce(jsonb_agg(to_jsonb(p) order by p.nick),'[]') from squadron_staff.personnel p),
 'accounts',(select coalesce(jsonb_agg(jsonb_build_object('user_id',u.id,'nick',split_part(u.email,'@',1),'person_id',l.person_id,'custom_grants',l.custom_grants,'grants',squadron_staff.grants(u.id),'owner',squadron_access.is_owner(u.id)) order by u.email),'[]') from auth.users u left join squadron_staff.links l on l.user_id=u.id where squadron_access.is_account(u.id)));
end;$$;
create or replace function public.staff_confirm(p_user uuid,p_person uuid,p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare c squadron_staff.challenges%rowtype;
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 if not squadron_access.is_account(p_user) or squadron_access.is_owner(p_user) or not exists(select 1 from squadron_staff.personnel where id=p_person and active) then raise exception 'invalid account or person' using errcode='22023';end if;
 select * into c from squadron_staff.challenges where user_id=p_user for update;
 if not found or c.expires_at<=now() or c.code is distinct from upper(trim(p_code)) then raise exception 'invalid or expired verification code' using errcode='22023';end if;
 -- Unique constraints prohibit linking two accounts to one person, or changing links silently.
 insert into squadron_staff.links(user_id,person_id,confirmed_by) values(p_user,p_person,auth.uid());
 delete from squadron_staff.challenges where user_id=p_user;
 perform squadron_staff.log('confirm',p_person,null,jsonb_build_object('user_id',p_user));
 return jsonb_build_object('confirmed',true);
end;$$;
create or replace function public.staff_unlink(p_user uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare p uuid;
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 if p_reason is null or char_length(trim(p_reason)) not between 1 and 2000 then raise exception 'reason required' using errcode='22023';end if;
 delete from squadron_staff.links where user_id=p_user returning person_id into p;
 if not found then raise exception 'not linked' using errcode='22023';end if;
 delete from squadron_staff.challenges where user_id=p_user;
 perform squadron_staff.log('unlink',p,null,jsonb_build_object('user_id',p_user,'reason',p_reason));
 return jsonb_build_object('confirmed',false);
end;$$;
create or replace function public.staff_set_grants(p_user uuid,p_grants text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare l squadron_staff.links%rowtype;
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 if p_grants is not null and (array_position(p_grants,null) is not null or not p_grants <@ squadron_staff.all_grants() or (cardinality(p_grants)>0 and not 'read'=any(p_grants))) then raise exception 'invalid grants' using errcode='22023';end if;
 select * into l from squadron_staff.links where user_id=p_user for update;
 if not found then raise exception 'identity not verified' using errcode='42501';end if;
 update squadron_staff.links set custom_grants=p_grants where user_id=p_user;
 perform squadron_staff.log('grants',l.person_id,null,jsonb_build_object('user_id',p_user,'before',l.custom_grants,'after',p_grants));
 return jsonb_build_object('grants',squadron_staff.grants(p_user));
end;$$;
-- Trusted roster maintenance by owner only; never infer rank from client data.
create or replace function public.staff_roster_update(p_person uuid,p_nick text,p_rank text,p_active boolean,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare p squadron_staff.personnel%rowtype; i uuid;
begin
 if not squadron_access.is_owner(auth.uid()) then raise exception 'owner required' using errcode='42501';end if;
 if p_nick is null or char_length(trim(p_nick)) not between 1 and 100 or p_rank is null or p_rank not in ('Рядовой','Сержант','Офицер','Заместитель командира','Командир') or p_active is null or p_reason is null or char_length(trim(p_reason)) not between 1 and 2000 then raise exception 'invalid roster data' using errcode='22023';end if;
 if p_person is null then insert into squadron_staff.personnel(nick,rank,active) values(p_nick,p_rank,p_active) returning id into i;else
 select * into p from squadron_staff.personnel where id=p_person for update;if not found then raise exception 'unknown person' using errcode='22023';end if;
 update squadron_staff.personnel set nick=p_nick,rank=p_rank,active=p_active where id=p_person; i:=p_person;
 -- Fail closed on rank/status change; owner explicitly reviews and restores rights.
 if p.rank<>p_rank or p.active<>p_active then update squadron_staff.links set custom_grants='{}'::text[] where person_id=i;end if;
 if p.rank<>p_rank then insert into squadron_staff.records(person_id,kind,body,actor,author,target_rank,status) values(i,'rank',p.rank||' → '||p_rank||': '||p_reason,auth.uid(),squadron_staff.author(auth.uid()),p_rank,'closed');end if;
 end if;
 insert into squadron_staff.aliases(nick,person_id) values(p_nick,i) on conflict(nick) do nothing;
 if not exists(select 1 from squadron_staff.aliases where nick=p_nick and person_id=i) then raise exception 'nickname belongs to another person' using errcode='22023';end if;
 perform squadron_staff.log('roster',i,null,jsonb_build_object('before',to_jsonb(p),'nick',p_nick,'rank',p_rank,'active',p_active,'reason',p_reason));
 return jsonb_build_object('person_id',i);
end;$$;
create or replace function public.staff_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nick',p.nick,'rank',p.rank,'active',p.active,'marks',coalesce((select jsonb_agg(distinct r.kind) from squadron_staff.records r where r.person_id=p.id and r.status='open' and r.starts_at<=now() and (r.ends_at is null or r.ends_at>now())), '[]')) order by p.nick),'[]') from squadron_staff.personnel p);
end;$$;
create or replace function public.staff_records(p_person uuid default null,p_active boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]') from (select r.*,p.nick,case when r.status='open' and r.ends_at<=now() then 'expired' when r.status='open' and r.starts_at>now() then 'scheduled' else r.status end as effective_status,exists(select 1 from squadron_staff.read_expiry e where e.user_id=auth.uid() and e.record_id=r.id) as expiry_read,(r.actor=auth.uid()) as mine from squadron_staff.records r join squadron_staff.personnel p on p.id=r.person_id where (p_person is null or r.person_id=p_person) and (not p_active or (r.status='open' and r.kind in ('warning','ban','mute','review','leave','exemption','promote','demote','exclude') and (r.ends_at is null or r.ends_at>now()))) order by r.created_at desc limit (case when p_active then null else 500 end)) q);
end;$$;
create or replace function public.staff_add(p_person uuid,p_kind text,p_body text,p_starts timestamptz default null,p_ends timestamptz default null,p_platform text default null,p_target_rank text default null,p_parent uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare g text; i uuid; s timestamptz:=coalesce(p_starts,now());
begin
 perform squadron_staff.require('read');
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
create or replace function public.staff_expiry() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'nick',p.nick,'kind',r.kind,'ends_at',r.ends_at) order by r.ends_at desc),'[]') from squadron_staff.records r join squadron_staff.personnel p on p.id=r.person_id where r.kind in ('warning','ban','mute') and r.status='open' and r.ends_at<=now() and not exists(select 1 from squadron_staff.read_expiry e where e.user_id=auth.uid() and e.record_id=r.id));
end;$$;
create or replace function public.staff_ack(p_record uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');
 if not exists(select 1 from squadron_staff.records where id=p_record and kind in ('warning','ban','mute') and status='open' and ends_at<=now()) then raise exception 'not expired' using errcode='22023';end if;
 insert into squadron_staff.read_expiry values(auth.uid(),p_record) on conflict do nothing;
 return jsonb_build_object('read',true);
end;$$;
create or replace function public.staff_audit(p_person uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform squadron_staff.require('read');if p_person is null then perform squadron_staff.require('audit');end if;
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]') from (select a.*,p.nick from squadron_staff.audit a left join squadron_staff.personnel p on p.id=a.person_id where (p_person is null or a.person_id=p_person) and (p_person is null or a.action not in ('confirm','unlink','grants')) order by a.id desc limit 500) q);
end;$$;
revoke all on all functions in schema squadron_staff from public, anon, authenticated;
revoke all on function public.staff_my_access() from public, anon, authenticated;
grant execute on function public.staff_my_access() to authenticated;
revoke all on function public.staff_challenge() from public, anon, authenticated;
grant execute on function public.staff_challenge() to authenticated;
revoke all on function public.staff_owner_data() from public, anon, authenticated;
grant execute on function public.staff_owner_data() to authenticated;
revoke all on function public.staff_confirm(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.staff_confirm(uuid,uuid,text) to authenticated;
revoke all on function public.staff_unlink(uuid,text) from public, anon, authenticated;
grant execute on function public.staff_unlink(uuid,text) to authenticated;
revoke all on function public.staff_set_grants(uuid,text[]) from public, anon, authenticated;
grant execute on function public.staff_set_grants(uuid,text[]) to authenticated;
revoke all on function public.staff_roster_update(uuid,text,text,boolean,text) from public, anon, authenticated;
grant execute on function public.staff_roster_update(uuid,text,text,boolean,text) to authenticated;
revoke all on function public.staff_list() from public, anon, authenticated;
grant execute on function public.staff_list() to authenticated;
revoke all on function public.staff_records(uuid,boolean) from public, anon, authenticated;
grant execute on function public.staff_records(uuid,boolean) to authenticated;
revoke all on function public.staff_add(uuid,text,text,timestamptz,timestamptz,text,text,uuid) from public, anon, authenticated;
grant execute on function public.staff_add(uuid,text,text,timestamptz,timestamptz,text,text,uuid) to authenticated;
revoke all on function public.staff_close(uuid,text,text) from public, anon, authenticated;
grant execute on function public.staff_close(uuid,text,text) to authenticated;
revoke all on function public.staff_expiry() from public, anon, authenticated;
grant execute on function public.staff_expiry() to authenticated;
revoke all on function public.staff_ack(uuid) from public, anon, authenticated;
grant execute on function public.staff_ack(uuid) to authenticated;
revoke all on function public.staff_audit(uuid) from public, anon, authenticated;
grant execute on function public.staff_audit(uuid) to authenticated;
commit;
