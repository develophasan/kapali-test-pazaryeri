import clsx from "clsx";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/* ---------- Button ---------- */
type Variant = "primary" | "secondary" | "danger" | "ghost";
export const buttonClass = (variant: Variant = "primary", size: "sm" | "md" = "md") =>
  clsx(
    "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors select-none whitespace-nowrap",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:cursor-not-allowed disabled:opacity-40",
    size === "md" ? "h-8 px-3 text-[13px]" : "h-7 px-2.5 text-xs",
    variant === "primary" && "bg-brand text-brand-fg hover:bg-brand-2 shadow-[inset_0_1px_0_#ffffff30]",
    variant === "secondary" && "border border-line-strong bg-surface-3 text-fg hover:bg-[#2a2b2f]",
    variant === "danger" && "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20",
    variant === "ghost" && "text-fg-2 hover:bg-surface-3 hover:text-fg",
  );

export function Button({ variant = "primary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return <button {...p} className={clsx(buttonClass(variant, size), className)} />;
}

/* ---------- Panel (Card) ---------- */
export function Card({ title, description, action, children, className, padded = true }: {
  title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; padded?: boolean;
}) {
  return (
    <section className={clsx("overflow-hidden rounded-lg border border-line bg-surface", className)}>
      {(title || action) && (
        <header className="flex min-h-11 items-center justify-between gap-3 border-b border-line px-4 py-2">
          <div className="min-w-0">
            {title && <h2 className="truncate text-[13px] font-medium text-fg">{title}</h2>}
            {description && <p className="truncate text-xs text-muted">{description}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

/* ---------- Sayfa başlığı ---------- */
export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-tight text-fg">{title}</h1>
        {description && <p className="mt-1 text-[13px] text-fg-2">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Form ---------- */
const fieldClass =
  "w-full rounded-md border border-line-strong bg-surface-2 px-3 py-1.5 text-[13px] text-fg placeholder:text-muted/70 outline-none transition focus:border-brand/60 focus:ring-2 focus:ring-brand/15";

function Field({ label, hint, children }: { label?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-xs font-medium text-fg-2">{label}</span>}
      {children}
      {hint && <span className="block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ label, hint, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }) {
  return <Field label={label} hint={hint}><input {...p} className={clsx(fieldClass, "h-8", className)} /></Field>;
}

export function Textarea({ label, hint, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string }) {
  return <Field label={label} hint={hint}><textarea {...p} className={clsx(fieldClass, className)} /></Field>;
}

export function Select({ label, hint, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: string }) {
  return <Field label={label} hint={hint}><select {...p} className={clsx(fieldClass, "h-8", className)}>{children}</select></Field>;
}

/* ---------- Badge ---------- */
const TONES = {
  gray: "border-line-strong text-fg-2 [--dot:var(--color-muted)]",
  amber: "border-warn/30 bg-warn/10 text-warn [--dot:var(--color-warn)]",
  blue: "border-info/30 bg-info/10 text-info [--dot:var(--color-info)]",
  green: "border-brand/30 bg-brand/10 text-brand [--dot:var(--color-brand)]",
  red: "border-danger/30 bg-danger/10 text-danger [--dot:var(--color-danger)]",
  violet: "border-violet/30 bg-violet/10 text-violet [--dot:var(--color-violet)]",
};
export type Tone = keyof typeof TONES;

export function Badge({ tone = "gray", dot = true, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={clsx("inline-flex h-5 items-center gap-1.5 whitespace-nowrap rounded border px-1.5 text-[11px] font-medium", TONES[tone])}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-[var(--dot)]" />}
      {children}
    </span>
  );
}

/* ---------- Diğer ---------- */
export function Stars({ value }: { value: number }) {
  return (
    <span className="whitespace-nowrap text-[11px] tracking-tight text-warn" aria-label={`${value} yıldız`}>
      {"★".repeat(value)}
      <span className="text-line-strong">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
      <div className="font-mono text-[11px] uppercase tracking-wider text-muted">{label}</div>
      <div className={clsx("mt-1.5 font-mono text-2xl font-medium tabular-nums tracking-tight", accent ? "text-brand" : "text-fg")}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Alert({ tone = "red", children }: { tone?: "red" | "green" | "amber"; children: ReactNode }) {
  return (
    <div className={clsx(
      "rounded-md border px-3 py-2 text-[13px]",
      tone === "red" && "border-danger/30 bg-danger/10 text-danger",
      tone === "green" && "border-brand/30 bg-brand/10 text-brand",
      tone === "amber" && "border-warn/30 bg-warn/10 text-warn",
    )}>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-line-strong px-6 py-10 text-center">
      <div className="text-[13px] font-medium text-fg">{title}</div>
      {children && <div className="text-xs text-muted">{children}</div>}
    </div>
  );
}

export function Progress({ value, tone = "brand" }: { value: number; tone?: "brand" | "warn" }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
      <div className={clsx("h-full rounded-full", tone === "brand" ? "bg-brand" : "bg-warn")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/* ---------- Tablo ---------- */
export function Table({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto"><table className="w-full border-collapse text-[13px]">{children}</table></div>;
}
export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={clsx("h-9 border-b border-line bg-surface-2 px-4 text-left font-mono text-[11px] font-normal uppercase tracking-wider text-muted", className)}>{children}</th>;
}
export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={clsx("h-11 border-b border-line px-4 text-fg-2", className)}>{children}</td>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <code className="rounded border border-line-strong bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-fg-2">{children}</code>;
}
