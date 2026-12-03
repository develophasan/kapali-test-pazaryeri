import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-8">
            <Logo />
            <nav className="hidden items-center gap-6 text-[13px] text-fg-2 md:flex">
              <Link href="/#nasil" className="hover:text-fg">Nasıl çalışır</Link>
              <Link href="/#fiyatlar" className="hover:text-fg">Fiyatlar</Link>
              <Link href="/#tester" className="hover:text-fg">Tester ol</Link>
              <Link href="/uygulama" className="hover:text-fg">Android</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <Link href="/panel" className={buttonClass("primary")}>Panele git</Link>
            ) : (
              <>
                <Link href="/giris" className={buttonClass("ghost")}>Giriş</Link>
                <Link href="/kayit" className={buttonClass("primary")}>Ücretsiz başla</Link>
              </>
            )}
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-xs text-muted">
          <div className="flex items-center gap-2"><Logo /><span className="ml-2">Google Play kapalı test altyapısı</span></div>
          <div className="flex gap-5">
            <Link href="/kvkk" className="hover:text-fg">KVKK</Link>
            <Link href="/uygulama" className="hover:text-fg">Android uygulaması</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
