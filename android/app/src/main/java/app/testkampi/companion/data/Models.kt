package app.testkampi.companion.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class Campaign(
    @SerialName("app_name") val appName: String,
    @SerialName("package_name") val packageName: String,
    val status: String,
    @SerialName("duration_days") val durationDays: Int,
    @SerialName("required_days") val requiredDays: Int,
    @SerialName("start_date") val startDate: String? = null,
    @SerialName("end_date") val endDate: String? = null,
    val currency: String = "TRY",
    @SerialName("opt_in_web_url") val optInWebUrl: String? = null,
    @SerialName("opt_in_android_url") val optInAndroidUrl: String? = null,
    @SerialName("testing_instructions") val testingInstructions: String? = null,
    @SerialName("daily_min_seconds") val dailyMinSeconds: Int = 180,
    @SerialName("micro_questions") val microQuestions: List<String> = emptyList(),
)

@Serializable
data class Assignment(
    val id: String,
    @SerialName("campaign_id") val campaignId: String,
    val status: String,
    @SerialName("days_completed") val daysCompleted: Int = 0,
    @SerialName("reward_amount") val rewardAmount: Double = 0.0,
    @SerialName("is_buffer") val isBuffer: Boolean = false,
    @SerialName("install_verified_at") val installVerifiedAt: String? = null,
    @SerialName("test_campaigns") val campaign: Campaign,
)

@Serializable
data class Profile(
    val id: String,
    @SerialName("full_name") val fullName: String? = null,
    val role: String = "tester",
    @SerialName("play_store_gmail") val playStoreGmail: String? = null,
    @SerialName("preferred_currency") val preferredCurrency: String = "TRY",
)

@Serializable
data class Reputation(
    @SerialName("trust_score") val trustScore: Double = 50.0,
    @SerialName("star_rating") val starRating: Int = 2,
    @SerialName("badge_label") val badgeLabel: String? = null,
    @SerialName("current_streak") val currentStreak: Int = 0,
)

@Serializable
data class CheckinLite(
    @SerialName("assignment_id") val assignmentId: String,
    @SerialName("checkin_date") val checkinDate: String,
    @SerialName("day_number") val dayNumber: Int,
    @SerialName("review_text") val reviewText: String? = null,
)

@Serializable
data class IdOnly(val id: String)

@Serializable
data class AppRelease(
    @SerialName("version_code") val versionCode: Int,
    @SerialName("version_name") val versionName: String,
    @SerialName("apk_url") val apkUrl: String,
    @SerialName("min_supported_code") val minSupportedCode: Int = 1,
    val notes: String? = null,
)
