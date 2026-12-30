-- Preflight with synthetic data. A failed assertion aborts the release.
create temp table personnel (id uuid default gen_random_uuid(), nick text, rank text, profile_url text,active boolean default true) on commit drop;
create temp table links(user_id uuid,person_id uuid,confirmed_at timestamptz) on commit drop;
insert into pg_temp.personnel(nick,rank) values('A','Офицер'),('B','Заместитель командира'),('C','Командир'),('D','Сержант'),('E','Рядовой');
insert into pg_temp.links select id,id,now() from pg_temp.personnel;
create function pg_temp.uid() returns uuid language sql stable as $x$select nullif(current_setting('test.measure_id',true),'')::uuid$x$;
create function pg_temp.is_account(uuid) returns boolean language sql stable as $x$select $1 is not null$x$;
create function pg_temp.is_owner(uuid) returns boolean language sql stable as $x$select $1='00000000-0000-0000-0000-000000000001'::uuid$x$;
create function pg_temp.grants(uuid) returns text[] language sql stable as $x$select array['read']::text[]$x$;
create temp table pg_temp.rounds(
 id bigint generated always as identity primary key,
 base_day date not null, players jsonb not null, entries jsonb not null default '{}',
 holds jsonb not null default '{}', approval jsonb, created_at timestamptz not null default now()
) on commit drop;
create temp table pg_temp.events(
 rev bigint primary key, round_id bigint not null references pg_temp.rounds,
 actor uuid not null,payload jsonb not null
) on commit drop;
create index measure_events_round on pg_temp.events(round_id,rev);
create temp table pg_temp.signal(singleton boolean primary key default true check(singleton), rev bigint not null) on commit drop;
insert into pg_temp.signal(rev) values(0);
create function pg_temp.access_info() returns jsonb
language sql stable security invoker set search_path='' as $fn$
 select case
 when pg_temp.uid() is null or not pg_temp.is_account(pg_temp.uid()) then null
 when pg_temp.is_owner(pg_temp.uid()) then jsonb_build_object('owner',true,'name','Владелец','rank','Разработчик')
 else (select jsonb_build_object('owner',false,'name',p.nick,'rank',p.rank)
       from pg_temp.links l join pg_temp.personnel p on p.id=l.person_id
       where l.user_id=pg_temp.uid() and p.active and l.confirmed_at is not null
       and p.rank in ('Офицер','Заместитель командира','Командир')
       and 'read'=any(pg_temp.grants(pg_temp.uid()))) end
$fn$;
create function pg_temp.snapshot(base jsonb) returns jsonb
language sql stable set search_path='' as $fn$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'n',p.nick,'role',p.rank,
   'url',p.profile_url,'base',coalesce(base->p.id::text,'[null,null]'::jsonb))
   order by case p.rank when 'Командир' then 1 when 'Заместитель командира' then 2
      when 'Офицер' then 3 when 'Сержант' then 4 else 5 end,p.nick),'[]'::jsonb)
 from pg_temp.personnel p where p.active
