"use client";
import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Alert, Button, Input } from "@/components/ui";
import { AuthShell } from "@/components/auth/auth-shell";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/panel";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setLoading(false);
    if (error) return setError(error.message === "Email not confirmed" ? "E-postanı henüz onaylamadın." : "E-posta veya şifre hatalı.");
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Input name="email" type="email" label="E-posta" placeholder="sen@ornek.com" required autoComplete="email" />
      <Input name="password" type="password" label="Şifre" required autoComplete="current-password" />
      {error && <Alert>{error}</Alert>}
      <Button disabled={loading} className="h-9 w-full">{loading ? "Giriş yapılıyor" : "Giriş yap"}</Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell title="Tekrar hoş geldin" subtitle="Paneline giriş yap"
      footer={<>Hesabın yok mu? <Link href="/kayit" className="text-fg hover:text-brand">Kayıt ol</Link></>}>
      <Suspense><LoginForm /></Suspense>
    </AuthShell>
  );
}
