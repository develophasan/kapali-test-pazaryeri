import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { Alert, Badge, Card, Empty, PageHeader, Stars, Stat, Table, Td, Th } from "@/components/ui";
import { ASSIGNMENT_STATUS, CAMPAIGN_STATUS, TIER_LABEL, dateTr, money } from "@/lib/format";
import { MemberControls, PayoutButtons } from "../../client";
import { ActivityList, flags, LEDGER_TYPE, PAYMENT_STATUS, PAYOUT_STATUS, ROLE, ago, dateTime, type Activity } from "../../shared";

export const dynamic = "force-dynamic";

export default async function MemberDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireProfile("admin");

  const { data: p } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();

  const [
    { data: rep }, { data: devices }, { data: assignments }, { data: campaigns }, { data: wallets },
    { data: ledger }, { data: payouts }, { data: payments }, { data: checkins }, { data: acts }, { data: notes },
  ] = await Promise.all([
    supabase.from("tester_reputation").select("*").eq("tester_id", id).maybeSingle(),
    supabase.from("tester_devices").select("*").eq("tester_id", id).order("created_at", { ascending: false }),
    supabase.from("campaign_assignments").select("*, test_campaigns!campaign_assignments_campaign_id_fkey(app_name, status, currency, required_days)")
      .eq("tester_id", id).order("joined_at", { ascending: false }),
    supabase.from("test_campaigns").select("id, app_name, package_tier, status, price_amount, currency, paid_with_credit, total_testers, created_at")
      .eq("publisher_id", id).order("created_at", { ascending: false }),
    supabase.from("wallets").select("*").eq("tester_id", id),
    supabase.from("wallet_transactions").select("*").eq("tester_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("payout_requests").select("*").eq("tester_id", id).order("created_at", { ascending: false }),
    supabase.from("payments").select("*, test_campaigns!payments_campaign_id_fkey(app_name)").eq("publisher_id", id).order("created_at", { ascending: false }),
    supabase.from("daily_checkins")
      .select("id, day_number, checkin_date, foreground_seconds, met_target, is_approved_by_publisher, is_duplicate_review, review_similarity, rejection_reason, risk_flags, campaign_assignments!inner(tester_id, campaign_id, test_campaigns!campaign_assignments_campaign_id_fkey(app_name))")
      .eq("campaign_assignments.tester_id", id).order("created_at", { ascending: false }).limit(60),
    supabase.rpc("admin_activity", { p_limit: 60, p_user: id }),
    supabase.from("admin_actions").select("id, action, details, created_at, admin_id").eq("target_id", id).order("created_at", { ascending: false }).limit(30),
  ]);

  const role = ROLE[p.role];
  const isTesterish = p.role !== "publisher" || (assignments?.length ?? 0) > 0;
  const isPublisherish = p.role !== "tester" || (campaigns?.length ?? 0) > 0;
  const paidSum = (cur: "TRY" | "USD") => (payments ?? []).filter((x) => x.status === "succeeded" && x.currency === cur).reduce((a, x) => a + Number(x.amount), 0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={<Link href="/admin/uyeler" className="hover:text-fg">← Üyeler</Link>}
        title={<span className="flex flex-wrap items-center gap-2">{p.full_name || p.email}<Badge tone={role.tone}>{role.label}</Badge>
          {p.suspended_at && <Badge tone="red">askıda</Badge>}</span>}
        description={<>{p.email} · kayıt {dateTr(p.created_at)} · <span className="font-mono text-[11px]">{p.id}</span></>} />

      {p.suspended_at && (
        <Alert tone="red">{dateTime(p.suspended_at)} tarihinde askıya alındı{p.suspended_reason ? `: ${p.suspended_reason}` : "."}</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Güven puanı" value={rep ? Number(rep.trust_score).toFixed(0) : "—"} sub={rep ? <><Stars value={rep.star_rating} /> {rep.badge_label}</> : "Tester kaydı yok"} />
            <Stat label="Testler" value={rep ? `${rep.total_tests_completed}/${rep.total_tests_joined}` : "—"} sub={rep ? `${rep.total_days_target_met}/${rep.total_days_logged} gün hedefte` : undefined} />
            <Stat label="İlan" value={campaigns?.length ?? 0} sub={`Kredi: ${p.credit_balance}`} />
            <Stat label="Ödediği" value={paidSum("TRY") ? money(paidSum("TRY"), "TRY") : paidSum("USD") ? money(paidSum("USD"), "USD") : "—"} sub={paidSum("TRY") && paidSum("USD") ? money(paidSum("USD"), "USD") : undefined} />
          </div>

          <Card title="Profil" padded={false}>
            <dl className="grid text-[13px] sm:grid-cols-2">
              <Row k="Ad soyad" v={p.full_name} />
              <Row k="E-posta" v={p.email} />
              <Row k="Play Store Gmail" v={p.play_store_gmail} />
              <Row k="Şirket" v={p.company_name} />
              <Row k="Ülke / para birimi" v={`${p.country_code ?? "—"} · ${p.preferred_currency}`} />
              <Row k="KVKK onayı" v={p.kvkk_consent_at ? dateTime(p.kvkk_consent_at) : "Yok"} />
              {rep && <Row k="Seri" v={`${rep.current_streak} gün (en uzun ${rep.longest_streak})`} />}
              {rep && <Row k="Ceza puanı" v={String(rep.penalty_points)} />}
              {rep && <Row k="Toplam süre" v={`${Math.round(Number(rep.total_minutes_spent))} dk`} />}
              {rep && <Row k="Yorumlar" v={`${rep.total_approved_reviews}/${rep.total_reviews} onaylı`} />}
            </dl>
          </Card>

          {isTesterish && (
            <Card title="Cihazlar" description="Android uygulamasının gönderdiği donanım bilgileri" padded={false}>
              {!devices?.length ? <div className="p-4"><Empty title="Kayıtlı cihaz yok" /></div> : (
                <Table>
                  <thead><tr><Th>Cihaz</Th><Th>Android</Th><Th>Kontroller</Th><Th>Son görülme</Th></tr></thead>
                  <tbody>
                    {devices.map((d) => (
                      <tr key={d.id}>
                        <Td><div className="text-fg">{d.brand} {d.model}</div><div className="font-mono text-[11px] text-muted">{d.screen_resolution} · {d.cpu_abi}</div></Td>
                        <Td className="font-mono text-[12px]">{d.android_version} (SDK {d.sdk_int})</Td>
                        <Td>
                          <span className="flex flex-wrap gap-1">
                            {d.is_verified_physical ? <Badge tone="green">fiziksel</Badge> : <Badge tone="red">doğrulanmadı</Badge>}
                            {d.is_rooted && <Badge tone="red">root</Badge>}
                            {!d.sensor_check_passed && <Badge tone="amber">sensör</Badge>}
                            {!d.is_active && <Badge>pasif</Badge>}
                            {flags(d.risk_flags).map((f) => <Badge key={f} tone="amber">{f}</Badge>)}
                          </span>
                        </Td>
                        <Td className="text-[12px] text-muted">{ago(d.last_seen_at)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          )}

          {isTesterish && (
            <Card title="Katıldığı testler" padded={false}>
              {!assignments?.length ? <div className="p-4"><Empty title="Henüz teste katılmadı" /></div> : (
                <Table>
                  <thead><tr><Th>İlan</Th><Th>Durum</Th><Th>Gün</Th><Th>Kaçırılan</Th><Th className="text-right">Ödül</Th><Th>Katılım</Th></tr></thead>
                  <tbody>
                    {assignments.map((a) => (
                      <tr key={a.id} className="hover:bg-surface-2">
                        <Td><Link href={`/yayinci/ilan/${a.campaign_id}`} className="text-fg hover:text-brand">{a.test_campaigns?.app_name}</Link>
                          {a.is_buffer && <span className="ml-1.5"><Badge>yedek</Badge></span>}</Td>
                        <Td><Badge tone={a.status === "completed" ? "green" : a.status === "dropped_out" ? "red" : a.status === "active" ? "blue" : "gray"}>{ASSIGNMENT_STATUS[a.status]}</Badge></Td>
                        <Td className="font-mono text-[12px] tabular-nums">{a.days_completed}/{a.test_campaigns?.required_days ?? "?"}</Td>
                        <Td className={`font-mono text-[12px] tabular-nums ${a.consecutive_missed_days ? "text-warn" : ""}`}>{a.consecutive_missed_days}</Td>
                        <Td className="text-right font-mono text-[12px] tabular-nums text-fg">
                          {a.test_campaigns?.currency ? money(a.reward_amount, a.test_campaigns.currency) : a.reward_amount}
                        </Td>
                        <Td className="text-[12px] text-muted">{dateTr(a.joined_at)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          )}

          {isTesterish && (
            <Card title="Check-in'ler" description="Son 60 kayıt" padded={false}>
              {!checkins?.length ? <div className="p-4"><Empty title="Check-in yok" /></div> : (
                <Table>
                  <thead><tr><Th>Tarih</Th><Th>İlan</Th><Th>Gün</Th><Th>Süre</Th><Th>Durum</Th></tr></thead>
                  <tbody>
                    {checkins.map((c) => (
                      <tr key={c.id}>
                        <Td className="text-[12px]">{dateTr(c.checkin_date)}</Td>
                        <Td><Link href={`/yayinci/ilan/${c.campaign_assignments.campaign_id}`} className="text-fg-2 hover:text-fg">{c.campaign_assignments.test_campaigns?.app_name}</Link></Td>
                        <Td className="font-mono text-[12px]">{c.day_number}</Td>
                        <Td className={`font-mono text-[12px] tabular-nums ${c.met_target ? "" : "text-warn"}`}>{(c.foreground_seconds / 60).toFixed(1)} dk</Td>
                        <Td>
                          <span className="flex flex-wrap gap-1">
                            {c.is_approved_by_publisher ? <Badge tone="green">onaylı</Badge> : <Badge tone="red">reddedildi</Badge>}
                            {!c.met_target && <Badge tone="amber">hedef altı</Badge>}
                            {c.is_duplicate_review && <Badge tone="amber">benzer yorum %{Math.round(Number(c.review_similarity ?? 0) * 100)}</Badge>}
                            {flags(c.risk_flags).map((f) => <Badge key={f} tone="amber">{f}</Badge>)}
                          </span>
                          {c.rejection_reason && <div className="mt-1 text-[11px] text-muted">{c.rejection_reason}</div>}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          )}

          {isPublisherish && (
            <Card title="Yayınladığı ilanlar" padded={false}>
              {!campaigns?.length ? <div className="p-4"><Empty title="İlan yok" /></div> : (
                <Table>
                  <thead><tr><Th>Uygulama</Th><Th>Paket</Th><Th>Durum</Th><Th className="text-right">Ücret</Th><Th>Oluşturma</Th></tr></thead>
                  <tbody>
                    {campaigns.map((c) => {
                      const st = CAMPAIGN_STATUS[c.status];
                      return (
                        <tr key={c.id} className="hover:bg-surface-2">
                          <Td><Link href={`/yayinci/ilan/${c.id}`} className="text-fg hover:text-brand">{c.app_name}</Link></Td>
                          <Td className="text-[12px]">{TIER_LABEL[c.package_tier]} · {c.total_testers} tester</Td>
                          <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
                          <Td className="text-right font-mono text-[12px] tabular-nums text-fg">{c.paid_with_credit ? "kredi" : money(c.price_amount, c.currency)}</Td>
                          <Td className="text-[12px] text-muted">{dateTr(c.created_at)}</Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </Card>
          )}

          {isPublisherish && !!payments?.length && (
            <Card title="Tahsilatlar" padded={false}>
              <Table>
                <thead><tr><Th>Tarih</Th><Th>İlan</Th><Th>Sağlayıcı / ref</Th><Th>Durum</Th><Th className="text-right">Tutar</Th></tr></thead>
                <tbody>
                  {payments.map((x) => (
                    <tr key={x.id}>
                      <Td className="text-[12px]">{dateTime(x.created_at)}</Td>
                      <Td className="text-fg-2">{x.test_campaigns?.app_name}</Td>
                      <Td className="font-mono text-[11px]">{x.provider} · {x.provider_ref}</Td>
                      <Td><Badge tone={PAYMENT_STATUS[x.status].tone}>{PAYMENT_STATUS[x.status].label}</Badge></Td>
                      <Td className="text-right font-mono text-[12px] tabular-nums text-fg">{money(x.amount, x.currency)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Yönet">
            <MemberControls userId={p.id} role={p.role} suspended={!!p.suspended_at} isSelf={p.id === user.id} />
          </Card>

          {isTesterish && (
            <Card title="Cüzdan" padded={false}>
              {!wallets?.length ? <div className="p-4 text-[13px] text-muted">Cüzdan hareketi yok.</div> : (
                <dl className="divide-y divide-line text-[13px]">
                  {wallets.map((w) => (
                    <div key={w.currency} className="grid grid-cols-2 gap-2 px-4 py-3">
                      <div><dt className="text-[11px] text-muted">Bekleyen {w.currency}</dt><dd className="font-mono tabular-nums text-fg">{money(w.pending, w.currency)}</dd></div>
                      <div><dt className="text-[11px] text-muted">Çekilebilir {w.currency}</dt><dd className="font-mono tabular-nums text-brand">{money(w.available, w.currency)}</dd></div>
                    </div>
                  ))}
                </dl>
              )}
            </Card>
          )}

          {isTesterish && !!payouts?.length && (
            <Card title="Çekim talepleri" padded={false}>
              <ul className="divide-y divide-line text-[13px]">
                {payouts.map((x) => (
                  <li key={x.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono tabular-nums text-fg">{money(x.amount, x.currency)}</span>
                      <Badge tone={PAYOUT_STATUS[x.status].tone}>{PAYOUT_STATUS[x.status].label}</Badge>
                    </div>
                    <div className="font-mono text-[11px] text-muted">{x.account_holder} · {x.iban_or_account}</div>
                    <div className="text-[11px] text-muted">{dateTime(x.created_at)}{x.processed_at ? ` → ${dateTime(x.processed_at)}` : ""}{x.rejection_reason ? ` · ${x.rejection_reason}` : ""}</div>
                    {x.status === "pending" && <PayoutButtons payoutId={x.id} />}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {isTesterish && !!ledger?.length && (
            <Card title="Cüzdan defteri" description="Son 50 hareket" padded={false}>
              <ul className="divide-y divide-line text-[12px]">
                {ledger.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 px-4 py-2">
                    <div className="min-w-0">
                      <div className="text-fg-2">{LEDGER_TYPE[t.entry_type] ?? t.entry_type} <span className="text-muted">· {t.bucket === "pending" ? "bekleyen" : "çekilebilir"}</span></div>
                      <div className="truncate text-[11px] text-muted">{dateTime(t.created_at)}{t.note ? ` · ${t.note}` : ""}</div>
                    </div>
                    <span className={`shrink-0 font-mono tabular-nums ${Number(t.amount) < 0 ? "text-danger" : "text-brand"}`}>
                      {Number(t.amount) > 0 ? "+" : ""}{money(t.amount, t.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {!!notes?.length && (
            <Card title="Admin kayıtları" description="Bu üyeye yapılan işlemler ve notlar" padded={false}>
              <ul className="divide-y divide-line text-[12px]">
                {notes.map((n) => {
                  const d = (n.details ?? {}) as Record<string, string>;
                  return (
                    <li key={n.id} className="px-4 py-2.5">
                      <div className="flex justify-between gap-2"><span className="text-fg">{n.action}</span><span className="text-[11px] text-muted">{ago(n.created_at)}</span></div>
                      {(d.note || d.reason || d.to) && <div className="mt-0.5 text-fg-2">{d.note ?? d.reason ?? `${d.from} → ${d.to}`}</div>}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <Card title="Zaman çizelgesi" description="Bu üyenin platformdaki tüm adımları" padded={false}>
        {acts?.length ? <ActivityList items={acts as Activity[]} showActor={false} /> : <div className="p-4"><Empty title="Etkinlik yok" /></div>}
      </Card>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-3 border-b border-line px-4 py-2.5 sm:odd:border-r">
      <dt className="text-muted">{k}</dt>
      <dd className="truncate text-right text-fg">{v || "—"}</dd>
    </div>
  );
}
