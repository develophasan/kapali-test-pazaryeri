"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { errorMessage } from "@/lib/errors";
import { money, type Currency } from "@/lib/format";
import { Check } from "lucide-react";
import { Alert, Button, Card, Input, Textarea } from "@/components/ui";

type Tier = Database["public"]["Tables"]["package_tiers"]["Row"];
const PKG = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const OPT_IN = /^https:\/\/play\.google\.com\//;

export function CampaignWizard({ tiers, credits, defaultCurrency }: { tiers: Tier[]; credits: number; defaultCurrency: Currency }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    app_name: "",
    package_name: "",
    opt_in_web_url: "",
    opt_in_android_url: "",
    description: "",
    testing_instructions: "",
    questions: ["", "", ""],
    tier: "starter" as Tier["tier"],
    currency: defaultCurrency,
    use_credit: false,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  function validate(s: number): string | null {
    if (s === 1) {
      if (f.app_name.trim().length < 2) return "Uygulama adını gir.";
      if (!PKG.test(f.package_name)) return "Paket adı geçersiz (ör. com.firma.uygulama).";
      if (!OPT_IN.test(f.opt_in_web_url)) return "Web opt-in linki https://play.google.com/ ile başlamalı.";
      if (f.opt_in_android_url && !OPT_IN.test(f.opt_in_android_url)) return "Android opt-in linki https://play.google.com/ ile başlamalı.";
    }
    return null;
  }

  function next() {
    const v = validate(step);
    setError(v);
    if (!v) setStep(step + 1);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    const { data, error } = await createClient().rpc("create_campaign", {
      p_app_name: f.app_name.trim(),
      p_package_name: f.package_name.trim(),
      p_tier: f.tier,
      p_opt_in_web_url: f.opt_in_web_url.trim(),
      p_opt_in_android_url: f.opt_in_android_url.trim() || undefined,
      p_description: f.description.trim() || undefined,
      p_testing_instructions: f.testing_instructions.trim() || undefined,
      p_micro_questions: f.questions.map((q) => q.trim()).filter(Boolean),
      p_currency: f.currency,
      p_use_credit: f.use_credit && f.tier === "starter",
    });
    setSaving(false);
    if (error) return setError(errorMessage(error));
    router.push(`/yayinci/ilan/${data.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-3 overflow-hidden rounded-lg border border-line bg-surface">
        {["Uygulama", "Doğrulama", "Paket"].map((t, i) => {
          const n = i + 1, done = step > n, cur = step === n;
          return (
            <li key={t} className={clsx("flex items-center gap-2.5 px-4 py-3 text-[13px]", i > 0 && "border-l border-line", cur ? "text-fg" : "text-muted")}>
              <span className={clsx("grid h-5 w-5 place-items-center rounded-full font-mono text-[11px]",
                done ? "bg-brand text-brand-fg" : cur ? "border border-brand text-brand" : "border border-line-strong")}>
                {done ? <Check size={12} /> : n}
              </span>
              {t}
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <Card>
          <div className="space-y-4">
            <Input label="Uygulama adı" value={f.app_name} onChange={(e) => set("app_name", e.target.value)} maxLength={80} />
            <Input label="Paket adı" placeholder="com.firma.uygulama" value={f.package_name} onChange={(e) => set("package_name", e.target.value)} />
            <Input
              label="Opt-in linki (web)"
              placeholder="https://play.google.com/apps/testing/com.firma.uygulama"
              hint="Play Console → Kapalı test → Testçiler sekmesindeki 'Web'de katıl' linki"
              value={f.opt_in_web_url}
              onChange={(e) => set("opt_in_web_url", e.target.value)}
            />
            <Input
              label="Opt-in linki (Android, isteğe bağlı)"
              placeholder="https://play.google.com/store/apps/details?id=…"
              value={f.opt_in_android_url}
              onChange={(e) => set("opt_in_android_url", e.target.value)}
            />
            <Textarea label="Kısa açıklama" rows={2} maxLength={2000} value={f.description} onChange={(e) => set("description", e.target.value)} />
            <Textarea
              label="Test talimatı"
              rows={3}
              maxLength={2000}
              hint="Tester'ların her gün neyi denemesini istersin? (ör. kayıt ol, bir sipariş oluştur, ayarları değiştir)"
              value={f.testing_instructions}
              onChange={(e) => set("testing_instructions", e.target.value)}
            />
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <p className="mb-4 text-[13px] text-fg-2">
            Tester&apos;ın uygulamayı gerçekten açtığını gösteren, yalnızca uygulama içinden cevaplanabilecek sorular yaz
            (ör. &quot;Ana ekrandaki butonun rengi ne?&quot;). Tester her gün birine cevap verir. İsteğe bağlı, en fazla 3 soru.
          </p>
          <div className="space-y-3">
            {f.questions.map((q, i) => (
              <Input
                key={i}
                label={`Soru ${i + 1}`}
                value={q}
                maxLength={200}
                onChange={(e) => set("questions", f.questions.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ))}
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <div className="mb-4 inline-flex overflow-hidden rounded-md border border-line-strong">
            {(["TRY", "USD"] as const).map((c) => (
              <button key={c} type="button" onClick={() => set("currency", c)}
                className={clsx("h-7 px-3 font-mono text-xs", f.currency === c ? "bg-surface-3 text-fg" : "text-muted hover:text-fg")}>
                {c}
              </button>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {tiers.map((t) => (
              <button key={t.tier} type="button" onClick={() => set("tier", t.tier)}
                className={clsx("rounded-lg border p-4 text-left transition", f.tier === t.tier ? "border-brand/70 bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong")}>
                <div className="text-[13px] font-medium text-fg">{t.display_name}</div>
                <div className="mt-2 font-mono text-xl text-fg">{money(f.currency === "TRY" ? t.price_try : t.price_usd, f.currency)}</div>
                <div className="mt-1 text-[11px] text-muted">{t.total_testers} tester ({t.required_testers} asıl + {t.total_testers - t.required_testers} yedek) · {t.duration_days} gün</div>
              </button>
            ))}
          </div>
          {credits > 0 && f.tier === "starter" && (
            <label className="mt-4 flex items-center gap-2 text-[13px] text-fg-2">
              <input type="checkbox" checked={f.use_credit} onChange={(e) => set("use_credit", e.target.checked)} />
              Ücretsiz ilan kredimi kullan ({credits} kredi)
            </label>
          )}
          <p className="mt-4 text-xs text-muted">
            Ödeme sonrası ilan tester&apos;lara açılır. Tüm tester&apos;lar (yedekler dahil) aynı gün başlar; böylece biri ayrılsa da
            14 günü tamamlayan 12 kişi kalır.
          </p>
        </Card>
      )}

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-between">
        <Button variant="secondary" disabled={step === 1} onClick={() => setStep(step - 1)}>Geri</Button>
        {step < 3 ? <Button onClick={next}>Devam</Button> : <Button disabled={saving} onClick={submit}>{saving ? "Oluşturuluyor…" : "İlanı oluştur"}</Button>}
      </div>
    </div>
  );
}
