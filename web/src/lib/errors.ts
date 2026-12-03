// RPC'lerin fırlattığı hata kodlarını kullanıcıya gösterilecek Türkçe mesajlara çevirir.
const MESSAGES: Record<string, string> = {
  not_authenticated: "Oturumun kapanmış, tekrar giriş yap.",
  forbidden: "Bu işlem için yetkin yok.",
  emulator_not_allowed: "Emülatörler kabul edilmiyor; gerçek bir Android cihaz gerekli.",
  device_bound_to_another_account: "Bu cihaz başka bir hesaba bağlı.",
  invalid_tier: "Geçersiz paket.",
  credit_only_for_starter: "Kredi yalnızca Başlangıç paketinde kullanılabilir.",
  no_credit: "Kullanılabilir kredin yok.",
  publisher_role_required: "İlan açmak için yayıncı hesabı gerekli.",
  campaign_not_recruiting: "Bu ilan şu an tester kabul etmiyor.",
  cannot_join_own_campaign: "Kendi ilanına katılamazsın.",
  play_store_gmail_required: "Önce profiline Play Store Gmail adresini ekle.",
  trust_score_too_low: "Güven puanın yeni ilanlara katılmak için yetersiz (en az 40).",
  deep_qa_priority_window: "Deep QA ilanları ilk 24 saat 4+ yıldızlı tester'lara açık.",
  device_not_verified: "Önce cihazını Android uygulamasıyla doğrula.",
  campaign_full: "İlan doldu.",
  already_joined: "Bu ilana zaten katıldın.",
  not_enough_testers: "Testi başlatmak için yeterli tester yok.",
  campaign_not_found: "İlan bulunamadı.",
  assignment_not_found: "Kayıt bulunamadı.",
  review_window_closed: "72 saatlik inceleme süresi doldu.",
  rejection_reason_required: "Ret için kısa bir gerekçe yaz.",
  assignment_closed: "Bu tester'ın testi kapanmış.",
  below_minimum: "Minimum çekim tutarının altında (200 TL / 10 USD).",
  invalid_iban: "IBAN geçersiz (TR ile başlayan 26 karakter olmalı).",
  pending_request_exists: "Zaten bekleyen bir çekim talebin var.",
  insufficient_balance: "Çekilebilir bakiyen yetersiz.",
  already_processed: "Bu talep zaten işlenmiş.",
  retest_not_allowed_for_retest: "Tekrar test ilanı için yeniden tekrar test istenemez.",
  campaign_not_finished: "Tekrar test yalnızca biten ilanlar için istenebilir.",
  retest_already_requested: "Bu ilan için zaten tekrar test talebi var.",
  request_not_pending: "Talep artık beklemede değil.",
  payment_mismatch: "Ödeme tutarı veya para birimi uyuşmuyor.",
  account_suspended: "Hesabın askıya alındı. Destek ile iletişime geç.",
  cannot_demote_self: "Kendi admin yetkini kaldıramazsın.",
  cannot_suspend_self: "Kendi hesabını askıya alamazsın.",
  suspension_reason_required: "Askıya alma için gerekçe yaz (en az 3 karakter).",
  user_not_found: "Kullanıcı bulunamadı.",
  note_required: "Not boş olamaz.",
};

export function errorMessage(err: unknown): string {
  const raw = typeof err === "object" && err && "message" in err ? String((err as { message: string }).message) : String(err);
  for (const [code, msg] of Object.entries(MESSAGES)) if (raw.includes(code)) return msg;
  if (raw.includes("check constraint")) return "Girilen bilgilerden biri geçersiz.";
  if (raw.includes("duplicate key")) return "Bu kayıt zaten var.";
  return raw;
}
