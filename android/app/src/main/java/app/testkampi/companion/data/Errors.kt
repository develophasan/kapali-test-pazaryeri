package app.testkampi.companion.data

/** RPC hata kodlarını kullanıcıya gösterilecek Türkçe mesajlara çevirir (web ile aynı kodlar). */
object Errors {
    private val MESSAGES = linkedMapOf(
        "not_authenticated" to "Oturumun kapanmış, tekrar giriş yap.",
        "account_suspended" to "Hesabın askıya alındı. Destek ile iletişime geç.",
        "emulator_not_allowed" to "Emülatörler kabul edilmiyor; gerçek bir Android cihaz gerekli.",
        "device_bound_to_another_account" to "Bu cihaz başka bir hesaba bağlı.",
        "assignment_not_found" to "Test kaydı bulunamadı.",
        "assignment_not_active" to "Bu test artık aktif değil.",
        "campaign_not_active" to "Test henüz başlamadı ya da bitti.",
        "outside_campaign_window" to "Bugün bu testin tarih aralığında değil.",
        "invalid_screenshot_path" to "Ekran görüntüsü yüklenemedi, tekrar dene.",
        "invalid_phash" to "Ekran görüntüsü işlenemedi, başka bir görsel seç.",
        "review_too_short" to "Yorum en az 40 karakter olmalı.",
        "micro_answer_required" to "Doğrulama sorusunu cevapla.",
        "duplicate_screenshot" to "Bu ekran görüntüsü daha önce gönderilmiş bir görsele çok benziyor. Bugün yeni bir ekran görüntüsü al.",
        "duplicate key" to "Bugünkü check-in'i zaten yaptın.",
        "Invalid login credentials" to "E-posta veya şifre hatalı.",
        "Email not confirmed" to "E-postanı henüz onaylamadın.",
        "Unable to resolve host" to "İnternet bağlantısı yok.",
        "timeout" to "Sunucuya ulaşılamadı, tekrar dene.",
    )

    fun message(e: Throwable): String {
        val raw = buildString {
            append(e.message ?: "")
            e.cause?.message?.let { append(" ").append(it) }
        }
        for ((code, msg) in MESSAGES) if (raw.contains(code, ignoreCase = true)) return msg
        return raw.ifBlank { "Beklenmeyen bir hata oluştu." }.lineSequence().first().take(200)
    }
}