$fn$;
create function pg_temp.run(cmd jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $fn$
declare
 uid uuid:=pg_temp.uid(); who jsonb:=pg_temp.access_info();
 is_owner boolean:=coalesce((who->>'owner')::boolean,false);
 op text:=cmd->>'op'; nick text:=cmd->>'n'; label text:=who->>'name';
 r pg_temp.rounds%rowtype; version bigint; expected bigint;
 ts bigint; today date; start_ms bigint; first_ms bigint; last_ms bigint;
 player jsonb; old jsonb; hold jsonb; entry jsonb; flags jsonb:='[]'; ev jsonb;
 person_count int; count_done int; need_check bool; changed boolean; live jsonb;
 rb int; sb int; dr int; ds int; days int; manual boolean; base jsonb; d date;
 data jsonb; last_report jsonb; log_rows jsonb;
begin
 if who is null or uid is null then raise insufficient_privilege using message='Нет доступа к общим замерам.'; end if;
 if op is null or op not in ('read','take','release','save','verify','confirm','new') or octet_length(cmd::text)>2048 then
   raise exception 'Неизвестная команда.'; end if;
 if op in ('new','confirm','verify') and not is_owner then raise insufficient_privilege using message='Только владелец.'; end if;
 if op='read' then
   select rev into version from pg_temp.signal where singleton for share;
 else
   select rev into version from pg_temp.signal where singleton for update;
   lock table pg_temp.personnel in share mode;
   if pg_temp.access_info() is distinct from who then raise insufficient_privilege; end if;
 end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 today:=(to_timestamp(ts/1000.0) at time zone 'Europe/Warsaw')::date;
 select * into strict r from pg_temp.rounds order by id desc limit 1;
 person_count:=jsonb_array_length(r.players);
 select coalesce(jsonb_object_agg(x->>'id',x->'base'),'{}') into base from jsonb_array_elements(r.players) x;
 live:=pg_temp.snapshot(base);
 changed:=live is distinct from r.players;
 if op='read' and (cmd->>'since')::bigint=version and not changed and (cmd->>'epoch')::bigint=r.id then
   return jsonb_build_object('same',true,'at',ts,'rev',version,'who',who);
 end if;
 if op<>'read' then
   if (cmd->>'epoch')::bigint is distinct from r.id then raise exception 'Начат новый сбор. Обновите страницу.'; end if;
   if changed and op<>'new' then raise exception 'Состав изменился. Нужен новый сбор.'; end if;
   if r.approval is not null and op<>'new' then raise exception 'Сбор уже подтверждён.'; end if;
   if op in ('save','take') and today=r.base_day then raise exception 'Новый период начнётся завтра по времени Варшавы.';end if;
   if today<r.base_day then raise exception 'Срок замера ещё не наступил.';end if;
   expected:=(cmd->>'rev')::bigint;
   if op in ('new','confirm') and expected is distinct from version then raise exception 'Данные изменились. Сверьте итоги повторно.';end if;
   version:=version+1;
   ev:=jsonb_build_object('type',op,'author',label,'time',ts,'rev',version);
   select coalesce(jsonb_object_agg(key,value),'{}') into r.holds from jsonb_each(r.holds)
      where (value->>'until')::bigint>ts;
   if op='new' then
     if r.approval is null and not changed then raise exception 'Завершите текущий сбор.';end if;
     if r.approval is not null then
       select jsonb_object_agg(x->>'id',r.entries->(x->>'n')->'values') into base from jsonb_array_elements(r.players) x;
       d:=(r.approval->>'day')::date;
     else d:=r.base_day; end if;
     live:=pg_temp.snapshot(base);
     if jsonb_array_length(live)=0 then raise exception 'Состав пуст.'; end if;
     insert into pg_temp.rounds(base_day,players) values(d,live) returning * into r;
     changed:=false;
   elsif op='confirm' then
     select count(*),min((v->>'started')::bigint),max((v->>'time')::bigint),
       bool_or(jsonb_array_length(v->'flags')>0 and not (v->>'checked')::boolean)
     into count_done,first_ms,last_ms,need_check from jsonb_each(r.entries) e(k,v);
     if person_count=0 or count_done<>person_count or need_check or last_ms-first_ms>86400000
        or exists(select 1 from jsonb_array_elements(r.players) x where not (r.entries ? (x->>'n'))) then
       raise exception 'Нужны все замеры в пределах 24 часов и проверка замечаний.';end if;
     if (to_timestamp(last_ms/1000.0) at time zone 'Europe/Warsaw')::date<=r.base_day then
       raise exception 'Последний замер должен быть позже базовой даты.';end if;
     if r.holds<>'{}'::jsonb then raise exception 'Есть занятые карточки. Дождитесь завершения правок.';end if;
     r.approval:=jsonb_build_object('time',ts,'from',first_ms,'to',last_ms,'day',(to_timestamp(last_ms/1000.0) at time zone 'Europe/Warsaw')::date,'by','owner');
   else
     select x into player from jsonb_array_elements(r.players) x where x->>'n'=nick;
     if player is null then raise exception 'Ник не входит в этот состав.';end if;
     ev:=ev||jsonb_build_object('n',nick);
     old:=r.entries->nick;hold:=r.holds->nick;
     if expected is distinct from coalesce((old->>'rev')::bigint,0) then raise exception 'Запись уже изменена. Сверьте новые данные.';end if;
     if hold is not null and hold->>'uid'<>uid::text then raise exception 'Карточку уже проверяет другой участник.';end if;
     if op='release' then
       if hold is null then raise exception 'Карточка уже свободна.';end if;
       r.holds:=r.holds-nick;
     elsif op='verify' then
       if old is null or (old->>'checked')::boolean or jsonb_array_length(old->'flags')=0 then raise exception 'Нет замечаний для проверки.';end if;
       r.entries:=jsonb_set(r.entries,array[nick],old||jsonb_build_object('checked',true,'rev',version));
       r.holds:=r.holds-nick;
     else
       if old is not null and old->>'uid'<>uid::text and not is_owner and (old->>'started')::bigint>=ts-86400000 then
         raise exception 'Чужую запись меняет владелец.';end if;
       if op='take' then
         select coalesce(jsonb_object_agg(key,value),'{}') into r.holds from jsonb_each(r.holds)
           where value->>'uid'<>uid::text;
         r.holds:=jsonb_set(r.holds,array[nick],jsonb_build_object('uid',uid,'author',label,'since',coalesce((hold->>'since')::bigint,ts),'until',ts+300000));
       else
         if jsonb_typeof(cmd->'values') is distinct from 'array' or jsonb_array_length(cmd->'values')<>2
            or coalesce(cmd->'values'->>0,'') !~ '^[0-9]{1,8}$' or coalesce(cmd->'values'->>1,'') !~ '^[0-9]{1,8}$'
            or jsonb_typeof(cmd->'manual') is distinct from 'boolean' then raise exception 'Укажите два целых счётчика.';end if;
         rb:=(cmd->'values'->>0)::int;sb:=(cmd->'values'->>1)::int;manual:=(cmd->>'manual')::boolean;
         dr:=rb-(player->'base'->>0)::int;ds:=sb-(player->'base'->>1)::int;
         if dr<0 or ds<0 then raise exception 'Счётчик меньше предыдущего замера.';end if;
         days:=greatest(1,today-r.base_day);
         if coalesce(dr,0)+coalesce(ds,0)>120*days then raise exception 'Превышен лимит 120 боёв в день за период.';end if;
         if cmd->>'sourceNick' is null or lower(btrim(cmd->>'sourceNick'))<>lower(nick) then
           raise exception 'Ник не совпадает с карточкой.';end if;
         if manual then flags:=flags||'["Ручной ввод"]'::jsonb;end if;
         if dr is null or ds is null then flags:=flags||'["Первый замер"]'::jsonb;end if;
         if dr+ds>90*days or dr>500 or ds>500 then flags:=flags||'["Высокий темп"]'::jsonb;end if;
         if rb+sb>0 and exists(select from jsonb_each(r.entries) e(k,v) where k<>nick and v->'values'=jsonb_build_array(rb,sb))
          then flags:=flags||'["Такие же числа у другого игрока"]'::jsonb;end if;
         if old is not null then
           if cmd->'correct' is distinct from 'true'::jsonb then raise exception 'Сначала выберите исправление.';end if;
           if old->'values'=jsonb_build_array(rb,sb) and (old->>'started')::bigint>=ts-86400000 then raise exception 'Замер уже есть. Время не изменено.';end if;
           if rb<(old->'values'->>0)::int or sb<(old->'values'->>1)::int then flags:=flags||'["Исправление в меньшую сторону"]'::jsonb;end if;
           ev:=ev||jsonb_build_object('before',old->'values');
         end if;
         if coalesce((cmd->>'age')::bigint,0) not between 0 and 900000 then raise exception 'Черновик устарел.';end if;
         start_ms:=least(ts-coalesce((cmd->>'age')::bigint,0),(hold->>'since')::bigint);
         entry:=jsonb_build_object('uid',uid,'author',label,'n',nick,'values',jsonb_build_array(rb,sb),
           'rev',version,'time',ts,'started',start_ms,'flags',flags,'checked',false,'rule',2);
         r.entries:=jsonb_set(r.entries,array[nick],entry);
         r.holds:=r.holds-nick;
         ev:=ev||jsonb_build_object('values',entry->'values','manual',manual);
       end if;
     end if;
   end if;
   update pg_temp.rounds set entries=r.entries,holds=r.holds,approval=r.approval where id=r.id;
   if op not in ('take','release') then
     insert into pg_temp.events(rev,round_id,actor,payload) values(version,r.id,uid,ev);end if;
   update pg_temp.signal set rev=version where singleton;
 end if;
 select jsonb_agg(x-'id' order by pos) into data from jsonb_array_elements(r.players) with ordinality t(x,pos);
 select coalesce(jsonb_agg(payload order by rev),'[]') into log_rows from pg_temp.events where round_id=r.id;
 select approval||jsonb_build_object('count',jsonb_array_length(players),'rb',sums.rb_sum,'sb',sums.sb_sum)
 into last_report from pg_temp.rounds a cross join lateral (
   select sum((a.entries->(x->>'n')->'values'->>0)::int-(x->'base'->>0)::int) rb_sum,
          sum((a.entries->(x->>'n')->'values'->>1)::int-(x->'base'->>1)::int) sb_sum
   from jsonb_array_elements(a.players) x
 ) sums where approval is not null order by a.id desc limit 1;
 return jsonb_build_object('who',who,'at',ts,'epoch',r.id,'day',r.base_day,'players',data,
   'rev',version,'changed',changed,'closed',r.approval,'audit',log_rows,'lastReport',last_report,
   'entries',(select coalesce(jsonb_agg((value-'uid')||jsonb_build_object('mine',value->>'uid'=uid::text)),'[]') from jsonb_each(r.entries)),
   'holds',(select coalesce(jsonb_agg((value-'uid')||jsonb_build_object('n',key,'mine',value->>'uid'=uid::text)),'[]') from jsonb_each(r.holds) where (value->>'until')::bigint>ts));
end $fn$;
create function pg_temp.published(since_id bigint) returns jsonb
language sql stable security invoker set search_path='' as $fn$
 with latest as (select id,approval,players,entries,base_day from pg_temp.rounds
   where approval is not null order by id desc limit 1)
 select coalesce((select case when l.id=since_id then jsonb_build_object('same',true,'id',l.id)
 else jsonb_build_object('id',l.id,'day',l.approval->>'day','base',l.base_day,
 'count',jsonb_array_length(l.players),'rows',(select jsonb_agg(jsonb_build_array(
    x->>'n',x->>'role',x->'base',l.entries->(x->>'n')->'values') order by pos)
    from jsonb_array_elements(l.players) with ordinality t(x,pos)),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('day',a.approval->>'day',
   'rows',(select jsonb_agg(jsonb_build_array(x->>'n',x->>'role',a.entries->(x->>'n')->'values'))
   from jsonb_array_elements(a.players) x)) order by a.id),'[]'::jsonb)
   from pg_temp.rounds a where a.id<l.id and a.approval is not null))
 end from latest l), '{"id":0,"same":true}'::jsonb)
