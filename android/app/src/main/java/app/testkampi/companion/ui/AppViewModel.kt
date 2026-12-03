package app.testkampi.companion.ui

import android.app.Application
import android.graphics.Bitmap
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.testkampi.companion.BuildConfig
import app.testkampi.companion.data.AppRelease
import app.testkampi.companion.data.Assignment
import app.testkampi.companion.data.Errors
import app.testkampi.companion.data.Profile
import app.testkampi.companion.data.Repo
import app.testkampi.companion.data.Reputation
import app.testkampi.companion.data.Sb
import app.testkampi.companion.device.DeviceValidator
import app.testkampi.companion.image.PreparedShot
import app.testkampi.companion.image.Screenshot
import app.testkampi.companion.usage.InstallState
import app.testkampi.companion.usage.UsageTracker
import app.testkampi.companion.work.Notifier
import app.testkampi.companion.work.TrackedPackages
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.status.SessionStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.temporal.ChronoUnit

sealed interface Route {
    data object Splash : Route
    data object Login : Route
    data object Home : Route
    data class Checkin(val assignmentId: String) : Route
}

data class TestItem(
    val a: Assignment,
    val install: InstallState,
    val foregroundSeconds: Int,
    val checkedInToday: Boolean,
    val dayNumber: Int?,
) {
    val live get() = a.status == "active" && a.campaign.status == "active"
    val target get() = a.campaign.dailyMinSeconds
    val targetMet get() = foregroundSeconds >= target
    val canCheckin get() = live && !checkedInToday && install != InstallState.NOT_INSTALLED && targetMet
}

data class HomeState(
    val profile: Profile? = null,
    val reputation: Reputation? = null,
    val deviceVerified: Boolean = false,
    val items: List<TestItem> = emptyList(),
    val pastReviews: List<String> = emptyList(),
    val usageAccess: Boolean = false,
    val notifications: Boolean = true,
    val loading: Boolean = false,
    val verifying: Boolean = false,
    val loaded: Boolean = false,
    val error: String? = null,
    val info: String? = null,
    val release: AppRelease? = null,
) {
    val updateAvailable get() = release != null && release.versionCode > BuildConfig.VERSION_CODE
    val updateRequired get() = release != null && BuildConfig.VERSION_CODE < release.minSupportedCode
}

data class LoginState(val busy: Boolean = false, val error: String? = null)

