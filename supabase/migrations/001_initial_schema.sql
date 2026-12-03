-- =====================================================================
-- 001_initial_schema.sql
-- Google Play Kapalı Test & QA Pazaryeri — ilk şema
--
-- İlke: istemci (web / android) para, puan, durum veya fiyat YAZAMAZ.
--   * Tablolar: RLS ile süzülmüş SELECT + birkaç kolonda UPDATE.
--   * Tüm iş kuralları: SECURITY DEFINER RPC fonksiyonları.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- 0. ENUM'LAR
-- ---------------------------------------------------------------------
create type public.user_role         as enum ('publisher', 'tester', 'admin');
create type public.package_tier      as enum ('starter', 'pro', 'deep_qa');
create type public.currency_code     as enum ('TRY', 'USD');
create type public.campaign_status   as enum ('draft', 'pending_payment', 'recruiting', 'active',
                                              'completed', 'failed', 'cancelled', 'retest_granted');
create type public.assignment_status as enum ('enrolled', 'active', 'completed', 'incomplete',
                                              'dropped_out', 'removed');
create type public.payout_status     as enum ('pending', 'paid', 'rejected');
create type public.payment_status    as enum ('pending', 'succeeded', 'failed', 'refunded');
create type public.request_status    as enum ('pending', 'approved', 'rejected');
create type public.wallet_bucket     as enum ('pending', 'available');
create type public.ledger_type       as enum ('checkin_reward', 'checkin_reversal', 'release',
                                              'bonus', 'forfeit', 'payout_hold', 'payout_refund',
                                              'adjustment');

-- ---------------------------------------------------------------------
-- 1. YARDIMCI FONKSİYONLAR
-- ---------------------------------------------------------------------
-- Platform günü (MVP: Türkiye saati).
create or replace function public.app_today()
returns date language sql stable as $$
  select (now() at time zone 'Europe/Istanbul')::date
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. TABLOLAR
-- ---------------------------------------------------------------------

-- 2.1 Paket konfigürasyonu (fiyatların tek kaynağı)
create table public.package_tiers (
  tier                package_tier primary key,
  display_name        text        not null,
  total_testers       int         not null check (total_testers > 0),
  required_testers    int         not null default 12 check (required_testers > 0),
  duration_days       int         not null check (duration_days >= 14),
  required_days       int         not null default 14 check (required_days > 0),
  price_try           numeric(12,2) not null check (price_try >= 0),
  price_usd           numeric(12,2) not null check (price_usd >= 0),
  reward_per_day_try  numeric(12,2) not null check (reward_per_day_try >= 0),
  reward_per_day_usd  numeric(12,4) not null check (reward_per_day_usd >= 0),
  is_active           boolean     not null default true,
  check (total_testers >= required_testers),
  check (duration_days >= required_days)
);

insert into public.package_tiers
  (tier, display_name, total_testers, duration_days, price_try, price_usd, reward_per_day_try, reward_per_day_usd)
values
  ('starter', 'Başlangıç', 15, 15,  499,  19, 1.25, 0.05),
  ('pro',     'Pro',       20, 16,  799,  29, 1.50, 0.06),
  ('deep_qa', 'Deep QA',   25, 16, 1499,  49, 2.50, 0.10);

-- 2.2 Profiller
create table public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  role                user_role   not null default 'tester',
  full_name           text        check (char_length(full_name) <= 120),
  email               text        not null,
  play_store_gmail    text        check (play_store_gmail ~* '^[A-Z0-9._%+-]+@(gmail|googlemail)\.com$'),
  company_name        text        check (char_length(company_name) <= 160),
  country_code        char(2),
  preferred_currency  currency_code not null default 'TRY',
  credit_balance      int         not null default 0 check (credit_balance >= 0),
  kvkk_consent_at     timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create unique index profiles_play_store_gmail_key on public.profiles (lower(play_store_gmail))
  where play_store_gmail is not null;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- 2.3 Cüzdan + defter
create table public.wallets (
  tester_id   uuid          not null references public.profiles(id) on delete cascade,
  currency    currency_code not null,
  pending     numeric(14,4) not null default 0 check (pending >= 0),
  available   numeric(14,4) not null default 0 check (available >= 0),
  updated_at  timestamptz   not null default now(),
  primary key (tester_id, currency)
);

create table public.wallet_transactions (
  id             bigint generated always as identity primary key,
  tester_id      uuid          not null references public.profiles(id) on delete cascade,
  currency       currency_code not null,
  bucket         wallet_bucket not null,
  amount         numeric(14,4) not null check (amount <> 0),
  entry_type     ledger_type   not null,
  assignment_id  uuid,
  payout_id      uuid,
  note           text,
  created_at     timestamptz   not null default now()
);
create index wallet_transactions_tester_idx on public.wallet_transactions (tester_id, created_at desc);

-- 2.4 Cihazlar
create table public.tester_devices (
  id                    uuid primary key default gen_random_uuid(),
  tester_id             uuid not null references public.profiles(id) on delete cascade,
  device_uuid           text not null unique check (char_length(device_uuid) between 16 and 128),
  brand                 text not null,
  model                 text not null,
  android_version       text not null,
  sdk_int               int  not null check (sdk_int >= 26),
  screen_resolution     text not null check (screen_resolution ~ '^[0-9]{3,5}x[0-9]{3,5}$'),
  cpu_abi               text not null,
  is_verified_physical  boolean not null default false,
  is_rooted             boolean not null default false,
  sensor_check_passed   boolean not null default false,
  risk_flags            jsonb   not null default '{}'::jsonb,
  is_active             boolean not null default true,
  last_seen_at          timestamptz not null default now(),
  created_at            timestamptz not null default now()
);
create index tester_devices_tester_idx on public.tester_devices (tester_id);

-- 2.5 İtibar
create table public.tester_reputation (
  tester_id               uuid primary key references public.profiles(id) on delete cascade,
  trust_score             numeric(5,2) not null default 50.00 check (trust_score between 0 and 100),
  star_rating             int  not null default 2 check (star_rating between 1 and 5),
  badge_label             text not null default 'Yeni Tester'
                          check (badge_label in ('Riskli','Yeni Tester','Doğrulanmış Tester',
                                                 'Güvenilir QA Uzmanı','Elit Tester')),
  total_tests_joined      int not null default 0,
  total_tests_completed   int not null default 0,
  total_days_logged       int not null default 0,
  total_days_target_met   int not null default 0,
  total_minutes_spent     int not null default 0,
  total_reviews           int not null default 0,
  total_approved_reviews  int not null default 0,
  current_streak          int not null default 0,
  longest_streak          int not null default 0,
  last_checkin_date       date,
  penalty_points          numeric(6,2) not null default 0 check (penalty_points >= 0),
  barter_credits_granted  int not null default 0,
  updated_at              timestamptz not null default now()
);

