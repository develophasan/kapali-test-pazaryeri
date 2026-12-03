import Link from "next/link";
import { Badge, type Tone } from "@/components/ui";
import { money, type Currency } from "@/lib/format";

export const ROLE: Record<string, { label: string; tone: Tone }> = {
  publisher: { label: "Yayıncı", tone: "blue" },
  tester: { label: "Tester", tone: "green" },
  admin: { label: "Admin", tone: "violet" },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Bekliyor", tone: "amber" },
  succeeded: { label: "Başarılı", tone: "green" },
  failed: { label: "Başarısız", tone: "red" },
  refunded: { label: "İade", tone: "gray" },
};

export const PAYOUT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Bekliyor", tone: "amber" },
  paid: { label: "Ödendi", tone: "green" },
  rejected: { label: "Reddedildi", tone: "red" },
};

export const LEDGER_TYPE: Record<string, string> = {
  checkin_reward: "Check-in ödülü",
  checkin_reversal: "Check-in iptali",
  release: "Serbest bırakma",
  bonus: "Bonus",
  forfeit: "Kayıp (düşme)",
  payout_hold: "Çekim blokesi",
  payout_refund: "Çekim iadesi",
  adjustment: "Düzeltme",
};

// Etkinlik akışındaki olay türleri: etiket + renk.
export const KIND: Record<string, { label: string; tone: Tone }> = {
  signup: { label: "Kayıt", tone: "blue" },
  campaign_created: { label: "İlan", tone: "gray" },
  campaign_recruiting: { label: "İlan", tone: "blue" },
  campaign_started: { label: "Test", tone: "green" },
  campaign_finished: { label: "Test", tone: "violet" },
  payment: { label: "Tahsilat", tone: "green" },
  device: { label: "Cihaz", tone: "gray" },
  joined: { label: "Katılım", tone: "blue" },
  dropped: { label: "Düşme", tone: "red" },
  completed: { label: "Tamamlama", tone: "green" },
  checkin: { label: "Check-in", tone: "gray" },
  checkin_rejected: { label: "Ret", tone: "red" },
  payout_requested: { label: "Çekim", tone: "amber" },
  payout_paid: { label: "Çekim", tone: "green" },
  payout_rejected: { label: "Çekim", tone: "red" },
  retest_requested: { label: "Tekrar test", tone: "violet" },
  admin: { label: "Admin", tone: "violet" },
};

export const KIND_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Tümü" },
  { value: "signup", label: "Kayıtlar" },
  { value: "campaign", label: "İlanlar" },
  { value: "payment", label: "Tahsilatlar" },
  { value: "payout", label: "Çekimler" },
  { value: "joined", label: "Katılımlar" },
  { value: "checkin", label: "Check-in'ler" },
  { value: "dropped", label: "Düşmeler" },
  { value: "completed", label: "Tamamlamalar" },
  { value: "device", label: "Cihazlar" },
  { value: "retest", label: "Tekrar test" },
  { value: "admin", label: "Admin işlemleri" },
];

export const dateTime = (d: string | null) =>
  d ? new Date(d).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }) : "—";

export function ago(d: string | null) {
  if (!d) return "—";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "az önce";
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} gün önce`;
  return new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
}

export const isCurrency = (c: string | null | undefined): c is Currency => c === "TRY" || c === "USD";

export function MemberLink({ id, name }: { id: string | null; name: string | null }) {
  if (!id) return <span className="text-muted">—</span>;
  return <Link href={`/admin/uyeler/${id}`} className="text-fg hover:text-brand hover:underline">{name || id.slice(0, 8)}</Link>;
}

export type Activity = {
  at: string; kind: string; actor_id: string | null; actor_name: string | null; summary: string;
  ref_type: string | null; ref_id: string | null; amount: number | null; currency: string | null;
};

/** Etkinlik akışı satırları. `showActor=false` üye detayında kişiyi tekrar etmemek için. */
export function ActivityList({ items, showActor = true }: { items: Activity[]; showActor?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((a, i) => {
        const k = KIND[a.kind] ?? { label: a.kind, tone: "gray" as Tone };
        return (
          <li key={i} className="flex items-start gap-3 px-4 py-2.5 text-[13px]">
            <span className="w-24 shrink-0 pt-0.5 font-mono text-[11px] text-muted" title={dateTime(a.at)}>{ago(a.at)}</span>
            <span className="w-24 shrink-0"><Badge tone={k.tone}>{k.label}</Badge></span>
            <div className="min-w-0 flex-1">
              {showActor && <><MemberLink id={a.actor_id} name={a.actor_name} /><span className="text-muted"> · </span></>}
              {a.ref_type === "campaign" && a.ref_id
                ? <Link href={`/yayinci/ilan/${a.ref_id}`} className="text-fg-2 hover:text-fg">{a.summary}</Link>
                : <span className="text-fg-2">{a.summary}</span>}
            </div>
            {a.amount != null && isCurrency(a.currency) && (
              <span className="shrink-0 font-mono text-[12px] tabular-nums text-fg">{money(a.amount, a.currency)}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** risk_flags jsonb: dizi ya da {bayrak: true} nesnesi olabilir; okunabilir etiket listesine çevirir. */
export function flags(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (v && typeof v === "object") return Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== false && x != null).map(([k]) => k);
  return [];
}