data class CheckinState(
    val shot: PreparedShot? = null,
    val preview: Bitmap? = null,
    val imageError: String? = null,
    val processing: Boolean = false,
    val submitting: Boolean = false,
    val error: String? = null,
)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val repo = Repo()
    private val ctx get() = getApplication<Application>()

    private val _route = MutableStateFlow<Route>(Route.Splash)
    val route: StateFlow<Route> = _route
    val home = MutableStateFlow(HomeState())
    val login = MutableStateFlow(LoginState())
    val checkin = MutableStateFlow(CheckinState())

    init {
        viewModelScope.launch {
            Sb.client.auth.sessionStatus.collect { s ->
                when (s) {
                    is SessionStatus.Authenticated -> if (_route.value == Route.Splash || _route.value == Route.Login) {
                        _route.value = Route.Home
                        refresh()
                    }
                    is SessionStatus.NotAuthenticated -> {
                        _route.value = Route.Login
                        home.value = HomeState(release = home.value.release)
                    }
                    is SessionStatus.RefreshFailure -> if (_route.value == Route.Splash) {
                        // Oturum var ama ağ yok: ana ekranı göster, yenilemede hata yazar.
                        _route.value = Route.Home
                        refresh()
                    }
                    else -> Unit
                }
            }
        }
        viewModelScope.launch {
            val r = runCatching { repo.latestRelease() }.getOrNull()
            home.update { it.copy(release = r) }
        }
    }

    // ---------------------------------------------------------------- oturum
    fun signIn(email: String, password: String) = viewModelScope.launch {
        login.value = LoginState(busy = true)
        try {
            repo.signIn(email, password)
            login.value = LoginState()
        } catch (e: Exception) {
            login.value = LoginState(error = Errors.message(e))
        }
    }

    fun signOut() = viewModelScope.launch {
        runCatching { repo.signOut() }
        TrackedPackages.save(ctx, emptyList())
    }

    // ---------------------------------------------------------------- ana ekran
    fun onResume() {
        if (_route.value is Route.Home && !home.value.loading) refresh()
    }

    fun refresh() = viewModelScope.launch {
        val uid = repo.uid() ?: return@launch
        home.update { it.copy(loading = true, error = null) }
        try {
            val profile = repo.profile(uid)
            val rep = repo.reputation(uid)
            val device = repo.activeDevice(uid)
            val list = repo.assignments(uid)
            val today = LocalDate.parse(repo.today())
            val checks = if (list.isEmpty()) emptyList() else repo.checkinsFor(list.map { it.id })
            val doneToday = checks.filter { it.checkinDate == today.toString() }.map { it.assignmentId }.toSet()
            TrackedPackages.save(ctx, list.map { it.campaign.packageName to it.campaign.appName })

            val usage = UsageTracker.hasUsageAccess(ctx)
            val items = withContext(Dispatchers.Default) {
                list.map { a ->
                    val pkg = a.campaign.packageName
                    val install = UsageTracker.installState(ctx, pkg)
                    val fg = if (usage && install != InstallState.NOT_INSTALLED) UsageTracker.foregroundSecondsToday(ctx, pkg) else 0
                    val day = a.campaign.startDate?.let { ChronoUnit.DAYS.between(LocalDate.parse(it), today).toInt() + 1 }
                    TestItem(a, install, fg, a.id in doneToday, day)
                }
            }
            // Play'den kurulduğu görüldüyse sunucuya bildir (bir kez).
            items.filter { it.install == InstallState.FROM_PLAY && it.a.installVerifiedAt == null }
                .forEach { runCatching { repo.confirmInstall(it.a.id) } }

            home.update {
                it.copy(
                    profile = profile, reputation = rep, deviceVerified = device != null, items = items,
                    pastReviews = checks.mapNotNull { c -> c.reviewText }, usageAccess = usage,
                    notifications = Notifier.canNotify(ctx), loading = false, loaded = true,
                )
            }
        } catch (e: Exception) {
            home.update { it.copy(loading = false, loaded = true, error = Errors.message(e)) }
        }
    }

    fun dismissMessages() = home.update { it.copy(error = null, info = null) }

    fun verifyDevice() = viewModelScope.launch {
        home.update { it.copy(verifying = true, error = null, info = null) }
        try {
            val report = DeviceValidator.collect(ctx)
            if (report.isEmulator) throw IllegalStateException("emulator_not_allowed")
            repo.registerDevice(report)
            home.update { it.copy(verifying = false, info = "${report.brand} ${report.model} doğrulandı.") }
            refresh()
        } catch (e: Exception) {
            home.update { it.copy(verifying = false, error = Errors.message(e)) }
        }
    }

    fun saveGmail(gmail: String) = viewModelScope.launch {
        val g = gmail.trim().lowercase()
        if (!Regex("^[^@\\s]+@(gmail|googlemail)\\.com$").matches(g)) {
            home.update { it.copy(error = "Play Store'da kullandığın @gmail.com adresini yaz.") }
            return@launch
        }
        val uid = repo.uid() ?: return@launch
        try {
            repo.saveGmail(uid, g)
            home.update { it.copy(info = "Gmail adresi kaydedildi.") }
            refresh()
        } catch (e: Exception) {
            home.update { it.copy(error = Errors.message(e)) }
        }
    }

    // ---------------------------------------------------------------- check-in
    fun openCheckin(id: String) {
        checkin.value = CheckinState()
        _route.value = Route.Checkin(id)
    }

    fun closeCheckin() {
        _route.value = Route.Home
        refresh()
    }

    fun item(id: String): TestItem? = home.value.items.firstOrNull { it.a.id == id }

    fun onImagePicked(uri: Uri) = viewModelScope.launch {
        checkin.update { it.copy(processing = true, imageError = null, error = null) }
        try {
            val shot = withContext(Dispatchers.Default) {
                Screenshot.prepare(ctx, uri, DeviceValidator.screenSize(ctx))
            }
            checkin.update { it.copy(processing = false, shot = shot, preview = shot.preview) }
        } catch (e: Exception) {
            checkin.update { it.copy(processing = false, shot = null, preview = null, imageError = e.message ?: "Görsel okunamadı.") }
        }
    }

    fun submitCheckin(id: String, review: String, answer: String?) = viewModelScope.launch {
        val item = item(id) ?: return@launch
        val shot = checkin.value.shot ?: return@launch
        val uid = repo.uid() ?: return@launch
        val day = item.dayNumber ?: return@launch
        checkin.update { it.copy(submitting = true, error = null) }
        try {
            // Süreyi gönderim anında yeniden ölç (form açıkken artmış olabilir).
            val fg = withContext(Dispatchers.Default) { UsageTracker.foregroundSecondsToday(ctx, item.a.campaign.packageName) }
            val path = "$uid/$id/$day-${System.currentTimeMillis()}.jpg"
            repo.uploadScreenshot(path, shot.jpeg)
            repo.recordCheckin(id, fg, path, shot.phash, review.trim(), answer?.trim()?.ifEmpty { null })
            checkin.value = CheckinState()
            home.update { it.copy(info = "${item.a.campaign.appName} · Gün $day check-in'i gönderildi.") }
            closeCheckin()
        } catch (e: Exception) {
            checkin.update { it.copy(submitting = false, error = Errors.message(e)) }
        }
    }
}
