export type Currency = "TRY" | "USD";

export const money = (amount: number | string, currency: Currency) =>
  new Intl.NumberFormat(currency === "TRY" ? "tr-TR" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));

export const dateTr = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const TIER_LABEL: Record<string, string> = { starter: "Başlangıç", pro: "Pro", deep_qa: "Deep QA" };

export const CAMPAIGN_STATUS: Record<string, { label: string; tone: "gray" | "amber" | "blue" | "green" | "red" | "violet" }> = {
  draft: { label: "Taslak", tone: "gray" },
  pending_payment: { label: "Ödeme bekliyor", tone: "amber" },
  recruiting: { label: "Tester toplanıyor", tone: "blue" },
  active: { label: "Test sürüyor", tone: "green" },
  completed: { label: "Tamamlandı", tone: "green" },
  failed: { label: "Yetersiz tamamlama", tone: "red" },
  cancelled: { label: "İptal", tone: "gray" },
  retest_granted: { label: "Tekrar test verildi", tone: "violet" },
};

export const ASSIGNMENT_STATUS: Record<string, string> = {
  enrolled: "Kayıtlı",
  active: "Aktif",
  completed: "Tamamladı",
  incomplete: "Eksik",
  dropped_out: "Düştü",
  removed: "Ayrıldı",
};

export const NEXT_STAR_AT: Record<number, number | null> = { 1: 40, 2: 60, 3: 75, 4: 90, 5: null };
