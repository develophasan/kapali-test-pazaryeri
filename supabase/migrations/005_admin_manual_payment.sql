-- 005_admin_manual_payment.sql
-- Ödeme sağlayıcısı (iyzico/Stripe) bağlanana kadar: admin, havaleyle gelen ödemeyi elle onaylar.
create or replace function public.admin_mark_campaign_paid(p_campaign uuid, p_reference text default null)
returns public.test_campaigns
language plpgsql security definer set search_path = public as $$
declare
  v_row public.test_campaigns;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_row from public.test_campaigns where id = p_campaign;
  if not found then raise exception 'campaign_not_found' using errcode = 'P0002'; end if;
  return public.mark_campaign_paid(
    p_campaign, 'manual',
    coalesce(nullif(trim(p_reference), ''), 'manual-' || p_campaign::text),
    v_row.price_amount, v_row.currency);
end $$;

grant execute on function public.admin_mark_campaign_paid(uuid, text) to authenticated;
