import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, Kbd, PageHeader, Progress, Stars, Stat, Table, Td, Th } from "@/components/ui";
import { ASSIGNMENT_STATUS, CAMPAIGN_STATUS, TIER_LABEL, dateTr, money } from "@/lib/format";
import { CopyEmails, StartCampaignButton, ReviewButtons, ReportPanel, RetestForm } from "./client";

export const metadata = { title: "İlan" };

const STARTED = ["active", "completed", "failed", "retest_granted"];

export default async function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireProfile("publisher");

  const { data: c } = await supabase.from("test_campaigns").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();

  const [{ data: testers }, { data: emails }, { data: heat }, { data: report }, { data: retest }] = await Promise.all([
    supabase.rpc("get_campaign_testers", { p_campaign: id }),
    supabase.rpc("get_campaign_tester_emails", { p_campaign: id }),
    supabase.rpc("get_campaign_heatmap", { p_campaign: id }),
    supabase.from("campaign_reports").select("*").eq("campaign_id", id).maybeSingle(),
    supabase.from("retest_requests").select("*").eq("campaign_id", id).maybeSingle(),
  ]);

  const tList = testers ?? [];
  const assignmentIds = tList.map((t) => t.assignment_id);
  const { data: checkins } = assignmentIds.length
    ? await supabase
        .from("daily_checkins")
        .select("id, assignment_id, day_number, foreground_seconds, met_target, screenshot_path, micro_question_answer, review_text, is_approved_by_publisher, is_duplicate_review, rejection_reason, created_at")
        .in("assignment_id", assignmentIds)
        .order("created_at", { ascending: false })
        .limit(24)
    : { data: [] };

  const paths = (checkins ?? []).map((x) => x.screenshot_path);
  const { data: signed } = paths.length ? await supabase.storage.from("checkin-screenshots").createSignedUrls(paths, 3600) : { data: [] };
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const nameOf = new Map(tList.map((t) => [t.assignment_id, t.display_name]));

  const s = CAMPAIGN_STATUS[c.status];
  const started = STARTED.includes(c.status);
  const enrolled = tList.filter((t) => t.status === "enrolled").length;
  const active = tList.filter((t) => t.status === "active").length;
  const dropped = tList.filter((t) => t.status === "dropped_out").length;
  const completed = tList.filter((t) => t.status === "completed").length;
  const days = Array.from({ length: c.duration_days }, (_, i) => i + 1);
  const heatMap = new Map((heat ?? []).map((h) => [`${h.assignment_id}:${h.day_number}`, h]));
  const today = c.start_date ? Math.floor((Date.now() - new Date(c.start_date).getTime()) / 86400000) + 1 : 0;
  const approvedHeat = (heat ?? []).filter((h) => h.is_approved);
  const totalMinutes = Math.round(approvedHeat.reduce((a, h) => a + h.foreground_seconds, 0) / 60);
  const avgMin = approvedHeat.length ? (totalMinutes / approvedHeat.length).toFixed(1) : "0";
  const devices = Object.entries(
    tList.reduce<Record<string, number>>((m, t) => { const k = `${t.device_brand} · Android ${t.android_version}`; m[k] = (m[k] ?? 0) + 1; return m; }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const perDay = days.map((d) => tList.filter((t) => heatMap.has(`${t.assignment_id}:${d}`)).length);
  const maxPerDay = Math.max(1, ...perDay);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<span className="flex items-center gap-2">{TIER_LABEL[c.package_tier]} paket <span className="text-line-strong">/</span> {c.package_name}</span>}
        title={<span className="flex flex-wrap items-center gap-3">{c.app_name}<Badge tone={s.tone}>{s.label}</Badge>{c.is_retest && <Badge tone="violet">Tekrar test</Badge>}</span>}
        description={started ? `${dateTr(c.start_date)} – ${dateTr(c.end_date)} · ${c.total_testers} tester · ${c.duration_days} gün` : `${c.total_testers} tester (${c.required_testers} asıl + ${c.buffer_testers} yedek) · ${c.duration_days} gün`}
      />

      {c.status === "pending_payment" && (
        <Card title="Ödeme bekleniyor" description="Ödeme onaylanınca ilan tester'lara açılır">
          <div className="grid gap-4 sm:grid-cols-3">
            <Info k="Tutar" v={money(c.price_amount, c.currency)} />
            <Info k="Açıklamaya yaz" v={<Kbd>{c.id.slice(0, 8)}</Kbd>} />
            <Info k="Yöntem" v="Havale / EFT (online ödeme yakında)" />
          </div>
        </Card>
      )}

      {c.status === "recruiting" && (
        <Card title="Tester toplanıyor" description={`${tList.length}/${c.total_testers} kayıt · başlatmak için en az ${c.required_testers}`}>
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-3xl tabular-nums text-fg">{tList.length}<span className="text-muted">/{c.total_testers}</span></span>
                <span className="text-xs text-muted">{Math.max(0, c.required_testers - enrolled)} asıl tester eksik</span>
              </div>
              <Progress value={(tList.length / c.total_testers) * 100} tone={enrolled >= c.required_testers ? "brand" : "warn"} />
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <CopyEmails emails={(emails ?? []).map((e) => e.play_store_gmail)} appName={c.app_name} />
                <StartCampaignButton campaignId={c.id} ready={enrolled >= c.required_testers} />
              </div>
            </div>
            <ol className="space-y-3 border-line text-[13px] lg:border-l lg:pl-6">
              {[
                ["Listeyi kopyala", "Gmail adreslerini virgülle ayrılmış olarak al."],
                ["Play Console'a ekle", "Test → Kapalı test → Testçiler → e-posta listesi."],
                ["Testi başlat", "14 günlük sayaç bugün başlar; tester'lar opt-in olur."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line-strong font-mono text-[11px] text-fg-2">{i + 1}</span>
                  <div><div className="text-fg">{t}</div><div className="text-xs text-muted">{d}</div></div>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      )}

      {started && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Gün" value={<>{c.status === "active" ? Math.min(today, c.duration_days) : c.duration_days}<span className="text-muted">/{c.duration_days}</span></>}
              sub={c.status === "active" ? `Bitiş ${dateTr(c.end_date)}` : "Tamamlandı"} />
            <Stat label={c.status === "active" ? "Aktif tester" : "Tamamlayan"} value={c.status === "active" ? active : completed} accent
              sub={`Hedef ${c.required_testers} · ${dropped} düştü`} />
            <Stat label="Toplam kullanım" value={<>{totalMinutes}<span className="text-base text-muted"> dk</span></>} sub={`Oturum başına ort. ${avgMin} dk`} />
            <Stat label="Check-in" value={(heat ?? []).length} sub={`${(heat ?? []).length - approvedHeat.length} reddedildi`} />
          </div>

          <Card title="Etkileşim ısı haritası" description="Tester × gün · hücre rengi o gün ön planda geçen süre" padded={false}>
            <div className="overflow-x-auto p-4">
              <table className="border-separate border-spacing-[3px] text-[11px]">
                <thead>
                  <tr>
                    <th className="w-36" />
                    {days.map((d) => (
                      <th key={d} className={`w-6 text-center font-mono font-normal ${d === today && c.status === "active" ? "text-brand" : "text-muted"}`}>{d}</th>
                    ))}
                  </tr>
                  <tr>
                    <th />
                    {perDay.map((n, i) => (
                      <th key={i} className="h-8 align-bottom">
                        <div className="mx-auto w-4 rounded-sm bg-brand/40" style={{ height: `${(n / maxPerDay) * 28}px` }} title={`${n} tester`} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tList.map((t) => (
                    <tr key={t.assignment_id}>
                      <td className="truncate pr-3 text-[12px] text-fg-2">
                        {t.display_name}{t.is_buffer && <span className="ml-1 text-muted">· yedek</span>}
                      </td>
                      {days.map((d) => {
                        const h = heatMap.get(`${t.assignment_id}:${d}`);
                        const missed = !h && (c.status !== "active" || d < today);
                        const future = !h && !missed;
                        const cls = h
                          ? !h.is_approved ? "bg-surface-3 ring-1 ring-inset ring-danger/50"
                          : !h.met_target ? "bg-warn/50"
                          : h.foreground_seconds >= 600 ? "bg-brand" : h.foreground_seconds >= 300 ? "bg-brand/65" : "bg-brand/35"
                          : missed ? "bg-danger/15" : "bg-surface-3";
                        return (
                          <td key={d}>
                            <div className={`h-6 w-6 rounded-[4px] ${cls} ${future ? "opacity-50" : ""}`}
                              title={h ? `Gün ${d}: ${Math.round(h.foreground_seconds / 60)} dk${h.is_approved ? "" : " (reddedildi)"}` : missed ? `Gün ${d}: check-in yok` : `Gün ${d}`} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 border-t border-line px-4 py-2.5 text-[11px] text-muted">
              <Legend c="bg-brand" t="10+ dk" /><Legend c="bg-brand/65" t="5–10 dk" /><Legend c="bg-brand/35" t="3–5 dk" />
              <Legend c="bg-warn/50" t="hedef altı" /><Legend c="bg-surface-3 ring-1 ring-inset ring-danger/50" t="reddedildi" /><Legend c="bg-danger/15" t="kaçırıldı" />
            </div>
          </Card>
        </>
      )}

      {tList.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Tester'lar" description="İsimler maskelenir" className="lg:col-span-2" padded={false}>
            <Table>
              <thead><tr><Th>Tester</Th><Th>Güven</Th><Th>Cihaz</Th><Th className="text-right">Gün</Th><Th>Durum</Th></tr></thead>
              <tbody>
                {tList.map((t) => (
                  <tr key={t.assignment_id} className="hover:bg-surface-2">
                    <Td><span className="text-fg">{t.display_name}</span>{t.is_buffer && <span className="ml-2 font-mono text-[10px] uppercase text-muted">yedek</span>}</Td>
                    <Td><div className="flex flex-col"><Stars value={t.star_rating} /><span className="text-[11px] text-muted">{t.badge_label}</span></div></Td>
                    <Td><div>{t.device_brand} {t.device_model}</div><div className="font-mono text-[11px] text-muted">Android {t.android_version}</div></Td>
                    <Td className="text-right font-mono tabular-nums text-fg">{t.days_completed}</Td>
                    <Td><Badge tone={t.status === "dropped_out" ? "red" : t.status === "completed" || t.status === "active" ? "green" : "gray"}>{ASSIGNMENT_STATUS[t.status]}</Badge></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Card title="Cihaz dağılımı" description={`${devices.length} farklı yapılandırma`}>
            <ul className="space-y-3">
              {devices.map(([k, n]) => (
                <li key={k} className="space-y-1">
                  <div className="flex justify-between text-[12px]"><span className="text-fg-2">{k}</span><span className="font-mono text-muted">{n}</span></div>
                  <Progress value={(n / tList.length) * 100} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {started && (
        <Card title="Check-in akışı" description="Son 24 kayıt · 72 saat içinde reddedebilirsin" padded={false}>
          {(checkins ?? []).length === 0 ? (
            <div className="p-4"><Empty title="Henüz check-in yok">Tester&apos;lar ilk günlük görevlerini tamamladığında burada görünür.</Empty></div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3">
              {(checkins ?? []).map((x, i) => {
                const reviewable = Date.now() - new Date(x.created_at).getTime() < 72 * 3600 * 1000;
                return (
                  <article key={x.id} className={`flex gap-3 border-line p-4 ${i % 3 !== 0 ? "xl:border-l" : ""} ${i % 2 !== 0 ? "sm:border-l xl:border-l-0" : ""} ${i >= 1 ? "border-t sm:border-t-0" : ""} border-b`}>
                    <div className="h-28 w-16 shrink-0 overflow-hidden rounded-md border border-line bg-surface-3">
                      {urlOf.get(x.screenshot_path) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <a href={urlOf.get(x.screenshot_path)!} target="_blank"><img src={urlOf.get(x.screenshot_path)!} alt="" className="h-full w-full object-cover" /></a>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-fg">{nameOf.get(x.assignment_id)}</span>
                        <span className="shrink-0 font-mono text-muted">G{x.day_number} · {Math.round(x.foreground_seconds / 60)}dk</span>
                      </div>
                      <p className="line-clamp-3 text-[12px] leading-relaxed text-fg-2">{x.review_text}</p>
                      {x.micro_question_answer && <div className="truncate text-[11px] text-muted">Cevap: <span className="text-fg-2">{x.micro_question_answer}</span></div>}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!x.met_target && <Badge tone="amber">hedef altı</Badge>}
                        {x.is_duplicate_review && <Badge tone="amber">benzer yorum</Badge>}
                        {!x.is_approved_by_publisher && <Badge tone="red">reddedildi</Badge>}
                        {reviewable && c.status === "active" && <ReviewButtons checkinId={x.id} approved={x.is_approved_by_publisher} />}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {(heat ?? []).length > 0 && <ReportPanel campaignId={c.id} initial={report} isFinal={["completed", "failed", "retest_granted"].includes(c.status)} />}

      {["completed", "failed"].includes(c.status) && !c.is_retest && !retest && <RetestForm campaignId={c.id} />}
      {retest && (
        <Card title="Tekrar test talebi">
          <div className="flex items-center gap-3 text-[13px]">
            <Badge tone={retest.status === "approved" ? "green" : retest.status === "rejected" ? "red" : "amber"}>
              {retest.status === "pending" ? "İnceleniyor" : retest.status === "approved" ? "Onaylandı" : "Reddedildi"}
            </Badge>
            {retest.admin_note && <span className="text-fg-2">{retest.admin_note}</span>}
          </div>
        </Card>
      )}
    </div>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return <div><div className="font-mono text-[11px] uppercase tracking-wider text-muted">{k}</div><div className="mt-1 text-[13px] text-fg">{v}</div></div>;
}

function Legend({ c, t }: { c: string; t: string }) {
  return <span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-[3px] ${c}`} />{t}</span>;
}
