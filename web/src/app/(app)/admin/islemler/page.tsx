import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, Kbd, PageHeader, Stat, Table, Td, Th } from "@/components/ui";
import { CAMPAIGN_STATUS, dateTr, money } from "@/lib/format";
import { MarkPaidButton, PayoutButtons, RetestButtons } from "../client";

export const metadata = { title: "İşlem kuyruğu" };

export default async function Admin() {
  const { supabase, profile } = await requireProfile("admin");
  if (profile.role !== "admin") redirect("/panel");

  const [{ data: unpaid }, { data: payouts }, { data: retests }, { data: risky }, { count: activeCount }] = await Promise.all([
    supabase.from("test_campaigns").select("id, app_name, package_name, price_amount, currency, created_at").eq("status", "pending_payment").order("created_at"),
    supabase.from("payout_requests").select("*").eq("status", "pending").order("created_at"),
    supabase.from("retest_requests").select("*, test_campaigns!retest_requests_campaign_id_fkey(app_name, status)").eq("status", "pending"),
    supabase.from("tester_devices").select("id, brand, model, android_version, is_rooted, sensor_check_passed, risk_flags, created_at")
      .or("is_rooted.eq.true,sensor_check_passed.eq.false").order("created_at", { ascending: false }).limit(20),
    supabase.from("test_campaigns").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);

  const payoutTotal = (cur: "TRY" | "USD") => (payouts ?? []).filter((p) => p.currency === cur).reduce((a, p) => a + Number(p.amount), 0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="İşlem kuyruğu" description="Elle onay bekleyen işler. Her işlem kayıt altına alınır ve geri alınamaz." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Ödeme bekleyen" value={unpaid?.length ?? 0} accent={!!unpaid?.length} sub="Havale onayı" />
        <Stat label="Çekim talebi" value={payouts?.length ?? 0} sub={`${money(payoutTotal("TRY"), "TRY")} · ${money(payoutTotal("USD"), "USD")}`} />
        <Stat label="Tekrar test" value={retests?.length ?? 0} sub="İnceleme bekliyor" />
        <Stat label="Aktif test" value={activeCount ?? 0} sub={`${risky?.length ?? 0} riskli cihaz`} />
      </div>

      <Card title="Ödeme bekleyen ilanlar" description="Havale açıklamasındaki kodu eşleştir" padded={false}>
        {!unpaid?.length ? <div className="p-4"><Empty title="Bekleyen ödeme yok" /></div> : (
          <Table>
            <thead><tr><Th>İlan</Th><Th>Kod</Th><Th>Oluşturuldu</Th><Th className="text-right">Tutar</Th><Th /></tr></thead>
            <tbody>
              {unpaid.map((c) => (
                <tr key={c.id} className="hover:bg-surface-2">
                  <Td><div className="text-fg">{c.app_name}</div><div className="font-mono text-[11px] text-muted">{c.package_name}</div></Td>
                  <Td><Kbd>{c.id.slice(0, 8)}</Kbd></Td>
                  <Td className="text-[12px] text-muted">{dateTr(c.created_at)}</Td>
                  <Td className="text-right font-mono tabular-nums text-fg">{money(c.price_amount, c.currency)}</Td>
                  <Td className="text-right"><MarkPaidButton campaignId={c.id} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card title="Çekim talepleri" description="Ödemeyi bankadan yaptıktan sonra işaretle" padded={false}>
        {!payouts?.length ? <div className="p-4"><Empty title="Bekleyen çekim yok" /></div> : (
          <Table>
            <thead><tr><Th>Hesap sahibi</Th><Th>IBAN / Hesap</Th><Th>Tarih</Th><Th className="text-right">Tutar</Th><Th /></tr></thead>
            <tbody>
              {payouts.map((p) => (
                <tr key={p.id} className="hover:bg-surface-2">
                  <Td className="text-fg">{p.account_holder}</Td>
                  <Td className="font-mono text-[12px] text-fg-2">{p.iban_or_account}</Td>
                  <Td className="text-[12px] text-muted">{dateTr(p.created_at)}</Td>
                  <Td className="text-right font-mono tabular-nums text-fg">{money(p.amount, p.currency)}</Td>
                  <Td className="text-right"><PayoutButtons payoutId={p.id} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Tekrar test talepleri" padded={false}>
          {!retests?.length ? <div className="p-4"><Empty title="Bekleyen talep yok" /></div> : (
            <ul className="divide-y divide-line">
              {retests.map((r) => {
                const st = r.test_campaigns ? CAMPAIGN_STATUS[r.test_campaigns.status] : null;
                return (
                  <li key={r.id} className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-fg">{r.test_campaigns?.app_name}</span>
                      {st && <Badge tone={st.tone}>{st.label}</Badge>}
                    </div>
                    <p className="rounded-md border border-line bg-surface-2 p-2.5 text-[12px] leading-relaxed text-fg-2">{r.reason}</p>
                    <RetestButtons requestId={r.id} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Riskli cihazlar" description="Root veya sensör anomalisi" padded={false}>
          {!risky?.length ? <div className="p-4"><Empty title="Riskli cihaz yok" /></div> : (
            <Table>
              <tbody>
                {risky.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-2">
                    <Td><div className="text-fg">{d.brand} {d.model}</div><div className="font-mono text-[11px] text-muted">Android {d.android_version} · {dateTr(d.created_at)}</div></Td>
                    <Td className="text-right">
                      <span className="inline-flex gap-1">
                        {d.is_rooted && <Badge tone="red">root</Badge>}
                        {!d.sensor_check_passed && <Badge tone="amber">sensör</Badge>}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
