-- 007_admin_panel.sql — Admin paneli: üye askıya alma, rol değişikliği, işlem kaydı,
-- genel bakış / üye listesi / etkinlik akışı RPC'leri. Tümü yalnızca admin'e açık.

-- ---------------------------------------------------------------- askıya alma
alter table public.profiles
  add column if not exists suspended_at     timestamptz,
  add column if not exists suspended_reason text;

-- Askıdaki kullanıcı yeni kayıt oluşturamaz. Yazmalar SECURITY DEFINER RPC'lerden geçtiği için
-- kontrolü tablo tetikleyicisinde yapıyoruz: hangi RPC olursa olsun auth.uid() askıdaysa durur.
-- Cron / service_role çağrılarında auth.uid() boştur; onlar etkilenmez.
create or replace function public._block_suspended()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null
     and exists (select 1 from public.profiles where id = auth.uid() and suspended_at is not null) then
    raise exception 'account_suspended' using errcode = '42501';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['test_campaigns','campaign_assignments','daily_checkins','payout_requests','tester_devices'] loop
    execute format('drop trigger if exists block_suspended on public.%I', t);
    execute format('create trigger block_suspended before insert on public.%I
                    for each row execute function public._block_suspended()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- işlem kaydı
create table if not exists public.admin_actions (
  id          bigint generated always as identity primary key,
  admin_id    uuid not null references public.profiles(id),
  action      text not null,
  target_type text not null,
  target_id   uuid,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists admin_actions_target_idx on public.admin_actions (target_id, created_at desc);
alter table public.admin_actions enable row level security;
create policy admin_actions_read on public.admin_actions for select using (public.is_admin());
grant select on public.admin_actions to authenticated;

create or replace function public._log_admin(p_action text, p_type text, p_target uuid, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_actions (admin_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_type, p_target, coalesce(p_details, '{}'::jsonb));
$$;

-- Mevcut admin işlemlerini de kayda geçir (ödeme onayı, çekim kararı, tekrar test kararı).
create or replace function public._log_admin_changes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return new; end if;
  if tg_table_name = 'payout_requests' and new.status is distinct from old.status then
    perform public._log_admin('payout_' || new.status::text, 'payout', new.id,
      jsonb_build_object('tester_id', new.tester_id, 'amount', new.amount, 'currency', new.currency, 'reason', new.rejection_reason));
  elsif tg_table_name = 'retest_requests' and new.status is distinct from old.status then
    perform public._log_admin('retest_' || new.status::text, 'campaign', new.campaign_id,
      jsonb_build_object('note', new.admin_note));
  elsif tg_table_name = 'test_campaigns' and old.status = 'pending_payment' and new.status is distinct from old.status then
    perform public._log_admin('campaign_marked_paid', 'campaign', new.id,
      jsonb_build_object('amount', new.price_amount, 'currency', new.currency));
  end if;
  return new;
end $$;

drop trigger if exists log_admin on public.payout_requests;
create trigger log_admin after update on public.payout_requests for each row execute function public._log_admin_changes();
drop trigger if exists log_admin on public.retest_requests;
create trigger log_admin after update on public.retest_requests for each row execute function public._log_admin_changes();
drop trigger if exists log_admin on public.test_campaigns;
create trigger log_admin after update on public.test_campaigns for each row execute function public._log_admin_changes();

-- ---------------------------------------------------------------- üye yönetimi
create or replace function public.admin_set_role(p_user uuid, p_role user_role)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_old user_role; v_row public.profiles;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() and p_role <> 'admin' then raise exception 'cannot_demote_self' using errcode = 'P0001'; end if;
  select role into v_old from public.profiles where id = p_user for update;
  if not found then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  update public.profiles set role = p_role where id = p_user returning * into v_row;
  -- Tester'a dönüşen hesabın itibar kaydı yoksa oluştur.
  insert into public.tester_reputation (tester_id) values (p_user) on conflict do nothing;
  perform public._log_admin('role_changed', 'user', p_user, jsonb_build_object('from', v_old, 'to', p_role));
  return v_row;
end $$;

create or replace function public.admin_set_suspended(p_user uuid, p_suspended boolean, p_reason text default null)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_row public.profiles;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot_suspend_self' using errcode = 'P0001'; end if;
  if p_suspended and char_length(coalesce(trim(p_reason), '')) < 3 then
    raise exception 'suspension_reason_required' using errcode = 'P0001';
  end if;
  update public.profiles
     set suspended_at = case when p_suspended then coalesce(suspended_at, now()) end,
         suspended_reason = case when p_suspended then trim(p_reason) end
   where id = p_user returning * into v_row;
  if not found then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  perform public._log_admin(case when p_suspended then 'user_suspended' else 'user_reinstated' end,
                            'user', p_user, jsonb_build_object('reason', p_reason));
  return v_row;
end $$;

create or replace function public.admin_add_note(p_user uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(coalesce(trim(p_note), '')) < 2 then raise exception 'note_required' using errcode = 'P0001'; end if;
  perform public._log_admin('note', 'user', p_user, jsonb_build_object('note', trim(p_note)));
end $$;

-- ---------------------------------------------------------------- üye listesi
create or replace function public.admin_members(p_search text default null, p_role user_role default null,
                                                p_status text default null, p_limit int default 200)
returns table (
  id uuid, full_name text, email text, role user_role, country_code text, play_store_gmail text,
  created_at timestamptz, suspended_at timestamptz, credit_balance int,
  trust_score numeric, star_rating int, badge_label text,
  device_count int, risky_device boolean,
  campaigns_published int, tests_joined int, tests_active int, tests_completed int, tests_dropped int,
  checkins int, last_checkin date,
  try_pending numeric, try_available numeric, usd_pending numeric, usd_available numeric,
  paid_try numeric, paid_usd numeric
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select p.id, p.full_name, p.email, p.role, p.country_code::text, p.play_store_gmail,
         p.created_at, p.suspended_at, p.credit_balance,
         r.trust_score, r.star_rating, r.badge_label,
         (select count(*)::int from tester_devices d where d.tester_id = p.id),
         exists (select 1 from tester_devices d where d.tester_id = p.id and (d.is_rooted or not d.sensor_check_passed)),
         (select count(*)::int from test_campaigns c where c.publisher_id = p.id),
         (select count(*)::int from campaign_assignments a where a.tester_id = p.id and a.status <> 'removed'),
         (select count(*)::int from campaign_assignments a where a.tester_id = p.id and a.status in ('enrolled','active')),
         (select count(*)::int from campaign_assignments a where a.tester_id = p.id and a.status = 'completed'),
         (select count(*)::int from campaign_assignments a where a.tester_id = p.id and a.status = 'dropped_out'),
         (select count(*)::int from daily_checkins dc join campaign_assignments a on a.id = dc.assignment_id where a.tester_id = p.id),
         r.last_checkin_date,
         coalesce((select w.pending   from wallets w where w.tester_id = p.id and w.currency = 'TRY'), 0),
         coalesce((select w.available from wallets w where w.tester_id = p.id and w.currency = 'TRY'), 0),
         coalesce((select w.pending   from wallets w where w.tester_id = p.id and w.currency = 'USD'), 0),
         coalesce((select w.available from wallets w where w.tester_id = p.id and w.currency = 'USD'), 0),
         coalesce((select sum(pm.amount) from payments pm where pm.publisher_id = p.id and pm.status = 'succeeded' and pm.currency = 'TRY'), 0),
         coalesce((select sum(pm.amount) from payments pm where pm.publisher_id = p.id and pm.status = 'succeeded' and pm.currency = 'USD'), 0)
    from profiles p
    left join tester_reputation r on r.tester_id = p.id
   where (p_role is null or p.role = p_role)
     and (p_search is null or p_search = ''
          or p.full_name ilike '%' || p_search || '%' or p.email ilike '%' || p_search || '%'
          or p.play_store_gmail ilike '%' || p_search || '%' or p.id::text = p_search)
     and (p_status is null or p_status = ''
          or (p_status = 'suspended' and p.suspended_at is not null)
          or (p_status = 'risky' and exists (select 1 from tester_devices d where d.tester_id = p.id and (d.is_rooted or not d.sensor_check_passed)))
          or (p_status = 'active' and p.suspended_at is null))
   order by p.created_at desc
   limit greatest(1, least(p_limit, 1000));
end $$;

-- ---------------------------------------------------------------- genel bakış
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_today date := public.app_today(); v jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', (select jsonb_build_object(
        'total', count(*), 'publishers', count(*) filter (where role = 'publisher'),
        'testers', count(*) filter (where role = 'tester'), 'admins', count(*) filter (where role = 'admin'),
        'new_7d', count(*) filter (where created_at >= now() - interval '7 days'),
        'suspended', count(*) filter (where suspended_at is not null)) from profiles),
    'campaigns', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                    from (select status::text, count(*) n from test_campaigns group by status) s),
    'assignments', (select jsonb_build_object(
        'active', count(*) filter (where status = 'active'),
        'enrolled', count(*) filter (where status = 'enrolled'),
        'completed', count(*) filter (where status = 'completed'),
        'dropped', count(*) filter (where status = 'dropped_out')) from campaign_assignments),
    'revenue', (select coalesce(jsonb_object_agg(currency, jsonb_build_object('total', total, 'd30', d30)), '{}'::jsonb)
                  from (select currency::text, sum(amount) total,
                               sum(amount) filter (where created_at >= now() - interval '30 days') d30
                          from payments where status = 'succeeded' group by currency) s),
    'credit_campaigns', (select count(*) from test_campaigns where paid_with_credit),
    'wallets', (select coalesce(jsonb_object_agg(currency, jsonb_build_object('pending', pending, 'available', available)), '{}'::jsonb)
                  from (select currency::text, sum(pending) pending, sum(available) available from wallets group by currency) s),
    'payouts', (select coalesce(jsonb_object_agg(currency, jsonb_build_object(
                    'pending_count', pending_count, 'pending_sum', pending_sum, 'paid_sum', paid_sum)), '{}'::jsonb)
                  from (select currency::text,
                               count(*) filter (where status = 'pending') pending_count,
                               coalesce(sum(amount) filter (where status = 'pending'), 0) pending_sum,
                               coalesce(sum(amount) filter (where status = 'paid'), 0) paid_sum
                          from payout_requests group by currency) s),
    'checkins', (select jsonb_build_object(
        'today', count(*) filter (where checkin_date = v_today),
        'd7', count(*) filter (where checkin_date > v_today - 7),
        'rejected_7d', count(*) filter (where checkin_date > v_today - 7 and not is_approved_by_publisher),
        'flagged_7d', count(*) filter (where checkin_date > v_today - 7 and (is_duplicate_review or not met_target))) from daily_checkins),
    'queue', jsonb_build_object(
        'unpaid_campaigns', (select count(*) from test_campaigns where status = 'pending_payment'),
        'pending_payouts', (select count(*) from payout_requests where status = 'pending'),
        'pending_retests', (select count(*) from retest_requests where status = 'pending'),
        'risky_devices', (select count(*) from tester_devices where is_active and (is_rooted or not sensor_check_passed))),
    'series', (select jsonb_agg(jsonb_build_object(
                  'day', d::date,
                  'signups', (select count(*) from profiles where created_at::date = d::date),
                  'checkins', (select count(*) from daily_checkins where checkin_date = d::date),
                  'joins', (select count(*) from campaign_assignments where joined_at::date = d::date)) order by d)
                 from generate_series(v_today - 13, v_today, interval '1 day') d)
  ) into v;
  return v;
end $$;

-- ---------------------------------------------------------------- etkinlik akışı
create or replace function public.admin_activity(p_limit int default 100, p_user uuid default null, p_kind text default null)
returns table (at timestamptz, kind text, actor_id uuid, actor_name text, summary text,
               ref_type text, ref_id uuid, amount numeric, currency text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with ev as (
    select p.created_at at, 'signup'::text kind, p.id actor, 'Kayıt oldu (' || p.role::text || ')' summary,
           'user'::text rt, p.id rid, null::numeric amt, null::text cur
      from profiles p
    union all
    select c.created_at, 'campaign_created', c.publisher_id, 'İlan oluşturdu: ' || c.app_name || ' · ' || c.package_tier::text,
           'campaign', c.id, c.price_amount, c.currency::text from test_campaigns c
    union all
    select c.recruiting_started_at, 'campaign_recruiting', c.publisher_id, 'İlan tester almaya başladı: ' || c.app_name,
           'campaign', c.id, null, null from test_campaigns c where c.recruiting_started_at is not null
    union all
    select c.start_date::timestamptz, 'campaign_started', c.publisher_id, 'Test başladı: ' || c.app_name,
           'campaign', c.id, null, null from test_campaigns c where c.start_date is not null
    union all
    select c.completed_at, 'campaign_finished', c.publisher_id, 'Test bitti (' || c.status::text || '): ' || c.app_name,
           'campaign', c.id, null, null from test_campaigns c where c.completed_at is not null
    union all
    select pm.created_at, 'payment', pm.publisher_id, 'Ödeme ' || pm.status::text || ' · ' || pm.provider,
           'campaign', pm.campaign_id, pm.amount, pm.currency::text from payments pm
    union all
    select d.created_at, 'device', d.tester_id,
           'Cihaz kaydetti: ' || d.brand || ' ' || d.model ||
           case when d.is_rooted or not d.sensor_check_passed then ' (riskli)' else '' end,
           'user', d.tester_id, null, null from tester_devices d
    union all
    select a.joined_at, 'joined', a.tester_id, 'Teste katıldı: ' || c.app_name || case when a.is_buffer then ' (yedek)' else '' end,
           'campaign', a.campaign_id, null, null
      from campaign_assignments a join test_campaigns c on c.id = a.campaign_id
    union all
    select a.dropped_at, 'dropped', a.tester_id, 'Testten düştü: ' || c.app_name,
           'campaign', a.campaign_id, null, null
      from campaign_assignments a join test_campaigns c on c.id = a.campaign_id where a.dropped_at is not null
    union all
    select a.completed_at, 'completed', a.tester_id, 'Testi tamamladı: ' || c.app_name,
           'campaign', a.campaign_id, a.reward_amount, c.currency::text
      from campaign_assignments a join test_campaigns c on c.id = a.campaign_id where a.completed_at is not null
    union all
    select dc.created_at, 'checkin', a.tester_id,
           'Check-in gün ' || dc.day_number || ' · ' || c.app_name || ' · ' || round(dc.foreground_seconds / 60.0, 1) || ' dk' ||
           case when not dc.met_target then ' · hedef altı' else '' end ||
           case when dc.is_duplicate_review then ' · benzer yorum' else '' end,
           'campaign', a.campaign_id, null, null
      from daily_checkins dc join campaign_assignments a on a.id = dc.assignment_id join test_campaigns c on c.id = a.campaign_id
    union all
    select dc.reviewed_at, 'checkin_rejected', c.publisher_id,
           'Check-in reddetti: gün ' || dc.day_number || ' · ' || c.app_name || ' · ' || coalesce(dc.rejection_reason, ''),
           'campaign', a.campaign_id, null, null
      from daily_checkins dc join campaign_assignments a on a.id = dc.assignment_id join test_campaigns c on c.id = a.campaign_id
     where dc.reviewed_at is not null and not dc.is_approved_by_publisher
    union all
    select pr.created_at, 'payout_requested', pr.tester_id, 'Çekim talebi', 'user', pr.tester_id, pr.amount, pr.currency::text
      from payout_requests pr
    union all
    select pr.processed_at, 'payout_' || pr.status::text, pr.tester_id,
           case when pr.status = 'paid' then 'Çekim ödendi' else 'Çekim reddedildi: ' || coalesce(pr.rejection_reason, '') end,
           'user', pr.tester_id, pr.amount, pr.currency::text from payout_requests pr where pr.processed_at is not null
    union all
    select rr.created_at, 'retest_requested', rr.publisher_id, 'Tekrar test istedi', 'campaign', rr.campaign_id, null, null
      from retest_requests rr
    union all
    select aa.created_at, 'admin', aa.admin_id, 'Admin: ' || aa.action ||
           coalesce(' · ' || nullif(aa.details->>'reason', ''), '') || coalesce(' · ' || nullif(aa.details->>'note', ''), ''),
           aa.target_type, aa.target_id, nullif(aa.details->>'amount', '')::numeric, aa.details->>'currency'
      from admin_actions aa
  )
  select ev.at, ev.kind, ev.actor, coalesce(pf.full_name, pf.email), ev.summary, ev.rt, ev.rid, ev.amt, ev.cur
    from ev left join profiles pf on pf.id = ev.actor
   where ev.at is not null
     and (p_user is null or ev.actor = p_user or (ev.rt = 'user' and ev.rid = p_user))
     and (p_kind is null or p_kind = '' or ev.kind like p_kind || '%')
   order by ev.at desc
   limit greatest(1, least(p_limit, 1000));
end $$;

-- ---------------------------------------------------------------- yetkiler
revoke execute on function public._block_suspended(), public._log_admin(text, text, uuid, jsonb),
  public._log_admin_changes() from public, anon, authenticated;
grant execute on function
  public.admin_set_role(uuid, user_role),
  public.admin_set_suspended(uuid, boolean, text),
  public.admin_add_note(uuid, text),
  public.admin_members(text, user_role, text, int),
  public.admin_overview(),
  public.admin_activity(int, uuid, text)
to authenticated;

-- Anon rolü bu RPC'leri hiç çağıramasın (zaten is_admin() ile reddediliyordu; yüzeyi daraltıyoruz).
revoke execute on function
  public.admin_set_role(uuid, user_role),
  public.admin_set_suspended(uuid, boolean, text),
  public.admin_add_note(uuid, text),
  public.admin_members(text, user_role, text, int),
  public.admin_overview(),
  public.admin_activity(int, uuid, text),
  public.admin_mark_campaign_paid(uuid, text)
from public, anon;
