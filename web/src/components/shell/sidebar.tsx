"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  LayoutDashboard, PlusSquare, FlaskConical, Smartphone, ShieldCheck, Wallet, FileText, LogOut, Menu, X,
  Users, Megaphone, Banknote, CalendarCheck, Activity, Inbox,
} from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/logo";

export type NavCampaign = { id: string; app_name: string; status: string };
type Role = "publisher" | "tester" | "admin";

const DOT: Record<string, string> = {
  active: "bg-brand", recruiting: "bg-info", pending_payment: "bg-warn", completed: "bg-brand/50",
  failed: "bg-danger", retest_granted: "bg-violet", draft: "bg-muted", cancelled: "bg-muted",
};

export function Sidebar({ role, email, name, campaigns, signOut }: {
  role: Role; email: string; name: string | null; campaigns: NavCampaign[]; signOut: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isPub = role === "publisher" || role === "admin";

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center justify-between border-b border-line px-4">
        <Logo href="/panel" />
        <button className="text-muted lg:hidden" onClick={() => setOpen(false)} aria-label="Menüyü kapat"><X size={16} /></button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
        {isPub && (
          <Section title="Yayıncı">
            <Item href="/yayinci" icon={LayoutDashboard} active={path === "/yayinci"}>Genel bakış</Item>
            <Item href="/yayinci/yeni" icon={PlusSquare} active={path === "/yayinci/yeni"}>Yeni ilan</Item>
          </Section>
        )}
        {isPub && campaigns.length > 0 && (
          <Section title="İlanlar">
            {campaigns.map((c) => (
              <Link key={c.id} href={`/yayinci/ilan/${c.id}`}
                className={clsx("group flex h-7 items-center gap-2.5 rounded-md px-2 text-[13px] transition",
                  path === `/yayinci/ilan/${c.id}` ? "bg-surface-3 text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg")}>
                <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", DOT[c.status] ?? "bg-muted")} />
                <span className="truncate">{c.app_name}</span>
              </Link>
            ))}
          </Section>
        )}
        <Section title="Tester">
          <Item href="/tester" icon={FlaskConical} active={path === "/tester"}>Testlerim</Item>
          <Item href="/tester#cuzdan" icon={Wallet} active={false}>Cüzdan</Item>
          <Item href="/uygulama" icon={Smartphone} active={path === "/uygulama"}>Android uygulaması</Item>
        </Section>
        {role === "admin" && (
          <Section title="Yönetim">
            <Item href="/admin" icon={ShieldCheck} active={path === "/admin"}>Genel bakış</Item>
            <Item href="/admin/islemler" icon={Inbox} active={path.startsWith("/admin/islemler")}>İşlem kuyruğu</Item>
            <Item href="/admin/uyeler" icon={Users} active={path.startsWith("/admin/uyeler")}>Üyeler</Item>
            <Item href="/admin/ilanlar" icon={Megaphone} active={path.startsWith("/admin/ilanlar")}>Tüm ilanlar</Item>
            <Item href="/admin/odemeler" icon={Banknote} active={path.startsWith("/admin/odemeler")}>Ödemeler</Item>
            <Item href="/admin/checkinler" icon={CalendarCheck} active={path.startsWith("/admin/checkinler")}>{"Check-in'ler"}</Item>
            <Item href="/admin/etkinlik" icon={Activity} active={path.startsWith("/admin/etkinlik")}>Etkinlik</Item>
          </Section>
        )}
        <Section title="Kaynaklar">
          <Item href="/kvkk" icon={FileText} active={false}>KVKK</Item>
        </Section>
      </nav>

      <div className="border-t border-line p-2">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-3 font-mono text-[11px] text-fg-2">
            {(name ?? email).slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] text-fg">{name ?? email}</div>
            <div className="truncate font-mono text-[10px] uppercase tracking-wider text-muted">{role === "admin" ? "admin" : role === "publisher" ? "yayıncı" : "tester"}</div>
          </div>
          <form action={signOut}>
            <button className="rounded p-1.5 text-muted hover:bg-surface-3 hover:text-fg" title="Çıkış yap"><LogOut size={14} /></button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button onClick={() => setOpen(true)} className="fixed left-3 top-2.5 z-40 rounded-md border border-line bg-surface p-1.5 text-fg-2 lg:hidden" aria-label="Menü">
        <Menu size={16} />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={clsx(
        "fixed inset-y-0 left-0 z-50 w-60 border-r border-line bg-surface transition-transform lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        {content}
      </aside>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 px-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{title}</div>
      <div className="space-y-px">{children}</div>
    </div>
  );
}

function Item({ href, icon: Icon, active, children }: { href: string; icon: React.ComponentType<{ size?: number; className?: string }>; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={clsx(
      "flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition",
      active ? "bg-surface-3 text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
    )}>
      <Icon size={15} className={active ? "text-brand" : "text-muted"} />
      {children}
    </Link>
  );
}
