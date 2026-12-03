"use client";
import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Check, LayoutGrid, MailCheck, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Alert, Button, Input, Select } from "@/components/ui";
import { AuthShell } from "@/components/auth/auth-shell";

function SignupForm({ onDone }: { onDone: () => void }) {
  const initial = useSearchParams().get("rol") === "publisher" ? "publisher" : "tester";
  const [role, setRole] = useState<"publisher" | "tester">(initial);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!f.get("kvkk")) return setError("Devam etmek için KVKK aydınlatma metnini onaylamalısın.");
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signUp({
      email: String(f.get("email")),
      password: String(f.get("password")),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { role, full_name: String(f.get("full_name")).trim(), country_code: String(f.get("country")) },
      },
    });
    setLoading(false);
    if (error) return setError(error.message.includes("registered") ? "Bu e-posta zaten kayıtlı." : error.message);
    onDone();
  }

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-2">
        {([
          ["publisher", "Yayıncı", "Uygulamamı test ettireceğim", LayoutGrid],
          ["tester", "Tester", "Test edip kazanacağım", Smartphone],
        ] as const).map(([value, title, desc, Icon]) => (
          <button key={value} type="button" onClick={() => setRole(value)}
            className={clsx("relative rounded-lg border p-3 text-left transition-colors",
              role === value ? "border-brand/60 bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong")}>
            <Icon size={15} className={role === value ? "text-brand" : "text-muted"} />
            <div className="mt-2 text-[13px] font-medium text-fg">{title}</div>
            <div className="text-[11px] text-muted">{desc}</div>
            {role === value && <Check size={13} className="absolute right-2.5 top-2.5 text-brand" />}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input name="full_name" label="Ad soyad" required minLength={3} autoComplete="name" hint={role === "tester" ? "Yayıncılara maskeli gösterilir (A*** Y.)" : undefined} />
        <Input name="email" type="email" label="E-posta" required autoComplete="email" />
        <Input name="password" type="password" label="Şifre" required minLength={8} hint="En az 8 karakter" autoComplete="new-password" />
        <Select name="country" label="Ülke" defaultValue="TR">
          <option value="TR">Türkiye · TRY</option>
          <option value="US">Diğer ülkeler · USD</option>
        </Select>
        <label className="flex items-start gap-2.5 text-[12px] leading-relaxed text-fg-2">
          <input type="checkbox" name="kvkk" className="mt-0.5 accent-[#3fd19a]" />
          <span>
            <Link href="/kvkk" target="_blank" className="text-fg underline decoration-line-strong underline-offset-2 hover:text-brand">KVKK aydınlatma metnini</Link> okudum;
            {role === "tester" ? " cihaz ve uygulama kullanım verilerimin test doğrulaması için işlenmesine" : " verilerimin işlenmesine"} açık rıza veriyorum.
          </span>
        </label>
        {error && <Alert>{error}</Alert>}
        <Button disabled={loading} className="h-9 w-full">{loading ? "Hesap oluşturuluyor" : "Hesap oluştur"}</Button>
      </form>
    </>
  );
}

export default function SignupPage() {
  const [done, setDone] = useState(false);
  if (done)
    return (
      <AuthShell title="E-postanı kontrol et" subtitle="Onay linkine tıkladığında paneline yönlendirileceksin">
        <div className="flex items-center gap-3 text-[13px] text-fg-2"><MailCheck size={18} className="text-brand" />Onay e-postası gönderildi. Gelen kutunda yoksa spam klasörüne bak.</div>
      </AuthShell>
    );
  return (
    <AuthShell title="Hesap oluştur" subtitle="Ücretsiz · kart bilgisi gerekmez"
      footer={<>Zaten hesabın var mı? <Link href="/giris" className="text-fg hover:text-brand">Giriş yap</Link></>}>
      <Suspense><SignupForm onDone={() => setDone(true)} /></Suspense>
    </AuthShell>
  );
}
