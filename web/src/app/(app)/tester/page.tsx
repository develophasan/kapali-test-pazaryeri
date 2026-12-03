import Link from "next/link";
import { ArrowUpRight, Check, Smartphone } from "lucide-react";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Progress, Stars, Stat, Table, Td, Th, buttonClass } from "@/components/ui";
import { ASSIGNMENT_STATUS, NEXT_STAR_AT, TIER_LABEL, dateTr, money } from "@/lib/format";
import { GmailForm, JoinButton, LeaveButton, PayoutForm } from "./client";

export const metadata = { title: "Testlerim" };

export default async function TesterHome() {
  const { supabase, profile } = await requireProfile(["tester", "publisher"]);

  const [{ data: rep }, { data: wallets }, { data: devices }, { data: assignments }, { data: open }, { data: ledger }, { data: payouts }] =
    await Promise.all([
      supabase.from("tester_reputation").select("*").eq("tester_id", profile.id).single(),
      supabase.from("wallets").select("*").eq("tester_id", profile.id),
      supabase.from("tester_devices").select("*").eq("tester_id", profile.id).eq("is_active", true),
      supabase.from("campaign_assignments")
        .select("id, campaign_id, status, days_completed, reward_amount, is_buffer, last_active_date, test_campaigns(app_name, package_name, status, duration_days, required_days, start_date, end_date, currency, opt_in_web_url, testing_instructions)")
        .eq("tester_id", profile.id).order("joined_at", { ascending: false }),
      supabase.rpc("list_open_campaigns"),
      supabase.from("wallet_transactions").select("*").eq("tester_id", profile.id).order("created_at", { ascending: false }).limit(15),
      supabase.from("payout_requests").select("*").eq("tester_id", profile.id).order("created_at", { ascending: false }).limit(5),
    ]);

  const score = Number(rep?.trust_score ?? 50);
  const star = rep?.star_rating ?? 2;
  const nextAt = NEXT_STAR_AT[star];
  const joinedCampaigns = new Set((assignments ?? []).map((a) => a.campaign_id));
  const openList = (open ?? []).filter((o) => !joinedCampaigns.has(o.id));
  const device = devices?.[0];
  const cur = profile.preferred_currency;
  const w = (wallets ?? []).find((x) => x.currency === cur) ?? { pending: 0, available: 0 };
  const otherW = (wallets ?? []).find((x) => x.currency !== cur && (Number(x.pending) > 0 || Number(x.available) > 0));
  const current = (assignments ?? []).filter((a) => ["enrolled", "active"].includes(a.status));
  const past = (assignments ?? []).filter((a) => !["enrolled", "active"].includes(a.status));
  const ready = !!profile.play_store_gmail && !!device;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tester"
        title="Testlerim"
        description="Günlük check-in Android uygulamasından yapılır. 2 gün üst üste kaçırırsan testten düşersin."
        actions={<Link href="/uygulama" className={buttonClass("secondary")}><Smartphone size={14} />Android uygulaması</Link>}
      />

      {!ready && (
        <Card title="Kurulum" description="Testlere katılmadan önce iki adım">
          <ol className="grid gap-4 md:grid-cols-2">
            <Step n={1} done={!!profile.play_store_gmail} title="Play Store Gmail adresin" desc="Yayıncı bu adresi Play Console'a ekler.">
              {!profile.play_store_gmail && <GmailForm />}
            </Step>
            <Step n={2} done={!!device} title="Cihazını doğrula" desc="Uygulamayı kur, giriş yap; cihaz otomatik kaydedilir.">
              {!device && <Link href="/uygulama" className={buttonClass("secondary", "sm")}>APK&apos;yı indir<ArrowUpRight size={13} /></Link>}
            </Step>
          </ol>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Çekilebilir" value={money(w.available, cur)} accent sub={otherW ? `+ ${money(otherW.available, otherW.currency)}` : "Minimum çekim sonrası 3 iş günü"} />
        <Stat label="Kilitli" value={money(w.pending, cur)} sub="Test tamamlanınca açılır" />
        <div className="rounded-lg border border-line bg-surface p-4 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">Güven puanı</span>
            <Stars value={star} />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-2xl tabular-nums text-fg">{score.toFixed(1)}</span>
            <Badge tone={star >= 4 ? "green" : star === 1 ? "red" : "blue"}>{rep?.badge_label ?? "Yeni"}</Badge>
            <span className="ml-auto font-mono text-[11px] text-muted">seri {rep?.current_streak ?? 0}g</span>
          </div>
          <div className="mt-3"><Progress value={score} tone={star >= 3 ? "brand" : "warn"} /></div>
          <div className="mt-2 text-[11px] text-muted">
            {nextAt ? `${star + 1}★ için ${(nextAt - score).toFixed(1)} puan daha` : "En üst seviyedesin"}
            {star >= 4 && <span className="text-brand"> · %{star === 5 ? 30 : 15} bonus hakediş</span>}
          </div>
        </div>
      </div>

      <Card title="Aktif testler" description={`${current.length} test`} padded={false}>
        {current.length === 0 ? (
          <div className="p-4"><Empty title="Aktif testin yok">Aşağıdaki açık ilanlardan birine katılarak başla.</Empty></div>
        ) : (
          <Table>
            <thead><tr><Th>Uygulama</Th><Th>İlerleme</Th><Th className="text-right">Biriken</Th><Th>Durum</Th><Th /></tr></thead>
            <tbody>
              {current.map((a) => {
                const c = a.test_campaigns!;
                const live = c.status === "active";
                return (
                  <tr key={a.id} className="hover:bg-surface-2">
                    <Td>
                      <div className="text-fg">{c.app_name}{a.is_buffer && <span className="ml-2 font-mono text-[10px] uppercase text-muted">yedek</span>}</div>
                      <div className="font-mono text-[11px] text-muted">{c.package_name}</div>
                    </Td>
                    <Td className="min-w-48">
                      {live ? (
                        <div className="space-y-1.5">
                          <div className="flex justify-between font-mono text-[11px] text-muted"><span>{a.days_completed}/{c.required_days} gün</span><span>{dateTr(c.end_date)}</span></div>
                          <Progress value={(a.days_completed / c.required_days) * 100} />
                        </div>
                      ) : <span className="text-[12px] text-muted">Yayıncının başlatması bekleniyor</span>}
                    </Td>
                    <Td className="text-right font-mono tabular-nums text-fg">{money(a.reward_amount, c.currency)}</Td>
                    <Td><Badge tone={a.status === "active" ? "green" : "gray"}>{ASSIGNMENT_STATUS[a.status]}</Badge></Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-3">
                        {live && c.opt_in_web_url && (
                          <a href={c.opt_in_web_url} target="_blank" className="inline-flex items-center gap-1 text-[12px] text-brand hover:underline">Opt-in<ArrowUpRight size={12} /></a>
                        )}
                        <LeaveButton assignmentId={a.id} started={live} />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-medium text-fg">Açık ilanlar</h2>
          <span className="font-mono text-[11px] text-muted">{openList.length} ilan</span>
        </div>
        {openList.length === 0 ? (
          <Empty title="Şu an açık ilan yok">Yeni ilanlar yayınlandığında burada görünür; Deep QA ilanlarında 4★+ tester&apos;lara öncelik verilir.</Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {openList.map((o) => (
              <article key={o.id} className="group flex flex-col rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-fg">{o.app_name}</div>
                    <div className="font-mono text-[11px] text-muted">{o.total_testers} tester · aynı gün başlar</div>
                  </div>
                  <Badge tone={o.package_tier === "deep_qa" ? "violet" : o.package_tier === "pro" ? "blue" : "gray"}>{TIER_LABEL[o.package_tier]}</Badge>
                </div>
                {o.description && <p className="mt-2 line-clamp-2 text-[13px] text-fg-2">{o.description}</p>}
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                  <Fact k="Süre" v={`${o.duration_days}g`} />
                  <Fact k="Günlük" v={`${Math.round(o.daily_min_seconds / 60)}dk`} />
                  <Fact k="Kalan" v={`${o.slots_left}`} />
                </dl>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-lg tabular-nums text-brand">{money(Number(o.reward_per_day) * o.duration_days, o.currency)}</div>
                    <div className="text-[11px] text-muted">+ yıldız bonusu</div>
                  </div>
                  <JoinButton campaignId={o.id} deviceId={device?.id}
                    disabledReason={!profile.play_store_gmail ? "Önce Gmail ekle" : !device ? "Önce cihaz" : score < 40 ? "Puan yetersiz" : null} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div id="cuzdan" className="grid scroll-mt-20 gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card title="Para çek" description={cur === "TRY" ? "IBAN'a havale" : "Banka / PayPal"}>
          <PayoutForm currency={cur} available={Number(w.available)} />
          {(payouts ?? []).length > 0 && (
            <ul className="mt-5 divide-y divide-line border-t border-line">
              {(payouts ?? []).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-[13px]">
                  <span className="font-mono tabular-nums text-fg">{money(p.amount, p.currency)}</span>
                  <span className="text-[11px] text-muted">{dateTr(p.created_at)}</span>
                  <Badge tone={p.status === "paid" ? "green" : p.status === "rejected" ? "red" : "amber"}>
                    {p.status === "paid" ? "Ödendi" : p.status === "rejected" ? "Reddedildi" : "Bekliyor"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Cüzdan hareketleri" description="Son 15 kayıt" padded={false}>
          {(ledger ?? []).length === 0 ? <div className="p-4"><Empty title="Henüz hareket yok" /></div> : (
            <Table>
              <thead><tr><Th>Açıklama</Th><Th>Bakiye</Th><Th>Tarih</Th><Th className="text-right">Tutar</Th></tr></thead>
              <tbody>
                {(ledger ?? []).map((l) => (
                  <tr key={l.id} className="hover:bg-surface-2">
                    <Td className="text-fg-2">{l.note ?? l.entry_type}</Td>
                    <Td><span className="font-mono text-[11px] uppercase text-muted">{l.bucket === "pending" ? "kilitli" : "çekilebilir"}</span></Td>
                    <Td className="text-[12px] text-muted">{dateTr(l.created_at)}</Td>
                    <Td className={`text-right font-mono tabular-nums ${Number(l.amount) < 0 ? "text-danger" : "text-brand"}`}>
                      {Number(l.amount) > 0 ? "+" : ""}{money(l.amount, l.currency)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>

      {past.length > 0 && (
        <Card title="Geçmiş testler" padded={false}
          action={profile.credit_balance > 0 ? <Link href="/yayinci/yeni" className={buttonClass("primary", "sm")}>{profile.credit_balance} ücretsiz ilan kredisi kullan</Link> : undefined}>
          <Table>
            <tbody>
              {past.map((a) => (
                <tr key={a.id} className="hover:bg-surface-2">
                  <Td className="text-fg">{a.test_campaigns?.app_name}</Td>
                  <Td className="font-mono text-[12px] text-muted">{a.days_completed} gün</Td>
                  <Td className="text-right"><Badge tone={a.status === "completed" ? "green" : a.status === "dropped_out" ? "red" : "gray"}>{ASSIGNMENT_STATUS[a.status]}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function Step({ n, done, title, desc, children }: { n: number; done: boolean; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-md border border-line bg-surface-2 p-4">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border font-mono text-[11px] ${done ? "border-brand/40 bg-brand-soft text-brand" : "border-line-strong text-fg-2"}`}>
        {done ? <Check size={12} /> : n}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div><div className={done ? "text-muted line-through" : "text-fg"}>{title}</div><div className="text-[12px] text-muted">{desc}</div></div>
        {children}
      </div>
    </li>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return <div><dt className="font-mono text-[10px] uppercase tracking-wider text-muted">{k}</dt><dd className="font-mono text-[13px] text-fg">{v}</dd></div>;
}