$fn$;
insert into pg_temp.rounds(base_day,players) select (now() at time zone 'Europe/Warsaw')::date-14,pg_temp.snapshot(jsonb_object_agg(id::text,'[100,200]'::jsonb)) from pg_temp.personnel;
create function pg_temp.login(n text) returns void language plpgsql as $z$begin
perform set_config('test.measure_id',case when n='owner' then '00000000-0000-0000-0000-000000000001' when n='guest' then '' when n='unknown' then '00000000-0000-0000-0000-000000000002' else (select id::text from pg_temp.personnel where nick=n) end,true);end $z$;
create function pg_temp.denied(c jsonb,msg text) returns void language plpgsql as $z$begin
 begin perform pg_temp.run(c);exception when others then if sqlerrm like '%'||msg||'%' then return;else raise;end if;end;
 raise exception 'expected rejection %',msg;end $z$;
do $test$
declare s jsonb; k text; a jsonb:='{"op":"save","sourceNick":"A","epoch":1,"rev":0,"n":"A","values":[104,208],"manual":true}';v bigint;
begin
 foreach k in array array['guest','unknown','D','E'] loop
  perform pg_temp.login(k);perform pg_temp.denied('{"op":"read","owner":true}','Нет доступа');perform pg_temp.denied(a,'Нет доступа');
 end loop;
 foreach k in array array['A','B','C','owner'] loop
  perform pg_temp.login(k);s:=pg_temp.run('{"op":"read"}');if jsonb_array_length(s->'players')<>5 then raise exception 'bad read';end if;
 end loop;
 perform pg_temp.login('A');
 perform pg_temp.denied(a||'{"values":[99,999]}'::jsonb,'меньше');
 perform pg_temp.denied(a||'{"values":[1100,881]}'::jsonb,'лимит');
 perform pg_temp.denied(a||'{"sourceNick":"B"}'::jsonb,'Ник');
 perform pg_temp.denied(a||'{"n":"Fake"}'::jsonb,'Ник');
 s:=pg_temp.run(a||'{"op":"take"}'::jsonb);
 if jsonb_array_length(s->'holds')<>1 then raise exception 'missing lease';end if;
 perform pg_temp.login('B');perform pg_temp.denied(a,'уже проверяет');
 perform pg_temp.login('A');s:=pg_temp.run(a);
 if s::text like '%"uid"%' or s->'entries'->0->>'author'<>'A' then raise exception 'bad identity'; end if;
 perform pg_temp.login('B');perform pg_temp.denied(a,'уже изменена');
 perform pg_temp.denied(a||'{"op":"verify","rev":2}'::jsonb,'владелец');
 perform pg_temp.denied(a||'{"op":"confirm","rev":2,"owner":true}'::jsonb,'владелец');
 perform pg_temp.denied(a||'{"rev":2,"correct":true}'::jsonb,'Чужую');
 foreach k in array array['B','C','D','E'] loop
  s:=pg_temp.run(a||jsonb_build_object('n',k,'sourceNick',k,'manual',false,'values',jsonb_build_array(102+ascii(k),201)));
 end loop;
 if pg_temp.published(0)->>'id' is distinct from '0' then raise exception 'premature report';end if;
 perform pg_temp.login('owner');
 perform pg_temp.denied('{"op":"confirm","epoch":1,"rev":6}','Нужны все');
 s:=pg_temp.run('{"op":"verify","epoch":1,"rev":2,"n":"A"}');
 perform pg_temp.denied('{"op":"confirm","epoch":1,"rev":6}','изменились');
 update pg_temp.rounds set entries=jsonb_set(entries,'{B,started}',to_jsonb((entries->'B'->>'started')::bigint-86401000));
 perform pg_temp.denied('{"op":"confirm","epoch":1,"rev":7}','Нужны все');
 s:=pg_temp.run(a||'{"n":"B","sourceNick":"B","rev":3,"manual":false,"correct":true,"values":[168,201]}'::jsonb);
 update pg_temp.personnel set active=false where nick='D';
 perform pg_temp.denied('{"op":"confirm","epoch":1,"rev":8}','Состав');
 update pg_temp.personnel set active=true where nick='D';
 s:=pg_temp.run('{"op":"confirm","epoch":1,"rev":8}');
 if (s->'lastReport'->>'count')::int is distinct from 5 then raise exception 'no totals'; end if;
 if jsonb_array_length(pg_temp.published(0)->'rows') is distinct from 5 or pg_temp.published(0)::text ~ 'uid|author|flags' then raise exception 'unsafe projection';end if;
 perform pg_temp.denied(a,'подтверждён');
 s:=pg_temp.run('{"op":"new","epoch":1,"rev":9}');
 if s->>'epoch'<>'2' or jsonb_array_length(s->'entries')<>0 or s->'lastReport'->>'count'<>'5' then raise exception 'bad new round'; end if;
 perform pg_temp.denied(a,'новый сбор');