-- 2.6 Kampanyalar
create table public.test_campaigns (
  id                    uuid primary key default gen_random_uuid(),
  publisher_id          uuid not null references public.profiles(id) on delete restrict,
  app_name              text not null check (char_length(app_name) between 2 and 80),
  package_name          text not null check (package_name ~ '^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$'),
  description           text check (char_length(description) <= 2000),
  testing_instructions  text check (char_length(testing_instructions) <= 2000),
  opt_in_web_url        text check (opt_in_web_url ~ '^https://play\.google\.com/'),
  opt_in_android_url    text check (opt_in_android_url ~ '^https://play\.google\.com/'),
  package_tier          package_tier not null,
  total_testers         int  not null,
  required_testers      int  not null,
  buffer_testers        int  generated always as (total_testers - required_testers) stored,
  duration_days         int  not null,
  required_days         int  not null,
  daily_min_seconds     int  not null default 180 check (daily_min_seconds between 60 and 3600),
  micro_questions       jsonb not null default '[]'::jsonb
                        check (jsonb_typeof(micro_questions) = 'array' and jsonb_array_length(micro_questions) <= 3),
  currency              currency_code not null,
  price_amount          numeric(12,2) not null,
  reward_per_day        numeric(12,4) not null,
  paid_with_credit      boolean not null default false,
  status                campaign_status not null default 'draft',
  start_date            date,
  end_date              date,
  recruiting_started_at timestamptz,
  is_retest             boolean not null default false,
  parent_campaign_id    uuid references public.test_campaigns(id),
  completed_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index test_campaigns_publisher_idx on public.test_campaigns (publisher_id);
create index test_campaigns_status_idx    on public.test_campaigns (status);
create trigger test_campaigns_updated_at before update on public.test_campaigns
  for each row execute function public.set_updated_at();

-- 2.7 Atamalar
create table public.campaign_assignments (
  id                        uuid primary key default gen_random_uuid(),
  campaign_id               uuid not null references public.test_campaigns(id) on delete cascade,
  tester_id                 uuid not null references public.profiles(id) on delete cascade,
  device_id                 uuid not null references public.tester_devices(id),
  is_buffer                 boolean not null default false,
  status                    assignment_status not null default 'enrolled',
  days_completed            int not null default 0,
  consecutive_missed_days   int not null default 0,
  reward_per_day            numeric(12,4) not null,
  reward_amount             numeric(14,4) not null default 0,  -- bugüne kadar kazanılan
  joined_at                 timestamptz not null default now(),
  install_verified_at       timestamptz,
  last_active_date          date,
  dropped_at                timestamptz,
  completed_at              timestamptz,
  unique (campaign_id, tester_id),
  unique (campaign_id, device_id)
);
create index campaign_assignments_tester_idx   on public.campaign_assignments (tester_id);
create index campaign_assignments_campaign_idx on public.campaign_assignments (campaign_id, status);

-- 2.8 Günlük check-in'ler
create table public.daily_checkins (
  id                        uuid primary key default gen_random_uuid(),
  assignment_id             uuid not null references public.campaign_assignments(id) on delete cascade,
  day_number                int  not null check (day_number > 0),
  checkin_date              date not null,
  foreground_seconds        int  not null check (foreground_seconds between 0 and 86400),
  met_target                boolean not null,
  screenshot_path           text not null,
  screenshot_phash          text not null check (screenshot_phash ~ '^[0-9a-f]{16}$'),
  micro_question_answer     text check (char_length(micro_question_answer) <= 500),
  review_text               text not null check (char_length(review_text) between 40 and 2000),
  review_similarity         real not null default 0,
  is_duplicate_review       boolean not null default false,
  is_approved_by_publisher  boolean not null default true,
  rejection_reason          text,
  reviewed_at               timestamptz,
  risk_flags                jsonb not null default '{}'::jsonb,
  created_at                timestamptz not null default now(),
  unique (assignment_id, day_number),
  unique (assignment_id, checkin_date)
);
create index daily_checkins_assignment_idx on public.daily_checkins (assignment_id, checkin_date);

-- 2.9 Çekim talepleri
create table public.payout_requests (
  id                uuid primary key default gen_random_uuid(),
  tester_id         uuid not null references public.profiles(id) on delete restrict,
  amount            numeric(14,2) not null check (amount > 0),
  currency          currency_code not null,
  iban_or_account   text not null check (char_length(iban_or_account) between 10 and 64),
  account_holder    text not null check (char_length(account_holder) between 3 and 120),
  status            payout_status not null default 'pending',
  rejection_reason  text,
  processed_by      uuid references public.profiles(id),
  processed_at      timestamptz,
  created_at        timestamptz not null default now()
);
create index payout_requests_tester_idx on public.payout_requests (tester_id, created_at desc);

-- 2.10 Yayıncı ödemeleri
create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.test_campaigns(id) on delete restrict,
  publisher_id  uuid not null references public.profiles(id) on delete restrict,
  provider      text not null check (provider in ('iyzico','stripe','manual')),
  provider_ref  text,
  amount        numeric(12,2) not null,
  currency      currency_code not null,
  status        payment_status not null default 'pending',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (provider, provider_ref)
);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- 2.11 Tekrar test talepleri
create table public.retest_requests (
  id               uuid primary key default gen_random_uuid(),
  campaign_id      uuid not null unique references public.test_campaigns(id) on delete cascade,
  publisher_id     uuid not null references public.profiles(id),
  reason           text not null check (char_length(reason) between 20 and 2000),
  evidence_path    text,
  status           request_status not null default 'pending',
  admin_note       text,
  new_campaign_id  uuid references public.test_campaigns(id),
  created_at       timestamptz not null default now(),
  decided_at       timestamptz
);

