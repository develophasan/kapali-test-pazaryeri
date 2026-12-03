"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const TABS = [
  { href: "/admin", label: "Genel bakış" },
  { href: "/admin/islemler", label: "İşlem kuyruğu", queue: true },
  { href: "/admin/uyeler", label: "Üyeler" },
  { href: "/admin/ilanlar", label: "İlanlar" },
  { href: "/admin/odemeler", label: "Ödemeler" },
  { href: "/admin/checkinler", label: "Check-in'ler" },
  { href: "/admin/etkinlik", label: "Etkinlik" },
];

export function AdminNav({ queue }: { queue: number }) {
  const path = usePathname();
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={clsx(
            "relative flex h-9 shrink-0 items-center gap-1.5 px-3 text-[13px] transition",
            active ? "text-fg after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand" : "text-muted hover:text-fg",
          )}>
            {t.label}
            {t.queue && queue > 0 && (
              <span className="grid h-4 min-w-4 place-items-center rounded-full bg-warn px-1 font-mono text-[10px] font-semibold text-black">{queue}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
