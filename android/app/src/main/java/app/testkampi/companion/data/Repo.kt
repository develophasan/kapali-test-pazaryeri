package app.testkampi.companion.data

import app.testkampi.companion.device.DeviceReport
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.builtin.Email
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.query.Order
import io.github.jan.supabase.postgrest.rpc
import io.github.jan.supabase.storage.storage
import io.ktor.http.ContentType
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * Tüm ağ erişimi. Mimari kural: tablolardan yalnızca OKUMA (RLS süzer);
 * her yazma işlemi bir RPC'dir (profil Gmail'i hariç: kolon bazlı GRANT ile izinli).
 */
class Repo {
    private val sb get() = Sb.client

    fun uid(): String? = sb.auth.currentUserOrNull()?.id

    suspend fun signIn(email: String, password: String) {
        sb.auth.signInWith(Email) {
            this.email = email
            this.password = password
        }
    }

    suspend fun signOut() = sb.auth.signOut()

    suspend fun profile(uid: String): Profile =
        sb.from("profiles").select { filter { eq("id", uid) } }.decodeSingle()

    suspend fun reputation(uid: String): Reputation? =
        sb.from("tester_reputation").select { filter { eq("tester_id", uid) } }.decodeSingleOrNull()

    suspend fun activeDevice(uid: String): IdOnly? =
        sb.from("tester_devices").select(Columns.list("id")) {
            filter { eq("tester_id", uid); eq("is_active", true) }
            limit(1)
        }.decodeSingleOrNull()

    suspend fun assignments(uid: String): List<Assignment> =
        sb.from("campaign_assignments").select(
            Columns.raw(
                "id, campaign_id, status, days_completed, reward_amount, is_buffer, install_verified_at, " +
                    "test_campaigns(app_name, package_name, status, duration_days, required_days, start_date, end_date, " +
                    "currency, opt_in_web_url, opt_in_android_url, testing_instructions, daily_min_seconds, micro_questions)"
            )
        ) {
            filter { eq("tester_id", uid); isIn("status", listOf("enrolled", "active")) }
            order("joined_at", Order.DESCENDING)
        }.decodeList()

    /** Sunucunun gün sınırı (Europe/Istanbul). Cihaz saatine güvenmiyoruz. */
    suspend fun today(): String = sb.postgrest.rpc("app_today").decodeAs<String>()

    suspend fun checkinsFor(assignmentIds: List<String>): List<CheckinLite> =
        sb.from("daily_checkins").select(Columns.list("assignment_id", "checkin_date", "day_number", "review_text")) {
            filter { isIn("assignment_id", assignmentIds) }
            order("created_at", Order.DESCENDING)
            limit(60)
        }.decodeList()

    suspend fun registerDevice(r: DeviceReport) {
        sb.postgrest.rpc("register_device", buildJsonObject {
            put("p_device_uuid", r.uuid)
            put("p_brand", r.brand)
            put("p_model", r.model)
            put("p_android_version", r.androidVersion)
            put("p_sdk_int", r.sdkInt)
            put("p_screen_resolution", r.resolution)
            put("p_cpu_abi", r.abi)
            put("p_is_emulator", r.isEmulator)
            put("p_is_rooted", r.isRooted)
            put("p_sensor_check_passed", r.sensorOk)
            put("p_risk_flags", buildJsonObject { r.riskFlags.forEach { (k, v) -> put(k, JsonPrimitive(v)) } })
        })
    }

    suspend fun confirmInstall(assignmentId: String) {
        sb.postgrest.rpc("confirm_install", buildJsonObject { put("p_assignment", assignmentId) })
    }

    suspend fun uploadScreenshot(path: String, jpeg: ByteArray) {
        sb.storage.from("checkin-screenshots").upload(path, jpeg) {
            upsert = false
            contentType = ContentType.Image.JPEG
        }
    }

    suspend fun recordCheckin(
        assignmentId: String, foregroundSeconds: Int, path: String, phash: String, review: String, answer: String?,
    ) {
        sb.postgrest.rpc("record_checkin", buildJsonObject {
            put("p_assignment", assignmentId)
            put("p_foreground_seconds", foregroundSeconds)
            put("p_screenshot_path", path)
            put("p_screenshot_phash", phash)
            put("p_review_text", review)
            if (answer != null) put("p_micro_question_answer", answer)
        })
    }

    suspend fun saveGmail(uid: String, gmail: String) {
        sb.from("profiles").update({ set("play_store_gmail", gmail) }) { filter { eq("id", uid) } }
    }

    suspend fun latestRelease(): AppRelease? =
        sb.from("app_releases").select {
            order("version_code", Order.DESCENDING)
            limit(1)
        }.decodeSingleOrNull()
}
