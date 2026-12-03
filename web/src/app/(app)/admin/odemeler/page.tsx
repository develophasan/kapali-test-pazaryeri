import Link from "next/link";
import clsx from "clsx";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Stat, Table, Td, Th } from "@/components/ui";
import { money } from "@/lib/format";
import { PayoutButtons } from "../client";
import { LEDGER_TYPE, MemberLink, PAYMENT_STATUS, PAYOUT_STATUS, dateTime } from "../shared";

export const metadata = { title: "Ödemeler" };
export const dynamic = "force-dynamic";

const TABS = [
  { key: "tahsilat", label: "Tahsilatlar" },
  { key: "cekim", label: "Çekimler" },
  { key: "defter", label: "Cüzdan defteri" },
] as const;

export default async function Payments({ searchParams }: { searchParams: Promise<{ sekme?: string; durum?: string }> }) {
  const { sekme = "tahsilat", durum = "" } = await searchParams;
  const tab = TABS.some((t) => t.key === sekme) ? sekme : "tahsilat";
  const { supabase } = await requireProfile("admin");

  const [{ data: payments }, { data: payouts }, { data: ledger }] = await Promise.all([
    supabase.from("payments")
      .select("*, test_campaigns!payments_campaign_id_fkey(app_name), profiles!payments_publisher_id_fkey(full_name, email)")
      .order("created_at", { ascending: false }).limit(300),
    supabase.from("payout_requests")
      .select("*, profiles!payout_requests_tester_id_fkey(full_name, email)")
      .order("created_at", { ascending: false }).limit(300),
    tab === "defter"
      ? supabase.from("wallet_transactions").select("*, profiles!wallet_transactions_tester_id_fkey(full_name, email)").order("created_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const sum = <T extends { amount: number; currency: "TRY" | "USD" }>(xs: T[], cur: "TRY" | "USD") => xs.filter((x) => x.currency === cur).reduce((a, x) => a + Number(x.amount), 0);
  const both = <T extends { amount: number; currency: "TRY" | "USD" }>(xs: T[]) =>
    [sum(xs, "TRY") ? money(sum(xs, "TRY"), "TRY") : null, sum(xs, "USD") ? money(sum(xs, "USD"), "USD") : null].filter(Boolean).join(" · ") || "—";

  const ok = (payments ?? []).filter((p) => p.status === "succeeded");
  const pend = (payouts ?? []).filter((p) => p.status === "pending");
  const paid = (payouts ?? []).filter((p) => p.status === "paid");
  const payoutRows = (payouts ?? []).filter((p) => !durum || p.status === durum);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Ödemeler" description="Yayıncılardan alınan ödemeler, tester çekimleri ve tüm cüzdan hareketleri." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tahsilat" value={ok.length} sub={both(ok)} />
        <Stat label="Bekleyen çekim" value={pend.length} accent={pend.length > 0} sub={both(pend)} />
        <Stat label="Ödenen çekim" value={paid.length} sub={both(paid)} />
        <Stat label="Başarısız / iade" value={(payments ?? []).filter((p) => p.status === "failed" || p.status === "refunded").length} sub="Tahsilat kaydı" />
      </div>

      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-[13px] sm:w-fit">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/odemeler?sekme=${t.key}`}
            className={clsx("rounded-md px-3 py-1.5 transition", tab === t.key ? "bg-surface-3 text-fg" : "text-muted hover:text-fg")}>{t.label}</Link>
        ))}
      </div>

      {tab === "tahsilat" && (
        <Card title="Tahsilatlar" description="Havale onayları ve ileride ödeme sağlayıcısından gelenler" padded={false}>
          {!payments?.length ? <div className="p-4"><Empty title="Henüz tahsilat yok" /></div> : (
            <Table>
              <thead><tr><Th>Tarih</Th><Th>Yayıncı</Th><Th>İlan</Th><Th>Sağlayıcı / referans</Th><Th>Durum</Th><Th className="text-right">Tutar</Th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2">
                    <Td className="text-[12px]">{dateTime(p.created_at)}</Td>
                    <Td><MemberLink id={p.publisher_id} name={p.profiles?.full_name || p.profiles?.email || null} /></Td>
                    <Td><Link href={`/yayinci/ilan/${p.campaign_id}`} className="text-fg-2 hover:text-fg">{p.test_campaigns?.app_name}</Link></Td>
                    <Td className="font-mono text-[11px]">{p.provider} · {p.provider_ref}</Td>
                    <Td><Badge tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</Badge></Td>
                    <Td className="text-right font-mono tabular-nums text-fg">{money(p.amount, p.currency)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === "cekim" && (
        <Card title="Çekim talepleri"
          action={
            <div className="flex gap-1 text-xs">
              {[["", "Tümü"], ["pending", "Bekleyen"], ["paid", "Ödenen"], ["rejected", "Reddedilen"]].map(([k, l]) => (
                <Link key={k} href={`/admin/odemeler?sekme=cekim${k ? `&durum=${k}` : ""}`}
                  className={clsx("rounded px-2 py-1", durum === k ? "bg-surface-3 text-fg" : "text-muted hover:text-fg")}>{l}</Link>
              ))}
            </div>
          } padded={false}>
          {!payoutRows.length ? <div className="p-4"><Empty title="Çekim talebi yok" /></div> : (
            <Table>
              <thead><tr><Th>Talep</Th><Th>Tester</Th><Th>Hesap</Th><Th>Durum</Th><Th className="text-right">Tutar</Th><Th /></tr></thead>
              <tbody>
                {payoutRows.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2">
                    <Td className="text-[12px]">{dateTime(p.created_at)}{p.processed_at && <div className="text-[11px] text-muted">işlendi {dateTime(p.processed_at)}</div>}</Td>
                    <Td><MemberLink id={p.tester_id} name={p.profiles?.full_name || p.profiles?.email || null} /></Td>
                    <Td><div className="text-fg-2">{p.account_holder}</div><div className="font-mono text-[11px] text-muted">{p.iban_or_account}</div></Td>
                    <Td><Badge tone={PAYOUT_STATUS[p.status].tone}>{PAYOUT_STATUS[p.status].label}</Badge>
                      {p.rejection_reason && <div className="mt-1 text-[11px] text-muted">{p.rejection_reason}</div>}</Td>
                    <Td className="text-right font-mono tabular-nums text-fg">{money(p.amount, p.currency)}</Td>
                    <Td className="text-right">{p.status === "pending" && <PayoutButtons payoutId={p.id} />}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === "defter" && (
        <Card title="Cüzdan defteri" description="Son 300 hareket. Her check-in ödülü, iptal, serbest bırakma ve çekim burada iz bırakır." padded={false}>
          {!ledger?.length ? <div className="p-4"><Empty title="Hareket yok" /></div> : (
            <Table>
              <thead><tr><Th>Tarih</Th><Th>Tester</Th><Th>Tür</Th><Th>Kova</Th><Th>Not</Th><Th className="text-right">Tutar</Th></tr></thead>
              <tbody>
                {ledger.map((t) => (
                  <tr key={t.id} className="hover:bg-surface-2">
                    <Td className="text-[12px]">{dateTime(t.created_at)}</Td>
                    <Td><MemberLink id={t.tester_id} name={t.profiles?.full_name || t.profiles?.email || null} /></Td>
                    <Td className="text-fg-2">{LEDGER_TYPE[t.entry_type] ?? t.entry_type}</Td>
                    <Td className="text-[12px]">{t.bucket === "pending" ? "bekleyen" : "çekilebilir"}</Td>
                    <Td className="max-w-64 truncate text-[12px] text-muted">{t.note ?? "—"}</Td>
                    <Td className={`text-right font-mono tabular-nums ${Number(t.amount) < 0 ? "text-danger" : "text-brand"}`}>
                      {Number(t.amount) > 0 ? "+" : ""}{money(t.amount, t.currency)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}
