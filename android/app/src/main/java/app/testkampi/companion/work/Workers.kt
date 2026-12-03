package app.testkampi.companion.work

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import app.testkampi.companion.data.Repo
import app.testkampi.companion.data.Sb
import app.testkampi.companion.usage.InstallState
import app.testkampi.companion.usage.UsageTracker
import io.github.jan.supabase.auth.auth
import java.time.Duration
import java.time.LocalTime
import java.time.ZonedDateTime
import java.util.concurrent.TimeUnit

object ReminderScheduler {
    private val SLOTS = mapOf("1800" to LocalTime.of(18, 0), "2130" to LocalTime.of(21, 30))

    /** Uygulama açılışında: mevcut planları koru, yoksa kur. */
    fun ensureScheduled(ctx: Context) {
        SLOTS.keys.forEach { scheduleSlot(ctx, it, ExistingWorkPolicy.KEEP) }
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(
            "install-watch", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<InstallWatchWorker>(6, TimeUnit.HOURS).build(),
        )
    }

    /** Bir sonraki 18:00 / 21:30 (TR). Çalışan iş kendini APPEND_OR_REPLACE ile zincirler. */
    fun scheduleSlot(ctx: Context, slot: String, policy: ExistingWorkPolicy = ExistingWorkPolicy.APPEND_OR_REPLACE) {
        val time = SLOTS[slot] ?: return
        val now = ZonedDateTime.now(UsageTracker.ZONE)
        var next = now.with(time).withSecond(0).withNano(0)
        if (!next.isAfter(now.plusMinutes(1))) next = next.plusDays(1)
        val req = OneTimeWorkRequestBuilder<ReminderWorker>()
            .setInitialDelay(Duration.between(now, next))
            .setInputData(workDataOf("slot" to slot))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(ctx).enqueueUniqueWork("reminder-$slot", policy, req)
    }
}

/** O gün check-in yapılmamış aktif test varsa hatırlatır. */
class ReminderWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val slot = inputData.getString("slot")
        try {
            Sb.client.auth.awaitInitialization()
            val repo = Repo()
            val uid = repo.uid()
            if (uid != null) {
                val active = repo.assignments(uid).filter { it.status == "active" && it.campaign.status == "active" }
                if (active.isNotEmpty()) {
                    val today = repo.today()
                    val done = repo.checkinsFor(active.map { it.id })
                        .filter { it.checkinDate == today }.map { it.assignmentId }.toSet()
                    val missing = active.filter { it.id !in done }
                    if (missing.isNotEmpty()) {
                        Notifier.reminder(applicationContext, missing.map { it.campaign.appName }, lastCall = slot == "2130")
                    }
                }
            }
        } catch (_: Exception) {
            // Ağ/oturum hatası: bu hatırlatmayı atla, bir sonrakini yine kur.
        } finally {
            if (slot != null) ReminderScheduler.scheduleSlot(applicationContext, slot)
        }
        return Result.success()
    }
}

/** Yedek kontrol: yayın kaçırılırsa da kaldırılan test uygulamasını fark et. */
class InstallWatchWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val ctx = applicationContext
        val prefs = ctx.getSharedPreferences("tracked", Context.MODE_PRIVATE)
        val warned = prefs.getStringSet("warned", emptySet()).orEmpty().toMutableSet()
        TrackedPackages.all(ctx).forEach { (pkg, name) ->
            val missing = UsageTracker.installState(ctx, pkg) == InstallState.NOT_INSTALLED
            if (missing && pkg !in warned) { Notifier.uninstalled(ctx, name, pkg); warned += pkg }
            if (!missing) warned -= pkg
        }
        prefs.edit().putStringSet("warned", warned).apply()
        return Result.success()
    }
}

/** ACTION_PACKAGE_FULLY_REMOVED, Android 8+ örtük yayın kısıtlamasından muaftır. */
class PackageRemovedReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val pkg = intent.data?.schemeSpecificPart ?: return
        val name = TrackedPackages.all(ctx)[pkg] ?: return
        Notifier.uninstalled(ctx, name, pkg)
    }
}
