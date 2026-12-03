import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { requireProfile } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { CAMPAIGN_STATUS, money, type Currency } from "@/lib/format";
import { ActivityList, type Activity } from "./shared";

export const metadata = { title: "Yönetim" };
export const dynamic = "force-dynamic";

type Money = Record<string, number>;
type Overview = {
  members: { total: number; publishers: number; testers: number; admins: number; new_7d: number; suspended: number };
  campaigns: Record<string, number>;
  assignments: { active: number; enrolled: number; completed: number; dropped: number };
  revenue: Record<string, { total: number; d30: number | null }>;
  credit_campaigns: number;
  wallets: Record<string, { pending: number; available: number }>;
  payouts: Record<string, { pending_count: number; pending_sum: number; paid_sum: number }>;
  checkins: { today: number; d7: number; rejected_7d: number; flagged_7d: number };
  queue: { unpaid_campaigns: number; pending_payouts: number; pending_retests: number; risky_devices: number };
  series: { day: string; signups: number; checkins: number; joins: number }[];
};

const CUR: Currency[] = ["TRY", "USD"];
const sumBy = (m: Money | undefined) => CUR.filter((c) => m?.[c]).map((c) => money(m![c], c)).join(" · ") || money(0, "TRY");

export default async function AdminOverview() {
  const { supabase } = await requireProfile("admin");
  const [{ data: ov, error }, { data: acts }] = await Promise.all([
    supabase.rpc("admin_overview"),
    supabase.rpc("admin_activity", { p_limit: 15 }),
  ]);
  if (error || !ov) return <Empty title="Genel bakış yüklenemedi">{error?.message}</Empty>;
  const o = ov as unknown as Overview;

  const revTotal: Money = {}, rev30: Money = {}, walletPending: Money = {}, walletAvail: Money = {}, payPending: Money = {}, payPaid: Money = {};
  for (const c of CUR) {
    revTotal[c] = Number(o.revenue[c]?.total ?? 0);
    rev30[c] = Number(o.revenue[c]?.d30 ?? 0);
    walletPending[c] = Number(o.wallets[c]?.pending ?? 0);
    walletAvail[c] = Number(o.wallets[c]?.available ?? 0);
    payPending[c] = Number(o.payouts[c]?.pending_sum ?? 0);
    payPaid[c] = Number(o.payouts[c]?.paid_sum ?? 0);
  }
  const totalCampaigns = Object.values(o.campaigns).reduce((a, n) => a + n, 0);
  const queueTotal = o.queue.unpaid_campaigns + o.queue.pending_payouts + o.queue.pending_retests;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Genel bakış"
        description="Üyeler, ilanlar, testler ve para akışının tamamı. Rakamlar canlıdır; sayfa her açılışta yeniden hesaplanır." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Üye" value={o.members.total} sub={`${o.members.publishers} yayıncı · ${o.members.testers} tester · +${o.members.new_7d} bu hafta`} />
        <Stat label="İlan" value={totalCampaigns} sub={`${o.campaigns.active ?? 0} test sürüyor · ${o.campaigns.recruiting ?? 0} tester topluyor`} />
        <Stat label="Aktif tester ataması" value={o.assignments.active + o.assignments.enrolled}
          sub={`${o.assignments.completed} tamamladı · ${o.assignments.dropped} düştü`} />
        <Stat label="Bugün check-in" value={o.checkins.today} accent={o.checkins.today > 0}
          sub={`7 gün: ${o.checkins.d7} · ${o.checkins.rejected_7d} ret · ${o.checkins.flagged_7d} işaretli`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Son 14 gün" description="Kayıt, teste katılım ve check-in sayıları (İstanbul saati)" className="lg:col-span-2">
          <div className="grid gap-5 sm:grid-cols-3">
            <Series label="Yeni üye" data={o.series.map((s) => ({ day: s.day, n: s.signups }))} color="bg-info" />
            <Series label="Teste katılım" data={o.series.map((s) => ({ day: s.day, n: s.joins }))} color="bg-violet" />
            <Series label="Check-in" data={o.series.map((s) => ({ day: s.day, n: s.checkins }))} color="bg-brand" />
          </div>
        </Card>

        <Card title="İşlem kuyruğu" description="Elle onay bekleyenler"
          action={<Link href="/admin/islemler" className="flex items-center gap-1 text-xs text-muted hover:text-fg">Aç <ArrowUpRight size={12} /></Link>} padded={false}>
          <ul className="divide-y divide-line text-[13px]">
            <QueueRow href="/admin/islemler" label="Ödeme bekleyen ilan" n={o.queue.unpaid_campaigns} />
            <QueueRow href="/admin/islemler" label="Çekim talebi" n={o.queue.pending_payouts} />
            <QueueRow href="/admin/islemler" label="Tekrar test talebi" n={o.queue.pending_retests} />
            <QueueRow href="/admin/uyeler?durum=risky" label="Riskli cihaz" n={o.queue.risky_devices} />
            <QueueRow href="/admin/uyeler?durum=suspended" label="Askıdaki üye" n={o.members.suspended} />
          </ul>
          {queueTotal === 0 && <p className="border-t border-line px-4 py-2.5 text-xs text-muted">Bekleyen iş yok.</p>}
        </Card>
      </div>

      <Card title="Para akışı" description="Tahsilat yayıncıdan gelir; tester ödülleri cüzdanda bekler, sonra çekilir"
        action={<Link href="/admin/odemeler" className="flex items-center gap-1 text-xs text-muted hover:text-fg">Ödemeler <ArrowUpRight size={12} /></Link>} padded={false}>
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5">
          <Flow label="Toplam tahsilat" value={sumBy(revTotal)} sub={`Son 30 gün: ${sumBy(rev30)}`} />
          <Flow label="Kredi ile açılan" value={String(o.credit_campaigns)} sub="Ücretsiz Başlangıç ilanı" />
          <Flow label="Cüzdanda bekleyen" value={sumBy(walletPending)} sub="Test bitince serbest kalır" />
          <Flow label="Çekilebilir bakiye" value={sumBy(walletAvail)} sub={`Bekleyen çekim: ${sumBy(payPending)}`} />
          <Flow label="Ödenen çekim" value={sumBy(payPaid)} sub="Tester'lara aktarılan" />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="İlan durumları" padded={false}>
          <ul className="divide-y divide-line text-[13px]">
            {Object.entries(CAMPAIGN_STATUS).map(([k, s]) => (
              <li key={k}>
                <Link href={`/admin/ilanlar?durum=${k}`} className="flex items-center justify-between px-4 py-2 hover:bg-surface-2">
                  <span className="text-fg-2">{s.label}</span>
                  <span className="font-mono tabular-nums text-fg">{o.campaigns[k] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Son etkinlik" className="lg:col-span-2" padded={false}
          action={<Link href="/admin/etkinlik" className="flex items-center gap-1 text-xs text-muted hover:text-fg">Tümü <ArrowUpRight size={12} /></Link>}>
          {acts?.length ? <ActivityList items={acts as Activity[]} /> : <div className="p-4"><Empty title="Henüz etkinlik yok" /></div>}
        </Card>
      </div>
    </div>
  );
}

function Series({ label, data, color }: { label: string; data: { day: string; n: number }[]; color: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((a, d) => a + d.n, 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-fg-2">{label}</span>
        <span className="font-mono text-lg tabular-nums text-fg">{total}</span>
      </div>
      <div className="mt-2 flex h-20 items-end gap-[3px] border-b border-line">
        {data.map((d) => (
          <div key={d.day} className="group relative flex-1" style={{ height: "100%" }}>
            <div className={`absolute inset-x-0 bottom-0 rounded-t-sm ${d.n ? color : "bg-surface-3"}`}
              style={{ height: d.n ? `${Math.max(6, (d.n / max) * 100)}%` : "2px" }} />
            <div className="pointer-events-none absolute -top-6 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-line-strong bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] text-fg group-hover:block">
              {new Date(d.day).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}: {d.n}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
        <span>{new Date(data[0]?.day).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}</span>
        <span>bugün</span>
      </div>
    </div>
  );
}

function QueueRow({ href, label, n }: { href: string; label: string; n: number }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between px-4 py-2.5 hover:bg-surface-2">
        <span className="text-fg-2">{label}</span>
        <span className={`font-mono tabular-nums ${n ? "text-warn" : "text-muted"}`}>{n}</span>
      </Link>
    </li>
  );
}

function Flow({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="px-4 py-3.5">
      <div className="font-mono text-[11px] uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1.5 font-mono text-[15px] tabular-nums text-fg">{value}</div>
      <div className="mt-1 text-xs text-muted">{sub}</div>
    </div>
  );
}
