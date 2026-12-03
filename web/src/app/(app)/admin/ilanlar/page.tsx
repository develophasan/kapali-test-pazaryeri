import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Progress, Table, Td, Th, buttonClass } from "@/components/ui";
import { CAMPAIGN_STATUS, TIER_LABEL, dateTr, money } from "@/lib/format";
import { MarkPaidButton } from "../client";
import { MemberLink } from "../shared";

export const metadata = { title: "İlanlar" };
export const dynamic = "force-dynamic";

type Status = "draft" | "pending_payment" | "recruiting" | "active" | "completed" | "failed" | "cancelled" | "retest_granted";

export default async function Campaigns({ searchParams }: { searchParams: Promise<{ q?: string; durum?: string; paket?: string }> }) {
  const { q = "", durum = "", paket = "" } = await searchParams;
  const { supabase } = await requireProfile("admin");

  let query = supabase.from("test_campaigns")
    .select("id, app_name, package_name, package_tier, status, total_testers, required_testers, required_days, duration_days, price_amount, currency, paid_with_credit, is_retest, start_date, end_date, created_at, publisher_id, test_campaigns_publisher_id_fkey:profiles!test_campaigns_publisher_id_fkey(full_name, email), campaign_assignments!campaign_assignments_campaign_id_fkey(status)")
    .order("created_at", { ascending: false }).limit(300);
  if (durum && durum in CAMPAIGN_STATUS) query = query.eq("status", durum as Status);
  if (paket === "starter" || paket === "pro" || paket === "deep_qa") query = query.eq("package_tier", paket);
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`app_name.ilike.%${term}%,package_name.ilike.%${term}%`);
  const { data: rows, error } = await query;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="İlanlar" description="Platformdaki tüm test ilanları; tester doluluğu, ilerleme ve ödeme durumu." />

      <form className="flex flex-wrap items-end gap-2" action="/admin/ilanlar">
        <input name="q" defaultValue={q} placeholder="Uygulama adı veya paket adı…"
          className="h-8 min-w-64 flex-1 rounded-md border border-line-strong bg-surface-2 px-3 text-[13px] text-fg outline-none placeholder:text-muted/70 focus:border-brand/60" />
        <select name="durum" defaultValue={durum} className="h-8 rounded-md border border-line-strong bg-surface-2 px-2 text-[13px] text-fg">
          <option value="">Tüm durumlar</option>
          {Object.entries(CAMPAIGN_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
        <select name="paket" defaultValue={paket} className="h-8 rounded-md border border-line-strong bg-surface-2 px-2 text-[13px] text-fg">
          <option value="">Tüm paketler</option>
          {Object.entries(TIER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button className={buttonClass("secondary")}>Filtrele</button>
        {(q || durum || paket) && <Link href="/admin/ilanlar" className={buttonClass("ghost")}>Temizle</Link>}
      </form>

      <Card title={`${rows?.length ?? 0} ilan`} padded={false}>
        {error ? <div className="p-4"><Empty title="Liste yüklenemedi">{error.message}</Empty></div>
          : !rows?.length ? <div className="p-4"><Empty title="Eşleşen ilan yok" /></div> : (
          <Table>
            <thead>
              <tr><Th>Uygulama</Th><Th>Yayıncı</Th><Th>Paket</Th><Th>Durum</Th><Th>Tester</Th><Th>Tarih aralığı</Th><Th className="text-right">Ücret</Th><Th /></tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const st = CAMPAIGN_STATUS[c.status];
                const as = c.campaign_assignments ?? [];
                const live = as.filter((a) => a.status === "active" || a.status === "enrolled").length;
                const done = as.filter((a) => a.status === "completed").length;
                const dropped = as.filter((a) => a.status === "dropped_out").length;
                const pub = c.test_campaigns_publisher_id_fkey;
                return (
                  <tr key={c.id} className="hover:bg-surface-2">
                    <Td>
                      <Link href={`/yayinci/ilan/${c.id}`} className="text-fg hover:text-brand">{c.app_name}</Link>
                      {c.is_retest && <span className="ml-1.5"><Badge tone="violet">tekrar</Badge></span>}
                      <div className="font-mono text-[11px] text-muted">{c.package_name}</div>
                    </Td>
                    <Td><MemberLink id={c.publisher_id} name={pub?.full_name || pub?.email || null} /></Td>
                    <Td className="text-[12px]">{TIER_LABEL[c.package_tier]}<div className="text-[11px] text-muted">{c.required_days}/{c.duration_days} gün</div></Td>
                    <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
                    <Td className="min-w-36">
                      <div className="flex justify-between font-mono text-[11px] tabular-nums">
                        <span className="text-fg">{as.length}/{c.total_testers}</span>
                        <span className="text-muted" title="aktif · tamamlayan · düşen">{live} · {done} · <span className={dropped ? "text-danger" : ""}>{dropped}</span></span>
                      </div>
                      <div className="mt-1"><Progress value={(as.length / Math.max(1, c.total_testers)) * 100} tone={as.length < c.required_testers ? "warn" : "brand"} /></div>
                    </Td>
                    <Td className="text-[12px] text-muted">{c.start_date ? `${dateTr(c.start_date)} → ${dateTr(c.end_date)}` : `Oluşturma ${dateTr(c.created_at)}`}</Td>
                    <Td className="text-right font-mono text-[12px] tabular-nums text-fg">{c.paid_with_credit ? "kredi" : money(c.price_amount, c.currency)}</Td>
                    <Td className="text-right">{c.status === "pending_payment" && <MarkPaidButton campaignId={c.id} />}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
