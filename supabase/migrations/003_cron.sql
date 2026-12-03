-- 003_cron.sql: zamanlanmış işler — 001_initial_schema.sql'den sonra çalışır.

-- ---------------------------------------------------------------------
-- 15. ZAMANLANMIŞ İŞLER (pg_cron varsa)
-- ---------------------------------------------------------------------
do $cron$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron kullanılamıyor, gece işi elle zamanlanmalı: %', sqlerrm;
    return;
  end;
  -- 21:05 UTC = 00:05 Europe/Istanbul
  perform cron.schedule('daily-rollover', '5 21 * * *', 'select public.process_daily_rollover()');
end
$cron$;
