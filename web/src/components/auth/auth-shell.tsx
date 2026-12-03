import Link from "next/link";
import { LogoMark } from "@/components/logo";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="relative min-h-[calc(100vh-56px)] overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div className="glow pointer-events-none absolute inset-0" />
      <div className="relative mx-auto flex max-w-[420px] flex-col px-5 pb-16 pt-14">
        <Link href="/" className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line-strong bg-surface"><LogoMark size={24} /></Link>
        <h1 className="mt-6 text-center text-[22px] font-semibold tracking-tight text-fg">{title}</h1>
        {subtitle && <p className="mt-1.5 text-center text-[13px] text-muted">{subtitle}</p>}
        <div className="mt-8 rounded-xl border border-line bg-surface p-6 shadow-xl shadow-black/30">{children}</div>
        {footer && <div className="mt-5 text-center text-[13px] text-muted">{footer}</div>}
      </div>
    </div>
  );
}
