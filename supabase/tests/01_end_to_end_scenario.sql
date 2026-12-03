\set ON_ERROR_STOP 1
-- test saati
create or replace function public.app_today() returns date language sql stable as $$ select current_setting('test.today')::date $$;
select set_config('test.today','2026-12-01',false);

-- kullanıcılar: 1 yayıncı + 16 tester
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','pub@x.com','{"role":"publisher","full_name":"Pub Lisher","country_code":"TR"}');
insert into auth.users(id,email,raw_user_meta_data)
 select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid, 't'||i||'@x.com',
        jsonb_build_object('role','admin','full_name','Ahmet Yilmaz'||i)   -- admin isteği tester'a düşmeli
 from generate_series(1,16) i;
select role, count(*) from profiles group by 1 order by 1;

-- tester: gmail + cihaz
do $$
declare i int; d tester_devices;
begin
 for i in 1..16 loop
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-'||lpad(i::text,12,'0'), true);
  set local role authenticated;
  update profiles set play_store_gmail = 'tester'||i||'@gmail.com' where id = auth.uid();
  d := register_device('devuuid-000000000000'||lpad(i::text,4,'0'),'Samsung','SM-A'||i,'14',34,'1080x2400','arm64-v8a',false,false,true);
  reset role;
 end loop;
end $$;

-- güvenlik: tester kendi rolünü / kredisini / cüzdanını değiştiremez
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
\set ON_ERROR_STOP 0
update profiles set role='admin' where id=auth.uid();
update profiles set credit_balance=99 where id=auth.uid();
update wallets set available=1000 where tester_id=auth.uid();
select register_device('x','a','b','14',34,'1080x2400','x86_64',false,false,true);
select register_device('devuuid-0000000000000002','a','b','14',34,'1080x2400','arm64-v8a',false,false,true);
\set ON_ERROR_STOP 1
reset role;

-- yayıncı ilan açar
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
select id as cid from create_campaign('Örnek App','com.ornek.app','starter','https://play.google.com/apps/testing/com.ornek.app',null,null,null,'["Ana ekranda hangi renk buton var?"]','TRY',false) \gset
select status, price_amount, total_testers, required_testers, buffer_testers from test_campaigns;
reset role;
-- webhook
select status from mark_campaign_paid(:'cid','iyzico','pay_1',499,'TRY');
select status from mark_campaign_paid(:'cid','iyzico','pay_1',499,'TRY'); -- idempotent

-- 16 tester katılmaya çalışır (15 slot)
do $$
declare i int; dev uuid; cid uuid := (select id from test_campaigns limit 1);
begin
 for i in 1..16 loop
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-'||lpad(i::text,12,'0'), true);
  select id into dev from tester_devices where tester_id = auth.uid();
  set local role authenticated;
  begin
    if i = 1 then raise notice 'open campaigns seen by tester: %', (select count(*) from list_open_campaigns()); end if;
    perform join_campaign(cid, dev);
  exception when others then raise notice 'tester % : %', i, sqlerrm;
  end;
  reset role;
 end loop;
end $$;
select count(*) total, count(*) filter (where is_buffer) buffers from campaign_assignments;

-- yayıncı gmail listesi + başlat
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
select string_agg(play_store_gmail, ',') from get_campaign_tester_emails(:'cid');
select status, start_date, end_date from start_campaign(:'cid');
select display_name, star_rating, badge_label from get_campaign_testers(:'cid') limit 2;
reset role;

-- 15 gün simülasyonu: t1..t12 her gün, t13 2. günden sonra bırakır, t14 hedef süreyi tutmaz, t15 her gün
do $$
declare d int; i int; a uuid; secs int;
begin
 for d in 0..14 loop
  perform set_config('test.today', ('2026-12-01'::date + d)::text, true);
  for i in 1..15 loop
    if i = 13 and d >= 2 then continue; end if;
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-'||lpad(i::text,12,'0'), true);
    select id into a from campaign_assignments where tester_id = auth.uid();
    secs := case when i = 14 then 90 else 200 + d end;
    set local role authenticated;
    perform record_checkin(a, secs, auth.uid()||'/'||a||'/'||d||'.jpg',
        left(md5('img'||i||'-'||d),16),
        'Gün '||d||' tester '||i||' için '||repeat(md5(i::text||d::text), 2), 'Mavi');
    reset role;
  end loop;
  -- gece işi (ertesi gün 00:05)
  perform set_config('test.today', ('2026-12-01'::date + d + 1)::text, true);
  perform process_daily_rollover();
 end loop;
end $$;

select status, completed_at is not null from test_campaigns where id = :'cid';
select a.status, count(*), sum(days_completed) from campaign_assignments a group by 1 order by 1;
select p.full_name, r.trust_score, r.star_rating, r.badge_label, r.penalty_points, r.current_streak, w.pending, w.available
  from tester_reputation r join profiles p on p.id=r.tester_id join wallets w on w.tester_id=r.tester_id and w.currency='TRY'
 where p.role='tester' and p.full_name in ('Ahmet Yilmaz1','Ahmet Yilmaz13','Ahmet Yilmaz14','Ahmet Yilmaz16');
select status from campaign_reports;

-- duplicate screenshot + aynı gün ikinci check-in
\set ON_ERROR_STOP 0
select set_config('test.today','2026-12-02',false);
-- (kampanya bitti → campaign_not_active beklenir)
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select record_checkin((select id from campaign_assignments where tester_id=auth.uid()),300,'x','0000000000000000','yeterince uzun bir yorum metni burada yazıyor kırk karakter');
-- çekim: 200 TL altı
select request_payout(50,'TRY','TR330006100519786457841326','Ahmet Yilmaz');
\set ON_ERROR_STOP 1
reset role;
-- ledger tutarlılığı: cüzdan = defter toplamı
select bool_and(w.pending = coalesce(l.p,0) and w.available = coalesce(l.av,0)) as ledger_consistent
from wallets w left join (select tester_id, currency, sum(amount) filter (where bucket='pending') p,
     sum(amount) filter (where bucket='available') av from wallet_transactions group by 1,2) l
 using (tester_id, currency);
