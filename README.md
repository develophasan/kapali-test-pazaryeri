# Kapalı Test & QA Pazaryeri

Google Play kapalı test şartını (12 tester / 14 gün) gerçek tester'larla karşılayan çift taraflı pazaryeri.

| Klasör | İçerik |
|---|---|
| `docs/MASTER_PROMPT.md` | Ürün ve teknik şartname (v2) |
| `supabase/migrations/` | PostgreSQL şeması, RLS, RPC'ler, zamanlanmış işler |
| `supabase/functions/` | Edge Functions (rapor, ödeme webhook'u, pHash doğrulama) |
| `web/` | Next.js yayıncı / tester / admin paneli |
| `android/` | Kotlin + Compose Companion uygulaması |

## Canlı

Web paneli Netlify'da: https://kapali-test-pazaryeri.netlify.app (her `main` push'unda otomatik yayınlanır; ayarlar `netlify.toml`).

## Supabase

| | |
|---|---|
| Proje | `kapali-test-pazaryeri` (ref `gjfcdcuswhsnqqotdkic`, eu-central-1, Free plan) |
| API URL | https://gjfcdcuswhsnqqotdkic.supabase.co |
| Dashboard | https://supabase.com/dashboard/project/gjfcdcuswhsnqqotdkic |
| Uygulanan migration'lar | `001_initial_schema`, `002_storage`, `003_cron`, `004_hardening`, `005_admin_manual_payment`, `006_app_releases`, `007_admin_panel` |
| Edge Functions | `generate-report` (rapor + PDF, yalnızca ilan sahibi / admin) |
| Gece işi | `daily-rollover`, her gün 00:05 TR (`pg_cron`) |

İlk admin'i atamak için (Dashboard → SQL Editor), kendi hesabınla kayıt olduktan sonra:

```sql
update public.profiles set role = 'admin' where email = '<senin-e-postan>';
```

Yerel şema testi: `supabase/tests/README.md`.

## Web paneli (`web/`)

```bash
cd web && npm install && npm run dev   # http://localhost:3000
```

`web/.env.local` Supabase URL ve publishable key ile hazır. Sayfalar:

| Yol | İçerik |
|---|---|
| `/` | Landing, TRY/USD fiyatlar (veritabanından), nasıl çalışır |
| `/kayit`, `/giris` | Rol seçmeli kayıt (KVKK onayı), giriş |
| `/yayinci` | İlan listesi, kredi |
| `/yayinci/yeni` | 3 adımlı ilan sihirbazı |
| `/yayinci/ilan/[id]` | Gmail listesi (kopyala/CSV), testi başlat, ısı haritası, tester'lar, cihaz dağılımı, check-in galerisi (72 sa. ret), rapor (EN/TR + PDF), tekrar test talebi |
| `/tester` | Cüzdan, güven puanı, aktif testler, açık ilanlar, çekim, hareketler |
| `/admin` | Genel bakış: üye/ilan/test sayıları, 14 günlük grafik, para akışı (tahsilat → cüzdan → çekim), son etkinlik |
| `/admin/islemler` | İşlem kuyruğu: havale onayı, çekim talepleri, tekrar test kararları, riskli cihazlar |
| `/admin/uyeler` | Tüm üyeler: arama, rol/durum filtresi, güven puanı, test geçmişi, bakiyeler |
| `/admin/uyeler/[id]` | Üye detayı: rol değiştir, askıya al/kaldır, iç not; cihazlar, testler, check-in'ler, ilanlar, tahsilatlar, cüzdan defteri, çekimler, zaman çizelgesi |
| `/admin/ilanlar` | Tüm ilanlar: durum/paket filtresi, tester doluluğu, ödeme onayı |
| `/admin/odemeler` | Tahsilatlar, çekimler (ödendi/ret), tüm cüzdan hareketleri |
| `/admin/checkinler` | Tüm check-in'ler + ekran görüntüleri; işaretli / reddedilen / hedef altı / benzer yorum filtresi |
| `/admin/etkinlik` | Platformdaki her adımın tek akışı (kayıt, ilan, ödeme, katılım, check-in, düşme, çekim, admin işlemi) |
| `/uygulama` | APK indirme + QR |

Admin işlemleri (rol değişikliği, askıya alma, not, havale onayı, çekim ve tekrar test kararları) `admin_actions` tablosuna kaydedilir. Askıdaki hesap yeni ilan, katılım, check-in, cihaz ve çekim kaydı oluşturamaz.

Not: "TestKampı" geçici marka adıdır. Online ödeme (iyzico/Stripe) henüz bağlı değil; admin havaleyi `/admin`'den onaylar.

## Android Companion (`android/`)

Kotlin + Jetpack Compose, minSdk 26 / targetSdk 35. supabase-kt 3.2.6, WorkManager. Arayüz web paneliyle aynı koyu tasarım token'larını kullanır.

```bash
cd android && JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ./gradlew :app:assembleDebug
```

Çıktı: `android/app/build/outputs/apk/debug/app-debug.apk`. Web'in `/uygulama` sayfası `web/public/downloads/testkampi.apk` dosyasını sunar; yeni derlemeden sonra oraya kopyala.

| Dosya | Görev |
|---|---|
| `device/DeviceValidator.kt` | Emülatör/x86 → ret; root ve 2 sn sensör ölçümü → `risk_flags`; `device_uuid` = SHA-256; `register_device` |
| `usage/UsageTracker.kt` | Bugünkü (TR saati) ön plan süresi: RESUMED/PAUSED eşleştirme, ekran kapalı aralıklar düşülür; Play kurulum kaynağı kontrolü |
| `image/PHash.kt`, `Screenshot.kt` | DCT pHash (64 bit hex), ekran çözünürlüğü uyumu, JPEG sıkıştırma |
| `image/TextSimilarity.kt` | Önceki yorumlara Levenshtein ≥ 0.85 uyarısı |
| `work/Workers.kt` | 18:00 / 21:30 hatırlatma (yalnızca check-in eksikse), kaldırılan test uygulaması uyarısı |
| `ui/` | Giriş, ana ekran (kurulum adımları, aktif testler, günlük süre), check-in formu |

Yapılandırma `android/gradle.properties` içinde: `supabaseUrl`, `supabasePublishableKey`, `webBaseUrl` (şu an Mac'in yerel ağ adresi; yayında gerçek alan adıyla değiştir).

**Sürüm imzası:** `device_uuid` ANDROID_ID'ye, o da imzalama anahtarına bağlıdır. Tüm yayın sürümlerini aynı anahtarla imzala: `android/keystore.properties` (repo dışı) → `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.

**Sürüm kontrolü:** Yeni APK yayınlayınca `app_releases` tablosuna satır ekle (`version_code`, `version_name`, `apk_url`, `min_supported_code`). Uygulama açılışta daha yeni sürümü bildirir; `min_supported_code` altındaysa güncellemeden devam ettirmez.

