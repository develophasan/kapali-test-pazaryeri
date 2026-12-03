# PROJE MASTER PROMPTU v2 — Google Play Kapalı Test & QA Pazaryeri

> Bu dosya ilk master promptun gözden geçirilmiş, düzeltilmiş ve detaylandırılmış sürümüdür.
> En altta **"v1'e göre değişenler"** bölümü, neyin neden değiştiğini tek tek açıklar.

Sen kıdemli bir Full-Stack Yazılım Mimarı ve Mobil Geliştiricisin. Aşağıdaki iş kurallarına, güvenlik
gereksinimlerine ve veri modeline birebir uyan, uçtan uca çalışan bir **Google Play Kapalı Test & QA
Pazaryeri** inşa et. Kod üretirken her kararın "istemciye güvenme" ilkesine uyduğundan emin ol:
para, puan, durum ve fiyat **hiçbir zaman istemciden gelen değerle** yazılmaz.

---

## 1. PROBLEM VE ÇÖZÜM

**Problem:** 13 Kasım 2023 sonrası açılan *bireysel* Google Play geliştirici hesapları, üretim erişimi
(Production Access) başvurusu yapabilmek için **en az 12 test kullanıcısının, kapalı teste 14 gün
kesintisiz kayıtlı (opted-in) kalmasını** sağlamak zorunda. Google ayrıca başvuru formunda testin nasıl
yürütüldüğünü, alınan geri bildirimleri ve uygulamanın hazır olup olmadığını soruyor; düşük etkileşimli
testler reddediliyor.

**Çözüm:** Çift taraflı pazaryeri.

* **Yayıncı (Publisher):** Paket satın alır veya kredisiyle ilan açar → platform testerları eşleştirir →
  yayıncı tester Gmail listesini Play Console'a ekler → 14+ gün gerçek cihazlarda test yapılır →
  sonunda **gerçek verilerden derlenmiş**, düzenlenebilir başvuru cevapları + PDF rapor alır.
* **Tester:** Web veya Companion APK ile kayıt olur, cihazını doğrular, ilanlara katılır, her gün
  test edilen uygulamayı gerçekten kullanır, kanıt (ekran görüntüsü + mikro soru + yorum) gönderir,
  güven puanı ve hakediş kazanır.

**Dürüstlük ilkesi (zorunlu):** Platform Google onayını **garanti etmez**. Rapor metinleri yalnızca
toplanan gerçek verilerden üretilir, uydurma istatistik veya sahte geri bildirim içermez; yayıncıya
"taslak — gözden geçirip düzenleyin" olarak sunulur. Pazarlama metinlerinde "%100 onay" gibi vaatler
kullanılmaz.

---

## 2. TEKNOLOJİ YIĞINI

