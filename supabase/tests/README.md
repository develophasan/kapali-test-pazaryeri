# Yerel şema testi (Docker gerekmez)

Supabase'in `auth` şemasını taklit eden stub'larla düz PostgreSQL üzerinde çalışır.

```bash
createdb qa_test
psql -d qa_test -v ON_ERROR_STOP=1 -f 00_local_auth_stubs.sql -f ../migrations/001_initial_schema.sql
psql -d qa_test -f 01_end_to_end_scenario.sql
```

Senaryo: 1 yayıncı + 16 tester, Starter ilan, ödeme webhook'u (idempotent), 15 slot dolar,
15 günlük check-in; 1 tester bırakır (dropout + ceza), 1 tester süreyi tutturamaz (incomplete),
kampanya tamamlanır, bonuslu hakediş açılır, cüzdan = defter toplamı kontrolü.
Beklenen `ERROR` satırları güvenlik testleridir (rol/kredi/cüzdan değiştirme, emülatör, başka hesabın cihazı,
bitmiş kampanyaya check-in, minimum altı çekim).
