-- 006_app_releases.sql — Android Companion sürüm kontrolü (APK Play dışı dağıtılıyor).
-- Uygulama açılışta en yüksek version_code'u okur; daha yenisi varsa indirme bağlantısı gösterir,
-- kendi sürümü min_supported_code'un altındaysa güncellemeden devam ettirmez.
create table if not exists public.app_releases (
  version_code       int primary key check (version_code > 0),
  version_name       text not null,
  apk_url            text not null check (apk_url ~ '^https?://'),
  min_supported_code int  not null default 1 check (min_supported_code > 0),
  notes              text,
  created_at         timestamptz not null default now()
);

alter table public.app_releases enable row level security;
create policy app_releases_read on public.app_releases for select using (true);
grant select on public.app_releases to anon, authenticated;