end $test$;

-- Production objects
create schema squadron_live;
revoke all on schema squadron_live from public,anon,authenticated;
grant usage on schema squadron_live to authenticated;
create table squadron_live.rounds(
 id bigint generated always as identity primary key,
 base_day date not null, players jsonb not null, entries jsonb not null default '{}',
 holds jsonb not null default '{}', approval jsonb, created_at timestamptz not null default now()
);
create table squadron_live.events(
 rev bigint primary key, round_id bigint not null references squadron_live.rounds,
 actor uuid not null,payload jsonb not null
);
create index measure_events_round on squadron_live.events(round_id,rev);
create table squadron_live.signal(singleton boolean primary key default true check(singleton), rev bigint not null);
insert into squadron_live.signal(rev) values(0);
alter table squadron_live.rounds enable row level security;
alter table squadron_live.events enable row level security;
alter table squadron_live.signal enable row level security;
revoke all on all tables in schema squadron_live from public,anon,authenticated;
revoke all on all sequences in schema squadron_live from public,anon,authenticated;

create function squadron_live.access_info() returns jsonb
language sql stable security definer set search_path='' as $fn$
 select case
 when auth.uid() is null or not squadron_access.is_account(auth.uid()) then null
 when squadron_access.is_owner(auth.uid()) then jsonb_build_object('owner',true,'name','Владелец','rank','Разработчик')
 else (select jsonb_build_object('owner',false,'name',p.nick,'rank',p.rank)
       from squadron_staff.links l join squadron_staff.personnel p on p.id=l.person_id
       where l.user_id=auth.uid() and p.active and l.confirmed_at is not null
       and p.rank in ('Офицер','Заместитель командира','Командир')
       and 'read'=any(squadron_staff.grants(auth.uid()))) end
