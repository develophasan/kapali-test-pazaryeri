import Link from "next/link";
import { Plus } from "lucide-react";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Progress, Stat, Table, Td, Th, buttonClass } from "@/components/ui";
import { CAMPAIGN_STATUS, TIER_LABEL, dateTr, money } from "@/lib/format";

export const metadata = { title: "Genel bakış" };

export default async function PublisherHome() {
  const { supabase, profile } = await requireProfile("publisher");
  const { data: campaigns } = await supabase
    .from("test_campaigns")
    .select("id, app_name, package_name, package_tier, status, start_date, end_date, duration_days, total_testers, required_testers, price_amount, currency, created_at")
    .eq("publisher_id", profile.id)
    .order("created_at", { ascending: false });

  const list = campaigns ?? [];
  const ids = list.map((c) => c.id);
  const { data: assignments } = ids.length
    ? await supabase.from("campaign_assignments").select("campaign_id, status").in("campaign_id", ids)
    : { data: [] };
  const count = (id: string, s?: string) => (assignments ?? []).filter((a) => a.campaign_id === id && a.status !== "removed" && (!s || a.status === s)).length;
  const dayOf = (start: string | null) => (start ? Math.floor((Date.now() - new Date(start).getTime()) / 86400000) + 1 : 0);
  const activeTesters = list.filter((c) => c.status === "active").reduce((n, c) => n + count(c.id, "active"), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Yayıncı"
        title={`Merhaba ${profile.full_name?.split(" ")[0] ?? ""}`}
        description="Kapalı test ilanlarının durumu ve tester etkileşimi."
        actions={<Link href="/yayinci/yeni" className={buttonClass("primary")}><Plus size={14} />Yeni ilan</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Aktif test" value={list.filter((c) => c.status === "active").length} accent />
        <Stat label="Aktif tester" value={activeTesters} sub="Şu an test eden" />
        <Stat label="Tamamlanan" value={list.filter((c) => c.status === "completed").length} />
        <Stat label="İlan kredisi" value={profile.credit_balance} sub="Ücretsiz Başlangıç paketi" />
      </div>

      <Card title="İlanlar" description={`${list.length} ilan`} padded={false}>
        {list.length === 0 ? (
          <div className="p-4">
            <Empty title="Henüz ilanın yok">
              <Link href="/yayinci/yeni" className="text-brand hover:underline">İlk ilanını oluştur</Link> — 3 adımda hazır.
            </Empty>
          </div>
        ) : (
          <Table>
            <thead>
              <tr><Th>Uygulama</Th><Th>Paket</Th><Th>Tester</Th><Th className="w-56">İlerleme</Th><Th>Durum</Th></tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const s = CAMPAIGN_STATUS[c.status];
                const day = Math.min(dayOf(c.start_date), c.duration_days);
                const joined = count(c.id);
                return (
                  <tr key={c.id} className="group transition hover:bg-surface-2">
                    <Td>
                      <Link href={`/yayinci/ilan/${c.id}`} className="block">
                        <div className="font-medium text-fg group-hover:text-brand">{c.app_name}</div>
                        <div className="font-mono text-[11px] text-muted">{c.package_name}</div>
                      </Link>
                    </Td>
                    <Td>
                      <div>{TIER_LABEL[c.package_tier]}</div>
                      <div className="font-mono text-[11px] text-muted">{money(c.price_amount, c.currency)}</div>
                    </Td>
                    <Td className="font-mono tabular-nums">{joined}<span className="text-muted">/{c.total_testers}</span></Td>
                    <Td>
                      {c.status === "active" ? (
                        <div className="space-y-1">
                          <Progress value={(day / c.duration_days) * 100} />
                          <div className="font-mono text-[11px] text-muted">Gün {day}/{c.duration_days} · {dateTr(c.end_date)}</div>
                        </div>
                      ) : c.status === "recruiting" ? (
                        <div className="space-y-1">
                          <Progress value={(joined / c.total_testers) * 100} tone="warn" />
                          <div className="font-mono text-[11px] text-muted">{joined}/{c.required_testers} asıl tester</div>
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-muted">{dateTr(c.start_date ?? c.created_at)}</span>
                      )}
                    </Td>
                    <Td><Badge tone={s.tone}>{s.label}</Badge></Td>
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
