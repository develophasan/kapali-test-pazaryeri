import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, Check, FileText, Fingerprint, LayoutGrid, ShieldCheck, Smartphone, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { money, type Currency } from "@/lib/format";
import { buttonClass } from "@/components/ui";

const FEATURES: Record<string, string[]> = {
  starter: ["12 asıl + 3 yedek tester", "15 günlük test", "Günlük ekran görüntüsü + yorum", "Otomatik Play Console raporu"],
  pro: ["12 asıl + 8 yedek tester", "16 günlük test", "3 mikro doğrulama sorusu", "Cihaz dağılımı raporu"],
  deep_qa: ["12 asıl + 13 yedek tester", "16 günlük test", "İlk 24 saat yalnızca 4–5★ tester", "Detaylı geri bildirim arşivi"],
};

// Deterministik demo ısı haritası (12 tester × 14 gün, bugün = 9. gün)
const DEMO_TODAY = 9;
function demoCell(r: number, d: number) {
  if (d > DEMO_TODAY) return "bg-surface-3 opacity-50";
  const h = (r * 31 + d * 17 + r * d) % 23;
  if (r === 7 && d >= 6) return d === 6 || d === 7 ? "bg-danger/20" : "bg-surface-3 opacity-50";
  if (h === 0) return "bg-warn/50";
  return h < 8 ? "bg-brand" : h < 16 ? "bg-brand/65" : "bg-brand/35";
}

