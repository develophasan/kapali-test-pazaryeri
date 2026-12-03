import Link from "next/link";
import clsx from "clsx";
import { requireProfile } from "@/lib/supabase/server";
import { Card, Empty, PageHeader } from "@/components/ui";
import { ActivityList, KIND_FILTERS, type Activity } from "../shared";

export const metadata = { title: "Etkinlik" };
export const dynamic = "force-dynamic";

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ tur?: string; adet?: string }> }) {
  const { tur = "", adet = "200" } = await searchParams;
  const limit = Math.min(1000, Math.max(50, Number(adet) || 200));
  const { supabase } = await requireProfile("admin");
  const { data, error } = await supabase.rpc("admin_activity", { p_limit: limit, p_kind: tur || undefined });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Etkinlik"
        description="Platformda atılan her adım tek akışta: kayıtlar, ilanlar, ödemeler, katılımlar, check-in'ler, düşmeler, çekimler ve admin işlemleri." />

      <div className="flex flex-wrap gap-1 text-[13px]">
        {KIND_FILTERS.map((f) => (
          <Link key={f.value} href={f.value ? `/admin/etkinlik?tur=${f.value}` : "/admin/etkinlik"}
            className={clsx("rounded-md border px-2.5 py-1 transition",
              tur === f.value ? "border-brand/40 bg-brand/10 text-brand" : "border-line text-muted hover:border-line-strong hover:text-fg")}>
            {f.label}
          </Link>
        ))}
      </div>

      <Card title={`${data?.length ?? 0} olay`} padded={false}
        action={data?.length === limit && limit < 1000
          ? <Link href={`/admin/etkinlik?${new URLSearchParams({ ...(tur ? { tur } : {}), adet: String(limit * 2) })}`} className="text-xs text-muted hover:text-fg">Daha fazla</Link>
          : undefined}>
        {error ? <div className="p-4"><Empty title="Yüklenemedi">{error.message}</Empty></div>
          : data?.length ? <ActivityList items={data as Activity[]} /> : <div className="p-4"><Empty title="Olay yok" /></div>}
      </Card>
    </div>
  );
}