| Katman | Teknoloji |
|---|---|
| Veritabanı, Auth, Storage, zamanlanmış işler | **Supabase** (PostgreSQL 15+, RLS, Auth, Storage, `pg_cron`, `pg_trgm`) |
| Sunucu mantığı | **PostgreSQL RPC fonksiyonları** (`SECURITY DEFINER`, iş kurallarının tek kaynağı) + **Edge Functions** (Deno/TS: rapor üretimi, ödeme webhook'u, pHash yeniden doğrulama) |
| Web | **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui**, `@supabase/ssr` |
| Ödeme | **iyzico** (TRY) + **Stripe** (USD), webhook → Edge Function |
| Android Companion | **Kotlin + Jetpack Compose**, minSdk 26, targetSdk 35, `supabase-kt`, WorkManager. Play Store dışı APK dağıtımı |

**Mimari kural:** Web ve Android istemcileri tablolara doğrudan yalnızca **okuma** (RLS ile süzülmüş)
ve birkaç zararsız profil alanını **güncelleme** yetkisine sahiptir. Diğer tüm yazmalar
(katılım, check-in, onay, ödeme talebi, ilan oluşturma) RPC fonksiyonlarıyla yapılır.

---

## 3. GOOGLE PLAY KURALLARINDAN DOĞAN TEKNİK GERÇEKLER

1. **Yedek tester'lar ilk günden teste girmelidir.** Google 14 günü *her tester için ayrı* sayar.
   Sonradan devreye giren yedek 14 günü tamamlayamaz. Bu yüzden paketteki tüm tester'lar
   (12 zorunlu + yedekler) **aynı gün** başlar; biri düşerse yedek zaten içeridedir. "Yedek otomatik
   devreye girer" yalnızca etiket değişimidir (`is_buffer=false`).
2. **Başlangıç günü = yayıncının Gmail listesini Play Console'a eklediğini onayladığı gün.** Bundan
   önce tester opt-in yapamaz. Akış: `recruiting` → yayıncı listeyi ekler → "Testerları ekledim"
   onayı → `active` + `start_date`.
3. **Opt-in + kurulum doğrulaması:** Companion uygulama `package_name`'in cihazda kurulu olduğunu
   ve Play Store'dan yüklendiğini (`getInstallSourceInfo`) kontrol eder.
4. Google'ın şu anki minimum değerleri (12 tester / 14 gün) `package_tiers` tablosunda **konfigürasyon**
   olarak durur; kural değişirse kod değişmez.

---

## 4. VERİ MODELİ (Supabase)

Tam şema: `supabase/migrations/001_initial_schema.sql`. Özet:

| Tablo | Amaç / önemli alanlar |
|---|---|
| `package_tiers` | Paket konfigürasyonu: `total_testers`, `required_testers` (12), `duration_days`, `price_try/usd`, `reward_per_day_try/usd`. Fiyat **sadece buradan** okunur. |
| `profiles` | `auth.users` ile trigger'la oluşur. `role`, `full_name`, `email`, `play_store_gmail`, `company_name`, `country_code`, `preferred_currency`, `credit_balance`, `kvkk_consent_at`. İstemci yalnızca isim/gmail/şirket/ülke/para birimi alanlarını güncelleyebilir (kolon bazlı GRANT). |
| `wallets` | `(tester_id, currency)` başına `pending` (kilitli) ve `available` (çekilebilir) bakiye. **profiles içinde değil**: kullanıcı kendi profilini güncelleyebildiği için bakiye orada güvenli değildir. |
| `wallet_transactions` | Değiştirilemez muhasebe defteri (ledger). Her bakiye hareketi bir satır. |
| `tester_devices` | `device_uuid` (UNIQUE: bir cihaz tek hesaba bağlı), marka, model, Android sürümü, çözünürlük, ABI, `is_verified_physical`, `is_rooted`, `sensor_check_passed`, `risk_flags` (jsonb). |
| `tester_reputation` | `trust_score`, `star_rating`, `badge_label`, sayaçlar, `current_streak`, `longest_streak`, `penalty_points`, `barter_credits_granted`. |
| `test_campaigns` | İlan. Paket değerleri insert anında `package_tiers`'tan kopyalanır. `status`: `draft`, `pending_payment`, `recruiting`, `active`, `completed`, `failed`, `cancelled`, `retest_granted`. `start_date`, `end_date`, `is_retest`, `parent_campaign_id`, `paid_with_credit`. |
| `campaign_assignments` | Tester ↔ ilan. `status`: `enrolled`, `active`, `completed`, `incomplete`, `dropped_out`, `removed`. `is_buffer`, `days_completed`, `consecutive_missed_days`, `reward_per_day`, `install_verified_at`. Aynı tester ve aynı cihaz bir ilana bir kez katılabilir. |
| `daily_checkins` | `day_number`, `checkin_date`, `foreground_seconds`, `met_target`, `screenshot_path`, `screenshot_phash`, `micro_question_answer`, `review_text`, `is_duplicate_review`, `review_similarity`, `is_approved_by_publisher`, `rejection_reason`. Atama başına günde bir kayıt. |
| `payout_requests` | Çekim talepleri. Talep anında tutar `available`'dan düşülür (çift harcama engeli). Ret durumunda iade edilir. |
| `payments` | Yayıncı ödemeleri (iyzico/Stripe referansı). Webhook başarılı olunca ilan `recruiting` olur. |
| `retest_requests` | Ücretsiz tekrar test talepleri (ilan başına 1). |
| `campaign_reports` | Üretilen rapor: istatistikler, EN/TR cevap taslakları, PDF yolu. |

**Storage:** `checkin-screenshots` (özel): yol `{tester_id}/{assignment_id}/{day}.jpg`; tester kendi
klasörüne yükler, ilgili yayıncı ve admin okuyabilir. `campaign-reports` (özel).

---

## 5. İŞ KURALLARI

### 5.1 Kampanya yaşam döngüsü
`draft` → `pending_payment` → (ödeme veya kredi) → `recruiting` → (≥ `required_testers` kayıt +
yayıncı onayı) → `active` → (`end_date` geçti) → `completed` (≥12 tamamlayan) **veya** `failed`
(<12) → isteğe bağlı `retest_granted`.

### 5.2 Gün sınırı ve günlük görev
* Gün sınırı MVP'de **Europe/Istanbul** (`app_today()`), ileride tester saat dilimine taşınabilir.
* Günlük görev: test edilen uygulama o gün ekran açıkken **en az `daily_min_seconds`** (vars. 180 sn)
  ön planda kalmalı + ekran görüntüsü + mikro soru cevabı + ≥40 karakter yorum.
* Atama başına günde **tek** check-in. `met_target = foreground_seconds >= daily_min_seconds`.
* Hakediş yalnızca `met_target` olan günler için `pending`'e yazılır.

### 5.3 Düşme (dropout) kuralı
* Gece işi (`process_daily_rollover`, 00:05 TR) her aktif atamada en son check-in'den bu yana
  geçen gün sayısını hesaplar. **2 gün üst üste check-in yoksa** → `dropped_out`, o ilandaki
  `pending` hakediş **iptal** (forfeit), tester'a **+15 ceza puanı**.
* Düşen asıl tester'ın yerine en eski yedek `is_buffer=false` olarak işaretlenir.
* Companion uygulama, test edilen uygulamanın kaldırıldığını fark ederse hemen bildirim gösterir.

### 5.4 Güven puanı (Trust Score)
Her check-in, onay/ret, durum değişikliği ve cihaz kaydından sonra `recalculate_trust_score()` çalışır.

```
T = (tamamlanan_test + 1) / (biten_test + 2)            -- biten = completed + incomplete + dropped_out
S = (hedefi_tutan_gün + 1) / (check-in_günü + 2)
Y = (onaylı_ve_tekrarsız_yorum + 1) / (toplam_yorum + 2)
C = 0.6 × (fiziksel_cihaz_doğrulandı ? 1 : 0) + 0.4 × min(güncel_seri, 14) / 14

Puan = clamp( T×40 + S×25 + Y×20 + C×15 − ceza_puanı , 0, 100 )
```

* `+1 / +2` (Laplace düzeltmesi) yeni tester'ın 0/0 bölmesini ve tek testle 100 ya da 0 olmasını önler.
  Hiç verisi olmayan, cihazı doğrulanmış tester ≈ **51.5** ile başlar.
* Her başarıyla tamamlanan test ceza puanını **5 azaltır** (en az 0). Böylece hatalar affedilebilir.

| Puan | Yıldız | Etiket | Etki |
|---|---|---|---|
| 0–39 | 1 | Riskli | Yeni ilana katılamaz |
| 40–59 | 2 | Yeni Tester | — |
| 60–74 | 3 | Doğrulanmış Tester | — |
| 75–89 | 4 | Güvenilir QA Uzmanı | %15 bonus |
| 90–100 | 5 | Elit Tester | %30 bonus + Deep QA önceliği |

### 5.5 Hakediş kilidi (escrow) ve bonus
* `met_target` günler → `wallets.pending` (+ ledger satırı).
* İlan bittiğinde: `completed` atamalar → pending `available`'a aktarılır + o andaki yıldıza göre bonus.
  `incomplete` (aktif kaldı ama 14 hedef günü tutturamadı) → kazandığı aktarılır, bonus yok.
  `dropped_out` → zaten iptal edilmiştir.
* Yayıncı check-in'i 72 saat içinde reddedebilir; reddedilen günün hakedişi geri alınır.
* Minimum çekim: **200 TRY / 10 USD**. IBAN/hesap bilgisi yalnızca sahibi ve admin tarafından görülür.

### 5.6 Takas (barter) kredisi
Her **15** başarıyla tamamlanan testte tester'a **1 ücretsiz Starter ilan kredisi** (`credit_balance`).
Kredi yalnızca `starter` paket için kullanılabilir. Kredi kullanan tester'ın profili yayıncı olarak da
çalışabilir (rol: `tester` iken ilan açabilir).

### 5.7 Ücretsiz tekrar test garantisi
* `failed` (≤ 11 tamamlayan) ilanlar için veya yayıncı Google reddini kanıtla (ekran görüntüsü)
  bildirirse → `retest_requests` → admin onayı → yeni ilan `is_retest=true`, ücretsiz, `recruiting`;
  eski ilan `retest_granted`. **İlan başına 1 kez.** Tekrar test ilanı yeniden tekrar test alamaz.

### 5.8 Anti-fraud ilkeleri
* Bir cihaz yalnızca bir hesaba bağlanabilir (`device_uuid` UNIQUE).
* Emülatör/x86 → kayıt reddedilir. Root ve sensör anomalisi → **engel değil risk sinyali**
  (`risk_flags`), admin incelemesine düşer. Sebep: root'lu gerçek kullanıcıları dışlamamak.
* Ekran görüntüsü pHash'i tester'ın önceki görsellerine Hamming mesafesi ≤ 6 ise check-in **reddedilir**.
* Yorum, tester'ın önceki yorumlarına `pg_trgm` benzerliği ≥ 0.85 ise `is_duplicate_review=true`
  (kabul edilir ama Y puanını düşürür).
* İstemciden gelen `foreground_seconds` ve pHash, sunucuda doğrulanamayan sinyallerdir. Edge Function
  ekran görüntüsünden pHash'i yeniden hesaplar. Uyuşmazlık `risk_flags`'e yazılır.

---

## 6. WEB PANELİ (Next.js)

1. **Landing + kayıt:** Ülkeye göre fiyat (Vercel `x-vercel-ip-country` header'ı: TR → TRY, diğer → USD;
   kullanıcı değiştirebilir), "Yayıncı Olarak Başla" / "Tester Olarak Kazan", APK indirme + QR eşleştirme,
   KVKK aydınlatma metni ve açık rıza onay kutusu, SSS ("onay garantisi yoktur" açıklaması dahil).
2. **Yayıncı paneli:**
   * 3 adımlı ilan sihirbazı: (1) uygulama adı, `package_name` (regex doğrulamalı), opt-in URL'leri,
     test talimatı; (2) en fazla 3 mikro soru; (3) paket seçimi + ödeme/kredi.
   * Tester Gmail listesi: tek tıkla virgülle ayrılmış kopyala / CSV indir + Play Console'a ekleme
     rehberi + "Testerları ekledim, testi başlat" butonu.
   * Canlı takip: 14–16 günlük ısı haritası (tester × gün, renk = ön plan süresi), aktif/düşen sayaçları,
     cihaz dağılımı (marka, Android sürümü), maskeli tester listesi ("Ahmet Y. · ⭐⭐⭐⭐⭐ Elit Tester"),
     check-in galerisi ve 72 saatlik onay/ret.
   * Rapor: Google formundaki sorular için EN/TR taslak cevaplar (kopyala butonlu), toplam ön plan süresi,
     benzersiz cihaz listesi, ekran görüntüsü arşivi, PDF indirme.
3. **Tester paneli:** Bekleyen / çekilebilir bakiye (para birimi bazında), güven puanı ve bir sonraki
   yıldıza ilerleme, aktif testler ve günlük durum, açık ilanlar (puanı yetiyorsa "Katıl"), çekim talebi
   formu (IBAN doğrulama), işlem geçmişi.
4. **Admin paneli (MVP'de basit):** ödeme talepleri onayı, tekrar test talepleri, riskli cihaz listesi.

---

## 7. ANDROID COMPANION (Kotlin + Compose)

1. **`DeviceValidator.kt`**
   * `Build.FINGERPRINT/MODEL/MANUFACTURER/HARDWARE/PRODUCT` içinde `generic`, `vbox`, `sdk_gphone`,
     `goldfish`, `ranchu`, `BlueStacks`, `Nox`, `Genymotion`, `emulator` → **ret**.
   * `Build.SUPPORTED_ABIS` yalnızca `x86`/`x86_64` ise → **ret**.
   * 2 sn ivmeölçer + jiroskop örneklemesi. Varyans ≈ 0 veya sensör yok → `risk_flags.sensor_static`.
   * Root (`su` yolları, Magisk paketleri, `test-keys`) → `risk_flags.rooted`.
   * `device_uuid = SHA-256(ANDROID_ID + Build.BOARD + Build.BRAND + Build.MODEL + ekran çözünürlüğü)`.
     Not: Android 8+ sürümlerde `ANDROID_ID` imzalama anahtarı ve kullanıcı başına sabittir. Uygulama aynı
     anahtarla imzalandığı sürece kararlı kalır.
   * Sonuç `register_device` RPC'sine gönderilir.
2. **`UsageTracker.kt`**
   * Paket kontrolü: `PackageManager.getPackageInfo`. APK Play dışı dağıtıldığından
     **`QUERY_ALL_PACKAGES`** izni kullanılır (dinamik paket adları için şart).
   * Kurulum kaynağı: `getInstallSourceInfo(pkg).installingPackageName == "com.android.vending"`.
   * Süre: `UsageStatsManager.queryEvents(günBaşı, şimdi)` ile `ACTIVITY_RESUMED`/`ACTIVITY_PAUSED`
     olaylarını eşleştir. `SCREEN_NON_INTERACTIVE` / `SCREEN_INTERACTIVE` olaylarıyla ekran kapalı
     aralıkları **çıkar**. (`PowerManager.isInteractive()` anlık değer verir, geçmiş aralık için
     kullanılamaz.)
   * Kullanıcıyı `Settings.ACTION_USAGE_ACCESS_SETTINGS` ekranına yönlendiren izin akışı.
3. **Günlük akış UI:** Aktif testler, bugünkü ilerleme çubuğu (ön plan süresi / hedef), hedef dolunca
   form: ekran görüntüsü seçici (çözünürlük cihaz ekranıyla uyumlu mu kontrolü), istemci tarafı
   pHash (DCT 32×32 → 64 bit hex), mikro soru, ≥40 karakter yorum (önceki yorumlara Levenshtein
   oranı ≥ 0.85 ise uyarı) → Storage'a yükle → `record_checkin` RPC.
4. **Bildirimler:** WorkManager ile 18:00 ve 21:30'da "bugünkü testini yapmadın" hatırlatması
   (yalnızca o gün check-in yoksa), test uygulaması kaldırılırsa uyarı. Android 13+ için
   `POST_NOTIFICATIONS` izni.
5. **Güncelleme:** APK Play dışı olduğundan uygulama açılışında sürüm kontrolü + indirme linki.

---

## 8. HUKUKİ / OPERASYONEL NOTLAR (MVP öncesi netleşmeli)

* **KVKK:** cihaz bilgisi ve kullanım istatistiği kişisel veridir. Aydınlatma metni, açık rıza
  (`kvkk_consent_at`), saklama süresi (ör. kampanya + 12 ay) ve silme talebi akışı gerekir.
* **Tester ödemeleri:** Bireylere düzenli ödeme vergisel yükümlülük doğurabilir (gelir/stopaj). Bir
  mali müşavirle netleştirilmeli. MVP'de ödemeler admin onaylı manuel havale.
* **Birim ekonomi:** Starter 499 TL / 15 tester / 15 gün. Tester başına günlük ödül konfigürasyondadır
  (`package_tiers.reward_per_day_*`). Bu değerlerle tester motivasyonu ve platform marjı kontrol edilmeli.
* **Google politika riski:** Google ücretli test hizmetlerini açıkça yasaklamıyor, ama düşük kaliteli
  etkileşimi reddediyor. Kalite kontrol (mikro soru, onay, ret) bu yüzden ürünün çekirdeğidir.

---

## 9. ÇIKTI PLANI

1. `supabase/migrations/001_initial_schema.sql` — tablolar, indeksler, RLS, kolon GRANT'ları, RPC'ler,
   puan fonksiyonu, trigger'lar, storage politikaları, `pg_cron` işleri.
2. `supabase/functions/generate-report` — rapor + PDF; `payment-webhook`; `verify-screenshot`.
3. `web/` — Next.js uygulaması.
4. `android/` — Companion uygulaması.

---

## v1'E GÖRE DEĞİŞENLER (NEDEN?)

| # | v1'deki sorun | v2'deki çözüm |
|---|---|---|
| 1 | **Yedek tester "sonradan otomatik devreye girer"**: Google 14 günü tester başına saydığı için geç giren yedek işe yaramaz. | Tüm tester'lar (zorunlu + yedek) ilk gün başlar. Yedek yalnızca etiket değiştirir. |
| 2 | **Bakiye `profiles` içinde**: kullanıcı kendi profilini güncelleyebildiğinden RLS ile bakiyesini değiştirebilirdi. | Ayrı `wallets` + değiştirilemez `wallet_transactions` defteri. İstemciye yazma izni yok. |
| 3 | Fiyat, durum ve puan istemci tarafından yazılabilir durumdaydı. | Kolon bazlı GRANT + tüm yazmalar `SECURITY DEFINER` RPC'lerle. Fiyat `package_tiers`'tan. |
| 4 | Başlangıç günü tanımsızdı. Yayıncının Gmail'leri Play Console'a eklemesi akışta yoktu. | `recruiting` → yayıncı onayı → `active` + `start_date`. |
| 5 | Formül 0/0 bölmesi içeriyordu (yeni tester). -15 cezanın formülle ilişkisi belirsizdi. | Laplace düzeltmesi, `penalty_points` ayrı alan, tamamlanan testle ceza azalması. |
| 6 | `PowerManager.isInteractive()` geçmiş süreyi ölçemez. | `UsageEvents` + `SCREEN_(NON_)INTERACTIVE` olay aralıkları. |
| 7 | `PackageManager` ile dinamik paket kontrolü Android 11+ sürümlerde izin ister. | `QUERY_ALL_PACKAGES` + kurulum kaynağı kontrolü. |
| 8 | Root = engel: gerçek kullanıcıları kaybettirir. Sensör kontrolü kolay atlatılır. | Sert ret yalnızca emülatör/x86 için. Root ve sensör → risk sinyali + admin incelemesi. |
| 9 | pHash ve Levenshtein yalnızca istemcide: sahte değer gönderilebilir. | Sunucuda Hamming (pHash) + `pg_trgm` benzerliği. Edge Function pHash'i yeniden hesaplar. |
| 10 | Ödeme, rapor, tekrar test talebi ve tamamlanmayan atama (`incomplete`) için tablo ve durum yoktu. | `payments`, `campaign_reports`, `retest_requests`, `failed` / `incomplete` durumları. |
| 11 | Çekim talebinde çift harcama mümkündü. | Talep anında `available`'dan düşülür, ret olursa iade edilir. |
| 12 | Gün sınırı, saat dilimi ve "günde tek check-in" kuralı yoktu. | `app_today()` (Europe/Istanbul), `(assignment, day)` UNIQUE. |
| 13 | Rapor metinleri "hazır cevap" olarak sunuluyordu (yanıltıcı olabilir). | Yalnızca gerçek veriden, düzenlenebilir taslak. Onay garantisi yok. |
| 14 | KVKK, vergi ve birim ekonomi konuları yoktu. | Bölüm 8. |