export default async function Home({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  const { cur } = await searchParams;
  const country = (await headers()).get("x-vercel-ip-country") ?? "TR";
  const currency: Currency = cur === "USD" || cur === "TRY" ? cur : country === "TR" ? "TRY" : "USD";

  const supabase = await createClient();
  const { data: tiers } = await supabase.from("package_tiers").select("*").order("price_try");

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="glow pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 lg:grid-cols-[1fr_1.1fr] lg:pt-24">
          <div>
            <Link href="/#nasil" className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/80 py-1 pl-1 pr-3 text-[12px] text-fg-2 hover:border-brand/40">
              <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-[11px] text-brand">12 × 14</span>
              Google Play kapalı test şartı için
              <ArrowRight size={12} />
            </Link>
            <h1 className="mt-6 text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-fg sm:text-[52px]">
              Kapalı testin<br />
              <span className="text-muted">her gün,</span> gerçek<br />
              cihazlarda çalışsın.
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-fg-2">
              Doğrulanmış tester&apos;lar uygulamanı 14+ gün boyunca her gün açar, ekran görüntüsü ve yorum bırakır.
              Sen paneldeki ısı haritasından izlersin; sonunda üretim erişimi formu için gerçek veriden hazırlanmış raporu alırsın.
            </p>
            <div className="mt-8 flex flex-wrap gap-2.5">
              <Link href="/kayit?rol=publisher" className={buttonClass("primary") + " h-10 px-4 text-[14px]"}>Testi başlat<ArrowRight size={15} /></Link>
              <Link href="/kayit?rol=tester" className={buttonClass("secondary") + " h-10 px-4 text-[14px]"}>Tester olarak kazan</Link>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line">
              {[["12+", "aynı gün başlar"], ["3 dk", "günlük ön plan"], ["72 sa", "itiraz süresi"]].map(([v, k]) => (
                <div key={k} className="bg-surface px-3 py-3">
                  <dd className="font-mono text-lg text-fg">{v}</dd>
                  <dt className="text-[11px] text-muted">{k}</dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Ürün görünümü */}
          <div className="relative">
            <div className="absolute -inset-4 rounded-2xl bg-brand/5 blur-2xl" />
            <div className="relative overflow-hidden rounded-xl border border-line-strong bg-surface shadow-2xl shadow-black/50">
              <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-3 py-2">
                <span className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-line-strong" /><i className="h-2.5 w-2.5 rounded-full bg-line-strong" /><i className="h-2.5 w-2.5 rounded-full bg-line-strong" /></span>
                <span className="ml-2 font-mono text-[11px] text-muted">ilanlar / <span className="text-fg-2">Budgetly</span> / ısı haritası</span>
                <span className="ml-auto flex items-center gap-1.5 rounded border border-brand/30 bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] text-brand">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />aktif · gün {DEMO_TODAY}/14
                </span>
              </div>
              <div className="grid grid-cols-3 border-b border-line">
                {[["Aktif tester", "14", "hedef 12"], ["Toplam kullanım", "1.284 dk", "ort. 10,2 dk"], ["Check-in", "126", "2 reddedildi"]].map(([k, v, s], i) => (
                  <div key={k} className={`px-4 py-3 ${i ? "border-l border-line" : ""}`}>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted">{k}</div>
                    <div className={`mt-1 font-mono text-lg ${i === 0 ? "text-brand" : "text-fg"}`}>{v}</div>
                    <div className="text-[10px] text-muted">{s}</div>
                  </div>
                ))}
              </div>
              <div className="overflow-hidden p-4">
                <div className="mb-1.5 flex gap-[3px] pl-[72px]">
                  {Array.from({ length: 14 }, (_, d) => (
                    <span key={d} className={`w-[18px] text-center font-mono text-[9px] ${d + 1 === DEMO_TODAY ? "text-brand" : "text-muted"}`}>{d + 1}</span>
                  ))}
                </div>
                {Array.from({ length: 12 }, (_, r) => (
                  <div key={r} className="mb-[3px] flex items-center gap-[3px]">
                    <span className="w-[69px] truncate pr-1 font-mono text-[10px] text-muted">{["A*** Y.", "M*** K.", "E*** D.", "S*** A.", "B*** T.", "Z*** Ö.", "C*** E.", "H*** S.", "D*** Ç.", "F*** U.", "K*** B.", "N*** İ."][r]}</span>
                    {Array.from({ length: 14 }, (_, d) => <span key={d} className={`h-[18px] w-[18px] rounded-[3px] ${demoCell(r, d + 1)}`} />)}
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[10px] text-muted">
                <span>H*** S. 6. günde düştü → yedek tester devraldı</span>
                <span className="font-mono">rapor.pdf · gün 14</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* NASIL ÇALIŞIR */}
      <section id="nasil" className="scroll-mt-16 border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionHead k="Akış" t="İlandan rapora dört adım" d="Play Console tarafında yapman gereken tek şey e-posta listesini yapıştırmak." />
          <ol className="mt-12 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4">
            {[
              [LayoutGrid, "İlanı aç", "Paket adını, opt-in linkini ve doğrulama sorularını gir. Ödeme onaylanınca ilan tester'lara açılır."],
              [Users, "Listeyi ekle", "Tester Gmail listesini tek tıkla kopyala, Play Console'a ekle, testi başlat. Herkes aynı gün başlar."],
              [Smartphone, "Her gün test", "Tester'lar uygulamanı her gün en az 3 dk kullanır; süre Android'in kendi kullanım istatistiğinden ölçülür."],
              [FileText, "Raporu al", "Test sonunda istatistikler ve Play Console form cevaplarının taslağıyla PDF rapor hazır."],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof LayoutGrid;
              return (
                <li key={t as string} className="bg-surface p-6">
                  <div className="flex items-center justify-between">
                    <span className="grid h-8 w-8 place-items-center rounded-md border border-line-strong bg-surface-2 text-fg-2"><I size={15} /></span>
                    <span className="font-mono text-[11px] text-muted">0{i + 1}</span>
                  </div>
                  <div className="mt-5 font-medium text-fg">{t as string}</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-fg-2">{d as string}</p>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {[
              [Fingerprint, "Sahte etkileşime karşı", "Cihaz parmak izi, root ve sensör kontrolü, ekran görüntüsü pHash eşleştirme, benzer yorum tespiti."],
              [ShieldCheck, "Emanet ödeme", "Tester hakedişi test bitene kadar kilitli kalır; düşen tester'ın payı yedeğe geçer."],
              [Users, "Güven puanı", "Testi bırakan tester puan kaybeder; Deep QA ilanları önce 4–5★ tester'lara açılır."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof LayoutGrid;
              return (
                <div key={t as string} className="flex gap-3 rounded-lg border border-line p-4">
                  <I size={16} className="mt-0.5 shrink-0 text-brand" />
                  <div><div className="text-[13px] font-medium text-fg">{t as string}</div><p className="mt-1 text-[12px] leading-relaxed text-muted">{d as string}</p></div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FİYATLAR */}
      <section id="fiyatlar" className="scroll-mt-16 border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHead k="Paketler" t="Tek seferlik, test başına" d="Abonelik yok. Ödeme onaylanınca ilan yayına girer." />
            <div className="inline-flex overflow-hidden rounded-md border border-line-strong">
              {(["TRY", "USD"] as const).map((c) => (
                <Link key={c} href={`/?cur=${c}#fiyatlar`} scroll={false}
                  className={`h-8 px-3 font-mono text-[12px] leading-8 ${c === currency ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>{c}</Link>
              ))}
            </div>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {(tiers ?? []).map((t) => {
              const hot = t.tier === "pro";
              return (
                <div key={t.tier} className={`relative flex flex-col rounded-xl border p-6 ${hot ? "border-brand/50 bg-gradient-to-b from-brand/[0.07] to-surface" : "border-line bg-surface"}`}>
                  {hot && <span className="absolute -top-2.5 left-6 rounded border border-brand/40 bg-bg px-1.5 font-mono text-[10px] uppercase tracking-wider text-brand">En çok tercih edilen</span>}
                  <div className="font-mono text-[11px] uppercase tracking-wider text-muted">{t.display_name}</div>
                  <div className="mt-3 font-mono text-3xl tracking-tight text-fg">{money(currency === "TRY" ? t.price_try : t.price_usd, currency)}</div>
                  <div className="mt-1 text-[12px] text-muted">{t.total_testers} tester · {t.duration_days} gün</div>
                  <ul className="mt-6 flex-1 space-y-2.5 border-t border-line pt-5 text-[13px] text-fg-2">
                    {FEATURES[t.tier]?.map((f) => <li key={f} className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-brand" />{f}</li>)}
                  </ul>
                  <Link href="/kayit?rol=publisher" className={buttonClass(hot ? "primary" : "secondary") + " mt-6 w-full"}>Başla</Link>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-[12px] text-muted">
            Platform kaynaklı etkileşim eksikliğinde bir defaya mahsus ücretsiz tekrar test. Üretim erişimi kararı Google&apos;a aittir; onay garantisi verilmez.
          </p>
        </div>
      </section>

      {/* TESTER */}
      <section id="tester" className="scroll-mt-16">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:grid-cols-[1.2fr_1fr]">
          <div>
            <SectionHead k="Tester" t="Yeni uygulamaları ilk sen dene, kazan" d="Her gün birkaç dakika kullan, geri bildirim bırak. Güven puanın yükseldikçe %30'a varan bonus; 15 test tamamlayınca kendi uygulaman için ücretsiz Başlangıç paketi." />
            <div className="mt-8 flex flex-wrap gap-2.5">
              <Link href="/kayit?rol=tester" className={buttonClass("primary")}>Tester ol</Link>
              <Link href="/uygulama" className={buttonClass("secondary")}><Smartphone size={14} />Android uygulaması</Link>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface">
            {[["2★", "Yeni Tester", "0%"], ["3★", "Doğrulanmış Tester", "0%"], ["4★", "Güvenilir QA Uzmanı", "+15%"], ["5★", "Elit Tester", "+30%"]].map(([s, b, p], i) => (
              <div key={s} className={`flex items-center justify-between px-5 py-3.5 ${i ? "border-t border-line" : ""}`}>
                <span className="flex items-center gap-3"><span className="w-6 font-mono text-[12px] text-warn">{s}</span><span className="text-[13px] text-fg-2">{b}</span></span>
                <span className={`font-mono text-[13px] ${p === "0%" ? "text-muted" : "text-brand"}`}>{p} bonus</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionHead({ k, t, d }: { k: string; t: string; d: string }) {
  return (
    <div className="max-w-xl">
      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand">{k}</div>
      <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.02em] text-fg">{t}</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-fg-2">{d}</p>
    </div>
  );
}