-- 2.12 Raporlar
create table public.campaign_reports (
  campaign_id   uuid primary key references public.test_campaigns(id) on delete cascade,
  status        text not null default 'queued' check (status in ('queued','ready','error')),
  stats         jsonb,
  answers_en    jsonb,
  answers_tr    jsonb,
  pdf_path      text,
  error         text,
  generated_at  timestamptz,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. YENİ KULLANICI TRIGGER'I
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role user_role;
begin
  -- Kayıtta yalnızca publisher/tester seçilebilir; admin elle atanır.
  v_role := case coalesce(new.raw_user_meta_data->>'role', 'tester')
              when 'publisher' then 'publisher'::user_role
              else 'tester'::user_role
            end;

  insert into public.profiles (id, role, full_name, email, country_code, preferred_currency)
  values (
    new.id,
    v_role,
    nullif(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    upper(nullif(new.raw_user_meta_data->>'country_code', '')),
    case when upper(coalesce(new.raw_user_meta_data->>'country_code', 'TR')) = 'TR'
         then 'TRY'::currency_code else 'USD'::currency_code end
  );

  -- Her kullanıcıya itibar ve cüzdan satırı (yayıncı da kredi kazanınca tester olabilir).
  insert into public.tester_reputation (tester_id) values (new.id);
  insert into public.wallets (tester_id, currency) values (new.id, 'TRY'), (new.id, 'USD');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. CÜZDAN İÇ FONKSİYONU (yalnızca diğer fonksiyonlardan çağrılır)
-- ---------------------------------------------------------------------
create or replace function public._wallet_move(
  p_tester uuid, p_currency currency_code, p_bucket wallet_bucket, p_amount numeric,
  p_type ledger_type, p_assignment uuid default null, p_payout uuid default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount = 0 then return; end if;

  insert into public.wallets (tester_id, currency) values (p_tester, p_currency)
  on conflict do nothing;

  if p_bucket = 'pending' then
    update public.wallets set pending = pending + p_amount, updated_at = now()
     where tester_id = p_tester and currency = p_currency;
  else
    update public.wallets set available = available + p_amount, updated_at = now()
     where tester_id = p_tester and currency = p_currency;
  end if;
  -- CHECK (>= 0) negatif bakiyeyi engeller.

  insert into public.wallet_transactions
    (tester_id, currency, bucket, amount, entry_type, assignment_id, payout_id, note)
  values (p_tester, p_currency, p_bucket, p_amount, p_type, p_assignment, p_payout, p_note);
end $$;

-- ---------------------------------------------------------------------
-- 5. GÜVEN PUANI
-- ---------------------------------------------------------------------
create or replace function public.badge_for_score(p_score numeric, out stars int, out label text)
language sql immutable as $$
  select
    case when p_score >= 90 then 5 when p_score >= 75 then 4
         when p_score >= 60 then 3 when p_score >= 40 then 2 else 1 end,
    case when p_score >= 90 then 'Elit Tester'
         when p_score >= 75 then 'Güvenilir QA Uzmanı'
         when p_score >= 60 then 'Doğrulanmış Tester'
         when p_score >= 40 then 'Yeni Tester'
         else 'Riskli' end
$$;

create or replace function public.bonus_rate_for_stars(p_stars int)
returns numeric language sql immutable as $$
  select case p_stars when 5 then 0.30 when 4 then 0.15 else 0 end
$$;

create or replace function public.recalculate_trust_score(p_tester uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  v_joined int; v_completed int; v_finished int;
  v_days int; v_days_met int; v_seconds bigint;
  v_reviews int; v_good_reviews int;
  v_physical boolean; v_streak int; v_penalty numeric;
  t numeric; s numeric; y numeric; c numeric; v_score numeric;
  b record;
begin
  select count(*) filter (where status <> 'removed'),
         count(*) filter (where status = 'completed'),
         count(*) filter (where status in ('completed','incomplete','dropped_out'))
    into v_joined, v_completed, v_finished
    from public.campaign_assignments where tester_id = p_tester;

  select count(*),
         count(*) filter (where d.met_target and d.is_approved_by_publisher),
         coalesce(sum(d.foreground_seconds), 0),
         count(*) filter (where d.is_approved_by_publisher and not d.is_duplicate_review)
    into v_days, v_days_met, v_seconds, v_good_reviews
    from public.daily_checkins d
    join public.campaign_assignments a on a.id = d.assignment_id
   where a.tester_id = p_tester;
  v_reviews := v_days;  -- her check-in bir yorum içerir

  select exists (select 1 from public.tester_devices
                  where tester_id = p_tester and is_active and is_verified_physical)
    into v_physical;

  select current_streak, penalty_points into v_streak, v_penalty
    from public.tester_reputation where tester_id = p_tester;

  t := (v_completed + 1.0) / (v_finished + 2.0);
  s := (v_days_met + 1.0) / (v_days + 2.0);
  y := (v_good_reviews + 1.0) / (v_reviews + 2.0);
  c := 0.6 * (case when v_physical then 1 else 0 end) + 0.4 * least(coalesce(v_streak, 0), 14) / 14.0;

  v_score := round(greatest(0, least(100,
               t * 40 + s * 25 + y * 20 + c * 15 - coalesce(v_penalty, 0))), 2);
  b := public.badge_for_score(v_score);

  update public.tester_reputation set
    trust_score            = v_score,
    star_rating            = b.stars,
    badge_label            = b.label,
    total_tests_joined     = v_joined,
    total_tests_completed  = v_completed,
    total_days_logged      = v_days,
    total_days_target_met  = v_days_met,
    total_minutes_spent    = (v_seconds / 60)::int,
    total_reviews          = v_reviews,
    total_approved_reviews = v_good_reviews,
    updated_at             = now()
  where tester_id = p_tester;

  return v_score;
end $$;

-- Trigger'lar: veri değiştikçe puanı yeniden hesapla
create or replace function public.trg_recalc_from_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.recalculate_trust_score(coalesce(new.tester_id, old.tester_id));
  return null;
end $$;

create trigger campaign_assignments_recalc
  after insert or delete or update of status on public.campaign_assignments
  for each row execute function public.trg_recalc_from_assignment();

create or replace function public.trg_recalc_from_checkin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.recalculate_trust_score(
    (select tester_id from public.campaign_assignments
      where id = coalesce(new.assignment_id, old.assignment_id)));
  return null;
end $$;

create trigger daily_checkins_recalc
  after insert or delete or update of is_approved_by_publisher, met_target, is_duplicate_review
  on public.daily_checkins
  for each row execute function public.trg_recalc_from_checkin();

create or replace function public.trg_recalc_from_device()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.recalculate_trust_score(coalesce(new.tester_id, old.tester_id));
  return null;
end $$;

create trigger tester_devices_recalc
  after insert or delete or update of is_verified_physical, is_active on public.tester_devices
  for each row execute function public.trg_recalc_from_device();

-- ---------------------------------------------------------------------
-- 6. RPC: CİHAZ KAYDI
-- ---------------------------------------------------------------------
create or replace function public.register_device(
  p_device_uuid text, p_brand text, p_model text, p_android_version text, p_sdk_int int,
  p_screen_resolution text, p_cpu_abi text, p_is_emulator boolean, p_is_rooted boolean,
  p_sensor_check_passed boolean, p_risk_flags jsonb default '{}'::jsonb)
returns public.tester_devices
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.tester_devices;
  v_owner uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  if p_is_emulator or p_cpu_abi ~* '^x86' then
    raise exception 'emulator_not_allowed' using errcode = 'P0001';
  end if;

  select tester_id into v_owner from public.tester_devices where device_uuid = p_device_uuid;
  if v_owner is not null and v_owner <> v_uid then
    raise exception 'device_bound_to_another_account' using errcode = 'P0001';
  end if;

  insert into public.tester_devices as d
    (tester_id, device_uuid, brand, model, android_version, sdk_int, screen_resolution, cpu_abi,
     is_verified_physical, is_rooted, sensor_check_passed, risk_flags)
  values
    (v_uid, p_device_uuid, p_brand, p_model, p_android_version, p_sdk_int, p_screen_resolution, p_cpu_abi,
     true, p_is_rooted, p_sensor_check_passed, coalesce(p_risk_flags, '{}'::jsonb))
  on conflict (device_uuid) do update set
     brand = excluded.brand, model = excluded.model,
     android_version = excluded.android_version, sdk_int = excluded.sdk_int,
     screen_resolution = excluded.screen_resolution, cpu_abi = excluded.cpu_abi,
     is_rooted = excluded.is_rooted, sensor_check_passed = excluded.sensor_check_passed,
     risk_flags = excluded.risk_flags, is_active = true, last_seen_at = now()
  returning * into v_row;

  return v_row;
end $$;

-- ---------------------------------------------------------------------
-- 7. RPC: KAMPANYA OLUŞTURMA / ÖDEME / BAŞLATMA
-- ---------------------------------------------------------------------
create or replace function public.create_campaign(
  p_app_name text, p_package_name text, p_tier package_tier,
  p_opt_in_web_url text default null, p_opt_in_android_url text default null,
  p_description text default null, p_testing_instructions text default null,
  p_micro_questions jsonb default '[]'::jsonb, p_currency currency_code default 'TRY',
  p_use_credit boolean default false)
returns public.test_campaigns
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tier public.package_tiers;
  v_row public.test_campaigns;
  v_credit int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select * into v_tier from public.package_tiers where tier = p_tier and is_active;
  if not found then raise exception 'invalid_tier' using errcode = 'P0001'; end if;

  if p_use_credit then
    if p_tier <> 'starter' then
      raise exception 'credit_only_for_starter' using errcode = 'P0001';
    end if;
    update public.profiles set credit_balance = credit_balance - 1
     where id = v_uid and credit_balance > 0
     returning credit_balance into v_credit;
    if not found then raise exception 'no_credit' using errcode = 'P0001'; end if;
  elsif (select role from public.profiles where id = v_uid) not in ('publisher','admin') then
    raise exception 'publisher_role_required' using errcode = '42501';
  end if;

  insert into public.test_campaigns
    (publisher_id, app_name, package_name, description, testing_instructions,
     opt_in_web_url, opt_in_android_url, package_tier, total_testers, required_testers,
     duration_days, required_days, micro_questions, currency, price_amount, reward_per_day,
     paid_with_credit, status, recruiting_started_at)
  values
    (v_uid, p_app_name, p_package_name, p_description, p_testing_instructions,
     p_opt_in_web_url, p_opt_in_android_url, p_tier, v_tier.total_testers, v_tier.required_testers,
     v_tier.duration_days, v_tier.required_days, coalesce(p_micro_questions, '[]'::jsonb), p_currency,
     case when p_use_credit then 0 when p_currency = 'TRY' then v_tier.price_try else v_tier.price_usd end,
     case when p_currency = 'TRY' then v_tier.reward_per_day_try else v_tier.reward_per_day_usd end,
     p_use_credit,
     case when p_use_credit then 'recruiting'::campaign_status else 'pending_payment'::campaign_status end,
     case when p_use_credit then now() end)
  returning * into v_row;

  return v_row;
end $$;

-- Ödeme webhook'u (Edge Function, service_role) tarafından çağrılır.
create or replace function public.mark_campaign_paid(
  p_campaign uuid, p_provider text, p_provider_ref text, p_amount numeric, p_currency currency_code)
returns public.test_campaigns
language plpgsql security definer set search_path = public as $$
declare
  v_row public.test_campaigns;
begin
  select * into v_row from public.test_campaigns where id = p_campaign for update;
  if not found then raise exception 'campaign_not_found' using errcode = 'P0002'; end if;

  insert into public.payments (campaign_id, publisher_id, provider, provider_ref, amount, currency, status)
  values (p_campaign, v_row.publisher_id, p_provider, p_provider_ref, p_amount, p_currency, 'succeeded')
  on conflict (provider, provider_ref) do nothing;     -- webhook tekrarlarına karşı idempotent

  if v_row.status <> 'pending_payment' then return v_row; end if;

  if p_currency <> v_row.currency or p_amount < v_row.price_amount then
    raise exception 'payment_mismatch' using errcode = 'P0001';
  end if;

  update public.test_campaigns set status = 'recruiting', recruiting_started_at = now() where id = p_campaign
  returning * into v_row;
  return v_row;
end $$;

-- Tester ilana katılır.
create or replace function public.join_campaign(p_campaign uuid, p_device uuid)
returns public.campaign_assignments
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_camp public.test_campaigns;
  v_rep public.tester_reputation;
  v_count int;
  v_row public.campaign_assignments;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select * into v_camp from public.test_campaigns where id = p_campaign for update;
  if not found or v_camp.status <> 'recruiting' then
    raise exception 'campaign_not_recruiting' using errcode = 'P0001';
  end if;
  if v_camp.publisher_id = v_uid then
    raise exception 'cannot_join_own_campaign' using errcode = 'P0001';
  end if;

  if (select play_store_gmail from public.profiles where id = v_uid) is null then
    raise exception 'play_store_gmail_required' using errcode = 'P0001';
  end if;

  select * into v_rep from public.tester_reputation where tester_id = v_uid;
  if v_rep.trust_score < 40 then
    raise exception 'trust_score_too_low' using errcode = 'P0001';
  end if;
  -- Deep QA: ilanın ilk 24 saati yalnızca 4+ yıldız (Elit önceliği)
  if v_camp.package_tier = 'deep_qa' and v_rep.star_rating < 4
     and now() < coalesce(v_camp.recruiting_started_at, now()) + interval '24 hours' then
    raise exception 'deep_qa_priority_window' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.tester_devices
                  where id = p_device and tester_id = v_uid and is_active and is_verified_physical) then
    raise exception 'device_not_verified' using errcode = 'P0001';
  end if;

  select count(*) into v_count from public.campaign_assignments
   where campaign_id = p_campaign and status <> 'removed';
  if v_count >= v_camp.total_testers then
    raise exception 'campaign_full' using errcode = 'P0001';
  end if;

  insert into public.campaign_assignments (campaign_id, tester_id, device_id, is_buffer, reward_per_day)
  values (p_campaign, v_uid, p_device, v_count >= v_camp.required_testers, v_camp.reward_per_day)
  returning * into v_row;

  return v_row;
exception
  when unique_violation then
    raise exception 'already_joined' using errcode = 'P0001';
end $$;

-- Tester'ın ilandan ayrılması (test başlamadan önce cezasız).
create or replace function public.leave_campaign(p_assignment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_a public.campaign_assignments;
  v_status campaign_status;
begin
  select a.* into v_a from public.campaign_assignments a
   where a.id = p_assignment and a.tester_id = auth.uid() for update;
  if not found then raise exception 'assignment_not_found' using errcode = 'P0002'; end if;

  select status into v_status from public.test_campaigns where id = v_a.campaign_id;
  if v_status = 'recruiting' and v_a.status = 'enrolled' then
    update public.campaign_assignments set status = 'removed' where id = p_assignment;
  else
    perform public._drop_assignment(p_assignment, 'left_voluntarily');
  end if;
end $$;

-- Yayıncı Gmail'leri Play Console'a ekledi → test başlar.
create or replace function public.start_campaign(p_campaign uuid)
returns public.test_campaigns
language plpgsql security definer set search_path = public as $$
declare
  v_camp public.test_campaigns;
  v_count int;
begin
  select * into v_camp from public.test_campaigns
   where id = p_campaign and (publisher_id = auth.uid() or public.is_admin()) for update;
  if not found then raise exception 'campaign_not_found' using errcode = 'P0002'; end if;
  if v_camp.status <> 'recruiting' then
    raise exception 'campaign_not_recruiting' using errcode = 'P0001';
  end if;

  select count(*) into v_count from public.campaign_assignments
   where campaign_id = p_campaign and status = 'enrolled';
  if v_count < v_camp.required_testers then
    raise exception 'not_enough_testers' using errcode = 'P0001',
      detail = format('%s / %s', v_count, v_camp.required_testers);
  end if;

  update public.campaign_assignments set status = 'active'
   where campaign_id = p_campaign and status = 'enrolled';

  update public.test_campaigns set
    status = 'active',
    start_date = public.app_today(),
    end_date = public.app_today() + (v_camp.duration_days - 1)
  where id = p_campaign
  returning * into v_camp;

  return v_camp;
end $$;

-- Companion uygulama kurulumu doğruladığında.
create or replace function public.confirm_install(p_assignment uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.campaign_assignments set install_verified_at = coalesce(install_verified_at, now())
   where id = p_assignment and tester_id = auth.uid() and status in ('enrolled','active');
  if not found then raise exception 'assignment_not_found' using errcode = 'P0002'; end if;
end $$;

-- ---------------------------------------------------------------------
-- 8. RPC: GÜNLÜK CHECK-IN
-- ---------------------------------------------------------------------
create or replace function public.hamming_hex64(a text, b text)
returns int language sql immutable strict as $$
  select bit_count(('x' || a)::bit(64) # ('x' || b)::bit(64))::int
$$;

create or replace function public.record_checkin(
  p_assignment uuid, p_foreground_seconds int, p_screenshot_path text, p_screenshot_phash text,
  p_review_text text, p_micro_question_answer text default null)
returns public.daily_checkins
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_a public.campaign_assignments;
  v_camp public.test_campaigns;
  v_today date := public.app_today();
  v_day int;
  v_met boolean;
  v_sim real;
  v_row public.daily_checkins;
  v_last date;
  v_phash text := lower(p_screenshot_phash);
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select * into v_a from public.campaign_assignments
   where id = p_assignment and tester_id = v_uid for update;
  if not found then raise exception 'assignment_not_found' using errcode = 'P0002'; end if;
  if v_a.status <> 'active' then raise exception 'assignment_not_active' using errcode = 'P0001'; end if;

  select * into v_camp from public.test_campaigns where id = v_a.campaign_id;
  if v_camp.status <> 'active' then raise exception 'campaign_not_active' using errcode = 'P0001'; end if;

  v_day := v_today - v_camp.start_date + 1;
  if v_day < 1 or v_day > v_camp.duration_days then
    raise exception 'outside_campaign_window' using errcode = 'P0001';
  end if;

  if p_screenshot_path is null
     or p_screenshot_path not like v_uid::text || '/' || p_assignment::text || '/%' then
    raise exception 'invalid_screenshot_path' using errcode = 'P0001';
  end if;
  if v_phash !~ '^[0-9a-f]{16}$' then
    raise exception 'invalid_phash' using errcode = 'P0001';
  end if;
  if char_length(coalesce(p_review_text, '')) < 40 then
    raise exception 'review_too_short' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_camp.micro_questions) > 0
     and char_length(coalesce(trim(p_micro_question_answer), '')) = 0 then
    raise exception 'micro_answer_required' using errcode = 'P0001';
  end if;

  -- Aynı/çok benzer ekran görüntüsü (tester'ın tüm geçmişinde) → ret
  if exists (
    select 1 from public.daily_checkins d
      join public.campaign_assignments a on a.id = d.assignment_id
     where a.tester_id = v_uid and public.hamming_hex64(d.screenshot_phash, v_phash) <= 6
  ) then
    raise exception 'duplicate_screenshot' using errcode = 'P0001';
  end if;

  -- Yorum benzerliği (aynı tester, önceki yorumlar)
  select coalesce(max(extensions.similarity(d.review_text, p_review_text)), 0) into v_sim
    from public.daily_checkins d
    join public.campaign_assignments a on a.id = d.assignment_id
   where a.tester_id = v_uid;

  v_met := p_foreground_seconds >= v_camp.daily_min_seconds;

  insert into public.daily_checkins
    (assignment_id, day_number, checkin_date, foreground_seconds, met_target, screenshot_path,
     screenshot_phash, micro_question_answer, review_text, review_similarity, is_duplicate_review)
  values
    (p_assignment, v_day, v_today, p_foreground_seconds, v_met, p_screenshot_path,
     v_phash, p_micro_question_answer, p_review_text, v_sim, v_sim >= 0.85)
  returning * into v_row;

  update public.campaign_assignments set
    days_completed = days_completed + (case when v_met then 1 else 0 end),
    reward_amount  = reward_amount + (case when v_met then reward_per_day else 0 end),
    consecutive_missed_days = 0,
    last_active_date = v_today,
    install_verified_at = coalesce(install_verified_at, now())
  where id = p_assignment;

  if v_met then
    perform public._wallet_move(v_uid, v_camp.currency, 'pending', v_a.reward_per_day,
                                'checkin_reward', p_assignment, null, format('Gün %s', v_day));
  end if;

  -- Seri (streak): tüm ilanlar genelinde ardışık check-in günleri
  select last_checkin_date into v_last from public.tester_reputation where tester_id = v_uid for update;
  update public.tester_reputation set
    current_streak = case when v_last = v_today then current_streak
                          when v_last = v_today - 1 then current_streak + 1
                          else 1 end,
    longest_streak = greatest(longest_streak,
                     case when v_last = v_today then current_streak
                          when v_last = v_today - 1 then current_streak + 1 else 1 end),
    last_checkin_date = v_today
  where tester_id = v_uid;

  perform public.recalculate_trust_score(v_uid);  -- seri değişti, puanı tazele
  return v_row;
exception
  when unique_violation then
    raise exception 'already_checked_in_today' using errcode = 'P0001';
end $$;

-- Yayıncı check-in'i onaylar / reddeder (72 saat içinde).
create or replace function public.review_checkin(p_checkin uuid, p_approved boolean, p_reason text default null)
returns public.daily_checkins
language plpgsql security definer set search_path = public as $$
declare
  v_row public.daily_checkins;
  v_a public.campaign_assignments;
  v_camp public.test_campaigns;
begin
  select d.* into v_row from public.daily_checkins d where d.id = p_checkin for update;
  if not found then raise exception 'checkin_not_found' using errcode = 'P0002'; end if;

  select * into v_a from public.campaign_assignments where id = v_row.assignment_id for update;
  select * into v_camp from public.test_campaigns where id = v_a.campaign_id;

  if not (v_camp.publisher_id = auth.uid() or public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.is_admin() and now() > v_row.created_at + interval '72 hours' then
    raise exception 'review_window_closed' using errcode = 'P0001';
  end if;
  if v_row.is_approved_by_publisher = p_approved then return v_row; end if;
  if not p_approved and char_length(coalesce(p_reason, '')) < 5 then
    raise exception 'rejection_reason_required' using errcode = 'P0001';
  end if;
  if v_a.status not in ('active','enrolled') then
    raise exception 'assignment_closed' using errcode = 'P0001';
  end if;

  update public.daily_checkins set
    is_approved_by_publisher = p_approved,
    rejection_reason = case when p_approved then null else p_reason end,
    reviewed_at = now()
  where id = p_checkin returning * into v_row;

  if v_row.met_target then
    update public.campaign_assignments set
      days_completed = days_completed + (case when p_approved then 1 else -1 end),
      reward_amount  = reward_amount + (case when p_approved then 1 else -1 end) * reward_per_day
    where id = v_a.id;

    perform public._wallet_move(v_a.tester_id, v_camp.currency, 'pending',
      (case when p_approved then 1 else -1 end) * v_a.reward_per_day,
      case when p_approved then 'checkin_reward'::ledger_type else 'checkin_reversal'::ledger_type end,
      v_a.id, null, format('Gün %s %s', v_row.day_number, case when p_approved then 'yeniden onay' else 'ret' end));
  end if;

  return v_row;
end $$;

-- ---------------------------------------------------------------------
-- 9. DÜŞME, GECE İŞİ, KAMPANYA TAMAMLAMA
-- ---------------------------------------------------------------------
create or replace function public._drop_assignment(p_assignment uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_a public.campaign_assignments;
  v_camp public.test_campaigns;
  v_promote uuid;
begin
  select * into v_a from public.campaign_assignments where id = p_assignment for update;
  if v_a.status not in ('enrolled','active') then return; end if;
  select * into v_camp from public.test_campaigns where id = v_a.campaign_id;

  update public.campaign_assignments
     set status = 'dropped_out', dropped_at = now()
   where id = p_assignment;

  -- Kilitli hakedişi iptal et
  if v_a.reward_amount > 0 then
    perform public._wallet_move(v_a.tester_id, v_camp.currency, 'pending', -v_a.reward_amount,
                                'forfeit', p_assignment, null, p_reason);
  end if;

  update public.tester_reputation set penalty_points = penalty_points + 15
   where tester_id = v_a.tester_id;
  perform public.recalculate_trust_score(v_a.tester_id);

  -- Asıl tester düştüyse en eski yedeği asıl yap
  if not v_a.is_buffer then
    select id into v_promote from public.campaign_assignments
     where campaign_id = v_a.campaign_id and is_buffer and status in ('enrolled','active')
     order by joined_at limit 1;
    if v_promote is not null then
      update public.campaign_assignments set is_buffer = false where id = v_promote;
    end if;
  end if;
end $$;

create or replace function public.complete_campaign(p_campaign uuid)
returns public.test_campaigns
language plpgsql security definer set search_path = public as $$
declare
  v_camp public.test_campaigns;
  v_a record;
  v_rep public.tester_reputation;
  v_bonus numeric;
  v_completed int;
  v_new_credits int;
begin
  select * into v_camp from public.test_campaigns where id = p_campaign for update;
  if v_camp.status <> 'active' then return v_camp; end if;

  for v_a in
    select * from public.campaign_assignments
     where campaign_id = p_campaign and status in ('enrolled','active') for update
  loop
    if v_a.days_completed >= v_camp.required_days then
      update public.campaign_assignments set status = 'completed', completed_at = now() where id = v_a.id;

      update public.tester_reputation set penalty_points = greatest(penalty_points - 5, 0)
       where tester_id = v_a.tester_id;
      perform public.recalculate_trust_score(v_a.tester_id);

      select * into v_rep from public.tester_reputation where tester_id = v_a.tester_id;
      v_bonus := round(v_a.reward_amount * public.bonus_rate_for_stars(v_rep.star_rating), 4);

      perform public._wallet_move(v_a.tester_id, v_camp.currency, 'pending', -v_a.reward_amount,
                                  'release', v_a.id, null, 'Kampanya tamamlandı');
      perform public._wallet_move(v_a.tester_id, v_camp.currency, 'available', v_a.reward_amount,
                                  'release', v_a.id, null, 'Kampanya tamamlandı');
      perform public._wallet_move(v_a.tester_id, v_camp.currency, 'available', v_bonus,
                                  'bonus', v_a.id, null, format('%s yıldız bonusu', v_rep.star_rating));

      -- Takas kredisi: her 15 tamamlanan test = 1 Starter kredisi
      v_new_credits := floor(v_rep.total_tests_completed / 15.0)::int - v_rep.barter_credits_granted;
      if v_new_credits > 0 then
        update public.profiles set credit_balance = credit_balance + v_new_credits where id = v_a.tester_id;
        update public.tester_reputation set barter_credits_granted = barter_credits_granted + v_new_credits
         where tester_id = v_a.tester_id;
      end if;
    else
      update public.campaign_assignments set status = 'incomplete', completed_at = now() where id = v_a.id;
      perform public._wallet_move(v_a.tester_id, v_camp.currency, 'pending', -v_a.reward_amount,
                                  'release', v_a.id, null, 'Kampanya bitti (eksik gün)');
      perform public._wallet_move(v_a.tester_id, v_camp.currency, 'available', v_a.reward_amount,
                                  'release', v_a.id, null, 'Kampanya bitti (eksik gün)');
    end if;
  end loop;

  select count(*) into v_completed from public.campaign_assignments
   where campaign_id = p_campaign and status = 'completed';

  update public.test_campaigns set
    status = case when v_completed >= required_testers then 'completed'::campaign_status
                  else 'failed'::campaign_status end,
    completed_at = now()
  where id = p_campaign
  returning * into v_camp;

  insert into public.campaign_reports (campaign_id) values (p_campaign)
  on conflict (campaign_id) do update set status = 'queued';

  return v_camp;
end $$;

-- Her gece 00:05 (TR) çalışır.
create or replace function public.process_daily_rollover()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_yesterday date := public.app_today() - 1;
  v_a record;
  v_missed int;
  v_dropped int := 0;
  v_completed int := 0;
  v_c uuid;
begin
  -- 1) Kaçırılan günler + düşme
  for v_a in
    select a.id, c.start_date,
           (select max(d.checkin_date) from public.daily_checkins d where d.assignment_id = a.id) as last_date
      from public.campaign_assignments a
      join public.test_campaigns c on c.id = a.campaign_id
     where c.status = 'active' and a.status = 'active' and c.start_date <= v_yesterday
  loop
    v_missed := v_yesterday - coalesce(v_a.last_date, v_a.start_date - 1);
    update public.campaign_assignments set consecutive_missed_days = greatest(v_missed, 0)
     where id = v_a.id;
    if v_missed >= 2 then
      perform public._drop_assignment(v_a.id, 'missed_2_days');
      v_dropped := v_dropped + 1;
    end if;
  end loop;

  -- 2) Dün check-in yapmayanların serisini sıfırla
  update public.tester_reputation set current_streak = 0
   where current_streak > 0 and (last_checkin_date is null or last_checkin_date < v_yesterday);

  -- 3) Süresi biten kampanyaları kapat
  for v_c in select id from public.test_campaigns where status = 'active' and end_date <= v_yesterday loop
    perform public.complete_campaign(v_c);
    v_completed := v_completed + 1;
  end loop;

  return jsonb_build_object('dropped', v_dropped, 'campaigns_closed', v_completed);
end $$;

-- ---------------------------------------------------------------------
-- 10. RPC: ÇEKİM
-- ---------------------------------------------------------------------
create or replace function public.request_payout(
  p_amount numeric, p_currency currency_code, p_iban_or_account text, p_account_holder text)
returns public.payout_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.payout_requests;
  v_min numeric := case p_currency when 'TRY' then 200 else 10 end;
  v_iban text := upper(regexp_replace(p_iban_or_account, '\s', '', 'g'));
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_amount < v_min then
    raise exception 'below_minimum' using errcode = 'P0001', detail = v_min::text;
  end if;
  if p_currency = 'TRY' and v_iban !~ '^TR[0-9]{24}$' then
    raise exception 'invalid_iban' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.payout_requests where tester_id = v_uid and status = 'pending') then
    raise exception 'pending_request_exists' using errcode = 'P0001';
  end if;

  insert into public.payout_requests (tester_id, amount, currency, iban_or_account, account_holder)
  values (v_uid, p_amount, p_currency, v_iban, p_account_holder)
  returning * into v_row;

  begin
    perform public._wallet_move(v_uid, p_currency, 'available', -p_amount, 'payout_hold', null, v_row.id, null);
  exception when check_violation then
    raise exception 'insufficient_balance' using errcode = 'P0001';
  end;

  return v_row;
end $$;

create or replace function public.process_payout(p_payout uuid, p_paid boolean, p_reason text default null)
returns public.payout_requests
language plpgsql security definer set search_path = public as $$
declare
  v_row public.payout_requests;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_row from public.payout_requests where id = p_payout for update;
  if not found then raise exception 'payout_not_found' using errcode = 'P0002'; end if;
  if v_row.status <> 'pending' then raise exception 'already_processed' using errcode = 'P0001'; end if;

  update public.payout_requests set
    status = case when p_paid then 'paid'::payout_status else 'rejected'::payout_status end,
    rejection_reason = p_reason, processed_by = auth.uid(), processed_at = now()
  where id = p_payout returning * into v_row;

  if not p_paid then
    perform public._wallet_move(v_row.tester_id, v_row.currency, 'available', v_row.amount,
                                'payout_refund', null, v_row.id, p_reason);
  end if;
  return v_row;
end $$;

-- ---------------------------------------------------------------------
-- 11. RPC: TEKRAR TEST
-- ---------------------------------------------------------------------
create or replace function public.request_retest(p_campaign uuid, p_reason text, p_evidence_path text default null)
returns public.retest_requests
language plpgsql security definer set search_path = public as $$
declare
  v_camp public.test_campaigns;
  v_row public.retest_requests;
begin
  select * into v_camp from public.test_campaigns where id = p_campaign and publisher_id = auth.uid();
  if not found then raise exception 'campaign_not_found' using errcode = 'P0002'; end if;
  if v_camp.is_retest then raise exception 'retest_not_allowed_for_retest' using errcode = 'P0001'; end if;
  if v_camp.status not in ('completed','failed') then
    raise exception 'campaign_not_finished' using errcode = 'P0001';
  end if;

  insert into public.retest_requests (campaign_id, publisher_id, reason, evidence_path)
  values (p_campaign, auth.uid(), p_reason, p_evidence_path)
  returning * into v_row;
  return v_row;
exception when unique_violation then
  raise exception 'retest_already_requested' using errcode = 'P0001';
end $$;

create or replace function public.decide_retest(p_request uuid, p_approve boolean, p_note text default null)
returns public.retest_requests
language plpgsql security definer set search_path = public as $$
declare
  v_req public.retest_requests;
  v_old public.test_campaigns;
  v_new uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_req from public.retest_requests where id = p_request for update;
  if not found or v_req.status <> 'pending' then
    raise exception 'request_not_pending' using errcode = 'P0001';
  end if;

  if p_approve then
    select * into v_old from public.test_campaigns where id = v_req.campaign_id;
    insert into public.test_campaigns
      (publisher_id, app_name, package_name, description, testing_instructions, opt_in_web_url,
       opt_in_android_url, package_tier, total_testers, required_testers, duration_days, required_days,
       daily_min_seconds, micro_questions, currency, price_amount, reward_per_day, status,
       is_retest, parent_campaign_id, recruiting_started_at)
    values
      (v_old.publisher_id, v_old.app_name, v_old.package_name, v_old.description, v_old.testing_instructions,
       v_old.opt_in_web_url, v_old.opt_in_android_url, v_old.package_tier, v_old.total_testers,
       v_old.required_testers, v_old.duration_days, v_old.required_days, v_old.daily_min_seconds,
       v_old.micro_questions, v_old.currency, 0, v_old.reward_per_day, 'recruiting', true, v_old.id, now())
    returning id into v_new;

    update public.test_campaigns set status = 'retest_granted' where id = v_old.id;
  end if;

  update public.retest_requests set
    status = case when p_approve then 'approved'::request_status else 'rejected'::request_status end,
    admin_note = p_note, new_campaign_id = v_new, decided_at = now()
  where id = p_request returning * into v_req;
  return v_req;
end $$;

-- ---------------------------------------------------------------------
-- 12. RPC: YAYINCI GÖRÜNÜMLERİ (kişisel veri maskeli)
-- ---------------------------------------------------------------------
create or replace function public.mask_name(p_name text)
returns text language sql immutable as $$
  select case
    when p_name is null or btrim(p_name) = '' then 'Tester'
    when position(' ' in btrim(p_name)) = 0 then btrim(p_name)
    else split_part(btrim(p_name), ' ', 1) || ' ' ||
         upper(left(regexp_replace(btrim(p_name), '^.*\s', ''), 1)) || '.'
  end
$$;

create or replace function public._assert_campaign_owner(p_campaign uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.test_campaigns
                  where id = p_campaign and (publisher_id = auth.uid() or public.is_admin())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

-- Play Console'a eklenecek Gmail listesi (yalnızca ilanın sahibi)
create or replace function public.get_campaign_tester_emails(p_campaign uuid)
returns table (play_store_gmail text, is_buffer boolean, status assignment_status)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._assert_campaign_owner(p_campaign);
  return query
    select p.play_store_gmail, a.is_buffer, a.status
      from public.campaign_assignments a
      join public.profiles p on p.id = a.tester_id
     where a.campaign_id = p_campaign and a.status <> 'removed'
     order by a.joined_at;
end $$;

create or replace function public.get_campaign_testers(p_campaign uuid)
returns table (assignment_id uuid, display_name text, star_rating int, badge_label text,
               device_brand text, device_model text, android_version text,
               status assignment_status, is_buffer boolean, days_completed int,
               last_active_date date, install_verified boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._assert_campaign_owner(p_campaign);
  return query
    select a.id, public.mask_name(p.full_name), r.star_rating, r.badge_label,
           d.brand, d.model, d.android_version, a.status, a.is_buffer, a.days_completed,
           a.last_active_date, a.install_verified_at is not null
      from public.campaign_assignments a
      join public.profiles p on p.id = a.tester_id
      join public.tester_reputation r on r.tester_id = a.tester_id
      join public.tester_devices d on d.id = a.device_id
     where a.campaign_id = p_campaign and a.status <> 'removed'
     order by a.is_buffer, a.joined_at;
end $$;

-- Isı haritası: tester × gün
create or replace function public.get_campaign_heatmap(p_campaign uuid)
returns table (assignment_id uuid, day_number int, foreground_seconds int,
               met_target boolean, is_approved boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._assert_campaign_owner(p_campaign);
  return query
    select d.assignment_id, d.day_number, d.foreground_seconds, d.met_target, d.is_approved_by_publisher
      from public.daily_checkins d
      join public.campaign_assignments a on a.id = d.assignment_id
     where a.campaign_id = p_campaign
     order by d.assignment_id, d.day_number;
end $$;

-- Açık ilanlar (tester için, kişisel veri yok)
create or replace function public.list_open_campaigns()
returns table (id uuid, app_name text, package_tier package_tier, total_testers int,
               slots_left int, duration_days int, daily_min_seconds int,
               reward_per_day numeric, currency currency_code, description text)
language sql stable security definer set search_path = public as $$
  select c.id, c.app_name, c.package_tier, c.total_testers,
         c.total_testers - (select count(*) from public.campaign_assignments a
                             where a.campaign_id = c.id and a.status <> 'removed')::int,
         c.duration_days, c.daily_min_seconds, c.reward_per_day, c.currency, c.description
    from public.test_campaigns c
   where c.status = 'recruiting'
     and auth.uid() is not null
     and c.publisher_id <> auth.uid()
   order by c.created_at
$$;

-- ---------------------------------------------------------------------
-- 13. YETKİLER (GRANT) + RLS
-- ---------------------------------------------------------------------
-- Supabase varsayılan olarak anon/authenticated'a her şeyi verir; önce hepsini geri al.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- Okuma
grant select on public.package_tiers to anon, authenticated;
grant select on public.profiles, public.wallets, public.wallet_transactions, public.tester_devices,
                public.tester_reputation, public.test_campaigns, public.campaign_assignments,
                public.daily_checkins, public.payout_requests, public.payments,
                public.retest_requests, public.campaign_reports
  to authenticated;

-- Kolon bazlı güncelleme (yalnızca zararsız alanlar)
grant update (full_name, play_store_gmail, company_name, country_code, preferred_currency, kvkk_consent_at)
  on public.profiles to authenticated;
grant update (app_name, description, testing_instructions, opt_in_web_url, opt_in_android_url, micro_questions)
  on public.test_campaigns to authenticated;

-- İstemcinin çağırabileceği RPC'ler
grant execute on function
  public.app_today(),
  public.is_admin(),
  public.register_device(text, text, text, text, int, text, text, boolean, boolean, boolean, jsonb),
  public.create_campaign(text, text, package_tier, text, text, text, text, jsonb, currency_code, boolean),
  public.join_campaign(uuid, uuid),
  public.leave_campaign(uuid),
  public.start_campaign(uuid),
  public.confirm_install(uuid),
  public.record_checkin(uuid, int, text, text, text, text),
  public.review_checkin(uuid, boolean, text),
  public.request_payout(numeric, currency_code, text, text),
  public.process_payout(uuid, boolean, text),
  public.request_retest(uuid, text, text),
  public.decide_retest(uuid, boolean, text),
  public.get_campaign_tester_emails(uuid),
  public.get_campaign_testers(uuid),
  public.get_campaign_heatmap(uuid),
  public.list_open_campaigns(),
  public.badge_for_score(numeric),
  public.mask_name(text)
to authenticated;
grant execute on function public.app_today() to anon;
-- Sunucu tarafı (Edge Function / cron) fonksiyonları: yalnızca service_role.
grant execute on function
  public.mark_campaign_paid(uuid, text, text, numeric, currency_code),
  public.process_daily_rollover(),
  public.complete_campaign(uuid),
  public.recalculate_trust_score(uuid)
to service_role;

alter table public.package_tiers        enable row level security;
alter table public.profiles             enable row level security;
alter table public.wallets              enable row level security;
alter table public.wallet_transactions  enable row level security;
alter table public.tester_devices       enable row level security;
alter table public.tester_reputation    enable row level security;
alter table public.test_campaigns       enable row level security;
alter table public.campaign_assignments enable row level security;
alter table public.daily_checkins       enable row level security;
alter table public.payout_requests      enable row level security;
alter table public.payments             enable row level security;
alter table public.retest_requests      enable row level security;
alter table public.campaign_reports     enable row level security;

create policy package_tiers_read on public.package_tiers for select using (is_active);

create policy profiles_self_read   on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy wallets_self_read on public.wallets for select using (tester_id = auth.uid() or public.is_admin());
create policy ledger_self_read  on public.wallet_transactions for select using (tester_id = auth.uid() or public.is_admin());
create policy devices_self_read on public.tester_devices for select using (tester_id = auth.uid() or public.is_admin());
create policy reputation_self_read on public.tester_reputation for select using (tester_id = auth.uid() or public.is_admin());

-- Politikalar birbirine referans verince sonsuz döngü oluşur; bu yardımcılar RLS'i atlar.
create or replace function public.is_campaign_publisher(p_campaign uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.test_campaigns where id = p_campaign and publisher_id = auth.uid())
$$;
create or replace function public.is_campaign_participant(p_campaign uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.campaign_assignments where campaign_id = p_campaign and tester_id = auth.uid())
$$;
create or replace function public.can_view_assignment(p_assignment uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.campaign_assignments a
                   join public.test_campaigns c on c.id = a.campaign_id
                  where a.id = p_assignment and (a.tester_id = auth.uid() or c.publisher_id = auth.uid()))
$$;
grant execute on function public.is_campaign_publisher(uuid), public.is_campaign_participant(uuid),
                          public.can_view_assignment(uuid) to authenticated;

create policy campaigns_read on public.test_campaigns for select using (
  publisher_id = auth.uid() or public.is_admin() or public.is_campaign_participant(id)
);
create policy campaigns_owner_update on public.test_campaigns for update
  using (publisher_id = auth.uid() and status in ('draft','pending_payment','recruiting'))
  with check (publisher_id = auth.uid());

create policy assignments_read on public.campaign_assignments for select using (
  tester_id = auth.uid() or public.is_admin() or public.is_campaign_publisher(campaign_id)
);

create policy checkins_read on public.daily_checkins for select using (
  public.is_admin() or public.can_view_assignment(assignment_id)
);

create policy payouts_self_read  on public.payout_requests for select using (tester_id = auth.uid() or public.is_admin());
create policy payments_self_read on public.payments for select using (publisher_id = auth.uid() or public.is_admin());
create policy retest_self_read   on public.retest_requests for select using (publisher_id = auth.uid() or public.is_admin());
create policy reports_owner_read on public.campaign_reports for select using (
  public.is_admin() or public.is_campaign_publisher(campaign_id)
);