$fn$;
revoke all on function squadron_live.access_info() from public,anon,authenticated;
grant execute on function squadron_live.access_info() to authenticated;
grant select on squadron_live.signal to authenticated;
create policy team_signal_read on squadron_live.signal for select to authenticated
 using ((select squadron_live.access_info()) is not null);
alter publication supabase_realtime add table squadron_live.signal;

create function squadron_live.snapshot(base jsonb) returns jsonb
language sql stable set search_path='' as $fn$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'n',p.nick,'role',p.rank,
   'url',p.profile_url,'base',coalesce(base->p.id::text,'[null,null]'::jsonb))
   order by case p.rank when 'Командир' then 1 when 'Заместитель командира' then 2
      when 'Офицер' then 3 when 'Сержант' then 4 else 5 end,p.nick),'[]'::jsonb)
 from squadron_staff.personnel p where p.active
$fn$;
revoke all on function squadron_live.snapshot(jsonb) from public,anon,authenticated;
do $init$
declare seed jsonb:=$data${"SHAMAN313":[706,26491],"Сержант Килрой":[31672,2029],"samrim":[15629,11948],"Edward91":[24636,20845],"Суслик1200":[28224,5060],"__OXOTHuK___":[17920,7020],"_GREM_":[3771,29288],"Stalker_one":[27698,3598],"Главный актёр":[20447,116],"Kevin_Best":[668,24299],"dubler777":[12223,16299],"Harley1200":[7250,3026],"Sool_Andrey":[17662,4809],"vartanoff77by":[10872,21213],"Altair0702":[6725,7600],"KalinaDM101":[8001,5166],"LAST_TANGO":[1209,17303],"warthogboy09":[4435,10504],"A1GL34":[0,19570],"__ЧИЖ__":[5675,13965],"makssud_ru":[3901,6115],"Spectorkek":[15401,835],"CXK114514":[20345,78018],"_DonStrapon_":[5029,10930],"AliasMatch":[884,2747],"Да_KaK_ТаК":[2816,9642],"ilia007best@psn":[526,27234],"Генштаб України":[16830,3611],"МАНЬЯК СБ":[15032,5697],"Romulus55":[6354,2061],"ВОЕВОДА НКВД":[9959,6669],"Shadem":[988,22662],"НЕВСКИЙ":[9064,867],"i_eldar_1985":[5308,15872],"Госдэп":[4688,300],"BLaCk_FiRe777":[454,12561],"СHЕBA":[9961,4416],"_МИХАИЛ_64RUS_":[33614,10072],"spraycontrol":[8415,1401],"_I_IMP_I_":[11963,147],"Selfvsself":[4838,6888],"SUETA":[48,13613],"Vasily-Ivanovich@psn":[3132,23147],"조선인민혁명군":[10621,367],"Гвардеец_СССР":[15416,916],"FENNEFOX":[5252,697],"DeH41k":[6360,2899],"Cockashka":[5812,987],"Лещ под Пивом":[7797,6176],"proMLGpro":[13238,7308],"Рома_Лысый":[7708,823],"КАЛИБР 10":[11997,6598],"HARDLINE":[5959,3373],"zvaigzdzius":[30136,4384],"Barash101":[10101,819],"Big Sis Moon":[5949,7703],"Джонибунгало_1":[7185,3562],"Elbrus_3":[11827,6689],"FastLaneR":[5966,3802],"aleksgamer1":[6479,1575],"Shovrik":[16287,6304],"Evil_Copral":[10901,4772],"GSlime999":[3778,3030],"Особо опасный":[15414,54734],"Демотиватор":[7345,5176],"Y0TA":[14778,2064],"_SHURIMAN_":[22454,9316],"-_Nikolleone_-":[430,6435],"Alpha84":[24283,15951],"A_l_o_n_e":[4830,1606],"Бучеслав_K2ников":[17831,651],"Огурчик_Рикк":[3616,1446],"magi4ap":[1624,2879],"灬灬亗 ФЕРЗЬ 亗灬灬":[15835,6935],"Sl1pkn0t_fan":[7821,1124],"Pappy-willi":[9405,8203],"DimaShavaev":[9923,529],"zhorka_korSar":[11230,3363],"SEREGA#18":[5347,1660],"X--------X":[8684,1440],"HansGutenberg":[4896,3707],"KazakhDispatch":[5578,6458],"чаехлеб":[13667,1254],"c0NsUL":[5793,3385],"VorloGer":[6196,2161],"Скуф с Балтикой9":[16597,1455],"SoSeDsKiYKoT":[2491,430]}$data$; base jsonb;
begin
 select jsonb_object_agg(id::text,seed->nick) into base from squadron_staff.personnel where active and seed ? nick;
 if (select count(*) from jsonb_object_keys(base))<>87 or
   (select count(*) from squadron_staff.personnel where active)<>87 then
   raise exception 'Recheck initial roster'; end if;
 insert into squadron_live.rounds(base_day,players) values('2026-12-29',squadron_live.snapshot(base));
