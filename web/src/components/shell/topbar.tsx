"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

const LABELS: Record<string, string> = {
  yayinci: "Yayıncı", yeni: "Yeni ilan", ilan: "İlan", tester: "Tester", admin: "Admin", uygulama: "Android uygulaması",
  uyeler: "Üyeler", ilanlar: "İlanlar", odemeler: "Ödemeler", checkinler: "Check-in'ler", islemler: "İşlem kuyruğu", etkinlik: "Etkinlik",
};

export function Topbar({ titles }: { titles: Record<string, string> }) {
  const parts = usePathname().split("/").filter(Boolean);
  const crumbs = parts
    .map((p, i) => ({ href: "/" + parts.slice(0, i + 1).join("/"), label: titles[p] ?? LABELS[p] ?? p }))
    .filter((c) => c.label !== "İlan");
  return (
    <div className="sticky top-0 z-30 flex h-12 items-center gap-1.5 border-b border-line bg-bg/80 pl-14 pr-4 backdrop-blur lg:pl-6">
      {crumbs.map((c, i) => (
        <span key={c.href} className="flex items-center gap-1.5 text-[13px]">
          {i > 0 && <ChevronRight size={13} className="text-line-strong" />}
          {i === crumbs.length - 1
            ? <span className="max-w-64 truncate text-fg">{c.label}</span>
            : <Link href={c.href} className="text-muted hover:text-fg">{c.label}</Link>}
        </span>
      ))}
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-md border border-line px-2 py-1 font-mono text-[11px] text-muted sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />eu-central-1
        </span>
      </div>
    </div>
  );
}
