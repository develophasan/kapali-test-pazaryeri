import Link from "next/link";
import clsx from "clsx";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Table, Td, Th } from "@/components/ui";
import { dateTr } from "@/lib/format";
import { MemberLink, dateTime, flags } from "../shared";

export const metadata = { title: "Check-in'ler" };
export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "", label: "Tümü" },
  { key: "isaretli", label: "İşaretli" },
  { key: "red", label: "Reddedilen" },
  { key: "hedefalti", label: "Hedef altı" },
  { key: "benzer", label: "Benzer yorum" },
];

export default async function Checkins({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  const { filtre = "" } = await searchParams;
  const { supabase } = await requireProfile("admin");

  let q = supabase.from("daily_checkins")
    .select("id, day_number, checkin_date, foreground_seconds, met_target, screenshot_path, micro_question_answer, review_text, review_similarity, is_duplicate_review, is_approved_by_publisher, rejection_reason, risk_flags, created_at, campaign_assignments!inner(tester_id, campaign_id, profiles!campaign_assignments_tester_id_fkey(full_name, email), test_campaigns!campaign_assignments_campaign_id_fkey(app_name, daily_min_seconds))")
    .order("created_at", { ascending: false }).limit(150);
  if (filtre === "red") q = q.eq("is_approved_by_publisher", false);
  if (filtre === "hedefalti") q = q.eq("met_target", false);
  if (filtre === "benzer") q = q.eq("is_duplicate_review", true);
  if (filtre === "isaretli") q = q.or("is_duplicate_review.eq.true,met_target.eq.false,is_approved_by_publisher.eq.false");
  const { data: rows, error } = await q;

  const paths = (rows ?? []).map((r) => r.screenshot_path).filter(Boolean);
  const { data: signed } = paths.length ? await supabase.storage.from("checkin-screenshots").createSignedUrls(paths, 3600) : { data: [] };
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Check-in'ler"
        description="Tester'ların günlük kanıtları: süre, ekran görüntüsü, mikro soru cevabı ve yorum. Şüpheli kayıtları buradan yakala." />

      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-[13px] sm:w-fit">
        {FILTERS.map((f) => (
          <Link key={f.key} href={f.key ? `/admin/checkinler?filtre=${f.key}` : "/admin/checkinler"}
            className={clsx("rounded-md px-3 py-1.5 transition", filtre === f.key ? "bg-surface-3 text-fg" : "text-muted hover:text-fg")}>{f.label}</Link>
        ))}
      </div>

      <Card title={`${rows?.length ?? 0} kayıt`} description="En yeni 150" padded={false}>
        {error ? <div className="p-4"><Empty title="Yüklenemedi">{error.message}</Empty></div>
          : !rows?.length ? <div className="p-4"><Empty title="Kayıt yok" /></div> : (
          <Table>
            <thead><tr><Th /><Th>Tester / ilan</Th><Th>Gün</Th><Th>Süre</Th><Th>Cevap / yorum</Th><Th>Durum</Th></tr></thead>
            <tbody>
              {rows.map((c) => {
                const a = c.campaign_assignments;
                const url = urlOf.get(c.screenshot_path);
                return (
                  <tr key={c.id} className="align-top hover:bg-surface-2">
                    <Td className="w-14 py-2">
                      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="" className="h-16 w-10 rounded border border-line object-cover" /></a>
                        : <div className="h-16 w-10 rounded border border-dashed border-line-strong" />}
                    </Td>
                    <Td className="py-2">
                      <MemberLink id={a.tester_id} name={a.profiles?.full_name || a.profiles?.email || null} />
                      <div><Link href={`/yayinci/ilan/${a.campaign_id}`} className="text-[12px] text-muted hover:text-fg">{a.test_campaigns?.app_name}</Link></div>
                      <div className="text-[11px] text-muted">{dateTime(c.created_at)}</div>
                    </Td>
                    <Td className="py-2 font-mono text-[12px]">{c.day_number}<div className="text-[11px] text-muted">{dateTr(c.checkin_date)}</div></Td>
                    <Td className={clsx("py-2 font-mono text-[12px] tabular-nums", !c.met_target && "text-warn")}>
                      {(c.foreground_seconds / 60).toFixed(1)} dk
                      {a.test_campaigns?.daily_min_seconds ? <div className="text-[11px] text-muted">hedef {Math.round(a.test_campaigns.daily_min_seconds / 60)} dk</div> : null}
                    </Td>
                    <Td className="max-w-80 py-2 text-[12px]">
                      {c.micro_question_answer && <div className="text-fg-2">“{c.micro_question_answer}”</div>}
                      {c.review_text && <div className="mt-1 line-clamp-2 text-muted">{c.review_text}</div>}
                    </Td>
                    <Td className="py-2">
                      <span className="flex flex-wrap gap-1">
                        {c.is_approved_by_publisher ? <Badge tone="green">onaylı</Badge> : <Badge tone="red">reddedildi</Badge>}
                        {!c.met_target && <Badge tone="amber">hedef altı</Badge>}
                        {c.is_duplicate_review && <Badge tone="amber">benzer %{Math.round(Number(c.review_similarity ?? 0) * 100)}</Badge>}
                        {flags(c.risk_flags).map((f) => <Badge key={f} tone="amber">{f}</Badge>)}
                      </span>
                      {c.rejection_reason && <div className="mt-1 text-[11px] text-muted">{c.rejection_reason}</div>}
                    </Td>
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