end $init$;

create function squadron_live.run(cmd jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare
 uid uuid:=auth.uid(); who jsonb:=squadron_live.access_info();
 is_owner boolean:=coalesce((who->>'owner')::boolean,false);
 op text:=cmd->>'op'; nick text:=cmd->>'n'; label text:=who->>'name';
 r squadron_live.rounds%rowtype; version bigint; expected bigint;
 ts bigint; today date; start_ms bigint; first_ms bigint; last_ms bigint;
 player jsonb; old jsonb; hold jsonb; entry jsonb; flags jsonb:='[]'; ev jsonb;
 person_count int; count_done int; need_check bool; changed boolean; live jsonb;
 rb int; sb int; dr int; ds int; days int; manual boolean; base jsonb; d date;
 data jsonb; last_report jsonb; log_rows jsonb;
begin
 if who is null or uid is null then raise insufficient_privilege using message='Нет доступа к общим замерам.'; end if;
 if op is null or op not in ('read','take','release','save','verify','confirm','new') or octet_length(cmd::text)>2048 then
   raise exception 'Неизвестная команда.'; end if;
 if op in ('new','confirm','verify') and not is_owner then raise insufficient_privilege using message='Только владелец.'; end if;
 if op='read' then
   select rev into version from squadron_live.signal where singleton for share;
 else
   select rev into version from squadron_live.signal where singleton for update;
   lock table squadron_staff.personnel in share mode;
   if squadron_live.access_info() is distinct from who then raise insufficient_privilege; end if;
 end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 today:=(to_timestamp(ts/1000.0) at time zone 'Europe/Warsaw')::date;
 select * into strict r from squadron_live.rounds order by id desc limit 1;
 person_count:=jsonb_array_length(r.players);
 select coalesce(jsonb_object_agg(x->>'id',x->'base'),'{}') into base from jsonb_array_elements(r.players) x;
 live:=squadron_live.snapshot(base);
 changed:=live is distinct from r.players;
 if op='read' and (cmd->>'since')::bigint=version and not changed and (cmd->>'epoch')::bigint=r.id then
   return jsonb_build_object('same',true,'at',ts,'rev',version,'who',who);
 end if;
 if op<>'read' then
   if (cmd->>'epoch')::bigint is distinct from r.id then raise exception 'Начат новый сбор. Обновите страницу.'; end if;
   if changed and op<>'new' then raise exception 'Состав изменился. Нужен новый сбор.'; end if;
   if r.approval is not null and op<>'new' then raise exception 'Сбор уже подтверждён.'; end if;
   if op in ('save','take') and today=r.base_day then raise exception 'Новый период начнётся завтра по времени Варшавы.';end if;
   if today<r.base_day then raise exception 'Срок замера ещё не наступил.';end if;
   expected:=(cmd->>'rev')::bigint;
   if op in ('new','confirm') and expected is distinct from version then raise exception 'Данные изменились. Сверьте итоги повторно.';end if;
   version:=version+1;
   ev:=jsonb_build_object('type',op,'author',label,'time',ts,'rev',version);
   select coalesce(jsonb_object_agg(key,value),'{}') into r.holds from jsonb_each(r.holds)
      where (value->>'until')::bigint>ts;
   if op='new' then
     if r.approval is null and not changed then raise exception 'Завершите текущий сбор.';end if;
     if r.approval is not null then
       select jsonb_object_agg(x->>'id',r.entries->(x->>'n')->'values') into base from jsonb_array_elements(r.players) x;
       d:=(r.approval->>'day')::date;
     else d:=r.base_day; end if;
     live:=squadron_live.snapshot(base);
     if jsonb_array_length(live)=0 then raise exception 'Состав пуст.'; end if;
     insert into squadron_live.rounds(base_day,players) values(d,live) returning * into r;
     changed:=false;
   elsif op='confirm' then
     select count(*),min((v->>'started')::bigint),max((v->>'time')::bigint),
       bool_or(jsonb_array_length(v->'flags')>0 and not (v->>'checked')::boolean)
     into count_done,first_ms,last_ms,need_check from jsonb_each(r.entries) e(k,v);
     if person_count=0 or count_done<>person_count or need_check or last_ms-first_ms>86400000
        or exists(select 1 from jsonb_array_elements(r.players) x where not (r.entries ? (x->>'n'))) then
       raise exception 'Нужны все замеры в пределах 24 часов и проверка замечаний.';end if;
     if (to_timestamp(last_ms/1000.0) at time zone 'Europe/Warsaw')::date<=r.base_day then
       raise exception 'Последний замер должен быть позже базовой даты.';end if;
     if r.holds<>'{}'::jsonb then raise exception 'Есть занятые карточки. Дождитесь завершения правок.';end if;
     r.approval:=jsonb_build_object('time',ts,'from',first_ms,'to',last_ms,'day',(to_timestamp(last_ms/1000.0) at time zone 'Europe/Warsaw')::date,'by','owner');
   else
     select x into player from jsonb_array_elements(r.players) x where x->>'n'=nick;
     if player is null then raise exception 'Ник не входит в этот состав.';end if;
     ev:=ev||jsonb_build_object('n',nick);
     old:=r.entries->nick;hold:=r.holds->nick;
     if expected is distinct from coalesce((old->>'rev')::bigint,0) then raise exception 'Запись уже изменена. Сверьте новые данные.';end if;
     if hold is not null and hold->>'uid'<>uid::text then raise exception 'Карточку уже проверяет другой участник.';end if;
     if op='release' then
       if hold is null then raise exception 'Карточка уже свободна.';end if;
       r.holds:=r.holds-nick;
     elsif op='verify' then
       if old is null or (old->>'checked')::boolean or jsonb_array_length(old->'flags')=0 then raise exception 'Нет замечаний для проверки.';end if;
       r.entries:=jsonb_set(r.entries,array[nick],old||jsonb_build_object('checked',true,'rev',version));
       r.holds:=r.holds-nick;
     else
       if old is not null and old->>'uid'<>uid::text and not is_owner and (old->>'started')::bigint>=ts-86400000 then
         raise exception 'Чужую запись меняет владелец.';end if;
       if op='take' then
         select coalesce(jsonb_object_agg(key,value),'{}') into r.holds from jsonb_each(r.holds)
           where value->>'uid'<>uid::text;
         r.holds:=jsonb_set(r.holds,array[nick],jsonb_build_object('uid',uid,'author',label,'since',coalesce((hold->>'since')::bigint,ts),'until',ts+300000));
       else
         if jsonb_typeof(cmd->'values') is distinct from 'array' or jsonb_array_length(cmd->'values')<>2
            or coalesce(cmd->'values'->>0,'') !~ '^[0-9]{1,8}$' or coalesce(cmd->'values'->>1,'') !~ '^[0-9]{1,8}$'
            or jsonb_typeof(cmd->'manual') is distinct from 'boolean' then raise exception 'Укажите два целых счётчика.';end if;
         rb:=(cmd->'values'->>0)::int;sb:=(cmd->'values'->>1)::int;manual:=(cmd->>'manual')::boolean;
         dr:=rb-(player->'base'->>0)::int;ds:=sb-(player->'base'->>1)::int;
         if dr<0 or ds<0 then raise exception 'Счётчик меньше предыдущего замера.';end if;
         days:=greatest(1,today-r.base_day);
         if coalesce(dr,0)+coalesce(ds,0)>120*days then raise exception 'Превышен лимит 120 боёв в день за период.';end if;
         if cmd->>'sourceNick' is null or lower(btrim(cmd->>'sourceNick'))<>lower(nick) then
           raise exception 'Ник не совпадает с карточкой.';end if;
         if manual then flags:=flags||'["Ручной ввод"]'::jsonb;end if;
         if dr is null or ds is null then flags:=flags||'["Первый замер"]'::jsonb;end if;
         if dr+ds>90*days or dr>500 or ds>500 then flags:=flags||'["Высокий темп"]'::jsonb;end if;
         if rb+sb>0 and exists(select from jsonb_each(r.entries) e(k,v) where k<>nick and v->'values'=jsonb_build_array(rb,sb))
          then flags:=flags||'["Такие же числа у другого игрока"]'::jsonb;end if;
         if old is not null then
           if cmd->'correct' is distinct from 'true'::jsonb then raise exception 'Сначала выберите исправление.';end if;
           if old->'values'=jsonb_build_array(rb,sb) and (old->>'started')::bigint>=ts-86400000 then raise exception 'Замер уже есть. Время не изменено.';end if;
           if rb<(old->'values'->>0)::int or sb<(old->'values'->>1)::int then flags:=flags||'["Исправление в меньшую сторону"]'::jsonb;end if;
           ev:=ev||jsonb_build_object('before',old->'values');
         end if;
         if coalesce((cmd->>'age')::bigint,0) not between 0 and 900000 then raise exception 'Черновик устарел.';end if;
         start_ms:=least(ts-coalesce((cmd->>'age')::bigint,0),(hold->>'since')::bigint);
         entry:=jsonb_build_object('uid',uid,'author',label,'n',nick,'values',jsonb_build_array(rb,sb),
           'rev',version,'time',ts,'started',start_ms,'flags',flags,'checked',false,'rule',2);
         r.entries:=jsonb_set(r.entries,array[nick],entry);
         r.holds:=r.holds-nick;
         ev:=ev||jsonb_build_object('values',entry->'values','manual',manual);
       end if;
     end if;
   end if;
   update squadron_live.rounds set entries=r.entries,holds=r.holds,approval=r.approval where id=r.id;
   if op not in ('take','release') then
     insert into squadron_live.events(rev,round_id,actor,payload) values(version,r.id,uid,ev);end if;
   update squadron_live.signal set rev=version where singleton;
 end if;
 select jsonb_agg(x-'id' order by pos) into data from jsonb_array_elements(r.players) with ordinality t(x,pos);
 select coalesce(jsonb_agg(payload order by rev),'[]') into log_rows from squadron_live.events where round_id=r.id;
 select approval||jsonb_build_object('count',jsonb_array_length(players),'rb',sums.rb_sum,'sb',sums.sb_sum)
 into last_report from squadron_live.rounds a cross join lateral (
   select sum((a.entries->(x->>'n')->'values'->>0)::int-(x->'base'->>0)::int) rb_sum,
          sum((a.entries->(x->>'n')->'values'->>1)::int-(x->'base'->>1)::int) sb_sum
   from jsonb_array_elements(a.players) x
 ) sums where approval is not null order by a.id desc limit 1;
 return jsonb_build_object('who',who,'at',ts,'epoch',r.id,'day',r.base_day,'players',data,
   'rev',version,'changed',changed,'closed',r.approval,'audit',log_rows,'lastReport',last_report,
   'entries',(select coalesce(jsonb_agg((value-'uid')||jsonb_build_object('mine',value->>'uid'=uid::text)),'[]') from jsonb_each(r.entries)),
   'holds',(select coalesce(jsonb_agg((value-'uid')||jsonb_build_object('n',key,'mine',value->>'uid'=uid::text)),'[]') from jsonb_each(r.holds) where (value->>'until')::bigint>ts));
end $fn$;
revoke all on function squadron_live.run(jsonb) from public,anon,authenticated;
grant execute on function squadron_live.run(jsonb) to authenticated;
create function public.measurement_live(cmd jsonb) returns jsonb
language sql security invoker set search_path='' as $fn$ select squadron_live.run(cmd) $fn$;
revoke all on function public.measurement_live(jsonb) from public,anon,authenticated;
grant execute on function public.measurement_live(jsonb) to authenticated;

-- Only completed, owner-approved statistics may leave the staff area.
-- No ids, leases, times of individual measurements, reviews or officer metadata.
create schema squadron_results;
revoke all on schema squadron_results from public,anon,authenticated;
grant usage on schema squadron_results to anon,authenticated;
create function squadron_results.published(since_id bigint) returns jsonb
language sql stable security definer set search_path='' as $fn$
 with latest as (select id,approval,players,entries,base_day from squadron_live.rounds
   where approval is not null order by id desc limit 1)
 select coalesce((select case when l.id=since_id then jsonb_build_object('same',true,'id',l.id)
 else jsonb_build_object('id',l.id,'day',l.approval->>'day','base',l.base_day,
 'count',jsonb_array_length(l.players),'rows',(select jsonb_agg(jsonb_build_array(
    x->>'n',x->>'role',x->'base',l.entries->(x->>'n')->'values') order by pos)
    from jsonb_array_elements(l.players) with ordinality t(x,pos)),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('day',a.approval->>'day',
   'rows',(select jsonb_agg(jsonb_build_array(x->>'n',x->>'role',a.entries->(x->>'n')->'values'))
   from jsonb_array_elements(a.players) x)) order by a.id),'[]'::jsonb)
   from squadron_live.rounds a where a.id<l.id and a.approval is not null))
 end from latest l), '{"id":0,"same":true}'::jsonb)
$fn$;
revoke all on function squadron_results.published(bigint) from public,anon,authenticated;
grant execute on function squadron_results.published(bigint) to anon,authenticated;
create function public.measurement_published(since_id bigint default 0) returns jsonb
language sql stable security invoker set search_path='' as $fn$
 select squadron_results.published(since_id)
$fn$;
revoke all on function public.measurement_published(bigint) from public,anon,authenticated;
grant execute on function public.measurement_published(bigint) to anon,authenticated;
