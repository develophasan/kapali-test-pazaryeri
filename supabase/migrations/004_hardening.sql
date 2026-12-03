-- 004_hardening.sql — Supabase güvenlik denetimi (advisor) bulgularının düzeltmesi.

-- 1) 001'deki "revoke all"dan sonra oluşturulan RLS yardımcıları, Supabase'in varsayılan
--    yetkileriyle anon'a açık kalmıştı. Kapat; yalnızca giriş yapmış kullanıcı çağırabilir.
revoke execute on function
  public.is_campaign_publisher(uuid),
  public.is_campaign_participant(uuid),
  public.can_view_assignment(uuid)
from public, anon;

-- 2) Bundan sonra public şemasında oluşturulan fonksiyonlar varsayılan olarak kimseye açık olmasın;
--    her yeni RPC için GRANT açıkça yazılmalı.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- 3) search_path sabitlenmemiş fonksiyonlar (yalnızca pg_catalog kullanıyorlar).
alter function public.app_today()                    set search_path = '';
alter function public.set_updated_at()               set search_path = '';
alter function public.badge_for_score(numeric)       set search_path = '';
alter function public.bonus_rate_for_stars(int)      set search_path = '';
alter function public.mask_name(text)                set search_path = '';
alter function public.hamming_hex64(text, text)      set search_path = '';
